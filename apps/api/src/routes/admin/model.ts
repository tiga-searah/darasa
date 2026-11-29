import { t } from "elysia";

export const AdminPlacesQuery = t.Object({
	status: t.Optional(
		t.Union([
			t.Literal("all"),
			t.Literal("published"),
			t.Literal("archived"),
		]),
	),
	q: t.Optional(t.String({ maxLength: 80 })),
	district: t.Optional(t.String({ maxLength: 80 })),
	verified: t.Optional(
		t.Union([
			t.Literal("none"),
			t.Literal("community"),
			t.Literal("owner"),
			t.Literal("both"),
		]),
	),
	page: t.Optional(t.Integer({ minimum: 1 })),
	limit: t.Optional(t.Integer({ minimum: 1, maximum: 50 })),
});

export type AdminPlacesQueryType = {
	status?: "all" | "published" | "archived";
	q?: string;
	district?: string;
	verified?: "none" | "community" | "owner" | "both";
	page?: number;
	limit?: number;
};

export const UpdateVerificationBody = t.Object({
	communityVerified: t.Optional(t.Boolean()),
	ownerVerified: t.Optional(t.Boolean()),
});

export type UpdateVerificationBodyType = {
	communityVerified?: boolean;
	ownerVerified?: boolean;
};

export const ModerateReviewBody = t.Object({
	status: t.Union([
		t.Literal("published"),
		t.Literal("hidden"),
		t.Literal("removed"),
	]),
});

export type ModerateReviewBodyType = {
	status: "published" | "hidden" | "removed";
};

export const AdminAnomaliesQuery = t.Object({
	status: t.Optional(
		t.Union([
			t.Literal("all"),
			t.Literal("open"),
			t.Literal("dismissed"),
			t.Literal("confirmed"),
		]),
	),
	q: t.Optional(t.String({ maxLength: 80 })),
	kind: t.Optional(
		t.Union([t.Literal("rating_outlier"), t.Literal("review_burst")]),
	),
	placeId: t.Optional(t.String({ format: "uuid" })),
	page: t.Optional(t.Integer({ minimum: 1 })),
	limit: t.Optional(t.Integer({ minimum: 1, maximum: 50 })),
});

export type AdminAnomaliesQueryType = {
	status?: "all" | "open" | "dismissed" | "confirmed";
	q?: string;
	kind?: "rating_outlier" | "review_burst";
	placeId?: string;
	page?: number;
	limit?: number;
};

export const ResolveAnomalyBody = t.Object({
	status: t.Union([
		t.Literal("dismissed"),
		t.Literal("confirmed"),
		t.Literal("cleared"),
		t.Literal("flagged_hold"),
	]),
	note: t.Optional(t.String({ maxLength: 500 })),
});

export type ResolveAnomalyBodyType = {
	status: "dismissed" | "confirmed" | "cleared" | "flagged_hold";
	note?: string;
};

const PlaceStatusSchema = t.Union([
	t.Literal("published"),
	t.Literal("archived"),
]);

const ReviewStatusSchema = t.Union([
	t.Literal("published"),
	t.Literal("hidden"),
	t.Literal("removed"),
]);

const AnomalyKindSchema = t.Union([
	t.Literal("rating_outlier"),
	t.Literal("review_burst"),
]);

const AnomalyStatusSchema = t.Union([
	t.Literal("open"),
	t.Literal("dismissed"),
	t.Literal("confirmed"),
]);

const AnomalyMetricsSchema = t.Object({
	zScore: t.Number(),
	mean: t.Number(),
	stdDev: t.Number(),
	windowDays: t.Number(),
	sampleSize: t.Number(),
});

const PaginationMetaSchema = t.Object({
	page: t.Number(),
	limit: t.Number(),
	total: t.Number(),
	totalPages: t.Number(),
});

export const AdminPlaceItem = t.Object({
	id: t.String(),
	slug: t.String(),
	name: t.String(),
	categoryId: t.String(),
	description: t.Nullable(t.String()),
	address: t.Nullable(t.String()),
	district: t.Nullable(t.String()),
	priceRange: t.Nullable(t.String()),
	views: t.Number(),
	latitude: t.Number(),
	longitude: t.Number(),
	phone: t.Nullable(t.String()),
	openingHours: t.Nullable(t.Any()),
	coverMediaId: t.Nullable(t.String()),
	legalityDocumentMediaId: t.Nullable(t.String()),
	legalityDocumentUrl: t.Nullable(t.String()),
	status: PlaceStatusSchema,
	createdById: t.Nullable(t.String()),
	communityVerified: t.Boolean(),
	ownerVerified: t.Boolean(),
	ratingAvg: t.Number(),
	reviewCount: t.Number(),
	lastReviewAt: t.Nullable(t.String()),
	exploreScore: t.Number(),
	hiddenGemScore: t.Number(),
	createdAt: t.String(),
	updatedAt: t.String(),
	category: t.Object({
		id: t.String(),
		name: t.String(),
		slug: t.String(),
	}),
	createdBy: t.Nullable(
		t.Object({
			id: t.String(),
			name: t.String(),
			email: t.String(),
		}),
	),
});

export const AdminPlacesResponse = t.Object({
	data: t.Array(AdminPlaceItem),
	meta: PaginationMetaSchema,
});

export const AdminPlaceVerificationResponse = t.Object({
	data: t.Object({
		id: t.String(),
		slug: t.String(),
		name: t.String(),
		categoryId: t.String(),
		description: t.Nullable(t.String()),
		address: t.Nullable(t.String()),
		latitude: t.Number(),
		longitude: t.Number(),
		phone: t.Nullable(t.String()),
		openingHours: t.Nullable(t.Any()),
		coverMediaId: t.Nullable(t.String()),
		legalityDocumentMediaId: t.Nullable(t.String()),
		status: PlaceStatusSchema,
		createdById: t.Nullable(t.String()),
		communityVerified: t.Boolean(),
		ownerVerified: t.Boolean(),
		ratingAvg: t.Number(),
		reviewCount: t.Number(),
		lastReviewAt: t.Nullable(t.Date()),
		exploreScore: t.Number(),
		hiddenGemScore: t.Number(),
		createdAt: t.Date(),
		updatedAt: t.Date(),
	}),
});

export const AdminReviewModerationResponse = t.Object({
	data: t.Object({
		id: t.String(),
		placeId: t.String(),
		userId: t.String(),
		rating: t.Integer(),
		body: t.Nullable(t.String()),
		status: ReviewStatusSchema,
		createdAt: t.Date(),
		updatedAt: t.Date(),
	}),
});

export const AdminAnomalyItem = t.Object({
	id: t.String(),
	kind: AnomalyKindSchema,
	status: AnomalyStatusSchema,
	metrics: AnomalyMetricsSchema,
	reason: t.String(),
	resolutionNote: t.Nullable(t.String()),
	resolvedAt: t.Nullable(t.String()),
	createdAt: t.String(),
	place: t.Object({
		id: t.String(),
		slug: t.String(),
		name: t.String(),
	}),
	review: t.Nullable(
		t.Object({
			id: t.String(),
			rating: t.Integer(),
			status: ReviewStatusSchema,
			body: t.Nullable(t.String()),
		}),
	),
	user: t.Nullable(
		t.Object({
			id: t.String(),
			name: t.String(),
			email: t.String(),
		}),
	),
});

export const AdminAnomaliesResponse = t.Object({
	data: t.Array(AdminAnomalyItem),
	meta: PaginationMetaSchema,
});

export const AdminAnomalyResolveResponse = t.Object({
	data: t.Object({
		id: t.String(),
		placeId: t.String(),
		reviewId: t.Nullable(t.String()),
		userId: t.Nullable(t.String()),
		kind: AnomalyKindSchema,
		status: AnomalyStatusSchema,
		metrics: AnomalyMetricsSchema,
		reason: t.String(),
		resolvedById: t.Nullable(t.String()),
		resolvedAt: t.Nullable(t.Date()),
		resolutionNote: t.Nullable(t.String()),
		createdAt: t.Date(),
	}),
});

export const AdminSuggestionsQuery = t.Object({
	status: t.Optional(
		t.Union([
			t.Literal("all"),
			t.Literal("pending"),
			t.Literal("approved"),
			t.Literal("rejected"),
		]),
	),
	q: t.Optional(t.String({ maxLength: 80 })),
	page: t.Optional(t.Integer({ minimum: 1 })),
	limit: t.Optional(t.Integer({ minimum: 1, maximum: 50 })),
});

export type AdminSuggestionsQueryType = {
	status?: "all" | "pending" | "approved" | "rejected";
	q?: string;
	page?: number;
	limit?: number;
};

export const SuggestionDecisionBody = t.Object({
	note: t.Optional(t.String({ maxLength: 500 })),
});

export type SuggestionDecisionBodyType = {
	note?: string;
};

const SuggestionStatusSchema = t.Union([
	t.Literal("pending"),
	t.Literal("approved"),
	t.Literal("rejected"),
]);

const SuggestionPatchSchema = t.Object({
	address: t.Optional(t.Nullable(t.String())),
	openingHours: t.Optional(t.Nullable(t.Any())),
	priceRange: t.Optional(t.Nullable(t.String())),
	phone: t.Optional(t.Nullable(t.String())),
	description: t.Optional(t.Nullable(t.String())),
});

export const AdminSuggestionItem = t.Object({
	id: t.String(),
	placeId: t.String(),
	userId: t.String(),
	status: SuggestionStatusSchema,
	patch: SuggestionPatchSchema,
	note: t.Nullable(t.String()),
	reviewedById: t.Nullable(t.String()),
	reviewedAt: t.Nullable(t.Date()),
	decisionNote: t.Nullable(t.String()),
	createdAt: t.Date(),
	updatedAt: t.Date(),
	place: t.Nullable(
		t.Object({
			id: t.String(),
			slug: t.String(),
			name: t.String(),
		}),
	),
	user: t.Nullable(
		t.Object({
			id: t.String(),
			name: t.String(),
			email: t.String(),
		}),
	),
});

export const AdminSuggestionsResponse = t.Object({
	data: t.Array(AdminSuggestionItem),
	meta: PaginationMetaSchema,
});

export const AdminSuggestionDecisionResponse = t.Object({
	data: t.Object({
		id: t.String(),
		placeId: t.String(),
		userId: t.String(),
		status: SuggestionStatusSchema,
		patch: SuggestionPatchSchema,
		note: t.Nullable(t.String()),
		reviewedById: t.Nullable(t.String()),
		reviewedAt: t.Nullable(t.Date()),
		decisionNote: t.Nullable(t.String()),
		createdAt: t.Date(),
		updatedAt: t.Date(),
	}),
});

export const AdminSummaryResponse = t.Object({
	data: t.Object({
		pendingClaims: t.Integer(),
		pendingSuggestions: t.Integer(),
		openAnomalies: t.Integer(),
		unverifiedPlaces: t.Integer(),
	}),
});

const UserRoleSchema = t.Union([
	t.Literal("user"),
	t.Literal("owner"),
	t.Literal("admin"),
]);

export const AdminUsersQuery = t.Object({
	role: t.Optional(
		t.Union([
			t.Literal("all"),
			t.Literal("user"),
			t.Literal("owner"),
			t.Literal("admin"),
		]),
	),
	q: t.Optional(t.String({ maxLength: 80 })),
	page: t.Optional(t.Integer({ minimum: 1 })),
	limit: t.Optional(t.Integer({ minimum: 1, maximum: 50 })),
});

export type AdminUsersQueryType = {
	role?: "all" | "user" | "owner" | "admin";
	q?: string;
	page?: number;
	limit?: number;
};

export const AdminUpdateUserBody = t.Object(
	{
		name: t.Optional(t.String({ minLength: 2, maxLength: 80 })),
		email: t.Optional(t.String({ format: "email", maxLength: 120 })),
		password: t.Optional(t.String({ minLength: 6, maxLength: 128 })),
		role: t.Optional(UserRoleSchema),
		avatarUrl: t.Optional(t.Nullable(t.String({ maxLength: 500 }))),
	},
	{ additionalProperties: false },
);

export type AdminUpdateUserBodyType = {
	name?: string;
	email?: string;
	password?: string;
	role?: "user" | "owner" | "admin";
	avatarUrl?: string | null;
};

export const AdminUserItem = t.Object({
	id: t.String(),
	name: t.String(),
	email: t.String(),
	role: UserRoleSchema,
	avatarUrl: t.Nullable(t.String()),
	xpTotal: t.Integer(),
	hasPassword: t.Boolean(),
	createdAt: t.Date(),
	updatedAt: t.Date(),
});

export const AdminUsersResponse = t.Object({
	data: t.Array(AdminUserItem),
	meta: PaginationMetaSchema,
});

export const AdminUserResponse = t.Object({
	data: AdminUserItem,
});
