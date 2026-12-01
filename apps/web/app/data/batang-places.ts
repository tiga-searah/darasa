import type { BatangDistrict, PlaceCategory } from "~/lib/types";

export const PLACE_CATEGORIES: readonly PlaceCategory[] = [
	"Makanan berat",
	"Minuman",
	"Street food",
	"Dessert",
];

export const BATANG_DISTRICTS: readonly BatangDistrict[] = [
	"Batang Kota",
	"KITB / Gringsing",
	"Kandeman",
	"Bandar",
	"Limpung",
	"Subah",
	"Tulis",
];

export const LEGACY_DISTRICT_MAP: Readonly<Record<string, BatangDistrict>> = {
	"Sigandu & Klidang": "Kandeman",
};

export const BATANG_LAT_BOUNDS = { min: -7.23, max: -6.85 } as const;
export const BATANG_LNG_BOUNDS = { min: 109.63, max: 110.08 } as const;

export const DISTRICT_COORDINATES: Readonly<
	Record<BatangDistrict, { readonly lat: number; readonly lng: number }>
> = {
	"Batang Kota": { lat: -6.9078, lng: 109.7302 },
	"KITB / Gringsing": { lat: -6.9562, lng: 109.9564 },
	Kandeman: { lat: -6.9125, lng: 109.7667 },
	Bandar: { lat: -7.0265, lng: 109.7962 },
	Limpung: { lat: -7.0188, lng: 109.9214 },
	Subah: { lat: -6.9701, lng: 109.8823 },
	Tulis: { lat: -6.9324, lng: 109.8118 },
};
