import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_EXPLORE_FILTERS } from "../app/context/darasa-types";
import {
	BATANG_DISTRICTS,
	DISTRICT_COORDINATES,
} from "../app/data/batang-places";
import { PRICE_TIER_OPTIONS } from "../app/data/explore-filters";
import { normalizeBatangDistrict } from "../app/lib/batang-places";
import {
	buildExplorePlaceQuery,
	countActiveExploreFilters,
	getExploreFilterSignature,
	matchesPriceTier,
} from "../app/lib/explore-filters";

describe("normalizeBatangDistrict", () => {
	it("preserves known Batang districts and maps legacy names", () => {
		for (const district of BATANG_DISTRICTS) {
			assert.equal(normalizeBatangDistrict(district), district);
			assert.ok(DISTRICT_COORDINATES[district]);
		}
		assert.equal(normalizeBatangDistrict("Sigandu & Klidang"), "Kandeman");
	});

	it("falls back to Batang Kota for null, undefined, or unknown values", () => {
		assert.equal(normalizeBatangDistrict(null), "Batang Kota");
		assert.equal(normalizeBatangDistrict(undefined), "Batang Kota");
		assert.equal(normalizeBatangDistrict("Kecamatan Asing"), "Batang Kota");
	});
});

describe("explore-filters helpers", () => {
	it("defines declarative price tier options including all", () => {
		assert.equal(PRICE_TIER_OPTIONS[0]?.value, "all");
		assert.equal(PRICE_TIER_OPTIONS.length, 5);
	});

	it("matches Rupiah price ranges against price tiers", () => {
		assert.equal(matchesPriceTier("Rp 12.000 - Rp 20.000", "under_25k"), true);
		assert.equal(matchesPriceTier("Rp 30.000 - Rp 45.000", "under_25k"), false);
		assert.equal(matchesPriceTier("Rp 30.000 - Rp 45.000", "25k_50k"), true);
		assert.equal(matchesPriceTier("Rp 60.000 - Rp 90.000", "50k_100k"), true);
		assert.equal(matchesPriceTier("Rp 120.000", "over_100k"), true);
		assert.equal(matchesPriceTier("Gratis", "under_25k"), true);
	});

	it("counts active advanced filters and builds API query parameters", () => {
		assert.equal(countActiveExploreFilters(DEFAULT_EXPLORE_FILTERS), 0);

		const customFilters = {
			...DEFAULT_EXPLORE_FILTERS,
			category: "Makanan berat" as const,
			district: "Kandeman" as const,
			minRating: "4.0" as const,
			onlyHiddenGem: true,
		};

		assert.equal(countActiveExploreFilters(customFilters), 4);
		assert.equal(
			getExploreFilterSignature(customFilters, "  soto  "),
			"soto|Makanan berat|Kandeman|all|4.0|all|true|false|explore",
		);
		assert.deepEqual(
			buildExplorePlaceQuery(customFilters, "  soto  ", {
				page: 2,
				limit: 18,
			}),
			{
				q: "soto",
				category: "makanan-berat",
				district: "Kandeman",
				verified: undefined,
				minRating: 4,
				priceTier: undefined,
				onlyHiddenGem: "true",
				onlyBookmarked: undefined,
				sort: "explore",
				page: 2,
				limit: 18,
			},
		);
	});
});
