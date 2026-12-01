import {
	BATANG_DISTRICTS,
	BATANG_LAT_BOUNDS,
	BATANG_LNG_BOUNDS,
	PLACE_CATEGORIES,
} from "~/data/batang-places";
import {
	parseOpeningHoursValue,
	parsePriceRangeValue,
} from "~/lib/place-validation";
import type { BatangDistrict, PlaceCategory } from "~/lib/types";

export interface AddPlaceDraft {
	name: string;
	category: PlaceCategory;
	district: BatangDistrict;
	address: string;
	lat: string;
	lng: string;
	openingHours: string;
	priceRange: string;
	description: string;
	photoPreview: string;
	legalityDocumentName: string;
	legalityDocumentUrl: string;
}

export type AddPlaceErrorField =
	| "name"
	| "category"
	| "district"
	| "address"
	| "lat"
	| "lng"
	| "openingHours"
	| "priceRange"
	| "description"
	| "photo"
	| "legalityDocument";

export type AddPlaceErrors = Partial<Record<AddPlaceErrorField, string>>;

export interface AddPlaceValidationResult {
	errors: AddPlaceErrors;
	isValid: boolean;
	parsedLat: number;
	parsedLng: number;
	formattedOpeningHours: string;
	formattedPriceRange: string;
}

function validatePlaceTextFields(draft: AddPlaceDraft): AddPlaceErrors {
	const errors: AddPlaceErrors = {};

	const cleanName = draft.name.trim().replace(/\s+/g, " ");
	const nameLetterCount = (cleanName.match(/\p{L}/gu) ?? []).length;
	if (cleanName.length < 3 || cleanName.length > 120 || nameLetterCount < 2) {
		errors.name =
			"Nama tempat kuliner wajib diisi dengan huruf yang jelas (min. 3 karakter).";
	}

	if (!PLACE_CATEGORIES.includes(draft.category)) {
		errors.category = "Kategori tempat kuliner wajib dipilih.";
	}
	if (!BATANG_DISTRICTS.includes(draft.district)) {
		errors.district = "Kawasan Batang wajib dipilih.";
	}

	const cleanAddress = draft.address.trim().replace(/\s+/g, " ");
	const addressLetterCount = (cleanAddress.match(/\p{L}/gu) ?? []).length;
	if (
		cleanAddress.length < 6 ||
		cleanAddress.length > 250 ||
		addressLetterCount < 3
	) {
		errors.address =
			"Alamat atau patokan lokasi wajib diisi jelas (min. 6 karakter).";
	}

	const cleanDesc = draft.description.trim().replace(/\s+/g, " ");
	const descWords = cleanDesc ? cleanDesc.split(" ").filter(Boolean) : [];
	const descLetters = (cleanDesc.match(/\p{L}/gu) ?? []).length;
	const uniqueDescChars = new Set(cleanDesc.replace(/\s+/g, "").toLowerCase())
		.size;
	if (
		cleanDesc.length < 15 ||
		descWords.length < 3 ||
		descLetters < 10 ||
		uniqueDescChars < 5
	) {
		errors.description =
			"Deskripsi singkat wajib informatif (min. 15 karakter dan 3 kata).";
	}

	return errors;
}

function validatePlaceCoordinates(draft: AddPlaceDraft): {
	errors: AddPlaceErrors;
	parsedLat: number;
	parsedLng: number;
} {
	const errors: AddPlaceErrors = {};
	const latStr = draft.lat.trim();
	const lngStr = draft.lng.trim();
	const parsedLat = latStr ? Number(latStr) : Number.NaN;
	const parsedLng = lngStr ? Number(lngStr) : Number.NaN;

	if (
		!Number.isFinite(parsedLat) ||
		parsedLat < BATANG_LAT_BOUNDS.min ||
		parsedLat > BATANG_LAT_BOUNDS.max
	) {
		errors.lat = `Latitude wajib berada di wilayah Batang (${BATANG_LAT_BOUNDS.min} s.d. ${BATANG_LAT_BOUNDS.max}).`;
	}
	if (
		!Number.isFinite(parsedLng) ||
		parsedLng < BATANG_LNG_BOUNDS.min ||
		parsedLng > BATANG_LNG_BOUNDS.max
	) {
		errors.lng = `Longitude wajib berada di wilayah Batang (${BATANG_LNG_BOUNDS.min} s.d. ${BATANG_LNG_BOUNDS.max}).`;
	}

	return { errors, parsedLat, parsedLng };
}

function validatePlaceAttachments(draft: AddPlaceDraft): AddPlaceErrors {
	const errors: AddPlaceErrors = {};
	const photo = draft.photoPreview.trim();
	const hasValidPhoto =
		photo.startsWith("data:image/") || photo.startsWith("/images/");
	if (!hasValidPhoto) {
		errors.photo = "Foto tempat kuliner wajib diunggah.";
	}

	const legalityUrl = draft.legalityDocumentUrl.trim();
	if (
		legalityUrl &&
		!legalityUrl.startsWith("data:application/pdf") &&
		!legalityUrl.startsWith("data:image/")
	) {
		errors.legalityDocument =
			"Format surat legalitas tidak valid. Unggah PDF, JPG, PNG, atau WebP.";
	}

	return errors;
}

export function validateAddPlaceDraft(
	draft: AddPlaceDraft,
): AddPlaceValidationResult {
	const textErrors = validatePlaceTextFields(draft);
	const {
		errors: coordinateErrors,
		parsedLat,
		parsedLng,
	} = validatePlaceCoordinates(draft);
	const hoursCheck = parseOpeningHoursValue(draft.openingHours);
	const priceCheck = parsePriceRangeValue(draft.priceRange);
	const attachmentErrors = validatePlaceAttachments(draft);

	const errors: AddPlaceErrors = {
		...textErrors,
		...coordinateErrors,
		...attachmentErrors,
		...(hoursCheck.error ? { openingHours: hoursCheck.error } : {}),
		...(priceCheck.error ? { priceRange: priceCheck.error } : {}),
	};

	return {
		errors,
		isValid: Object.keys(errors).length === 0,
		parsedLat,
		parsedLng,
		formattedOpeningHours: hoursCheck.formatted,
		formattedPriceRange: priceCheck.formatted,
	};
}
