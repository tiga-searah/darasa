import type {
	ContributionActivity,
	PlaceWithMetrics,
} from "~/context/darasa-types";
import type {
	ApiAdminAnomalyItem,
	ApiAdminClaimItem,
	ApiAdminPlaceItem,
	ApiAdminSuggestionItem,
	ApiContributionsData,
	ApiMyClaimItem,
	ApiPlaceDetail,
	ApiPlaceListItem,
	ApiReviewItem,
	ApiUser,
} from "./api-client";
import {
	calculateExploreScore,
	calculateHiddenGemScore,
	getAverageRating,
	isHiddenGemEligible,
} from "./scoring";
import type {
	AnomalyFlag,
	AnomalyResolution,
	BatangDistrict,
	BusinessClaim,
	CulinaryPlace,
	PlaceCategory,
	PlaceEditSuggestion,
	PlaceEditSuggestionFields,
	ReviewItem,
	UserAccount,
	VerificationStatus,
} from "./types";

export function toCategorySlug(category: PlaceCategory): string {
	return category.toLowerCase().replace(/\s+/g, "-");
}

export function toIso(value: string | Date): string {
	return value instanceof Date ? value.toISOString() : value;
}

const VALID_CATEGORIES: readonly PlaceCategory[] = [
	"Makanan berat",
	"Minuman",
	"Street food",
	"Dessert",
];

const LEGACY_CATEGORY_MAP: Record<string, PlaceCategory> = {
	"Masakan Tradisional": "Makanan berat",
	"Kuliner Pesisir": "Makanan berat",
	"Warung Pekerja": "Makanan berat",
	"Kopi & Kafe": "Minuman",
	"Bakso & Mie": "Street food",
	"Jajanan & Oleh-oleh": "Dessert",
};

const VALID_DISTRICTS: readonly BatangDistrict[] = [
	"Batang Kota",
	"KITB / Gringsing",
	"Sigandu & Klidang",
	"Bandar",
	"Limpung",
	"Subah",
	"Tulis",
];

const DAY_LABELS: readonly [string, string][] = [
	["mon", "Sen"],
	["tue", "Sel"],
	["wed", "Rab"],
	["thu", "Kam"],
	["fri", "Jum"],
	["sat", "Sab"],
	["sun", "Min"],
];

function normalizeCategoryName(
	value: string | null | undefined,
): PlaceCategory {
	if (value && VALID_CATEGORIES.includes(value as PlaceCategory)) {
		return value as PlaceCategory;
	}
	if (value && value in LEGACY_CATEGORY_MAP) {
		return LEGACY_CATEGORY_MAP[value];
	}
	return "Makanan berat";
}

function normalizeDistrictName(
	value: string | null | undefined,
): BatangDistrict {
	if (value && VALID_DISTRICTS.includes(value as BatangDistrict)) {
		return value as BatangDistrict;
	}
	return "Batang Kota";
}

function deriveVerificationStatus(
	communityVerified: boolean,
	ownerVerified: boolean,
): VerificationStatus {
	if (ownerVerified) return "owner_verified";
	if (communityVerified) return "community_verified";
	return "unverified";
}

export function formatOpeningHours(value: unknown): string {
	if (typeof value === "string") {
		const trimmed = value.trim();
		return trimmed.length > 0 ? trimmed : "Belum tersedia";
	}
	if (!value || typeof value !== "object") {
		return "Belum tersedia";
	}
	const record = value as Record<string, unknown>;
	const entries: { label: string; range: string }[] = [];

	for (const [key, label] of DAY_LABELS) {
		const day = record[key];
		if (!day || typeof day !== "object") continue;
		const { open, close } = day as { open?: unknown; close?: unknown };
		if (typeof open === "string" && typeof close === "string") {
			entries.push({
				label,
				range: `${open.trim().replace(":", ".")} - ${close.trim().replace(":", ".")}`,
			});
		}
	}

	if (entries.length === 0) {
		return "Belum tersedia";
	}

	const uniqueRanges = new Set(entries.map((entry) => entry.range));
	if (uniqueRanges.size === 1) {
		return `${entries[0].range} WIB`;
	}

	return `${entries.map((entry) => `${entry.label} ${entry.range}`).join(", ")} WIB`;
}

function buildPlaceWithMetrics(
	base: CulinaryPlace,
	reviews: ReviewItem[],
	serverMetrics: {
		ratingAvg: number;
		reviewCount: number;
		exploreScore: number;
		hiddenGemScore: number;
	},
): PlaceWithMetrics {
	const averageRating =
		serverMetrics.reviewCount > 0 || reviews.length === 0
			? serverMetrics.ratingAvg
			: getAverageRating(reviews);
	const reviewCount =
		serverMetrics.reviewCount > 0 ? serverMetrics.reviewCount : reviews.length;
	const computedBreakdown = calculateExploreScore(base, reviews);
	const exploreScore =
		serverMetrics.exploreScore > 0 || reviews.length === 0
			? serverMetrics.exploreScore
			: computedBreakdown.totalScore;
	const exploreBreakdown = {
		averageRating,
		reviewCount,
		recencyFactor: computedBreakdown.recencyFactor,
		verificationWeight: computedBreakdown.verificationWeight,
		totalScore: exploreScore,
	};
	const hiddenGemScore =
		serverMetrics.hiddenGemScore > 0 || reviews.length === 0
			? serverMetrics.hiddenGemScore
			: calculateHiddenGemScore(averageRating, reviews, base.views);
	const hiddenGemEligible =
		serverMetrics.hiddenGemScore > 0 ||
		isHiddenGemEligible(averageRating, reviews);

	return {
		...base,
		reviews,
		averageRating,
		reviewCount,
		exploreScore,
		exploreBreakdown,
		hiddenGemEligible,
		hiddenGemScore,
	};
}

export function mapApiUserToAccount(
	user: ApiUser,
	claimedPlaceId?: string,
): UserAccount {
	return {
		id: user.id,
		name: user.name,
		email: user.email,
		role: user.role,
		xpTotal: user.xpTotal,
		...(claimedPlaceId ? { claimedPlaceId } : {}),
	};
}

export function mapApiReview(review: ApiReviewItem): ReviewItem {
	return {
		id: review.id,
		placeId: review.placeId,
		userId: review.user.id,
		authorName: review.user.name,
		rating: review.rating,
		comment: review.body ?? "",
		photoUrl: review.photos[0]?.url,
		createdAt: toIso(review.createdAt),
		ownerReply: review.ownerReply
			? {
					id: review.ownerReply.id,
					authorName: review.ownerReply.authorName,
					message: review.ownerReply.body,
					createdAt: toIso(review.ownerReply.createdAt),
				}
			: undefined,
		likeCount: review.likeCount,
		liked: review.liked,
	};
}

export function mapApiPlaceListItem(
	item: ApiPlaceListItem,
	reviews: ReviewItem[] = [],
): PlaceWithMetrics {
	const base: CulinaryPlace = {
		id: item.id,
		slug: item.slug,
		name: item.name,
		category: normalizeCategoryName(item.category.name),
		district: normalizeDistrictName(item.district),
		address: item.address ?? "",
		lat: item.latitude,
		lng: item.longitude,
		openingHours: formatOpeningHours(item.openingHours),
		priceRange: item.priceRange ?? "Belum tersedia",
		description: item.description ?? "",
		photos: item.coverUrl ? [item.coverUrl] : [],
		views: item.views,
		verificationStatus: deriveVerificationStatus(
			item.communityVerified,
			item.ownerVerified,
		),
		submittedByUserId: "",
		submittedByName: "Komunitas Darasa",
		createdAt: item.lastReviewAt ?? new Date(0).toISOString(),
	};

	return buildPlaceWithMetrics(base, reviews, {
		ratingAvg: item.ratingAvg,
		reviewCount: item.reviewCount,
		exploreScore: item.exploreScore,
		hiddenGemScore: item.hiddenGemScore,
	});
}

export function mapApiPlaceDetail(
	detail: ApiPlaceDetail,
	reviews: ReviewItem[] = [],
): PlaceWithMetrics {
	const sortedPhotoItems = [...detail.photos]
		.sort((a, b) => a.sortOrder - b.sortOrder)
		.map((p) => ({
			id: p.id,
			mediaId: p.mediaId,
			url: p.url,
			sortOrder: p.sortOrder,
		}));
	const sortedPhotos = sortedPhotoItems.map((p) => p.url);
	const photos =
		detail.coverUrl && !sortedPhotos.includes(detail.coverUrl)
			? [detail.coverUrl, ...sortedPhotos]
			: sortedPhotos.length > 0
				? sortedPhotos
				: detail.coverUrl
					? [detail.coverUrl]
					: [];

	const base: CulinaryPlace = {
		id: detail.id,
		slug: detail.slug,
		name: detail.name,
		category: normalizeCategoryName(detail.category.name),
		district: normalizeDistrictName(detail.district),
		address: detail.address ?? "",
		lat: detail.latitude,
		lng: detail.longitude,
		openingHours: formatOpeningHours(detail.openingHours),
		priceRange: detail.priceRange ?? "Belum tersedia",
		phone: detail.phone ?? undefined,
		description: detail.description ?? "",
		photos,
		photoItems: sortedPhotoItems,
		status: detail.status === "archived" ? "archived" : "published",
		views: detail.views,
		verificationStatus: deriveVerificationStatus(
			detail.communityVerified,
			detail.ownerVerified,
		),
		ownerId: detail.ownerId ?? undefined,
		submittedByUserId: "",
		submittedByName: detail.createdByName ?? "Komunitas Darasa",
		createdAt: detail.createdAt,
		legalityDocumentName: detail.legalityDocumentMediaId ?? undefined,
		legalityDocumentUrl: detail.legalityDocumentUrl ?? undefined,
	};

	return buildPlaceWithMetrics(base, reviews, {
		ratingAvg: detail.ratingAvg,
		reviewCount: detail.reviewCount,
		exploreScore: detail.exploreScore,
		hiddenGemScore: detail.hiddenGemScore,
	});
}

export function mapApiClaim(
	claim: ApiAdminClaimItem | ApiMyClaimItem,
): BusinessClaim {
	const isAdminShape = "claimantId" in claim;
	return {
		id: claim.id,
		placeId: claim.placeId,
		placeName:
			"placeName" in claim
				? claim.placeName
				: (claim.place?.name ?? "Tempat Kuliner Batang"),
		claimantUserId: isAdminShape ? claim.claimantId : "",
		claimantName:
			"claimantName" in claim
				? claim.claimantName
				: (claim.claimant?.name ?? "Pemilik Usaha"),
		claimantEmail: isAdminShape && claim.claimant ? claim.claimant.email : "",
		businessRole: claim.evidence.businessRole ?? "Pemilik Usaha",
		whatsappNumber: claim.evidence.contactPhone,
		evidenceSummary: claim.evidence.note,
		evidenceFileName: claim.evidence.documentMediaIds[0] || undefined,
		evidenceFileUrl:
			"documentUrls" in claim ? claim.documentUrls[0] : undefined,
		status: claim.status,
		adminNote: claim.decisionNote ?? undefined,
		submittedAt: toIso(claim.createdAt),
		reviewedAt: claim.reviewedAt ? toIso(claim.reviewedAt) : undefined,
	};
}

export function mapApiAdminPlace(place: ApiAdminPlaceItem): CulinaryPlace {
	return {
		id: place.id,
		slug: place.slug,
		name: place.name,
		category: normalizeCategoryName(place.category.name),
		district: normalizeDistrictName(place.district),
		address: place.address ?? "",
		lat: place.latitude,
		lng: place.longitude,
		openingHours: formatOpeningHours(place.openingHours),
		priceRange: place.priceRange ?? "Belum tersedia",
		phone: place.phone ?? undefined,
		description: place.description ?? "",
		photos: [],
		status: place.status,
		views: place.views,
		verificationStatus: deriveVerificationStatus(
			place.communityVerified,
			place.ownerVerified,
		),
		submittedByUserId: place.createdBy?.id ?? place.createdById ?? "",
		submittedByName: place.createdBy?.name ?? "Komunitas Darasa",
		createdAt: toIso(place.createdAt),
		legalityDocumentName: place.legalityDocumentMediaId ?? undefined,
		legalityDocumentUrl: place.legalityDocumentUrl ?? undefined,
	};
}

export function mapApiAnomaly(anomaly: ApiAdminAnomalyItem): AnomalyFlag {
	const resolution: AnomalyResolution =
		anomaly.status === "dismissed"
			? "cleared"
			: anomaly.status === "confirmed"
				? "flagged_hold"
				: "open";
	const zScore =
		typeof anomaly.metrics?.zScore === "number" ? anomaly.metrics.zScore : 0;

	return {
		id: anomaly.id,
		placeId: anomaly.place.id,
		placeName: anomaly.place.name,
		reviewId: anomaly.review?.id,
		zScore,
		reason: anomaly.reason,
		detectedAt: toIso(anomaly.createdAt),
		resolution,
	};
}

const CONTRIBUTION_ACTION_MAP: Record<
	ApiContributionsData["timeline"][number]["action"],
	ContributionActivity["type"]
> = {
	add_place: "place",
	write_review: "review",
	add_photo: "photo",
	update_info: "edit",
};

export function mapApiContribution(
	item: ApiContributionsData["timeline"][number],
	userId = "",
): ContributionActivity {
	return {
		id: item.id,
		userId,
		type: CONTRIBUTION_ACTION_MAP[item.action],
		placeId: item.placeId ?? "",
		placeName: item.placeName ?? "",
		summary: item.summary,
		createdAt: toIso(item.createdAt),
	};
}

export function mapApiAdminSuggestion(
	item: ApiAdminSuggestionItem,
	currentPlace?: Pick<
		CulinaryPlace,
		"address" | "openingHours" | "priceRange" | "phone" | "description"
	>,
): PlaceEditSuggestion {
	const proposedChanges: PlaceEditSuggestionFields = {};
	const previousValues: PlaceEditSuggestionFields = {};

	if (item.patch.address !== undefined) {
		proposedChanges.address = item.patch.address ?? "";
		if (currentPlace) previousValues.address = currentPlace.address;
	}
	if (item.patch.openingHours !== undefined) {
		proposedChanges.openingHours = formatOpeningHours(item.patch.openingHours);
		if (currentPlace) previousValues.openingHours = currentPlace.openingHours;
	}
	if (item.patch.priceRange !== undefined) {
		proposedChanges.priceRange = item.patch.priceRange ?? "";
		if (currentPlace) previousValues.priceRange = currentPlace.priceRange;
	}
	if (item.patch.phone !== undefined) {
		proposedChanges.phone = item.patch.phone ?? "";
		if (currentPlace) previousValues.phone = currentPlace.phone ?? "";
	}
	if (item.patch.description !== undefined) {
		proposedChanges.description = item.patch.description ?? "";
		if (currentPlace) previousValues.description = currentPlace.description;
	}

	return {
		id: item.id,
		placeId: item.placeId,
		placeSlug: item.place?.slug ?? "",
		placeName: item.place?.name ?? "",
		proposerId: item.userId,
		proposerName: item.user?.name ?? "Kontributor",
		targetUserName: "Admin Kurasi Darasa",
		proposedChanges,
		previousValues,
		note: item.note ?? undefined,
		status: item.status,
		reviewNote: item.decisionNote ?? undefined,
		createdAt: toIso(item.createdAt),
		reviewedAt: item.reviewedAt ? toIso(item.reviewedAt) : undefined,
	};
}
