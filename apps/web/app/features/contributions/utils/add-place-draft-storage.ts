import { DISTRICT_COORDINATES, PLACE_CATEGORIES } from "~/data/batang-places";
import { normalizeBatangDistrict } from "~/lib/batang-places";
import type { BatangDistrict, PlaceCategory } from "~/lib/types";
import type { AddPlaceDraft } from "./add-place-validation";

export const ADD_PLACE_DRAFT_STORAGE_KEY = "darasa_add_place_draft_v1";

const DEFAULT_CATEGORY: PlaceCategory = "Makanan berat";
const DEFAULT_DISTRICT: BatangDistrict = "Batang Kota";

export function createDefaultAddPlaceDraft(prefillName = ""): AddPlaceDraft {
	return {
		name: prefillName,
		category: DEFAULT_CATEGORY,
		district: DEFAULT_DISTRICT,
		address: "",
		lat: String(DISTRICT_COORDINATES[DEFAULT_DISTRICT].lat),
		lng: String(DISTRICT_COORDINATES[DEFAULT_DISTRICT].lng),
		openingHours: "",
		priceRange: "",
		description: "",
		photoPreview: "",
		legalityDocumentName: "",
		legalityDocumentUrl: "",
	};
}

export function isDistrictDefaultCoords(
	draft: Pick<AddPlaceDraft, "district" | "lat" | "lng">,
): boolean {
	const coords = DISTRICT_COORDINATES[draft.district];
	return draft.lat === String(coords.lat) && draft.lng === String(coords.lng);
}

export function isDefaultAddPlaceDraft(draft: AddPlaceDraft): boolean {
	const base = createDefaultAddPlaceDraft();
	return (
		draft.name === base.name &&
		draft.category === base.category &&
		draft.district === base.district &&
		draft.address === base.address &&
		draft.lat === base.lat &&
		draft.lng === base.lng &&
		draft.openingHours === base.openingHours &&
		draft.priceRange === base.priceRange &&
		draft.description === base.description &&
		draft.photoPreview === base.photoPreview &&
		draft.legalityDocumentName === base.legalityDocumentName &&
		draft.legalityDocumentUrl === base.legalityDocumentUrl
	);
}

function asString(value: unknown, fallback = ""): string {
	return typeof value === "string" ? value : fallback;
}

export function parseAddPlaceDraft(raw: string | null): AddPlaceDraft | null {
	if (!raw) return null;
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
			return null;
		}
		const obj = parsed as Record<string, unknown>;
		const district = normalizeBatangDistrict(
			typeof obj.district === "string" ? obj.district : undefined,
		);
		const category = PLACE_CATEGORIES.includes(obj.category as PlaceCategory)
			? (obj.category as PlaceCategory)
			: DEFAULT_CATEGORY;
		const defaultCoords = DISTRICT_COORDINATES[district];

		return {
			name: asString(obj.name),
			category,
			district,
			address: asString(obj.address),
			lat: asString(obj.lat, String(defaultCoords.lat)),
			lng: asString(obj.lng, String(defaultCoords.lng)),
			openingHours: asString(obj.openingHours),
			priceRange: asString(obj.priceRange),
			description: asString(obj.description),
			photoPreview: asString(obj.photoPreview),
			legalityDocumentName: asString(obj.legalityDocumentName),
			legalityDocumentUrl: asString(obj.legalityDocumentUrl),
		};
	} catch {
		return null;
	}
}

function getDefaultStorage(): Storage | null {
	if (typeof window === "undefined") return null;
	try {
		return window.localStorage;
	} catch {
		return null;
	}
}

export function loadAddPlaceDraft(
	storage: Pick<Storage, "getItem"> | null = getDefaultStorage(),
): AddPlaceDraft | null {
	if (!storage) return null;
	try {
		return parseAddPlaceDraft(storage.getItem(ADD_PLACE_DRAFT_STORAGE_KEY));
	} catch {
		return null;
	}
}

export function saveAddPlaceDraft(
	draft: AddPlaceDraft,
	storage: Pick<Storage, "setItem" | "removeItem"> | null = getDefaultStorage(),
): void {
	if (!storage) return;
	if (isDefaultAddPlaceDraft(draft)) {
		clearAddPlaceDraft(storage);
		return;
	}

	const candidates: AddPlaceDraft[] = [draft];
	if (draft.legalityDocumentUrl) {
		candidates.push({
			...draft,
			legalityDocumentName: "",
			legalityDocumentUrl: "",
		});
	}
	if (draft.photoPreview || draft.legalityDocumentUrl) {
		candidates.push({
			...draft,
			photoPreview: "",
			legalityDocumentName: "",
			legalityDocumentUrl: "",
		});
	}

	for (const candidate of candidates) {
		try {
			storage.setItem(ADD_PLACE_DRAFT_STORAGE_KEY, JSON.stringify(candidate));
			return;
		} catch {
			// Retry without oversized binary data URLs if storage quota is exceeded.
		}
	}
}

export function clearAddPlaceDraft(
	storage: Pick<Storage, "removeItem"> | null = getDefaultStorage(),
): void {
	if (!storage) return;
	try {
		storage.removeItem(ADD_PLACE_DRAFT_STORAGE_KEY);
	} catch {
		// Ignore storage access errors.
	}
}
