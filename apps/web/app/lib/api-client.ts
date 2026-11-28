export class ApiClientError extends Error {
	status: number;
	code: string;
	fields?: Record<string, string>;

	constructor(
		status: number,
		code: string,
		message: string,
		fields?: Record<string, string>,
	) {
		super(message);
		this.name = "ApiClientError";
		this.status = status;
		this.code = code;
		this.fields = fields;
	}
}

export async function apiFetch<T>(
	path: string,
	init?: RequestInit,
): Promise<T> {
	const base = `${import.meta.env?.VITE_API_URL ?? ""}/api`;
	const headers = new Headers(init?.headers);
	if (typeof init?.body === "string" && !headers.has("Content-Type")) {
		headers.set("Content-Type", "application/json");
	}

	const res = await fetch(`${base}${path}`, {
		...init,
		credentials: "include",
		headers,
	});

	if (res.status === 204) {
		return undefined as T;
	}

	if (!res.ok) {
		let code = "HTTP_ERROR";
		let message = res.statusText || `Request failed (${res.status})`;
		let fields: Record<string, string> | undefined;

		try {
			const payload = (await res.json()) as {
				error?: {
					code?: string;
					message?: string;
					fields?: Record<string, string>;
				};
			};
			if (payload?.error) {
				if (payload.error.code) code = payload.error.code;
				if (payload.error.message) message = payload.error.message;
				if (payload.error.fields) fields = payload.error.fields;
			}
		} catch {
			// Non-JSON error body; keep fallback status/message.
		}

		throw new ApiClientError(res.status, code, message, fields);
	}

	return (await res.json()) as T;
}

function toQueryString(
	query?: Record<string, string | number | boolean | undefined>,
): string {
	if (!query) return "";
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(query)) {
		if (value !== undefined) {
			params.set(key, String(value));
		}
	}
	const qs = params.toString();
	return qs ? `?${qs}` : "";
}

export interface PaginationMeta {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
}

export interface ApiUser {
	id: string;
	name: string;
	email: string;
	role: "user" | "owner" | "admin";
	avatarUrl: string | null;
	xpTotal: number;
	hasPassword: boolean;
	linkedProviders: string[];
	createdAt: string;
	session?: { expiresAt: string };
}

export interface ApiCategory {
	id: string;
	name: string;
	slug: string;
	icon: string | null;
	sortOrder: number;
}

export interface ApiPlaceListItem {
	id: string;
	slug: string;
	name: string;
	description: string | null;
	category: { id: string; name: string; slug: string; icon: string | null };
	address: string | null;
	district: string | null;
	priceRange: string | null;
	latitude: number;
	openingHours: unknown;
	longitude: number;
	coverUrl: string | null;
	status: string;
	communityVerified: boolean;
	ownerVerified: boolean;
	ratingAvg: number;
	reviewCount: number;
	exploreScore: number;
	hiddenGemScore: number;
	views: number;
	bookmarked: boolean;
	distanceKm: number | null;
	lastReviewAt: string | null;
}

export interface ApiPlacePhoto {
	id: string;
	mediaId: string;
	url: string;
	sortOrder: number;
}

export interface ApiPlaceDetail {
	id: string;
	slug: string;
	name: string;
	category: { id: string; name: string; slug: string; icon: string | null };
	description: string | null;
	address: string | null;
	district: string | null;
	priceRange: string | null;
	latitude: number;
	longitude: number;
	phone: string | null;
	openingHours: unknown;
	coverMediaId: string | null;
	coverUrl: string | null;
	legalityDocumentMediaId: string | null;
	legalityDocumentUrl: string | null;
	photos: ApiPlacePhoto[];
	status: string;
	communityVerified: boolean;
	ownerVerified: boolean;
	ratingAvg: number;
	reviewCount: number;
	ratingHistogram: {
		"1": number;
		"2": number;
		"3": number;
		"4": number;
		"5": number;
	};
	exploreScore: number;
	hiddenGemScore: number;
	views: number;
	bookmarked: boolean;
	createdByName: string | null;
	ownerId: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface ApiActivityItem {
	id: string;
	kind: "review" | "place";
	placeId: string;
	placeSlug: string;
	placeName: string;
	district: string | null;
	coverUrl: string | null;
	description: string | null;
	authorName: string | null;
	rating: number | null;
	comment: string | null;
	createdAt: string;
}

export interface ApiReviewItem {
	id: string;
	placeId: string;
	rating: number;
	body: string | null;
	createdAt: string;
	updatedAt: string;
	user: { id: string; name: string; avatarUrl: string | null };
	photos: { id: string; url: string }[];
	ownerReply: {
		id: string;
		authorName: string;
		body: string;
		createdAt: string;
		updatedAt: string;
	} | null;
	mine: boolean;
	likeCount: number;
	liked: boolean;
}

export type PlaceListQuery = {
	q?: string;
	category?: string;
	district?: string;
	minRating?: number;
	priceTier?: "under_25k" | "25k_50k" | "50k_100k" | "over_100k";
	onlyHiddenGem?: boolean;
	onlyBookmarked?: boolean;
	sort?:
		| "explore"
		| "newest"
		| "rating"
		| "nearby"
		| "reviews"
		| "views"
		| "az"
		| "za";
	lat?: number;
	lng?: number;
	radiusKm?: number;
	verified?:
		| "community"
		| "owner"
		| "any"
		| "unverified"
		| "community_verified"
		| "owner_verified";
	page?: number;
	limit?: number;
};

export type HiddenGemsQuery = {
	q?: string;
	category?: string;
	district?: string;
	verified?: PlaceListQuery["verified"];
	page?: number;
	limit?: number;
};

export type OpeningHoursInput =
	| {
			mon?: { open: string; close: string } | null;
			tue?: { open: string; close: string } | null;
			wed?: { open: string; close: string } | null;
			thu?: { open: string; close: string } | null;
			fri?: { open: string; close: string } | null;
			sat?: { open: string; close: string } | null;
			sun?: { open: string; close: string } | null;
	  }
	| string;

export type CreatePlaceBody = {
	name: string;
	categoryId: string;
	latitude: number;
	longitude: number;
	address?: string;
	district?: string;
	description?: string;
	phone?: string;
	priceRange?: string;
	openingHours?: OpeningHoursInput;
	photoMediaIds?: string[];
	legalityDocumentMediaId?: string;
};

export type SuggestPlaceUpdateBody = {
	address?: string | null;
	openingHours?: OpeningHoursInput | null;
	priceRange?: string | null;
	phone?: string | null;
	description?: string | null;
	note?: string;
};

export type ClaimEvidence = {
	note: string;
	documentMediaIds: string[];
	contactPhone: string;
	businessRole?: string;
};

export interface ApiClaimItem {
	id: string;
	placeId: string;
	claimantId: string;
	status: "pending" | "approved" | "rejected";
	evidence: ClaimEvidence;
	reviewedById: string | null;
	reviewedAt: string | null;
	decisionNote: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface ApiMyClaimItem {
	id: string;
	placeId: string;
	placeName: string;
	claimantName: string;
	status: "pending" | "approved" | "rejected";
	evidence: ClaimEvidence;
	decisionNote: string | null;
	reviewedAt: string | null;
	createdAt: string;
	place: {
		id: string;
		slug: string;
		name: string;
		coverUrl: string | null;
	} | null;
}

export interface ApiAdminClaimItem extends ApiClaimItem {
	documentUrls: string[];
	claimant: { id: string; name: string; email: string } | null;
	place: { id: string; slug: string; name: string } | null;
}

export interface ApiOwnerPlaceItem {
	id: string;
	slug: string;
	name: string;
	categoryId: string;
	categoryName: string;
	address: string | null;
	phone: string | null;
	status: "pending" | "published" | "rejected" | "archived";
	ownerVerified: boolean;
	coverUrl: string | null;
	district: string | null;
	priceRange: string | null;
	views: number;
	exploreScore: number;
	hiddenGemScore: number;
	description: string | null;
	openingHours: unknown;
	ratingAvg: number;
	reviewCount: number;
	pendingClaims: number;
	createdAt: string;
	updatedAt: string;
}

export interface ApiAdminPlaceItem {
	id: string;
	slug: string;
	name: string;
	categoryId: string;
	description: string | null;
	address: string | null;
	district: string | null;
	priceRange: string | null;
	views: number;
	latitude: number;
	longitude: number;
	phone: string | null;
	openingHours: unknown;
	coverMediaId: string | null;
	legalityDocumentMediaId: string | null;
	legalityDocumentUrl: string | null;
	status: "pending" | "published" | "rejected" | "archived";
	createdById: string | null;
	communityVerified: boolean;
	ownerVerified: boolean;
	ratingAvg: number;
	reviewCount: number;
	lastReviewAt: string | null;
	exploreScore: number;
	hiddenGemScore: number;
	createdAt: string;
	updatedAt: string;
	category: { id: string; name: string; slug: string };
	createdBy: { id: string; name: string; email: string } | null;
}

export interface ApiAdminAnomalyItem {
	id: string;
	kind: "rating_outlier" | "review_burst";
	status: "open" | "dismissed" | "confirmed";
	metrics: Record<string, unknown>;
	reason: string;
	resolutionNote: string | null;
	resolvedAt: string | null;
	createdAt: string;
	place: { id: string; slug: string; name: string };
	review: {
		id: string;
		rating: number;
		status: "published" | "hidden" | "removed";
		body: string | null;
	} | null;
	user: { id: string; name: string; email: string } | null;
}
export interface ApiAdminPlaceVerification {
	id: string;
	slug: string;
	name: string;
	categoryId: string;
	description: string | null;
	address: string | null;
	latitude: number;
	longitude: number;
	phone: string | null;
	openingHours: unknown;
	coverMediaId: string | null;
	legalityDocumentMediaId: string | null;
	status: "pending" | "published" | "rejected" | "archived";
	createdById: string | null;
	communityVerified: boolean;
	ownerVerified: boolean;
	ratingAvg: number;
	reviewCount: number;
	lastReviewAt: string | null;
	exploreScore: number;
	hiddenGemScore: number;
	createdAt: string;
	updatedAt: string;
}

export interface ApiAdminAnomalyResolved {
	id: string;
	placeId: string;
	reviewId: string | null;
	userId: string | null;
	kind: "rating_outlier" | "review_burst";
	status: "open" | "dismissed" | "confirmed";
	metrics: Record<string, unknown>;
	reason: string;
	resolvedById: string | null;
	resolvedAt: string | null;
	resolutionNote: string | null;
	createdAt: string;
}

export interface ApiContributionsData {
	xpTotal: number;
	level: {
		level: number;
		title: string;
		xp: number;
		currentLevelMinXp: number;
		nextLevelXp: number | null;
		nextLevelTitle: string | null;
		progressPercent: number;
		xpToNext: number;
	};
	counts: {
		places: number;
		reviews: number;
		photos: number;
		edits: number;
	};
	timeline: {
		id: string;
		action: "add_place" | "write_review" | "add_photo" | "update_info";
		xpDelta: number;
		summary: string;
		placeId: string | null;
		placeSlug: string | null;
		placeName: string | null;
		createdAt: string;
	}[];
}

export const api = {
	auth: {
		me: () => apiFetch<{ data: ApiUser }>("/auth/me"),
		login: (body: { email: string; password: string }) =>
			apiFetch<{ data: ApiUser }>("/auth/login", {
				method: "POST",
				body: JSON.stringify(body),
			}),
		register: (body: { name: string; email: string; password: string }) =>
			apiFetch<{ data: ApiUser }>("/auth/register", {
				method: "POST",
				body: JSON.stringify(body),
			}),
		logout: () => apiFetch<void>("/auth/logout", { method: "POST" }),
	},

	categories: {
		list: () => apiFetch<{ data: ApiCategory[] }>("/categories"),
	},

	places: {
		list: (query?: PlaceListQuery) =>
			apiFetch<{ data: ApiPlaceListItem[]; meta: PaginationMeta }>(
				`/places${toQueryString(query)}`,
			),
		hiddenGems: (query?: HiddenGemsQuery) =>
			apiFetch<{ data: ApiPlaceListItem[]; meta: PaginationMeta }>(
				`/places/hidden-gems${toQueryString(query)}`,
			),
		detail: (slug: string) =>
			apiFetch<{ data: ApiPlaceDetail }>(`/places/${encodeURIComponent(slug)}`),
		reviews: (
			placeId: string,
			query?: {
				page?: number;
				limit?: number;
				sort?: "recent" | "highest" | "lowest";
				withPhotos?: boolean;
			},
		) =>
			apiFetch<{ data: ApiReviewItem[]; meta: PaginationMeta }>(
				`/places/${placeId}/reviews${toQueryString(query)}`,
			),
		recordView: (placeId: string) =>
			apiFetch<void>(`/places/${placeId}/view`, { method: "POST" }),
		create: (body: CreatePlaceBody) =>
			apiFetch<{ data: ApiPlaceDetail }>("/places", {
				method: "POST",
				body: JSON.stringify(body),
			}),
		addPhotos: (placeId: string, photoMediaIds: string[]) =>
			apiFetch<{ data: ApiPlacePhoto[] }>(`/places/${placeId}/photos`, {
				method: "POST",
				body: JSON.stringify({ photoMediaIds }),
			}),
		suggestUpdate: (placeId: string, body: SuggestPlaceUpdateBody) =>
			apiFetch<{ data: ApiPlaceDetail }>(`/places/${placeId}/suggestions`, {
				method: "POST",
				body: JSON.stringify(body),
			}),
		activity: (limit?: number) =>
			apiFetch<{ data: ApiActivityItem[] }>(
				`/activity${toQueryString({ limit })}`,
			),
	},

	bookmarks: {
		list: (query?: { q?: string; page?: number; limit?: number }) =>
			apiFetch<{ data: ApiPlaceListItem[]; meta: PaginationMeta }>(
				`/bookmarks${toQueryString(query)}`,
			),
		add: (placeId: string) =>
			apiFetch<{ data: { bookmarked: boolean } }>(
				`/places/${placeId}/bookmark`,
				{ method: "POST" },
			),
		remove: (placeId: string) =>
			apiFetch<{ data: { bookmarked: boolean } }>(
				`/places/${placeId}/bookmark`,
				{ method: "DELETE" },
			),
	},

	reviews: {
		create: (placeId: string, body: { rating: number; body?: string }) =>
			apiFetch<{ data: ApiReviewItem }>(`/places/${placeId}/reviews`, {
				method: "POST",
				body: JSON.stringify(body),
			}),
		delete: (reviewId: string) =>
			apiFetch<void>(`/reviews/${reviewId}`, { method: "DELETE" }),
		like: (reviewId: string) =>
			apiFetch<{ data: { liked: boolean; likeCount: number } }>(
				`/reviews/${reviewId}/like`,
				{ method: "POST" },
			),
		unlike: (reviewId: string) =>
			apiFetch<{ data: { liked: boolean; likeCount: number } }>(
				`/reviews/${reviewId}/like`,
				{ method: "DELETE" },
			),
	},

	claims: {
		submit: (placeId: string, evidence: ClaimEvidence) =>
			apiFetch<{ data: ApiClaimItem }>(`/places/${placeId}/claims`, {
				method: "POST",
				body: JSON.stringify({ evidence }),
			}),
		mine: () => apiFetch<{ data: ApiMyClaimItem[] }>("/claims/mine"),
	},

	owner: {
		places: () => apiFetch<{ data: ApiOwnerPlaceItem[] }>("/owner/places"),
		updatePlace: (
			placeId: string,
			body: {
				name?: string;
				address?: string | null;
				description?: string | null;
				phone?: string | null;
				priceRange?: string | null;
				openingHours?: OpeningHoursInput | null;
				coverMediaId?: string | null;
			},
		) =>
			apiFetch<{ data: ApiPlaceDetail }>(`/owner/places/${placeId}`, {
				method: "PATCH",
				body: JSON.stringify(body),
			}),
		reviews: (
			placeId: string,
			query?: { page?: number; limit?: number; unanswered?: boolean },
		) =>
			apiFetch<{ data: ApiReviewItem[]; meta: PaginationMeta }>(
				`/owner/places/${placeId}/reviews${toQueryString(query)}`,
			),
		reply: (reviewId: string, body: { body: string }) =>
			apiFetch<{
				data: {
					id: string;
					authorName: string;
					body: string;
					createdAt: string;
					updatedAt: string;
				};
			}>(`/owner/reviews/${reviewId}/reply`, {
				method: "PUT",
				body: JSON.stringify(body),
			}),
	},

	admin: {
		places: (query?: {
			status?: "all" | "pending" | "published" | "rejected" | "archived";
			q?: string;
			district?: string;
			verified?: "none" | "community" | "owner" | "both";
			page?: number;
			limit?: number;
		}) =>
			apiFetch<{ data: ApiAdminPlaceItem[]; meta: PaginationMeta }>(
				`/admin/places${toQueryString(query)}`,
			),
		claims: (query?: {
			status?: "all" | "pending" | "approved" | "rejected";
			q?: string;
			page?: number;
			limit?: number;
		}) =>
			apiFetch<{ data: ApiAdminClaimItem[]; meta: PaginationMeta }>(
				`/admin/claims${toQueryString(query)}`,
			),
		anomalies: (query?: {
			status?: "all" | "open" | "dismissed" | "confirmed";
			q?: string;
			kind?: "rating_outlier" | "review_burst";
			placeId?: string;
			page?: number;
			limit?: number;
		}) =>
			apiFetch<{ data: ApiAdminAnomalyItem[]; meta: PaginationMeta }>(
				`/admin/anomalies${toQueryString(query)}`,
			),
		approveClaim: (claimId: string, note?: string) =>
			apiFetch<{ data: ApiClaimItem }>(`/admin/claims/${claimId}/approve`, {
				method: "POST",
				body: JSON.stringify(note !== undefined ? { note } : {}),
			}),
		rejectClaim: (claimId: string, note?: string) =>
			apiFetch<{ data: ApiClaimItem }>(`/admin/claims/${claimId}/reject`, {
				method: "POST",
				body: JSON.stringify(note !== undefined ? { note } : {}),
			}),
		setVerification: (
			placeId: string,
			body: { communityVerified?: boolean; ownerVerified?: boolean },
		) =>
			apiFetch<{ data: ApiAdminPlaceVerification }>(
				`/admin/places/${placeId}/verification`,
				{
					method: "PATCH",
					body: JSON.stringify(body),
				},
			),
		updatePlace: (
			placeId: string,
			body: {
				name?: string;
				categoryId?: string;
				latitude?: number;
				longitude?: number;
				address?: string | null;
				district?: string | null;
				description?: string | null;
				phone?: string | null;
				priceRange?: string | null;
				openingHours?: OpeningHoursInput | null;
				coverMediaId?: string | null;
				status?: "pending" | "published" | "rejected" | "archived";
			},
		) =>
			apiFetch<{ data: ApiPlaceDetail }>(`/places/${placeId}`, {
				method: "PATCH",
				body: JSON.stringify(body),
			}),
		resolveAnomaly: (
			flagId: string,
			body: {
				status: "dismissed" | "confirmed" | "cleared" | "flagged_hold";
				note?: string;
			},
		) =>
			apiFetch<{ data: ApiAdminAnomalyResolved }>(
				`/admin/anomalies/${flagId}/resolve`,
				{
					method: "POST",
					body: JSON.stringify(body),
				},
			),
	},

	contributions: {
		mine: () => apiFetch<{ data: ApiContributionsData }>("/me/contributions"),
	},

	media: {
		requestUpload: (body: {
			purpose: "place_photo" | "review_photo" | "claim_document";
			mime: string;
			sizeBytes: number;
		}) =>
			apiFetch<{
				data: {
					id: string;
					uploadUrl: string;
					method: "PUT";
					headers: Record<string, string>;
					expiresIn: number;
				};
			}>("/media/uploads", {
				method: "POST",
				body: JSON.stringify(body),
			}),
		commit: (mediaId: string) =>
			apiFetch<{
				data: { id: string; url: string; mime: string; sizeBytes: number };
			}>(`/media/${mediaId}/commit`, { method: "POST" }),
	},
};
