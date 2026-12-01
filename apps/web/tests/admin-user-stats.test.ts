import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { PlaceWithMetrics } from "../app/context/darasa-types";
import {
	computeAdminUserStats,
	findAdminUserById,
	formatAdminUserDate,
	ROLE_BADGE_VARIANT,
} from "../app/features/admin/utils/admin-user-stats";
import type { ApiAdminUserItem } from "../app/lib/api-client";
import type { BusinessClaim, PlaceEditSuggestion } from "../app/lib/types";

function makeUser(overrides: Partial<ApiAdminUserItem> = {}): ApiAdminUserItem {
	return {
		id: "u-1",
		name: "Siti Aminah",
		email: "siti@darasa.id",
		role: "user",
		avatarUrl: null,
		xpTotal: 150,
		hasPassword: true,
		createdAt: new Date("2026-11-01T10:00:00Z"),
		updatedAt: new Date("2026-11-15T12:00:00Z"),
		...overrides,
	};
}

function makePlace(id: string, submittedByUserId: string): PlaceWithMetrics {
	return {
		id,
		slug: `place-${id}`,
		name: `Warung ${id}`,
		category: "Makanan berat",
		district: "Batang Kota",
		address: "Jl. Jenderal Sudirman",
		lat: -6.9,
		lng: 109.7,
		openingHours: "08.00 - 20.00 WIB",
		priceRange: "Rp 15.000 - Rp 25.000",
		description: "Enak",
		photos: [],
		views: 10,
		verificationStatus: "unverified",
		submittedByUserId,
		submittedByName: "Siti Aminah",
		createdAt: "2026-11-05T00:00:00.000Z",
		reviews: [],
		averageRating: 4.5,
		reviewCount: 2,
		exploreScore: 10,
		exploreBreakdown: {
			averageRating: 4.5,
			reviewCount: 2,
			recencyFactor: 1,
			verificationWeight: 1,
			totalScore: 10,
		},
		hiddenGemEligible: false,
		hiddenGemScore: 0,
	};
}

describe("ROLE_BADGE_VARIANT and formatAdminUserDate", () => {
	it("maps user roles to badge variants", () => {
		assert.equal(ROLE_BADGE_VARIANT.user, "secondary");
		assert.equal(ROLE_BADGE_VARIANT.owner, "yellow");
		assert.equal(ROLE_BADGE_VARIANT.admin, "outline");
	});

	it("formats valid dates and returns '-' for invalid dates", () => {
		assert.equal(formatAdminUserDate("not-a-date"), "-");
		const formatted = formatAdminUserDate(new Date("2026-11-12T08:00:00Z"));
		assert.notEqual(formatted, "-");
		assert.ok(formatted.includes("2026"));
	});
});

describe("findAdminUserById", () => {
	it("returns null immediately for empty userId without fetching", async () => {
		let calls = 0;
		const result = await findAdminUserById("", async () => {
			calls += 1;
			return { data: [], meta: { totalPages: 0 } };
		});
		assert.equal(result, null);
		assert.equal(calls, 0);
	});

	it("scans paginated responses and returns user from subsequent page", async () => {
		const requestedPages: number[] = [];
		const target = makeUser({ id: "u-target", name: "Target User" });

		const found = await findAdminUserById("u-target", async (page) => {
			requestedPages.push(page);
			if (page === 1) {
				return { data: [makeUser({ id: "u-other" })], meta: { totalPages: 2 } };
			}
			return { data: [target], meta: { totalPages: 2 } };
		});

		assert.deepEqual(requestedPages, [1, 2]);
		assert.equal(found?.id, "u-target");
		assert.equal(found?.name, "Target User");
	});

	it("returns null when user is not present in any page", async () => {
		const found = await findAdminUserById("u-missing", async () => ({
			data: [makeUser({ id: "u-1" })],
			meta: { totalPages: 1 },
		}));
		assert.equal(found, null);
	});

	it("stops scanning when AbortSignal is aborted", async () => {
		const controller = new AbortController();
		let calls = 0;
		const found = await findAdminUserById(
			"u-2",
			async (page) => {
				calls += 1;
				if (page === 1) controller.abort();
				return { data: [makeUser({ id: "u-1" })], meta: { totalPages: 3 } };
			},
			controller.signal,
		);
		assert.equal(found, null);
		assert.equal(calls, 1);
	});
});

describe("computeAdminUserStats", () => {
	it("computes level progress, submitted places, suggestions, and claims for target user", () => {
		const user = makeUser({ id: "u-1", xpTotal: 160 });
		const places = [makePlace("p-1", "u-1"), makePlace("p-2", "u-2")];
		const editSuggestions: PlaceEditSuggestion[] = [
			{
				id: "s-1",
				placeId: "p-1",
				placeSlug: "place-p-1",
				placeName: "Warung p-1",
				proposerId: "u-1",
				proposerName: "Siti Aminah",
				targetUserName: "Admin",
				proposedChanges: { phone: "+62812345" },
				previousValues: {},
				status: "approved",
				createdAt: "2026-11-10T00:00:00Z",
			},
			{
				id: "s-2",
				placeId: "p-2",
				placeSlug: "place-p-2",
				placeName: "Warung p-2",
				proposerId: "u-1",
				proposerName: "Siti Aminah",
				targetUserName: "Admin",
				proposedChanges: { address: "Baru" },
				previousValues: {},
				status: "pending",
				createdAt: "2026-11-11T00:00:00Z",
			},
			{
				id: "s-3",
				placeId: "p-2",
				placeSlug: "place-p-2",
				placeName: "Warung p-2",
				proposerId: "u-2",
				proposerName: "Lain",
				targetUserName: "Admin",
				proposedChanges: {},
				previousValues: {},
				status: "rejected",
				createdAt: "2026-11-12T00:00:00Z",
			},
		];
		const claims: BusinessClaim[] = [
			{
				id: "c-1",
				placeId: "p-1",
				placeName: "Warung p-1",
				claimantUserId: "u-1",
				claimantName: "Siti Aminah",
				claimantEmail: "siti@darasa.id",
				businessRole: "Pemilik",
				whatsappNumber: "081234",
				evidenceSummary: "NIB",
				status: "approved",
				submittedAt: "2026-11-08T00:00:00Z",
			},
			{
				id: "c-2",
				placeId: "p-2",
				placeName: "Warung p-2",
				claimantUserId: "u-2",
				claimantName: "Lain",
				claimantEmail: "lain@darasa.id",
				businessRole: "Pemilik",
				whatsappNumber: "089999",
				evidenceSummary: "SKU",
				status: "pending",
				submittedAt: "2026-11-09T00:00:00Z",
			},
		];

		const stats = computeAdminUserStats(user, {
			places,
			claims,
			editSuggestions,
		});

		assert.equal(stats.levelInfo.level, 2);
		assert.equal(stats.levelInfo.title, "Penjelajah Aktif");
		assert.equal(stats.submittedPlaces.length, 1);
		assert.equal(stats.submittedPlaces[0].id, "p-1");
		assert.equal(stats.suggestions.total, 2);
		assert.equal(stats.suggestions.approved, 1);
		assert.equal(stats.suggestions.pending, 1);
		assert.equal(stats.suggestions.rejected, 0);
		assert.equal(stats.claims.total, 1);
		assert.equal(stats.claims.approved, 1);
		assert.equal(stats.claims.pending, 0);
		assert.equal(stats.claims.rejected, 0);
	});
});
