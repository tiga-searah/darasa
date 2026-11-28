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
	"Sigandu & Klidang",
	"Bandar",
	"Limpung",
	"Subah",
	"Tulis",
];

export const DISTRICT_COORDINATES: Record<
	BatangDistrict,
	{ lat: number; lng: number }
> = {
	"Batang Kota": { lat: -6.9078, lng: 109.7302 },
	"KITB / Gringsing": { lat: -6.9562, lng: 109.9564 },
	"Sigandu & Klidang": { lat: -6.8891, lng: 109.7495 },
	Bandar: { lat: -7.0265, lng: 109.7962 },
	Limpung: { lat: -7.0188, lng: 109.9214 },
	Subah: { lat: -6.9701, lng: 109.8823 },
	Tulis: { lat: -6.9324, lng: 109.8118 },
};
