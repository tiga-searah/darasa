import type { BatangDistrict, PlaceCategory } from "../lib/types";

export const PLACE_CATEGORIES: PlaceCategory[] = [
	"Makanan berat",
	"Minuman",
	"Street food",
	"Dessert",
];

export const BATANG_DISTRICTS: BatangDistrict[] = [
	"Batang Kota",
	"KITB / Gringsing",
	"Kandeman",
	"Bandar",
	"Limpung",
	"Subah",
	"Tulis",
];

export const LEGACY_DISTRICT_MAP: Record<string, BatangDistrict> = {
	"Sigandu & Klidang": "Kandeman",
};

export function normalizeBatangDistrict(
	value: string | null | undefined,
): BatangDistrict {
	if (value && BATANG_DISTRICTS.includes(value as BatangDistrict)) {
		return value as BatangDistrict;
	}
	if (value && value in LEGACY_DISTRICT_MAP) {
		return LEGACY_DISTRICT_MAP[value];
	}
	return "Batang Kota";
}

export const DISTRICT_COORDINATES: Record<
	BatangDistrict,
	{ lat: number; lng: number }
> = {
	"Batang Kota": { lat: -6.9078, lng: 109.7302 },
	"KITB / Gringsing": { lat: -6.9562, lng: 109.9564 },
	Kandeman: { lat: -6.9125, lng: 109.7667 },
	Bandar: { lat: -7.0265, lng: 109.7962 },
	Limpung: { lat: -7.0188, lng: 109.9214 },
	Subah: { lat: -6.9701, lng: 109.8823 },
	Tulis: { lat: -6.9324, lng: 109.8118 },
};
