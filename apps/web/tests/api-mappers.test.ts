import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
	ApiAdminAnomalyItem,
	ApiAdminClaimItem,
	ApiAdminPlaceItem,
	ApiContributionsData,
	ApiMyClaimItem,
	ApiPlaceDetail,
	ApiPlaceListItem,
	ApiUser,
} from "../app/lib/api-client";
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
} from "../app/lib/api-mappers";

describe("formatOpeningHours", () => {
	it("returns fallback for null, undefined, or empty string", () => {
		assert.equal(formatOpeningHours(null), "Belum tersedia");
		assert.equal(formatOpeningHours(undefined), "Belum tersedia");
		assert.equal(formatOpeningHours(""), "Belum tersedia");
		assert.equal(formatOpeningHours("   "), "Belum tersedia");
	});

	it("returns trimmed string when input is a non-empty string", () => {
		assert.equal(
			formatOpeningHours("  06.00 - 15.00 WIB  "),
			"06.00 - 15.00 WIB",
		);
	});

	it("formats uniform day map as single range", () => {
		assert.equal(
			formatOpeningHours({
				mon: { open: "08:00", close: "21:00" },
				tue: { open: "08:00", close: "21:00" },
				sun: null,
			}),
			"08.00 - 21.00 WIB",
		);
	});

	it("formats varied day hours and handles all-null maps", () => {
		const varied = formatOpeningHours({
			mon: { open: "08:00", close: "20:00" },
			sat: { open: "09:00", close: "22:00" },
		});
		assert.ok(varied.includes("08.00 - 20.00"));
		assert.ok(varied.includes("09.00 - 22.00"));

		assert.equal(
			formatOpeningHours({ mon: null, sun: null }),
			"Belum tersedia",
		);
	});
});

describe("mapApiUserToAccount", () => {
	it("maps ApiUser to UserAccount with xpTotal and optional claimedPlaceId", () => {
		const apiUser: ApiUser = {
			id: "u-1",
			name: "Siti Aminah",
			email: "siti@darasa.id",
			role: "owner",
			avatarUrl: null,
			xpTotal: 145,
			hasPassword: true,
			linkedProviders: ["credentials"],
			createdAt: new Date("2026-11-01T00:00:00Z"),
		};

		assert.deepEqual(mapApiUserToAccount(apiUser, "p-1"), {
			id: "u-1",
			name: "Siti Aminah",
			email: "siti@darasa.id",
			role: "owner",
			claimedPlaceId: "p-1",
			xpTotal: 145,
		});
	});
});

describe("mapApiPlaceListItem & mapApiPlaceDetail", () => {
	const baseListItem: ApiPlaceListItem = {
		id: "p-1",
		slug: "nasi-megono-mbok-darmi",
		name: "Warung Nasi Megono Mbok Darmi",
		description: "Nasi megono khas Batang.",
		category: {
			id: "cat-1",
			name: "Makanan berat",
			slug: "makanan-berat",
			icon: null,
		},
		address: "Jl. Veteran, Batang",
		district: "Batang Kota",
		priceRange: "Rp 12.000 - Rp 25.000",
		latitude: -6.9074,
		longitude: 109.7318,
		openingHours: {
			mon: { open: "06:00", close: "15:00" },
			tue: { open: "06:00", close: "15:00" },
		},
		coverUrl: "https://cdn.example/megono.jpg",
		status: "published",
		communityVerified: true,
		ownerVerified: false,
		ratingAvg: 4.7,
		reviewCount: 12,
		exploreScore: 3.12,
		hiddenGemScore: 1.45,
		views: 210,
		bookmarked: true,
		distanceKm: null,
		lastReviewAt: "2026-11-20T10:00:00Z",
	};

	it("maps verification statuses, openingHours, metrics, and moderation flag", () => {
		const mapped = mapApiPlaceListItem(baseListItem);
		assert.equal(mapped.verificationStatus, "community_verified");
		assert.equal(mapped.openingHours, "06.00 - 15.00 WIB");
		assert.deepEqual(mapped.photos, ["https://cdn.example/megono.jpg"]);
		assert.equal(mapped.averageRating, 4.7);
		assert.equal(mapped.reviewCount, 12);
		assert.equal(mapped.exploreScore, 3.12);
		assert.equal(mapped.hiddenGemScore, 1.45);
		assert.equal(mapped.hiddenGemEligible, true);
		assert.equal(mapped.isPendingModeration, false);

		const ownerVerified = mapApiPlaceListItem({
			...baseListItem,
			ownerVerified: true,
			communityVerified: true,
		});
		assert.equal(ownerVerified.verificationStatus, "owner_verified");

		const unverifiedPending = mapApiPlaceListItem({
			...baseListItem,
			ownerVerified: false,
			communityVerified: false,
			coverUrl: null,
			status: "pending",
			hiddenGemScore: 0,
		});
		assert.equal(unverifiedPending.verificationStatus, "unverified");
		assert.deepEqual(unverifiedPending.photos, []);
		assert.equal(unverifiedPending.isPendingModeration, true);
		assert.equal(unverifiedPending.hiddenGemEligible, false);
	});

	it("maps ApiPlaceDetail with sorted photos and reviews", () => {
		const detail: ApiPlaceDetail = {
			id: "p-1",
			slug: "nasi-megono-mbok-darmi",
			name: "Warung Nasi Megono Mbok Darmi",
			category: {
				id: "cat-1",
				name: "Makanan berat",
				slug: "makanan-berat",
				icon: null,
			},
			description: "Deskripsi lengkap",
			address: "Jl. Veteran",
			district: "Sigandu & Klidang",
			priceRange: "Rp 12.000 - Rp 25.000",
			latitude: -6.9,
			longitude: 109.7,
			phone: "08123456789",
			openingHours: "07.00 - 16.00 WIB",
			coverMediaId: "m-1",
			coverUrl: "https://cdn.example/cover.jpg",
			legalityDocumentMediaId: "m-doc",
			legalityDocumentUrl: "https://cdn.example/nib.pdf",
			photos: [
				{
					id: "ph-2",
					mediaId: "m-2",
					url: "https://cdn.example/2.jpg",
					sortOrder: 2,
				},
				{
					id: "ph-1",
					mediaId: "m-1",
					url: "https://cdn.example/cover.jpg",
					sortOrder: 1,
				},
			],
			status: "published",
			communityVerified: true,
			ownerVerified: true,
			ratingAvg: 4.8,
			reviewCount: 1,
			ratingHistogram: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 1 },
			exploreScore: 3.4,
			hiddenGemScore: 0.9,
			views: 50,
			bookmarked: false,
			createdByName: "Raka",
			ownerId: "u-owner",
			createdAt: "2026-11-01T00:00:00Z",
			updatedAt: "2026-11-02T00:00:00Z",
		};

		const review = mapApiReview({
			id: "rev-1",
			placeId: "p-1",
			rating: 5,
			body: "Mantap!",
			createdAt: new Date("2026-11-10T08:00:00Z"),
			updatedAt: new Date("2026-11-10T08:00:00Z"),
			user: { id: "u-2", name: "Budi", avatarUrl: null },
			photos: [{ id: "rp-1", url: "https://cdn.example/rev.jpg" }],
			ownerReply: {
				id: "rep-1",
				authorName: "Bu Darmi",
				body: "Terima kasih!",
				createdAt: new Date("2026-11-11T09:00:00Z"),
				updatedAt: new Date("2026-11-11T09:00:00Z"),
			},
			mine: false,
			likeCount: 7,
			liked: true,
		});

		assert.deepEqual(review, {
			id: "rev-1",
			placeId: "p-1",
			userId: "u-2",
			authorName: "Budi",
			rating: 5,
			comment: "Mantap!",
			photoUrl: "https://cdn.example/rev.jpg",
			createdAt: "2026-11-10T08:00:00.000Z",
			ownerReply: {
				id: "rep-1",
				authorName: "Bu Darmi",
				message: "Terima kasih!",
				createdAt: "2026-11-11T09:00:00.000Z",
			},
			likeCount: 7,
			liked: true,
		});

		const mapped = mapApiPlaceDetail(detail, [review]);
		assert.deepEqual(mapped.photos, [
			"https://cdn.example/cover.jpg",
			"https://cdn.example/2.jpg",
		]);
		assert.equal(mapped.ownerId, "u-owner");
		assert.equal(mapped.submittedByName, "Raka");
		assert.equal(mapped.legalityDocumentUrl, "https://cdn.example/nib.pdf");
		assert.equal(mapped.reviews.length, 1);
		assert.equal(mapped.verificationStatus, "owner_verified");
	});
});

describe("mapApiClaim, mapApiAdminPlace, mapApiAnomaly, mapApiContribution", () => {
	it("maps AdminClaimItem and MyClaimItem to BusinessClaim", () => {
		const adminClaim: ApiAdminClaimItem = {
			id: "clm-1",
			placeId: "p-1",
			claimantId: "u-5",
			status: "pending",
			evidence: {
				note: "Surat NIB usaha resmi",
				documentMediaIds: ["media-doc-1"],
				contactPhone: "081234567890",
				businessRole: "Pemilik",
			},
			reviewedById: null,
			reviewedAt: null,
			decisionNote: null,
			createdAt: new Date("2026-11-12T00:00:00Z"),
			updatedAt: new Date("2026-11-12T00:00:00Z"),
			documentUrls: ["https://cdn.example/doc.pdf"],
			claimant: { id: "u-5", name: "Siti", email: "siti@example.com" },
			place: { id: "p-1", slug: "megono", name: "Warung Megono" },
		};

		assert.deepEqual(mapApiClaim(adminClaim), {
			id: "clm-1",
			placeId: "p-1",
			placeName: "Warung Megono",
			claimantUserId: "u-5",
			claimantName: "Siti",
			claimantEmail: "siti@example.com",
			businessRole: "Pemilik",
			whatsappNumber: "081234567890",
			evidenceSummary: "Surat NIB usaha resmi",
			evidenceFileName: "media-doc-1",
			evidenceFileUrl: "https://cdn.example/doc.pdf",
			status: "pending",
			adminNote: undefined,
			submittedAt: "2026-11-12T00:00:00.000Z",
			reviewedAt: undefined,
		});

		const myClaim: ApiMyClaimItem = {
			id: "clm-2",
			placeId: "p-2",
			placeName: "Kopi Bandar",
			claimantName: "Andi",
			status: "approved",
			evidence: {
				note: "SIUP kedai kopi",
				documentMediaIds: [],
				contactPhone: "0855555",
			},
			decisionNote: "Valid",
			reviewedAt: new Date("2026-11-13T00:00:00Z"),
			createdAt: new Date("2026-11-12T00:00:00Z"),
			place: null,
		};

		const mappedMy = mapApiClaim(myClaim);
		assert.equal(mappedMy.placeName, "Kopi Bandar");
		assert.equal(mappedMy.adminNote, "Valid");
		assert.equal(mappedMy.evidenceFileName, undefined);
		assert.equal(mappedMy.evidenceFileUrl, undefined);
	});

	it("maps AdminPlaceItem to CulinaryPlace", () => {
		const adminPlace: ApiAdminPlaceItem = {
			id: "p-9",
			slug: "soto-subah",
			name: "Soto Subah",
			categoryId: "cat-1",
			description: "Soto daging",
			address: "Jl. Raya Subah",
			district: "Subah",
			priceRange: "Rp 15.000 - Rp 25.000",
			views: 42,
			latitude: -6.97,
			longitude: 109.88,
			phone: null,
			openingHours: "07.00 - 14.00 WIB",
			coverMediaId: null,
			legalityDocumentMediaId: "med-leg",
			legalityDocumentUrl: "https://cdn.example/leg.pdf",
			status: "pending",
			createdById: "u-9",
			communityVerified: false,
			ownerVerified: false,
			ratingAvg: 0,
			reviewCount: 0,
			lastReviewAt: null,
			exploreScore: 0,
			hiddenGemScore: 0,
			createdAt: "2026-11-15T00:00:00Z",
			updatedAt: "2026-11-15T00:00:00Z",
			category: { id: "cat-1", name: "Makanan berat", slug: "makanan-berat" },
			createdBy: { id: "u-9", name: "Dewi", email: "dewi@example.com" },
		};

		const mapped = mapApiAdminPlace(adminPlace);
		assert.equal(mapped.isPendingModeration, true);
		assert.equal(mapped.submittedByUserId, "u-9");
		assert.equal(mapped.submittedByName, "Dewi");
		assert.equal(mapped.district, "Subah");
		assert.equal(mapped.legalityDocumentUrl, "https://cdn.example/leg.pdf");
	});

	it("maps AdminAnomalyItem statuses to AnomalyResolution", () => {
		const baseAnomaly: ApiAdminAnomalyItem = {
			id: "anom-1",
			kind: "rating_outlier",
			status: "open",
			metrics: {
				zScore: -2.45,
				mean: 4.5,
				stdDev: 0.8,
				windowDays: 30,
				sampleSize: 12,
			},
			reason: "Rating menyimpang",
			resolutionNote: null,
			resolvedAt: null,
			createdAt: "2026-11-18T00:00:00Z",
			place: { id: "p-1", slug: "megono", name: "Warung Megono" },
			review: { id: "rev-3", rating: 1, status: "published", body: "Buruk" },
			user: null,
		};

		assert.deepEqual(mapApiAnomaly(baseAnomaly), {
			id: "anom-1",
			placeId: "p-1",
			placeName: "Warung Megono",
			reviewId: "rev-3",
			zScore: -2.45,
			reason: "Rating menyimpang",
			detectedAt: "2026-11-18T00:00:00Z",
			resolution: "open",
		});

		assert.equal(
			mapApiAnomaly({ ...baseAnomaly, status: "dismissed" }).resolution,
			"cleared",
		);
		assert.equal(
			mapApiAnomaly({ ...baseAnomaly, status: "confirmed" }).resolution,
			"flagged_hold",
		);
	});

	it("maps contribution timeline actions to ContributionActivity types", () => {
		const timeline: ApiContributionsData["timeline"] = [
			{
				id: "t-1",
				action: "add_place",
				xpDelta: 50,
				summary: "Menambahkan Warung A",
				placeId: "p-1",
				placeSlug: "warung-a",
				placeName: "Warung A",
				createdAt: new Date("2026-11-19T00:00:00Z"),
			},
			{
				id: "t-2",
				action: "write_review",
				xpDelta: 20,
				summary: "Mengulas Warung A",
				placeId: "p-1",
				placeSlug: "warung-a",
				placeName: "Warung A",
				createdAt: new Date("2026-11-19T01:00:00Z"),
			},
			{
				id: "t-3",
				action: "add_photo",
				xpDelta: 15,
				summary: "Unggah foto",
				placeId: "p-1",
				placeSlug: "warung-a",
				placeName: "Warung A",
				createdAt: new Date("2026-11-19T02:00:00Z"),
			},
			{
				id: "t-4",
				action: "update_info",
				xpDelta: 10,
				summary: "Perbarui jam buka",
				placeId: "p-1",
				placeSlug: "warung-a",
				placeName: "Warung A",
				createdAt: new Date("2026-11-19T03:00:00Z"),
			},
		];

		assert.deepEqual(
			timeline.map((t) => mapApiContribution(t, "u-1").type),
			["place", "review", "photo", "edit"],
		);
		assert.equal(mapApiContribution(timeline[0], "u-1").userId, "u-1");
	});
});
