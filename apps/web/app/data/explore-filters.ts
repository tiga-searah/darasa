import type {
	ExploreMinRating,
	ExplorePriceTier,
	ExploreSortOption,
} from "~/context/darasa-types";
import type { VerificationStatus } from "~/lib/types";

export const SORT_LABELS: Readonly<Record<ExploreSortOption, string>> = {
	explore: "Explore Score",
	rating: "Rating Tertinggi",
	reviews: "Ulasan Terbanyak",
	views: "Paling Sering Dilihat",
	newest: "Terbaru Ditambahkan",
	az: "Nama A-Z",
	za: "Nama Z-A",
};

export const MIN_RATING_OPTIONS: ReadonlyArray<{
	readonly value: ExploreMinRating;
	readonly label: string;
}> = [
	{ value: "all", label: "Semua Rating" },
	{ value: "2.0", label: "2.0+" },
	{ value: "2.5", label: "2.5+" },
	{ value: "3.0", label: "3.0+" },
	{ value: "3.5", label: "3.5+" },
	{ value: "4.0", label: "4.0+" },
	{ value: "4.5", label: "4.5+" },
];

export const PRICE_TIER_LABELS: Readonly<
	Record<Exclude<ExplorePriceTier, "all">, string>
> = {
	under_25k: "< Rp 25.000",
	"25k_50k": "Rp 25.000 - Rp 50.000",
	"50k_100k": "Rp 50.000 - Rp 100.000",
	over_100k: "> Rp 100.000",
};

export const PRICE_TIER_OPTIONS: ReadonlyArray<{
	readonly value: ExplorePriceTier;
	readonly label: string;
}> = [
	{ value: "all", label: "Semua Harga" },
	{ value: "under_25k", label: "< Rp 25.000" },
	{ value: "25k_50k", label: "Rp 25.000 - Rp 50.000" },
	{ value: "50k_100k", label: "Rp 50.000 - Rp 100.000" },
	{ value: "over_100k", label: "> Rp 100.000" },
];

export const VERIFICATION_LABELS: Readonly<Record<VerificationStatus, string>> =
	{
		owner_verified: "Terverifikasi Pemilik",
		community_verified: "Terverifikasi Komunitas",
		unverified: "Belum Terverifikasi",
	};
