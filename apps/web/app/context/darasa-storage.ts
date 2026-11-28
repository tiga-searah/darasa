import { PLACE_CATEGORIES } from "~/data/batang-places";
import type { PlaceCategory } from "~/lib/types";

const LEGACY_CATEGORY_MAP: Record<string, PlaceCategory> = {
	"Masakan Tradisional": "Makanan berat",
	"Kuliner Pesisir": "Makanan berat",
	"Warung Pekerja": "Makanan berat",
	"Kopi & Kafe": "Minuman",
	"Bakso & Mie": "Street food",
	"Jajanan & Oleh-oleh": "Dessert",
};

export function normalizeCategory(value: unknown): PlaceCategory {
	if (
		typeof value === "string" &&
		PLACE_CATEGORIES.includes(value as PlaceCategory)
	) {
		return value as PlaceCategory;
	}
	if (typeof value === "string" && value in LEGACY_CATEGORY_MAP) {
		return LEGACY_CATEGORY_MAP[value];
	}
	return "Makanan berat";
}

export function slugify(value: string): string {
	return (
		value
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "") || "kuliner-batang"
	);
}
