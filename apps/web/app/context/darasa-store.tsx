import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import {
	type ApiCategory,
	ApiClientError,
	type ApiOwnerPlaceItem,
	type ApiAdminSummary,
	api,
} from "~/lib/api-client";
import {
	formatOpeningHours,
	mapApiAdminPlace,
	mapApiAnomaly,
	mapApiClaim,
	mapApiContribution,
	mapApiPlaceDetail,
	mapApiPlaceListItem,
	mapApiReview,
	mapApiUserToAccount,
	toIso,
} from "~/lib/api-mappers";
import { uploadMedia } from "~/lib/media-upload";
import {
	calculateExploreScore,
	calculateHiddenGemScore,
	getAverageRating,
	isHiddenGemEligible,
} from "~/lib/scoring";
import type {
	AnomalyFlag,
	BusinessClaim,
	CulinaryPlace,
	PlaceEditSuggestion,
	PlaceEditSuggestionFields,
	PlacePhotoDetail,
	ReviewItem,
	UserAccount,
} from "~/lib/types";
import { slugify } from "./darasa-storage";
import {
	type ContributionActivity,
	type DarasaContextValue,
	DEFAULT_EXPLORE_FILTERS,
	type ExploreFilters,
	type PlaceWithMetrics,
	type ToastNotification,
} from "./darasa-types";

export {
	type ContributionActivity,
	type DarasaContextValue,
	DEFAULT_EXPLORE_FILTERS,
	type ExploreFilters,
	type ExploreMinRating,
	type ExplorePriceTier,
	type ExploreSortOption,
	type ExploreViewMode,
	type PlaceWithMetrics,
	type ToastNotification,
} from "./darasa-types";

const DarasaContext = createContext<DarasaContextValue | null>(null);

const EXPLORE_FILTERS_STORAGE_KEY = "darasa_explore_filters_v1";
const EDIT_SUGGESTIONS_STORAGE_KEY = "darasa_edit_suggestions_v1";

function loadPersistedEditSuggestions(): PlaceEditSuggestion[] {
	if (typeof window === "undefined") return [];
	try {
		const raw = window.localStorage.getItem(EDIT_SUGGESTIONS_STORAGE_KEY);
		if (!raw) return [];
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? (parsed as PlaceEditSuggestion[]) : [];
	} catch {
		return [];
	}
}

function savePersistedEditSuggestions(items: PlaceEditSuggestion[]): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(
			EDIT_SUGGESTIONS_STORAGE_KEY,
			JSON.stringify(items),
		);
	} catch {
		// Ignore storage quota errors.
	}
}

const VISITOR_ACCOUNT: UserAccount = {
	id: "usr-visitor",
	name: "Tamu Pengunjung",
	email: "tamu@darasa.local",
	role: "visitor",
};

interface StoreState {
	currentUser: UserAccount;
	accounts: UserAccount[];
	places: PlaceWithMetrics[];
	claims: BusinessClaim[];
	anomalies: AnomalyFlag[];
	adminSummary: ApiAdminSummary | null;
	bookmarkedPlaceIds: string[];
	likedReviewIds: string[];
	reviewLikeCounts: Record<string, number>;
	contributions: ContributionActivity[];
}

const INITIAL_STORE_STATE: StoreState = {
	currentUser: VISITOR_ACCOUNT,
	accounts: [VISITOR_ACCOUNT],
	places: [],
	claims: [],
	anomalies: [],
	adminSummary: null,
	bookmarkedPlaceIds: [],
	likedReviewIds: [],
	reviewLikeCounts: {},
	contributions: [],
};

function toggleIdInList(list: string[], id: string): string[] {
	return list.includes(id) ? list.filter((item) => item !== id) : [id, ...list];
}

function toPlaceWithMetricsFromBase(
	base: CulinaryPlace,
	metrics: {
		ratingAvg: number;
		reviewCount: number;
		exploreScore: number;
		hiddenGemScore: number;
	},
): PlaceWithMetrics {
	const breakdown = calculateExploreScore(base, []);
	return {
		...base,
		reviews: [],
		averageRating: metrics.ratingAvg,
		reviewCount: metrics.reviewCount,
		exploreScore: metrics.exploreScore,
		exploreBreakdown: {
			averageRating: metrics.ratingAvg,
			reviewCount: metrics.reviewCount,
			recencyFactor: breakdown.recencyFactor,
			verificationWeight: breakdown.verificationWeight,
			totalScore: metrics.exploreScore,
		},
		hiddenGemEligible: metrics.hiddenGemScore > 0,
		hiddenGemScore: metrics.hiddenGemScore,
	};
}

function mapOwnerPlaceFallback(
	ownerPlace: ApiOwnerPlaceItem,
	ownerId: string,
): PlaceWithMetrics {
	const base: CulinaryPlace = {
		id: ownerPlace.id,
		slug: ownerPlace.slug,
		name: ownerPlace.name,
		category:
			ownerPlace.categoryName === "Minuman" ||
			ownerPlace.categoryName === "Street food" ||
			ownerPlace.categoryName === "Dessert"
				? ownerPlace.categoryName
				: "Makanan berat",
		district:
			ownerPlace.district === "KITB / Gringsing" ||
			ownerPlace.district === "Sigandu & Klidang" ||
			ownerPlace.district === "Bandar" ||
			ownerPlace.district === "Limpung" ||
			ownerPlace.district === "Subah" ||
			ownerPlace.district === "Tulis"
				? ownerPlace.district
				: "Batang Kota",
		address: ownerPlace.address ?? "",
		lat: -6.9078,
		lng: 109.7302,
		openingHours: formatOpeningHours(ownerPlace.openingHours),
		priceRange: ownerPlace.priceRange ?? "Belum tersedia",
		phone: ownerPlace.phone ?? undefined,
		description: ownerPlace.description ?? "",
		photos: ownerPlace.coverUrl ? [ownerPlace.coverUrl] : [],
		views: ownerPlace.views,
		verificationStatus: ownerPlace.ownerVerified
			? "owner_verified"
			: "unverified",
		ownerId,
		submittedByUserId: ownerId,
		submittedByName: "Pemilik Usaha",
		createdAt: toIso(ownerPlace.createdAt),
	};

	return toPlaceWithMetricsFromBase(base, {
		ratingAvg: ownerPlace.ratingAvg,
		reviewCount: ownerPlace.reviewCount,
		exploreScore: ownerPlace.exploreScore,
		hiddenGemScore: ownerPlace.hiddenGemScore,
	});
}

export function DarasaProvider({ children }: { children: ReactNode }) {
	const [state, setState] = useState<StoreState>(INITIAL_STORE_STATE);
	const [editSuggestions, setEditSuggestions] = useState<PlaceEditSuggestion[]>(
		[],
	);
	const [hydrated, setHydrated] = useState(false);
	const [toast, setToast] = useState<ToastNotification | null>(null);
	const [exploreFilters, setExploreFiltersState] = useState<ExploreFilters>(
		DEFAULT_EXPLORE_FILTERS,
	);
	const [filtersLoaded, setFiltersLoaded] = useState(false);
	const hydrationSeqRef = useRef(0);
	const categoriesRef = useRef<ApiCategory[]>([]);
	const pendingBookmarkIdsRef = useRef<Set<string>>(new Set());
	const pendingReviewLikeIdsRef = useRef<Set<string>>(new Set());

	const setExploreFilters: DarasaContextValue["setExploreFilters"] =
		useCallback((updater) => {
			setExploreFiltersState((prev) =>
				typeof updater === "function" ? updater(prev) : { ...prev, ...updater },
			);
		}, []);

	const resetExploreFilters = useCallback(() => {
		setExploreFiltersState((prev) => ({
			...DEFAULT_EXPLORE_FILTERS,
			viewMode: prev.viewMode,
		}));
	}, []);

	const notify = useCallback(
		(message: string, tone: "success" | "info" = "success") => {
			setToast({ id: Date.now(), message, tone });
		},
		[],
	);

	const dismissToast = useCallback(() => {
		setToast(null);
	}, []);

	useEffect(() => {
		if (!toast) return;
		const timer = window.setTimeout(() => setToast(null), 4200);
		return () => window.clearTimeout(timer);
	}, [toast]);

	useEffect(() => {
		try {
			const raw = window.localStorage.getItem(EXPLORE_FILTERS_STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw) as Partial<ExploreFilters>;
				if (parsed && typeof parsed === "object") {
					setExploreFiltersState((prev) => ({ ...prev, ...parsed }));
				}
			}
		} catch {
			// Ignore malformed persisted filters.
		} finally {
			setFiltersLoaded(true);
		}
	}, []);

	useEffect(() => {
		if (!filtersLoaded) return;
		try {
			window.localStorage.setItem(
				EXPLORE_FILTERS_STORAGE_KEY,
				JSON.stringify(exploreFilters),
			);
		} catch {
			// Ignore storage quota errors.
		}
	}, [exploreFilters, filtersLoaded]);

	const hydrateFromApi = useCallback(async (): Promise<UserAccount> => {
		const seq = ++hydrationSeqRef.current;

		try {
			const [apiUser, categories, placesRes] = await Promise.all([
				api.auth
					.me()
					.then((res) => res.data)
					.catch((err: unknown) => {
						if (err instanceof ApiClientError && err.status === 401) {
							return null;
						}
						throw err;
					}),
				api.categories
					.list()
					.then((res) => res.data)
					.catch(() => []),
				api.places.list({ limit: 50 }).catch(() => ({
					data: [],
					meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
				})),
			]);

			if (categories.length > 0) {
				categoriesRef.current = categories;
			}

			const placesMap = new Map<string, PlaceWithMetrics>();
			const bookmarkedSet = new Set<string>();

			for (const item of placesRes.data) {
				placesMap.set(item.id, mapApiPlaceListItem(item));
				if (item.bookmarked) {
					bookmarkedSet.add(item.id);
				}
			}

			if (!apiUser) {
				if (hydrationSeqRef.current === seq) {
					setState({
						currentUser: VISITOR_ACCOUNT,
						accounts: [VISITOR_ACCOUNT],
						places: Array.from(placesMap.values()),
						claims: [],
						anomalies: [],
						adminSummary: null,
						bookmarkedPlaceIds: [],
						likedReviewIds: [],
						reviewLikeCounts: {},
						contributions: [],
					});
					setHydrated(true);
				}
				return VISITOR_ACCOUNT;
			}

			const isOwnerOrAdmin =
				apiUser.role === "owner" || apiUser.role === "admin";
			const isAdmin = apiUser.role === "admin";

			const [
				bookmarksRes,
				contributionsData,
				myClaimsData,
				ownerPlacesData,
				adminData,
			] = await Promise.all([
				api.bookmarks
					.list({ limit: 50 })
					.then((r) => r.data)
					.catch(() => []),
				api.contributions
					.mine()
					.then((r) => r.data)
					.catch(() => null),
				api.claims
					.mine()
					.then((r) => r.data)
					.catch(() => []),
				isOwnerOrAdmin
					? api.owner
							.places()
							.then((r) => r.data)
							.catch(() => [])
					: Promise.resolve([]),
				isAdmin
					? Promise.all([
							api.admin
								.places({ status: "all", limit: 50 })
								.then((r) => r.data)
								.catch(() => []),
							api.admin
								.claims({ status: "all", limit: 50 })
								.then((r) => r.data)
								.catch(() => []),
							api.admin
								.anomalies({ status: "all", limit: 50 })
								.then((r) => r.data)
								.catch(() => []),
							api.admin
								.summary()
								.then((r) => r.data)
								.catch(() => null),
						])
					: Promise.resolve(null),
			]);

			for (const bm of bookmarksRes) {
				bookmarkedSet.add(bm.id);
				if (!placesMap.has(bm.id)) {
					placesMap.set(bm.id, mapApiPlaceListItem(bm));
				}
			}

			for (const op of ownerPlacesData) {
				const existing = placesMap.get(op.id);
				if (existing) {
					placesMap.set(op.id, { ...existing, ownerId: apiUser.id });
				} else {
					placesMap.set(op.id, mapOwnerPlaceFallback(op, apiUser.id));
				}
			}

			let mappedClaims: BusinessClaim[] = myClaimsData.map((c) => ({
				...mapApiClaim(c),
				claimantUserId: apiUser.id,
				claimantEmail: apiUser.email,
			}));
			let mappedAnomalies: AnomalyFlag[] = [];

			let adminSummary: ApiAdminSummary | null = null;
			if (adminData) {
				const [adminPlaces, adminClaims, adminAnomalies, summary] = adminData;
				adminSummary = summary;
				for (const ap of adminPlaces) {
					const mapped = mapApiAdminPlace(ap);
					const existing = placesMap.get(ap.id);
					if (existing) {
						placesMap.set(ap.id, {
							...existing,
							submittedByUserId: mapped.submittedByUserId,
							submittedByName: mapped.submittedByName,
							legalityDocumentName: mapped.legalityDocumentName,
							legalityDocumentUrl: mapped.legalityDocumentUrl,
							verificationStatus: mapped.verificationStatus,
						});
					} else {
						placesMap.set(
							ap.id,
							toPlaceWithMetricsFromBase(mapped, {
								ratingAvg: ap.ratingAvg,
								reviewCount: ap.reviewCount,
								exploreScore: ap.exploreScore,
								hiddenGemScore: ap.hiddenGemScore,
							}),
						);
					}
				}
				if (adminClaims.length > 0) {
					mappedClaims = adminClaims.map(mapApiClaim);
				}
				mappedAnomalies = adminAnomalies.map(mapApiAnomaly);
			}

			const claimedPlaceId = ownerPlacesData[0]?.id;
			const account = mapApiUserToAccount(apiUser, claimedPlaceId);
			const contributions = contributionsData
				? contributionsData.timeline.map((item) =>
						mapApiContribution(item, apiUser.id),
					)
				: [];

			if (hydrationSeqRef.current === seq) {
				setState((prev) => {
					const userChanged = prev.currentUser.id !== account.id;
					const prevPlacesById = new Map(
						prev.places.map((p) => [p.id, p] as const),
					);
					const mergedPlaces = Array.from(placesMap.values()).map(
						(nextPlace) => {
							const prevPlace = prevPlacesById.get(nextPlace.id);
							if (!prevPlace) return nextPlace;
							return {
								...nextPlace,
								reviews:
									nextPlace.reviews.length > 0
										? nextPlace.reviews
										: prevPlace.reviews,
								photos:
									prevPlace.photos.length > nextPlace.photos.length
										? prevPlace.photos
										: nextPlace.photos,
								photoItems: nextPlace.photoItems ?? prevPlace.photoItems,
								ownerId: nextPlace.ownerId ?? prevPlace.ownerId,
								submittedByUserId:
									nextPlace.submittedByUserId || prevPlace.submittedByUserId,
								submittedByName:
									nextPlace.submittedByName !== "Komunitas Darasa"
										? nextPlace.submittedByName
										: prevPlace.submittedByName,
							};
						},
					);
					return {
						currentUser: account,
						accounts: [account],
						places: mergedPlaces,
						claims: mappedClaims,
						anomalies: mappedAnomalies,
						adminSummary,
						bookmarkedPlaceIds: Array.from(bookmarkedSet),
						likedReviewIds: userChanged ? [] : prev.likedReviewIds,
						reviewLikeCounts: userChanged ? {} : prev.reviewLikeCounts,
						contributions,
					};
				});
				setHydrated(true);
			}

			return account;
		} catch (err) {
			if (hydrationSeqRef.current === seq) {
				setHydrated(true);
			}
			if (err instanceof ApiClientError) {
				notify(err.message, "info");
			}
			return VISITOR_ACCOUNT;
		}
	}, [notify]);

	useEffect(() => {
		setEditSuggestions(loadPersistedEditSuggestions());
		void hydrateFromApi();
	}, [hydrateFromApi]);

	const loginWithCredentials: DarasaContextValue["loginWithCredentials"] =
		useCallback(
			async (email, password) => {
				const cleanEmail = email.trim().toLowerCase();
				if (!cleanEmail || !password || password.length < 6) {
					return {
						ok: false as const,
						error: "Masukkan email valid dan kata sandi minimal 6 karakter.",
					};
				}

				try {
					const res = await api.auth.login({
						email: cleanEmail,
						password,
					});
					const hydratedUser = await hydrateFromApi();
					return {
						ok: true as const,
						user:
							hydratedUser.role !== "visitor"
								? hydratedUser
								: mapApiUserToAccount(res.data),
					};
				} catch (err) {
					return {
						ok: false as const,
						error:
							err instanceof ApiClientError
								? err.message
								: "Gagal masuk ke akun Darasa. Silakan coba lagi.",
					};
				}
			},
			[hydrateFromApi],
		);

	const loginWithGoogle: DarasaContextValue["loginWithGoogle"] =
		useCallback(async () => {
			if (typeof window !== "undefined") {
				const base = (
					(import.meta.env?.VITE_API_URL as string | undefined) ?? ""
				).replace(/\/$/, "");
				window.location.assign(`${base}/api/auth/google`);
			}
			return state.currentUser;
		}, [state.currentUser]);

	const registerAccount: DarasaContextValue["registerAccount"] = useCallback(
		async (name, email, password) => {
			const cleanName = name.trim();
			const cleanEmail = email.trim().toLowerCase();
			if (cleanName.length < 2) {
				return {
					ok: false as const,
					error: "Nama lengkap minimal 2 karakter.",
				};
			}
			if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
				return { ok: false as const, error: "Format email tidak valid." };
			}
			if (password.length < 6) {
				return {
					ok: false as const,
					error: "Kata sandi minimal 6 karakter.",
				};
			}

			try {
				const res = await api.auth.register({
					name: cleanName,
					email: cleanEmail,
					password,
				});
				const hydratedUser = await hydrateFromApi();
				return {
					ok: true as const,
					user:
						hydratedUser.role !== "visitor"
							? hydratedUser
							: mapApiUserToAccount(res.data),
				};
			} catch (err) {
				return {
					ok: false as const,
					error:
						err instanceof ApiClientError
							? err.message
							: "Gagal mendaftarkan akun. Silakan coba lagi.",
				};
			}
		},
		[hydrateFromApi],
	);

	const logout: DarasaContextValue["logout"] = useCallback(async () => {
		try {
			await api.auth.logout();
		} catch {
			// Clear local session state even if server session already expired.
		} finally {
			await hydrateFromApi();
		}
	}, [hydrateFromApi]);

	const refreshContributions = useCallback(async () => {
		try {
			const res = await api.contributions.mine();
			const data = res.data;
			setState((prev) => ({
				...prev,
				currentUser: { ...prev.currentUser, xpTotal: data.xpTotal },
				contributions: data.timeline.map((item) =>
					mapApiContribution(item, prev.currentUser.id),
				),
			}));
		} catch {
			// Ignore non-fatal XP refresh failures.
		}
	}, []);

	const resolveCategoryId = useCallback(
		async (categoryName: CulinaryPlace["category"]): Promise<string> => {
			if (categoriesRef.current.length === 0) {
				const res = await api.categories.list();
				categoriesRef.current = res.data;
			}
			const targetName = categoryName.toLowerCase();
			const targetSlug = slugify(categoryName);
			const matched =
				categoriesRef.current.find(
					(c) =>
						c.name.toLowerCase() === targetName ||
						c.slug.toLowerCase() === targetSlug,
				) ?? categoriesRef.current[0];
			if (!matched) {
				throw new ApiClientError(
					400,
					"CATEGORY_NOT_FOUND",
					"Kategori kuliner belum tersedia.",
				);
			}
			return matched.id;
		},
		[],
	);

	const upsertPlace = useCallback((place: PlaceWithMetrics) => {
		setState((prev) => {
			const exists = prev.places.some((p) => p.id === place.id);
			return {
				...prev,
				places: exists
					? prev.places.map((p) => (p.id === place.id ? place : p))
					: [place, ...prev.places],
			};
		});
	}, []);

	const submitPlace: DarasaContextValue["submitPlace"] = useCallback(
		async (input) => {
			const categoryId = await resolveCategoryId(input.category);
			const photoMediaIds: string[] = [];
			for (const photo of input.photos) {
				if (photo.startsWith("data:")) {
					const uploaded = await uploadMedia({
						dataUrl: photo,
						purpose: "place_photo",
					});
					photoMediaIds.push(uploaded.id);
				}
			}

			let legalityDocumentMediaId: string | undefined;
			if (input.legalityDocumentUrl?.startsWith("data:")) {
				const uploadedDoc = await uploadMedia({
					dataUrl: input.legalityDocumentUrl,
					purpose: "claim_document",
				});
				legalityDocumentMediaId = uploadedDoc.id;
			}

			const res = await api.places.create({
				name: input.name,
				categoryId,
				latitude: input.lat,
				longitude: input.lng,
				address: input.address,
				district: input.district,
				description: input.description,
				phone: input.phone,
				priceRange: input.priceRange,
				openingHours: input.openingHours,
				photoMediaIds: photoMediaIds.length > 0 ? photoMediaIds : undefined,
				legalityDocumentMediaId,
			});

			const mapped: PlaceWithMetrics = {
				...mapApiPlaceDetail(res.data),
				submittedByUserId: state.currentUser.id,
				submittedByName: state.currentUser.name,
			};
			upsertPlace(mapped);
			void refreshContributions();
			if (legalityDocumentMediaId) {
				void api.claims
					.mine()
					.then((claimsRes) => {
						const mappedClaims = claimsRes.data.map(mapApiClaim);
						setState((prev) => ({ ...prev, claims: mappedClaims }));
					})
					.catch(() => {});
			}
			notify("Tempat kuliner baru berhasil dikirim!", "success");
			return mapped;
		},
		[
			notify,
			refreshContributions,
			resolveCategoryId,
			state.currentUser.id,
			state.currentUser.name,
			upsertPlace,
		],
	);

	const recordPlaceView: DarasaContextValue["recordPlaceView"] = useCallback(
		async (placeId) => {
			setState((prev) => ({
				...prev,
				places: prev.places.map((p) =>
					p.id === placeId ? { ...p, views: p.views + 1 } : p,
				),
			}));
			try {
				await api.places.recordView(placeId);
			} catch {
				// Ignore view tracking failures cleanly.
			}
		},
		[],
	);

	const submitReview: DarasaContextValue["submitReview"] = useCallback(
		async ({ placeId, rating, comment }) => {
			const res = await api.reviews.create(placeId, {
				rating,
				body: comment.trim(),
			});
			const created = mapApiReview(res.data);
			const targetSlug = state.places.find((p) => p.id === placeId)?.slug;
			let refreshedFromServer = false;

			if (targetSlug) {
				try {
					const [detailRes, reviewsRes] = await Promise.all([
						api.places.detail(targetSlug),
						api.places.reviews(placeId, { limit: 50 }).catch(() => null),
					]);
					const serverReviews = reviewsRes
						? reviewsRes.data.map(mapApiReview)
						: [
								created,
								...(
									state.places.find((p) => p.id === placeId)?.reviews ?? []
								).filter((r) => r.id !== created.id),
							];
					upsertPlace(mapApiPlaceDetail(detailRes.data, serverReviews));
					refreshedFromServer = true;
				} catch {
					// Fallback to local update if detail refresh fails.
				}
			}

			if (!refreshedFromServer) {
				setState((prev) => ({
					...prev,
					places: prev.places.map((p) => {
						if (p.id !== placeId) return p;
						const nextReviews = [
							created,
							...p.reviews.filter((r) => r.id !== created.id),
						];
						const averageRating = getAverageRating(nextReviews);
						const exploreBreakdown = calculateExploreScore(p, nextReviews);
						const hiddenGemScore = calculateHiddenGemScore(
							averageRating,
							nextReviews,
							p.views,
						);
						return {
							...p,
							reviews: nextReviews,
							averageRating,
							reviewCount: Math.max(p.reviewCount + 1, nextReviews.length),
							exploreScore: exploreBreakdown.totalScore,
							exploreBreakdown,
							hiddenGemEligible: isHiddenGemEligible(
								averageRating,
								nextReviews,
							),
							hiddenGemScore,
						};
					}),
				}));
			}
			void refreshContributions();
			notify("Ulasan Anda berhasil diterbitkan!", "success");
			return created;
		},
		[notify, refreshContributions, state.places, upsertPlace],
	);

	const deleteReview: DarasaContextValue["deleteReview"] = useCallback(
		async (reviewId) => {
			await api.reviews.delete(reviewId);
			setState((prev) => ({
				...prev,
				likedReviewIds: prev.likedReviewIds.filter((id) => id !== reviewId),
				places: prev.places.map((p) => {
					if (!p.reviews.some((r) => r.id === reviewId)) return p;
					const nextReviews = p.reviews.filter((r) => r.id !== reviewId);
					const averageRating = getAverageRating(nextReviews);
					const exploreBreakdown = calculateExploreScore(p, nextReviews);
					const hiddenGemScore = calculateHiddenGemScore(
						averageRating,
						nextReviews,
						p.views,
					);
					return {
						...p,
						reviews: nextReviews,
						averageRating,
						reviewCount: Math.max(0, p.reviewCount - 1),
						exploreScore: exploreBreakdown.totalScore,
						exploreBreakdown,
						hiddenGemEligible: isHiddenGemEligible(averageRating, nextReviews),
						hiddenGemScore,
					};
				}),
			}));
			notify("Ulasan berhasil dihapus.", "info");
		},
		[notify],
	);

	const submitClaim: DarasaContextValue["submitClaim"] = useCallback(
		async ({
			placeId,
			businessRole,
			whatsappNumber,
			evidenceSummary,
			evidenceFileName,
			evidenceFileUrl,
		}) => {
			const documentMediaIds: string[] = [];
			if (evidenceFileUrl?.startsWith("data:")) {
				const uploaded = await uploadMedia({
					dataUrl: evidenceFileUrl,
					purpose: "claim_document",
				});
				documentMediaIds.push(uploaded.id);
			}

			const res = await api.claims.submit(placeId, {
				note: evidenceSummary.trim(),
				contactPhone: whatsappNumber.trim(),
				businessRole: businessRole.trim(),
				documentMediaIds,
			});

			const targetPlace = state.places.find((p) => p.id === placeId);
			const created: BusinessClaim = {
				id: res.data.id,
				placeId: res.data.placeId,
				placeName: targetPlace?.name ?? "Tempat Kuliner Batang",
				claimantUserId: state.currentUser.id,
				claimantName: state.currentUser.name,
				claimantEmail: state.currentUser.email,
				businessRole: res.data.evidence.businessRole ?? businessRole.trim(),
				whatsappNumber: res.data.evidence.contactPhone,
				evidenceSummary: res.data.evidence.note,
				evidenceFileName:
					evidenceFileName.trim() ||
					res.data.evidence.documentMediaIds[0] ||
					undefined,
				evidenceFileUrl: evidenceFileUrl || undefined,
				status: res.data.status,
				submittedAt: toIso(res.data.createdAt),
			};

			setState((prev) => ({
				...prev,
				claims: [created, ...prev.claims],
			}));
			notify("Pengajuan klaim usaha berhasil dikirim.", "success");
			return created;
		},
		[notify, state.currentUser, state.places],
	);

	const reviewClaim: DarasaContextValue["reviewClaim"] = useCallback(
		async (claimId, decision, adminNote) => {
			const trimmedNote = adminNote?.trim() || undefined;
			const res =
				decision === "approved"
					? await api.admin.approveClaim(claimId, trimmedNote)
					: await api.admin.rejectClaim(claimId, trimmedNote);

			setState((prev) => ({
				...prev,
				claims: prev.claims.map((c) =>
					c.id === claimId
						? {
								...c,
								status: res.data.status,
								adminNote: res.data.decisionNote ?? trimmedNote,
								reviewedAt: res.data.reviewedAt
									? toIso(res.data.reviewedAt)
									: new Date().toISOString(),
							}
						: c,
				),
				places:
					decision === "approved"
						? prev.places.map((p) =>
								p.id === res.data.placeId
									? {
											...p,
											ownerId: res.data.claimantId,
											verificationStatus: "owner_verified",
										}
									: p,
							)
						: prev.places,
			}));
			notify(
				decision === "approved"
					? "Klaim usaha disetujui."
					: "Klaim usaha ditolak.",
				decision === "approved" ? "success" : "info",
			);
		},
		[notify],
	);

	const updatePlaceProfile: DarasaContextValue["updatePlaceProfile"] =
		useCallback(
			async (placeId, updates) => {
				const res = await api.owner.updatePlace(placeId, {
					name: updates.name,
					address: updates.address,
					openingHours: updates.openingHours,
					priceRange: updates.priceRange,
					phone: updates.phone === "" ? null : updates.phone,
					description: updates.description,
				});
				setState((prev) => ({
					...prev,
					places: prev.places.map((p) =>
						p.id === placeId ? mapApiPlaceDetail(res.data, p.reviews) : p,
					),
				}));
				notify("Informasi profil usaha berhasil diperbarui.", "success");
			},
			[notify],
		);

	const addPlacePhoto: DarasaContextValue["addPlacePhoto"] = useCallback(
		async (placeId, photoUrl) => {
			if (!photoUrl.startsWith("data:")) {
				throw new ApiClientError(
					400,
					"INVALID_PHOTO",
					"Format foto harus berupa data URL gambar yang valid.",
				);
			}
			const uploaded = await uploadMedia({
				dataUrl: photoUrl,
				purpose: "place_photo",
			});
			const res = await api.places.addPhotos(placeId, [uploaded.id]);
			const addedItems: PlacePhotoDetail[] = res.data.map((p) => ({
				id: p.id,
				mediaId: p.mediaId,
				url: p.url,
				sortOrder: p.sortOrder,
			}));
			const addedUrls =
				addedItems.length > 0 ? addedItems.map((p) => p.url) : [uploaded.url];
			setState((prev) => ({
				...prev,
				places: prev.places.map((p) =>
					p.id === placeId
						? {
								...p,
								photos: Array.from(new Set([...p.photos, ...addedUrls])),
								photoItems: [...(p.photoItems ?? []), ...addedItems],
							}
						: p,
				),
			}));
			void refreshContributions();
			notify("Foto tempat kuliner berhasil ditambahkan.", "success");
		},
		[notify, refreshContributions],
	);

	const deletePlacePhoto: DarasaContextValue["deletePlacePhoto"] = useCallback(
		async (placeId, photoId) => {
			await api.places.deletePhoto(placeId, photoId);
			const targetPlace = state.places.find((p) => p.id === placeId);
			let refreshed = false;
			if (targetPlace?.slug) {
				try {
					const detailRes = await api.places.detail(targetPlace.slug);
					upsertPlace(mapApiPlaceDetail(detailRes.data, targetPlace.reviews));
					refreshed = true;
				} catch {
					// Fallback to optimistic local removal if detail refresh fails.
				}
			}
			if (!refreshed) {
				setState((prev) => ({
					...prev,
					places: prev.places.map((p) => {
						if (p.id !== placeId) return p;
						const removed = p.photoItems?.find((item) => item.id === photoId);
						const nextItems = (p.photoItems ?? []).filter(
							(item) => item.id !== photoId,
						);
						const nextPhotos =
							nextItems.length > 0
								? nextItems.map((item) => item.url)
								: removed
									? p.photos.filter((url) => url !== removed.url)
									: p.photos;
						return {
							...p,
							photoItems: nextItems,
							photos: nextPhotos,
						};
					}),
				}));
			}
			notify("Foto tempat kuliner berhasil dihapus.", "success");
		},
		[notify, state.places, upsertPlace],
	);

	const adminUpdatePlace: DarasaContextValue["adminUpdatePlace"] = useCallback(
		async (placeId, updates) => {
			const categoryId = updates.category
				? await resolveCategoryId(updates.category)
				: undefined;
			const res = await api.admin.updatePlace(placeId, {
				...(updates.name !== undefined ? { name: updates.name } : {}),
				...(categoryId !== undefined ? { categoryId } : {}),
				...(updates.district !== undefined
					? { district: updates.district }
					: {}),
				...(updates.address !== undefined ? { address: updates.address } : {}),
				...(updates.lat !== undefined ? { latitude: updates.lat } : {}),
				...(updates.lng !== undefined ? { longitude: updates.lng } : {}),
				...(updates.openingHours !== undefined
					? { openingHours: updates.openingHours }
					: {}),
				...(updates.priceRange !== undefined
					? { priceRange: updates.priceRange }
					: {}),
				...(updates.phone !== undefined
					? { phone: updates.phone === "" ? null : updates.phone }
					: {}),
				...(updates.description !== undefined
					? { description: updates.description }
					: {}),
				...(updates.status !== undefined ? { status: updates.status } : {}),
			});
			setState((prev) => ({
				...prev,
				places: prev.places.map((p) =>
					p.id === placeId ? mapApiPlaceDetail(res.data, p.reviews) : p,
				),
			}));
			notify("Informasi tempat berhasil diperbarui oleh admin.", "success");
		},
		[notify, resolveCategoryId],
	);

	const isPlaceCreator = useCallback(
		(place: CulinaryPlace) => {
			if (state.currentUser.role === "visitor") return false;
			if (
				place.submittedByUserId &&
				place.submittedByUserId === state.currentUser.id
			) {
				return true;
			}
			return state.contributions.some(
				(c) => c.type === "place" && c.placeId === place.id,
			);
		},
		[state.contributions, state.currentUser.id, state.currentUser.role],
	);

	const suggestPlaceUpdate: DarasaContextValue["suggestPlaceUpdate"] =
		useCallback(
			async (placeId, updates, note) => {
				let targetPlace = state.places.find((p) => p.id === placeId);
				if (targetPlace?.slug && !targetPlace.ownerId) {
					try {
						const detailRes = await api.places.detail(targetPlace.slug);
						const detailed = mapApiPlaceDetail(
							detailRes.data,
							targetPlace.reviews,
						);
						targetPlace = {
							...detailed,
							submittedByUserId:
								detailed.submittedByUserId || targetPlace.submittedByUserId,
						};
						upsertPlace(targetPlace);
					} catch {
						// Proceed with local state if detail lookup fails.
					}
				}

				const isClaimed = Boolean(
					targetPlace?.ownerId ||
						targetPlace?.verificationStatus === "owner_verified",
				);
				if (isClaimed && state.currentUser.role !== "admin") {
					throw new ApiClientError(
						403,
						"FORBIDDEN",
						"Tempat ini sudah diklaim oleh pemilik usaha sehingga informasinya tidak dapat diubah melalui kontribusi.",
					);
				}

				if (state.currentUser.role === "admin") {
					await adminUpdatePlace(placeId, {
						address: updates.address,
						openingHours: updates.openingHours,
						priceRange: updates.priceRange,
						phone: updates.phone ?? "",
						description: updates.description,
					});
					return { applied: true };
				}

				const creatorEditingOwnPlace = targetPlace
					? isPlaceCreator(targetPlace)
					: false;

				if (creatorEditingOwnPlace) {
					await api.places.suggestUpdate(placeId, {
						address: updates.address,
						openingHours: updates.openingHours,
						priceRange: updates.priceRange,
						phone: updates.phone ?? null,
						description: updates.description,
						note: note?.trim() || undefined,
					});
					notify("Usulan edit dikirim ke Admin untuk disetujui.", "success");
					return { applied: false };
				}

				if (!targetPlace) {
					throw new ApiClientError(
						404,
						"NOT_FOUND",
						"Tempat kuliner tidak ditemukan.",
					);
				}

				const proposedChanges: PlaceEditSuggestionFields = {};
				const previousValues: PlaceEditSuggestionFields = {};
				if (
					updates.address !== undefined &&
					updates.address.trim() !== targetPlace.address.trim()
				) {
					proposedChanges.address = updates.address.trim();
					previousValues.address = targetPlace.address;
				}
				if (
					updates.openingHours !== undefined &&
					updates.openingHours.trim() !== targetPlace.openingHours.trim()
				) {
					proposedChanges.openingHours = updates.openingHours.trim();
					previousValues.openingHours = targetPlace.openingHours;
				}
				if (
					updates.priceRange !== undefined &&
					updates.priceRange.trim() !== targetPlace.priceRange.trim()
				) {
					proposedChanges.priceRange = updates.priceRange.trim();
					previousValues.priceRange = targetPlace.priceRange;
				}
				if (updates.phone !== undefined) {
					const nextPhone = updates.phone.trim();
					const prevPhone = (targetPlace.phone ?? "").trim();
					if (nextPhone !== prevPhone) {
						proposedChanges.phone = nextPhone;
						previousValues.phone = prevPhone;
					}
				}
				if (
					updates.description !== undefined &&
					updates.description.trim() !== targetPlace.description.trim()
				) {
					proposedChanges.description = updates.description.trim();
					previousValues.description = targetPlace.description;
				}

				const suggestion: PlaceEditSuggestion = {
					id:
						typeof crypto !== "undefined" && "randomUUID" in crypto
							? crypto.randomUUID()
							: `sug-${Date.now()}`,
					placeId: targetPlace.id,
					placeSlug: targetPlace.slug,
					placeName: targetPlace.name,
					proposerId: state.currentUser.id,
					proposerName: state.currentUser.name,
					targetUserName: "Admin Kurasi Darasa",
					proposedChanges,
					previousValues,
					note: note?.trim() || undefined,
					status: "pending",
					createdAt: new Date().toISOString(),
				};

				setEditSuggestions((prev) => {
					const next = [suggestion, ...prev];
					savePersistedEditSuggestions(next);
					return next;
				});
				notify("Usulan edit dikirim ke Admin untuk disetujui.", "success");
				return { applied: false };
			},
			[
				adminUpdatePlace,
				isPlaceCreator,
				notify,
				refreshContributions,
				state.currentUser.id,
				state.currentUser.name,
				state.currentUser.role,
				state.places,
				upsertPlace,
			],
		);

	const reviewEditSuggestion: DarasaContextValue["reviewEditSuggestion"] =
		useCallback(
			async (suggestionId, decision, note) => {
				const targetSuggestion = editSuggestions.find(
					(item) => item.id === suggestionId,
				);
				if (!targetSuggestion) {
					throw new ApiClientError(
						404,
						"NOT_FOUND",
						"Usulan perubahan tidak ditemukan.",
					);
				}
				if (targetSuggestion.status !== "pending") {
					throw new ApiClientError(
						409,
						"CONFLICT",
						"Usulan perubahan sudah ditinjau sebelumnya.",
					);
				}

				const targetPlace = state.places.find(
					(p) => p.id === targetSuggestion.placeId,
				);
				if (state.currentUser.role !== "admin") {
					throw new ApiClientError(
						403,
						"FORBIDDEN",
						"Hanya admin yang dapat meninjau usulan edit ini.",
					);
				}

				if (decision === "approved") {
					const isClaimed = Boolean(
						targetPlace?.ownerId ||
							targetPlace?.verificationStatus === "owner_verified",
					);
					if (isClaimed && state.currentUser.role !== "admin") {
						throw new ApiClientError(
							409,
							"CONFLICT",
							"Tempat ini sudah diklaim pemilik sehingga usulan edit tidak dapat diterapkan.",
						);
					}

					const changes = targetSuggestion.proposedChanges;
					if (state.currentUser.role === "admin") {
						await adminUpdatePlace(targetSuggestion.placeId, {
							address: changes.address,
							openingHours: changes.openingHours,
							priceRange: changes.priceRange,
							phone: changes.phone,
							description: changes.description,
						});
					} else {
						await api.places.suggestUpdate(
							targetSuggestion.placeId,
							{
								address: changes.address,
								openingHours: changes.openingHours,
								priceRange: changes.priceRange,
								phone:
									changes.phone !== undefined
										? changes.phone || null
										: undefined,
								description: changes.description,
								note:
									targetSuggestion.note ||
									`Disetujui dari usulan ${targetSuggestion.proposerName}`,
							},
						);
					}
				}

				const reviewedAt = new Date().toISOString();
				const cleanNote = note?.trim() || undefined;
				setEditSuggestions((prev) => {
					const next = prev.map((item) =>
						item.id === suggestionId
							? {
									...item,
									status: decision,
									reviewNote: cleanNote,
									reviewedAt,
								}
							: item,
					);
					savePersistedEditSuggestions(next);
					return next;
				});

				notify(
					decision === "approved"
						? "Usulan edit disetujui dan diterapkan ke tempat."
						: "Usulan edit ditolak.",
					decision === "approved" ? "success" : "info",
				);
			},
			[
				adminUpdatePlace,
				editSuggestions,
				notify,
				state.currentUser.role,
				state.places,
			],
		);

	const replyToReview: DarasaContextValue["replyToReview"] = useCallback(
		async (reviewId, message) => {
			const res = await api.owner.reply(reviewId, { body: message.trim() });
			setState((prev) => ({
				...prev,
				places: prev.places.map((p) =>
					p.reviews.some((r) => r.id === reviewId)
						? {
								...p,
								reviews: p.reviews.map((r) =>
									r.id === reviewId
										? {
												...r,
												ownerReply: {
													id: res.data.id,
													authorName: res.data.authorName,
													message: res.data.body,
													createdAt: toIso(res.data.createdAt),
												},
											}
										: r,
								),
							}
						: p,
				),
			}));
			notify("Balasan ulasan berhasil disimpan.", "success");
		},
		[notify],
	);

	const setPlaceVerification: DarasaContextValue["setPlaceVerification"] =
		useCallback(
			async (placeId, status) => {
				const body =
					status === "owner_verified"
						? { ownerVerified: true, communityVerified: true }
						: status === "community_verified"
							? { communityVerified: true, ownerVerified: false }
							: { ownerVerified: false, communityVerified: false };
				await api.admin.setVerification(placeId, body);

				setState((prev) => ({
					...prev,
					places: prev.places.map((p) =>
						p.id === placeId
							? {
									...p,
									verificationStatus: status,
								}
							: p,
					),
				}));
				notify("Status verifikasi tempat diperbarui.", "success");
			},
			[notify],
		);

	const resolveAnomalyFlag: DarasaContextValue["resolveAnomalyFlag"] =
		useCallback(
			async (flagId, resolution) => {
				const apiStatus = resolution === "open" ? "cleared" : resolution;
				const res = await api.admin.resolveAnomaly(flagId, {
					status: apiStatus,
				});
				const mappedResolution: AnomalyFlag["resolution"] =
					res.data.status === "dismissed"
						? "cleared"
						: res.data.status === "confirmed"
							? "flagged_hold"
							: resolution;
				setState((prev) => ({
					...prev,
					anomalies: prev.anomalies.map((a) =>
						a.id === flagId ? { ...a, resolution: mappedResolution } : a,
					),
				}));
				notify("Status anomali diperbarui.", "success");
			},
			[notify],
		);
	const refreshData: DarasaContextValue["refreshData"] =
		useCallback(async () => {
			await hydrateFromApi();
			notify("Data disegarkan dari server.", "info");
		}, [hydrateFromApi, notify]);

	const isBookmarked = useCallback(
		(placeId: string) => state.bookmarkedPlaceIds.includes(placeId),
		[state.bookmarkedPlaceIds],
	);

	const toggleBookmark: DarasaContextValue["toggleBookmark"] = useCallback(
		async (placeId) => {
			if (state.currentUser.role === "visitor") {
				notify(
					"Silakan masuk terlebih dahulu untuk menyimpan tempat ke Bookmark.",
					"info",
				);
				return;
			}
			if (pendingBookmarkIdsRef.current.has(placeId)) return;
			pendingBookmarkIdsRef.current.add(placeId);

			const alreadySaved = state.bookmarkedPlaceIds.includes(placeId);
			setState((prev) => ({
				...prev,
				bookmarkedPlaceIds: toggleIdInList(prev.bookmarkedPlaceIds, placeId),
			}));

			try {
				if (alreadySaved) {
					await api.bookmarks.remove(placeId);
				} else {
					await api.bookmarks.add(placeId);
				}
				notify(
					alreadySaved
						? "Tempat dihapus dari Bookmark."
						: "Tempat disimpan ke Bookmark.",
					alreadySaved ? "info" : "success",
				);
			} catch (err) {
				setState((prev) => ({
					...prev,
					bookmarkedPlaceIds: alreadySaved
						? prev.bookmarkedPlaceIds.includes(placeId)
							? prev.bookmarkedPlaceIds
							: [placeId, ...prev.bookmarkedPlaceIds]
						: prev.bookmarkedPlaceIds.filter((id) => id !== placeId),
				}));
				notify(
					err instanceof ApiClientError
						? err.message
						: "Gagal memperbarui Bookmark.",
					"info",
				);
			} finally {
				pendingBookmarkIdsRef.current.delete(placeId);
			}
		},
		[state.bookmarkedPlaceIds, state.currentUser.role, notify],
	);

	const reviewByIdMap = useMemo(() => {
		const map = new Map<string, ReviewItem>();
		for (const place of state.places) {
			for (const review of place.reviews) {
				map.set(review.id, review);
			}
		}
		return map;
	}, [state.places]);

	const isReviewLiked = useCallback(
		(reviewId: string, fallbackLiked?: boolean) => {
			if (reviewId in state.reviewLikeCounts) {
				return state.likedReviewIds.includes(reviewId);
			}
			if (state.likedReviewIds.includes(reviewId)) return true;
			const review = reviewByIdMap.get(reviewId);
			if (review) return review.liked === true;
			return fallbackLiked === true;
		},
		[reviewByIdMap, state.likedReviewIds, state.reviewLikeCounts],
	);

	const getReviewLikeCount = useCallback(
		(reviewId: string, fallbackCount?: number) => {
			if (reviewId in state.reviewLikeCounts) {
				return state.reviewLikeCounts[reviewId];
			}
			const review = reviewByIdMap.get(reviewId);
			if (review && typeof review.likeCount === "number") {
				return review.likeCount;
			}
			return typeof fallbackCount === "number" ? fallbackCount : 0;
		},
		[reviewByIdMap, state.reviewLikeCounts],
	);

	const toggleReviewLike: DarasaContextValue["toggleReviewLike"] = useCallback(
		async (reviewId, fallback) => {
			if (state.currentUser.role === "visitor") {
				notify("Silakan masuk terlebih dahulu untuk menyukai ulasan.", "info");
				return;
			}
			if (pendingReviewLikeIdsRef.current.has(reviewId)) return;
			pendingReviewLikeIdsRef.current.add(reviewId);

			const wasLiked = isReviewLiked(reviewId, fallback?.liked);
			const prevCount = getReviewLikeCount(reviewId, fallback?.likeCount);
			const optimisticCount = Math.max(0, prevCount + (wasLiked ? -1 : 1));
			setState((prev) => ({
				...prev,
				likedReviewIds: wasLiked
					? prev.likedReviewIds.filter((id) => id !== reviewId)
					: prev.likedReviewIds.includes(reviewId)
						? prev.likedReviewIds
						: [reviewId, ...prev.likedReviewIds],
				reviewLikeCounts: {
					...prev.reviewLikeCounts,
					[reviewId]: optimisticCount,
				},
			}));

			try {
				const res = wasLiked
					? await api.reviews.unlike(reviewId)
					: await api.reviews.like(reviewId);
				const { liked, likeCount } = res.data;
				setState((prev) => ({
					...prev,
					likedReviewIds: liked
						? prev.likedReviewIds.includes(reviewId)
							? prev.likedReviewIds
							: [reviewId, ...prev.likedReviewIds]
						: prev.likedReviewIds.filter((id) => id !== reviewId),
					reviewLikeCounts: {
						...prev.reviewLikeCounts,
						[reviewId]: likeCount,
					},
				}));
			} catch (err) {
				setState((prev) => ({
					...prev,
					likedReviewIds: wasLiked
						? prev.likedReviewIds.includes(reviewId)
							? prev.likedReviewIds
							: [reviewId, ...prev.likedReviewIds]
						: prev.likedReviewIds.filter((id) => id !== reviewId),
					reviewLikeCounts: {
						...prev.reviewLikeCounts,
						[reviewId]: prevCount,
					},
				}));
				notify(
					err instanceof ApiClientError
						? err.message
						: "Gagal memperbarui suka ulasan.",
					"info",
				);
			} finally {
				pendingReviewLikeIdsRef.current.delete(reviewId);
			}
		},
		[getReviewLikeCount, isReviewLiked, notify, state.currentUser.role],
	);

	const refreshAdminSummary = useCallback(async () => {
		if (state.currentUser.role !== "admin") return;
		try {
			const res = await api.admin.summary();
			setState((prev) => ({ ...prev, adminSummary: res.data }));
		} catch {
			// Ignore background summary refresh errors.
		}
	}, [state.currentUser.role]);

	const value = useMemo<DarasaContextValue>(
		() => ({
			hydrated,
			currentUser: state.currentUser,
			accounts: state.accounts,
			places: state.places,
			claims: state.claims,
			anomalies: state.anomalies,
			adminSummary: state.adminSummary,
			bookmarkedPlaceIds: state.bookmarkedPlaceIds,
			contributions: state.contributions,
			editSuggestions,
			toast,
			exploreFilters,
			setExploreFilters,
			resetExploreFilters,
			isBookmarked,
			toggleBookmark,
			isReviewLiked,
			toggleReviewLike,
			getReviewLikeCount,
			notify,
			dismissToast,
			loginWithCredentials,
			loginWithGoogle,
			registerAccount,

			logout,
			submitPlace,
			recordPlaceView,
			submitReview,
			deleteReview,
			submitClaim,
			reviewClaim,
			updatePlaceProfile,
			addPlacePhoto,
			deletePlacePhoto,
			adminUpdatePlace,
			isPlaceCreator,
			suggestPlaceUpdate,
			reviewEditSuggestion,
			replyToReview,
			setPlaceVerification,
			resolveAnomalyFlag,
			upsertPlace,
			refreshAdminSummary,
			refreshData,
		}),
		[
			hydrated,
			state.currentUser,
			state.accounts,
			state.places,
			state.claims,
			state.anomalies,
			state.adminSummary,
			state.bookmarkedPlaceIds,
			state.contributions,
			editSuggestions,
			toast,
			exploreFilters,
			setExploreFilters,
			resetExploreFilters,
			isBookmarked,
			toggleBookmark,
			isReviewLiked,
			toggleReviewLike,
			getReviewLikeCount,
			notify,
			dismissToast,
			loginWithCredentials,
			loginWithGoogle,
			registerAccount,

			logout,
			submitPlace,
			recordPlaceView,
			submitReview,
			deleteReview,
			submitClaim,
			reviewClaim,
			updatePlaceProfile,
			addPlacePhoto,
			deletePlacePhoto,
			adminUpdatePlace,
			isPlaceCreator,
			suggestPlaceUpdate,
			reviewEditSuggestion,
			replyToReview,
			setPlaceVerification,
			resolveAnomalyFlag,
			upsertPlace,
			refreshAdminSummary,
			refreshData,
		],
	);

	return (
		<DarasaContext.Provider value={value}>{children}</DarasaContext.Provider>
	);
}

export function useDarasa() {
	const ctx = useContext(DarasaContext);
	if (!ctx) {
		throw new Error("useDarasa must be used inside DarasaProvider");
	}
	return ctx;
}
