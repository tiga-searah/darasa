import type { ApiAdminSummary, ApiAdminUserItem } from "~/lib/api-client";
import type { calculateExploreScore } from "~/lib/scoring";
import type {
	BatangDistrict,
	BusinessClaim,
	CulinaryPlace,
	PlaceCategory,
	PlaceEditSuggestion,
	ReviewItem,
	UserAccount,
	VerificationStatus,
} from "~/lib/types";

export type ExploreSortOption =
	| "explore"
	| "rating"
	| "reviews"
	| "views"
	| "newest"
	| "az"
	| "za";
export type ExploreViewMode = "grid" | "list";
export type ExploreMinRating =
	| "all"
	| "2.0"
	| "2.5"
	| "3.0"
	| "3.5"
	| "4.0"
	| "4.5";
export type ExplorePriceTier =
	| "all"
	| "under_25k"
	| "25k_50k"
	| "50k_100k"
	| "over_100k";

export interface ExploreFilters {
	keyword: string;
	category: PlaceCategory | "all";
	district: BatangDistrict | "all";
	verification: VerificationStatus | "all";
	minRating: ExploreMinRating;
	priceTier: ExplorePriceTier;
	onlyHiddenGem: boolean;
	onlyBookmarked: boolean;
	sortBy: ExploreSortOption;
	viewMode: ExploreViewMode;
}

export const DEFAULT_EXPLORE_FILTERS: ExploreFilters = {
	keyword: "",
	category: "all",
	district: "all",
	verification: "all",
	minRating: "all",
	priceTier: "all",
	onlyHiddenGem: false,
	onlyBookmarked: false,
	sortBy: "explore",
	viewMode: "grid",
};

export interface ContributionActivity {
	id: string;
	userId: string;
	type: "place" | "review" | "photo" | "edit";
	placeId: string;
	placeName: string;
	summary: string;
	createdAt: string;
}

export interface PersistedState {
	places: CulinaryPlace[];
	reviews: ReviewItem[];
	claims: BusinessClaim[];
	accounts: UserAccount[];
	currentUserId: string;
	bookmarkedPlaceIds: string[];
	likedReviewIds: string[];
	contributions: ContributionActivity[];
}

export interface PlaceWithMetrics extends CulinaryPlace {
	reviews: ReviewItem[];
	averageRating: number;
	reviewCount: number;
	exploreScore: number;
	exploreBreakdown: ReturnType<typeof calculateExploreScore>;
	hiddenGemEligible: boolean;
	hiddenGemScore: number;
}

export interface ToastNotification {
	id: number;
	message: string;
	tone: "success" | "info";
}

export interface DarasaContextValue {
	hydrated: boolean;
	currentUser: UserAccount;
	accounts: UserAccount[];
	places: PlaceWithMetrics[];
	claims: BusinessClaim[];
	adminSummary: ApiAdminSummary | null;
	bookmarkedPlaceIds: string[];
	contributions: ContributionActivity[];
	editSuggestions: PlaceEditSuggestion[];
	toast: ToastNotification | null;
	exploreFilters: ExploreFilters;
	setExploreFilters: (
		updater:
			| Partial<ExploreFilters>
			| ((prev: ExploreFilters) => ExploreFilters),
	) => void;
	resetExploreFilters: () => void;
	isBookmarked: (placeId: string) => boolean;
	toggleBookmark: (placeId: string) => Promise<void>;
	isReviewLiked: (reviewId: string, fallbackLiked?: boolean) => boolean;
	toggleReviewLike: (
		reviewId: string,
		fallback?: { liked?: boolean; likeCount?: number },
	) => Promise<void>;
	getReviewLikeCount: (reviewId: string, fallbackCount?: number) => number;
	notify: (message: string, tone?: "success" | "info") => void;
	dismissToast: () => void;
	loginWithCredentials: (
		email: string,
		password: string,
	) => Promise<{ ok: true; user: UserAccount } | { ok: false; error: string }>;
	loginWithGoogle: (input: {
		name: string;
		email: string;
		accountId?: string;
	}) => Promise<UserAccount>;
	registerAccount: (
		name: string,
		email: string,
		password: string,
	) => Promise<{ ok: true; user: UserAccount } | { ok: false; error: string }>;

	logout: () => Promise<void>;
	updateAccountProfile: (input: {
		name: string;
		email: string;
		avatarDataUrl?: string | null;
	}) => Promise<void>;
	updateAccountPassword: (input: {
		currentPassword?: string;
		newPassword: string;
	}) => Promise<void>;
	submitPlace: (
		input: Omit<
			CulinaryPlace,
			| "id"
			| "slug"
			| "views"
			| "verificationStatus"
			| "submittedByUserId"
			| "submittedByName"
			| "createdAt"
		>,
	) => Promise<CulinaryPlace>;
	recordPlaceView: (placeId: string) => Promise<void>;
	submitReview: (input: {
		placeId: string;
		rating: number;
		comment: string;
		photoDataUrl?: string;
	}) => Promise<ReviewItem>;
	deleteReview: (reviewId: string) => Promise<void>;
	submitClaim: (input: {
		placeId: string;
		businessRole: string;
		whatsappNumber: string;
		evidenceSummary: string;
		evidenceFileName: string;
		evidenceFileUrl?: string;
	}) => Promise<BusinessClaim>;
	reviewClaim: (
		claimId: string,
		decision: "approved" | "rejected",
		adminNote?: string,
	) => Promise<void>;
	updatePlaceProfile: (
		placeId: string,
		updates: Partial<
			Pick<
				CulinaryPlace,
				| "name"
				| "address"
				| "openingHours"
				| "priceRange"
				| "phone"
				| "description"
				| "category"
				| "district"
			>
		>,
	) => Promise<void>;
	addPlacePhoto: (placeId: string, photoUrl: string) => Promise<void>;
	deletePlacePhoto: (placeId: string, photoId: string) => Promise<void>;
	adminUpdatePlace: (
		placeId: string,
		updates: Partial<
			Pick<
				CulinaryPlace,
				| "name"
				| "category"
				| "district"
				| "address"
				| "lat"
				| "lng"
				| "openingHours"
				| "priceRange"
				| "phone"
				| "description"
			>
		> & { status?: "published" | "archived" },
	) => Promise<void>;
	isPlaceCreator: (place: CulinaryPlace) => boolean;
	suggestPlaceUpdate: (
		placeId: string,
		updates: Partial<
			Pick<
				CulinaryPlace,
				"address" | "openingHours" | "priceRange" | "phone" | "description"
			>
		>,
		note?: string,
	) => Promise<{ applied: boolean }>;
	reviewEditSuggestion: (
		suggestionId: string,
		decision: "approved" | "rejected",
		note?: string,
	) => Promise<void>;
	replyToReview: (reviewId: string, message: string) => Promise<void>;
	setPlaceVerification: (
		placeId: string,
		status: VerificationStatus,
	) => Promise<void>;
	upsertPlace: (place: PlaceWithMetrics) => void;
	adminUpdateUser: (
		userId: string,
		updates: {
			name?: string;
			email?: string;
			password?: string;
			role?: "user" | "owner" | "admin";
			avatarUrl?: string | null;
		},
	) => Promise<ApiAdminUserItem>;
	refreshAdminSummary: () => Promise<void>;
	refreshAdminData: () => Promise<void>;
	refreshData: () => Promise<void>;
}
