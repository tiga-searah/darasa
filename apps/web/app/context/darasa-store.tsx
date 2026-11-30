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
import { normalizeBatangDistrict } from "~/data/batang-places";
import {
	type ApiAdminPlaceItem,
	type ApiAdminSummary,
	type ApiCategory,
	ApiClientError,
	type ApiOwnerPlaceItem,
	type ApiUser,
	api,
} from "~/lib/api-client";
import {
	formatOpeningHours,
	mapApiAdminPlace,
	mapApiAdminSuggestion,
	mapApiClaim,
	mapApiContribution,
	mapApiPlaceDetail,
	mapApiPlaceListItem,
	mapApiReview,
	mapApiUserToAccount,
	toIso,
} from "~/lib/api-mappers";
import { getErrorMessage } from "~/lib/error-messages";
import { uploadMedia } from "~/lib/media-upload";
import {
	calculateExploreScore,
	calculateHiddenGemScore,
	getAverageRating,
	isHiddenGemEligible,
} from "~/lib/scoring";
import type {
	BusinessClaim,
	CulinaryPlace,
	PlaceEditSuggestion,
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
	adminSummary: null,
	bookmarkedPlaceIds: [],
	likedReviewIds: [],
	reviewLikeCounts: {},
	contributions: [],
};

function applyUpdatedAccountState(
	prev: StoreState,
	updatedApiUser: ApiUser,
): StoreState {
	const updatedAccount = mapApiUserToAccount(
		updatedApiUser,
		prev.currentUser.claimedPlaceId,
	);
	return {
		...prev,
		currentUser: updatedAccount,
		accounts: prev.accounts.map((acc) =>
			acc.id === updatedAccount.id ? updatedAccount : acc,
		),
		places: prev.places.map((p) =>
			p.reviews.some((r) => r.userId === updatedAccount.id)
				? {
						...p,
						reviews: p.reviews.map((r) =>
							r.userId === updatedAccount.id
								? {
										...r,
										authorName: updatedAccount.name,
										authorAvatarUrl: updatedAccount.avatarUrl ?? null,
									}
								: r,
						),
					}
				: p,
		),
	};
}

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
		district: normalizeBatangDistrict(ownerPlace.district),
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
		status: ownerPlace.status,
	};

	return toPlaceWithMetricsFromBase(base, {
		ratingAvg: ownerPlace.ratingAvg,
		reviewCount: ownerPlace.reviewCount,
		exploreScore: ownerPlace.exploreScore,
		hiddenGemScore: ownerPlace.hiddenGemScore,
	});
}

function mergeAdminPlacesIntoMap(
	placesMap: Map<string, PlaceWithMetrics>,
	adminPlaces: ApiAdminPlaceItem[],
): void {
	for (const ap of adminPlaces) {
		const mapped = mapApiAdminPlace(ap);
		const existing = placesMap.get(ap.id);
		if (existing) {
			placesMap.set(ap.id, {
				...existing,
				name: mapped.name,
				category: mapped.category,
				district: mapped.district,
				address: mapped.address,
				lat: mapped.lat,
				lng: mapped.lng,
				openingHours: mapped.openingHours,
				priceRange: mapped.priceRange,
				phone: mapped.phone,
				description: mapped.description,
				status: mapped.status,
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
}

async function fetchAdminSnapshot() {
	return Promise.all([
		api.admin
			.places({ status: "all", limit: 50 })
			.then((r) => r.data)
			.catch(() => null),
		api.admin
			.claims({ status: "all", limit: 50 })
			.then((r) => r.data)
			.catch(() => null),
		api.admin
			.summary()
			.then((r) => r.data)
			.catch(() => null),
		api.admin
			.suggestions({ status: "all", limit: 50 })
			.then((r) => r.data)
			.catch(() => null),
	]);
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
	const adminRefreshSeqRef = useRef(0);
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
				isAdmin ? fetchAdminSnapshot() : Promise.resolve(null),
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
					placesMap.set(op.id, {
						...existing,
						ownerId: apiUser.id,
						status: op.status,
					});
				} else {
					placesMap.set(op.id, mapOwnerPlaceFallback(op, apiUser.id));
				}
			}

			let mappedClaims: BusinessClaim[] = myClaimsData.map((c) => ({
				...mapApiClaim(c),
				claimantUserId: apiUser.id,
				claimantEmail: apiUser.email,
			}));

			let adminSummary: ApiAdminSummary | null = null;
			if (adminData) {
				const [adminPlaces, adminClaims, summary, adminSuggestions] = adminData;
				adminSummary = summary;
				if (adminPlaces) {
					mergeAdminPlacesIntoMap(placesMap, adminPlaces);
				}
				if (adminClaims && adminClaims.length > 0) {
					mappedClaims = adminClaims.map(mapApiClaim);
				}
				if (adminSuggestions && hydrationSeqRef.current === seq) {
					setEditSuggestions(
						adminSuggestions.map((s) =>
							mapApiAdminSuggestion(s, placesMap.get(s.placeId)),
						),
					);
				}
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
			} else if (err instanceof Error && err.name !== "AbortError") {
				notify(getErrorMessage(err, "Gagal memuat data dari server."), "info");
			}
			return VISITOR_ACCOUNT;
		}
	}, [notify]);

	useEffect(() => {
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
						error: getErrorMessage(
							err,
							"Gagal masuk ke akun Darasa. Silakan coba lagi.",
						),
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
					error: getErrorMessage(
						err,
						"Gagal mendaftarkan akun. Silakan coba lagi.",
					),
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

	const updateAccountProfile: DarasaContextValue["updateAccountProfile"] =
		useCallback(
			async ({ name, email, avatarDataUrl }) => {
				if (state.currentUser.role === "visitor") {
					throw new ApiClientError(
						401,
						"UNAUTHENTICATED",
						"Silakan masuk terlebih dahulu untuk mengubah pengaturan akun.",
					);
				}

				const cleanName = name.trim();
				const cleanEmail = email.trim().toLowerCase();
				if (cleanName.length < 2 || cleanName.length > 80) {
					throw new ApiClientError(
						422,
						"VALIDATION_ERROR",
						"Nama lengkap harus antara 2 hingga 80 karakter.",
					);
				}
				if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
					throw new ApiClientError(
						422,
						"VALIDATION_ERROR",
						"Format alamat email tidak valid.",
					);
				}

				let avatarPayload: string | null | undefined;
				if (avatarDataUrl === null) {
					avatarPayload = null;
				} else if (avatarDataUrl?.startsWith("data:")) {
					try {
						const uploaded = await uploadMedia({
							dataUrl: avatarDataUrl,
							purpose: "place_photo",
						});
						avatarPayload = uploaded.url;
					} catch (err) {
						if (err instanceof ApiClientError) throw err;
						throw new ApiClientError(
							502,
							"MEDIA_UPLOAD_FAILED",
							"Gagal mengunggah foto profil ke server. Silakan coba lagi.",
						);
					}
				} else if (typeof avatarDataUrl === "string" && avatarDataUrl.trim()) {
					avatarPayload = avatarDataUrl.trim();
				}

				let updatedApiUser: ApiUser;
				try {
					const res = await api.auth.updateProfile({
						name: cleanName,
						email: cleanEmail,
						...(avatarPayload !== undefined
							? { avatarUrl: avatarPayload }
							: {}),
					});
					updatedApiUser = res.data;
				} catch (err) {
					if (err instanceof ApiClientError && err.status === 409) {
						throw new ApiClientError(
							409,
							err.code,
							"Alamat email sudah digunakan oleh akun lain.",
							err.fields,
						);
					}
					throw err;
				}

				setState((prev) => applyUpdatedAccountState(prev, updatedApiUser));

				notify("Profil akun berhasil diperbarui.", "success");
			},
			[notify, state.currentUser.role],
		);

	const updateAccountPassword: DarasaContextValue["updateAccountPassword"] =
		useCallback(
			async ({ currentPassword, newPassword }) => {
				if (state.currentUser.role === "visitor") {
					throw new ApiClientError(
						401,
						"UNAUTHENTICATED",
						"Silakan masuk terlebih dahulu.",
					);
				}
				if (state.currentUser.hasPassword !== false && !currentPassword) {
					throw new ApiClientError(
						422,
						"VALIDATION_ERROR",
						"Kata sandi saat ini wajib diisi.",
					);
				}
				if (newPassword.length < 6 || newPassword.length > 72) {
					throw new ApiClientError(
						422,
						"VALIDATION_ERROR",
						"Kata sandi baru minimal 6 karakter.",
					);
				}

				let updatedApiUser: ApiUser;
				try {
					const res = await api.auth.updateProfile({
						...(currentPassword ? { currentPassword } : {}),
						newPassword,
					});
					updatedApiUser = res.data;
				} catch (err) {
					if (err instanceof ApiClientError && err.status === 403) {
						throw new ApiClientError(
							403,
							err.code,
							"Kata sandi saat ini tidak sesuai.",
							err.fields,
						);
					}
					throw err;
				}

				setState((prev) => applyUpdatedAccountState(prev, updatedApiUser));

				notify("Kata sandi akun berhasil diperbarui.", "success");
			},
			[notify, state.currentUser.hasPassword, state.currentUser.role],
		);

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
			const trimmedBody = comment.trim();
			const res = await api.reviews.create(placeId, {
				rating,
				...(trimmedBody ? { body: trimmedBody } : {}),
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
			const targetPlace = state.places.find((p) =>
				p.reviews.some((r) => r.id === reviewId),
			);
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
			if (targetPlace) {
				try {
					const [detailRes, reviewsRes] = await Promise.all([
						api.places.detail(targetPlace.slug),
						api.places.reviews(targetPlace.id, { limit: 50 }).catch(() => null),
					]);
					const serverReviews = reviewsRes
						? reviewsRes.data.map(mapApiReview)
						: targetPlace.reviews.filter((r) => r.id !== reviewId);
					upsertPlace(mapApiPlaceDetail(detailRes.data, serverReviews));
				} catch {
					// Keep local optimistic update if detail refresh fails.
				}
			}
			notify("Ulasan berhasil dihapus.", "info");
		},
		[notify, state.places, upsertPlace],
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

				if (!targetPlace) {
					throw new ApiClientError(
						404,
						"NOT_FOUND",
						"Tempat kuliner tidak ditemukan.",
					);
				}

				const res = await api.places.suggestUpdate(placeId, {
					address: updates.address,
					openingHours: updates.openingHours,
					priceRange: updates.priceRange,
					phone: updates.phone ?? null,
					description: updates.description,
					note: note?.trim() || undefined,
				});

				const created = res.data;
				const mappedSuggestion = mapApiAdminSuggestion(
					{
						...created,
						place: {
							id: targetPlace.id,
							slug: targetPlace.slug,
							name: targetPlace.name,
						},
						user: {
							id: state.currentUser.id,
							name: state.currentUser.name,
							email: state.currentUser.email,
						},
					},
					targetPlace,
				);
				setEditSuggestions((prev) => [mappedSuggestion, ...prev]);
				notify("Usulan edit dikirim ke Admin untuk disetujui.", "success");
				return { applied: false };
			},
			[
				adminUpdatePlace,
				notify,
				state.currentUser.email,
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
				if (state.currentUser.role !== "admin") {
					throw new ApiClientError(
						403,
						"FORBIDDEN",
						"Hanya admin yang dapat meninjau usulan edit ini.",
					);
				}

				const cleanNote = note?.trim() || undefined;
				const res =
					decision === "approved"
						? await api.admin.approveSuggestion(suggestionId, cleanNote)
						: await api.admin.rejectSuggestion(suggestionId, cleanNote);

				if (decision === "approved") {
					const targetPlace = state.places.find(
						(p) => p.id === targetSuggestion.placeId,
					);
					if (targetPlace?.slug) {
						try {
							const detailRes = await api.places.detail(targetPlace.slug);
							upsertPlace(
								mapApiPlaceDetail(detailRes.data, targetPlace.reviews),
							);
						} catch {
							const changes = targetSuggestion.proposedChanges;
							setState((prev) => ({
								...prev,
								places: prev.places.map((p) =>
									p.id === targetSuggestion.placeId
										? {
												...p,
												...(changes.address !== undefined
													? { address: changes.address }
													: {}),
												...(changes.openingHours !== undefined
													? { openingHours: changes.openingHours }
													: {}),
												...(changes.priceRange !== undefined
													? { priceRange: changes.priceRange }
													: {}),
												...(changes.phone !== undefined
													? { phone: changes.phone }
													: {}),
												...(changes.description !== undefined
													? { description: changes.description }
													: {}),
											}
										: p,
								),
							}));
						}
					}
				}

				const updated = res.data;
				setEditSuggestions((prev) =>
					prev.map((item) =>
						item.id === suggestionId
							? {
									...item,
									status: updated.status,
									reviewNote: updated.decisionNote ?? undefined,
									reviewedAt: updated.reviewedAt
										? toIso(updated.reviewedAt)
										: new Date().toISOString(),
								}
							: item,
					),
				);

				notify(
					decision === "approved"
						? "Usulan edit disetujui dan diterapkan ke tempat."
						: "Usulan edit ditolak.",
					decision === "approved" ? "success" : "info",
				);
			},
			[
				editSuggestions,
				notify,
				state.currentUser.role,
				state.places,
				upsertPlace,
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
				notify(getErrorMessage(err, "Gagal memperbarui Bookmark."), "info");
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
				notify(getErrorMessage(err, "Gagal memperbarui suka ulasan."), "info");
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

	const refreshAdminData = useCallback(async () => {
		if (state.currentUser.role !== "admin") return;
		const seq = ++adminRefreshSeqRef.current;
		try {
			const [adminPlaces, adminClaims, summary, adminSuggestions] =
				await fetchAdminSnapshot();
			if (adminRefreshSeqRef.current !== seq) return;

			let mergedPlacesSnapshot: Map<string, PlaceWithMetrics> | null = null;
			setState((prev) => {
				const placesMap = new Map(prev.places.map((p) => [p.id, p] as const));
				if (adminPlaces) {
					mergeAdminPlacesIntoMap(placesMap, adminPlaces);
				}
				mergedPlacesSnapshot = placesMap;
				return {
					...prev,
					places: Array.from(placesMap.values()),
					claims: adminClaims ? adminClaims.map(mapApiClaim) : prev.claims,
					adminSummary: summary ?? prev.adminSummary,
				};
			});

			if (adminSuggestions) {
				const lookupMap =
					mergedPlacesSnapshot ?? new Map<string, PlaceWithMetrics>();
				setEditSuggestions(
					adminSuggestions.map((s) =>
						mapApiAdminSuggestion(s, lookupMap.get(s.placeId)),
					),
				);
			}
		} catch {
			// Ignore background admin refresh errors.
		}
	}, [state.currentUser.role]);

	const adminUpdateUser: DarasaContextValue["adminUpdateUser"] = useCallback(
		async (userId, updates) => {
			if (state.currentUser.role !== "admin") {
				throw new ApiClientError(
					403,
					"FORBIDDEN",
					"Hanya administrator yang dapat mengubah data pengguna.",
				);
			}

			const res = await api.admin.updateUser(userId, updates);
			const updated = res.data;

			setState((prev) => ({
				...prev,
				currentUser:
					prev.currentUser.id === updated.id
						? {
								...prev.currentUser,
								name: updated.name,
								email: updated.email,
								role: updated.role,
								avatarUrl: updated.avatarUrl,
								hasPassword: updated.hasPassword,
							}
						: prev.currentUser,
				accounts: prev.accounts.map((acc) =>
					acc.id === updated.id
						? {
								...acc,
								name: updated.name,
								email: updated.email,
								role: updated.role,
								avatarUrl: updated.avatarUrl,
								hasPassword: updated.hasPassword,
							}
						: acc,
				),
			}));

			notify("Data pengguna berhasil diperbarui.", "success");
			return updated;
		},
		[notify, state.currentUser.role],
	);

	const value = useMemo<DarasaContextValue>(
		() => ({
			hydrated,
			currentUser: state.currentUser,
			accounts: state.accounts,
			places: state.places,
			claims: state.claims,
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
			updateAccountProfile,
			updateAccountPassword,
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
			upsertPlace,
			adminUpdateUser,
			refreshAdminSummary,
			refreshAdminData,
			refreshData,
		}),
		[
			hydrated,
			state.currentUser,
			state.accounts,
			state.places,
			state.claims,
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
			updateAccountProfile,
			updateAccountPassword,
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
			upsertPlace,
			adminUpdateUser,
			refreshAdminSummary,
			refreshAdminData,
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
