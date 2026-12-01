import type {
	ExploreFilters,
	ExplorePriceTier,
	PlaceWithMetrics,
} from "~/context/darasa-types";
import { toCategorySlug } from "~/lib/api-mappers";

function parsePriceBounds(
	priceRange: string,
): { min: number; max: number } | null {
	const matches = priceRange.match(/\d[\d.]*(?:\s*(?:rb|ribu|k))?/gi);
	if (!matches || matches.length === 0) return null;
	const numbers = matches
		.map((raw) => {
			const hasThousandSuffix = /(?:rb|ribu|k)$/i.test(raw.trim());
			const value = Number.parseInt(raw.replace(/[^\d]/g, ""), 10);
			if (Number.isNaN(value)) return Number.NaN;
			return hasThousandSuffix && value < 1000 ? value * 1000 : value;
		})
		.filter((n) => !Number.isNaN(n));
	if (numbers.length === 0) return null;
	return { min: Math.min(...numbers), max: Math.max(...numbers) };
}

export function matchesPriceTier(
	priceRange: string,
	tier: ExplorePriceTier,
): boolean {
	if (tier === "all") return true;
	const bounds = parsePriceBounds(priceRange);
	if (bounds === null) return true;
	switch (tier) {
		case "under_25k":
			return bounds.min <= 25000;
		case "25k_50k":
			return bounds.max > 25000 && bounds.min <= 50000;
		case "50k_100k":
			return bounds.max > 50000 && bounds.min <= 100000;
		case "over_100k":
			return bounds.max > 100000;
	}
}

export function filterAndSortExplorePlaces(
	places: readonly PlaceWithMetrics[],
	filters: ExploreFilters,
	bookmarkedPlaceIds: readonly string[],
): PlaceWithMetrics[] {
	const q = filters.keyword.trim().toLowerCase();
	return places
		.filter((place) => {
			if (q) {
				const haystack =
					`${place.name} ${place.category} ${place.district} ${place.address} ${place.description}`.toLowerCase();
				if (!haystack.includes(q)) return false;
			}
			if (filters.category !== "all" && place.category !== filters.category) {
				return false;
			}
			if (filters.district !== "all" && place.district !== filters.district) {
				return false;
			}
			if (
				filters.verification !== "all" &&
				place.verificationStatus !== filters.verification
			) {
				return false;
			}
			if (filters.minRating !== "all") {
				const threshold = Number.parseFloat(filters.minRating);
				if (place.averageRating < threshold) return false;
			}
			if (!matchesPriceTier(place.priceRange, filters.priceTier)) return false;
			if (filters.onlyHiddenGem && !place.hiddenGemEligible) return false;
			if (filters.onlyBookmarked && !bookmarkedPlaceIds.includes(place.id)) {
				return false;
			}
			return true;
		})
		.sort((a, b) => {
			switch (filters.sortBy) {
				case "rating":
					return (
						b.averageRating - a.averageRating || b.reviewCount - a.reviewCount
					);
				case "reviews":
					return b.reviewCount - a.reviewCount;
				case "views":
					return b.views - a.views || b.reviewCount - a.reviewCount;
				case "newest":
					return Date.parse(b.createdAt) - Date.parse(a.createdAt);
				case "az":
					return a.name.localeCompare(b.name, "id", { sensitivity: "base" });
				case "za":
					return b.name.localeCompare(a.name, "id", { sensitivity: "base" });
				default:
					return b.exploreScore - a.exploreScore;
			}
		});
}

/** Counts non-default advanced filter selections (excluding keyword and sort). */
export function countActiveExploreFilters(filters: ExploreFilters): number {
	return (
		(filters.category !== "all" ? 1 : 0) +
		(filters.district !== "all" ? 1 : 0) +
		(filters.verification !== "all" ? 1 : 0) +
		(filters.minRating !== "all" ? 1 : 0) +
		(filters.priceTier !== "all" ? 1 : 0) +
		(filters.onlyHiddenGem ? 1 : 0) +
		(filters.onlyBookmarked ? 1 : 0)
	);
}

/** Stable cache/pagination signature for an Explore-style filter state. */
export function getExploreFilterSignature(
	filters: ExploreFilters,
	debouncedKeyword: string,
): string {
	return `${debouncedKeyword.trim()}|${filters.category}|${filters.district}|${filters.verification}|${filters.minRating}|${filters.priceTier}|${filters.onlyHiddenGem}|${filters.onlyBookmarked}|${filters.sortBy}`;
}

/** Serializes Explore-style filter state into API query parameters. */
export function buildExplorePlaceQuery(
	filters: ExploreFilters,
	debouncedKeyword: string,
	pagination: { page: number; limit: number },
) {
	return {
		q: debouncedKeyword.trim() || undefined,
		category:
			filters.category !== "all" ? toCategorySlug(filters.category) : undefined,
		district: filters.district !== "all" ? filters.district : undefined,
		verified: filters.verification !== "all" ? filters.verification : undefined,
		minRating:
			filters.minRating !== "all" ? Number(filters.minRating) : undefined,
		priceTier: filters.priceTier !== "all" ? filters.priceTier : undefined,
		onlyHiddenGem: filters.onlyHiddenGem ? ("true" as const) : undefined,
		onlyBookmarked: filters.onlyBookmarked ? ("true" as const) : undefined,
		sort: filters.sortBy,
		page: pagination.page,
		limit: pagination.limit,
	};
}
