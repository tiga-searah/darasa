import type { PlaceWithMetrics } from "~/context/darasa-types";
import {
	parseOpeningHoursValue,
	parsePriceRangeValue,
	toEditableOpeningHours,
	toEditablePriceRange,
} from "~/lib/place-validation";
import type { BatangDistrict, CulinaryPlace, PlaceCategory } from "~/lib/types";
import {
	formatWhatsappAfter62,
	toStoredWhatsappNumber,
	validateWhatsappNumber,
} from "~/lib/whatsapp";

export interface AdminEditPlaceFormValues {
	name: string;
	category: PlaceCategory;
	district: BatangDistrict;
	address: string;
	lat: string;
	lng: string;
	openingHours: string;
	priceRange: string;
	phoneSuffix: string;
	description: string;
	status: "published" | "archived";
}

export type AdminEditPlaceUpdatePayload = Partial<
	Pick<
		CulinaryPlace,
		| "name"
		| "category"
		| "district"
		| "address"
		| "lat"
		| "lng"
		| "openingHours"
		| "priceRange"
		| "phone"
		| "description"
	>
> & { status?: "published" | "archived" };

export type AdminEditPlaceValidationResult =
	| {
			ok: true;
			payload: AdminEditPlaceUpdatePayload;
	  }
	| {
			ok: false;
			fieldErrors: Partial<Record<keyof AdminEditPlaceFormValues, string>>;
			summaryError: string;
	  };

export function toAdminEditPlaceDefaults(
	place: Pick<
		PlaceWithMetrics,
		| "name"
		| "category"
		| "district"
		| "address"
		| "lat"
		| "lng"
		| "openingHours"
		| "priceRange"
		| "phone"
		| "description"
		| "status"
	>,
): AdminEditPlaceFormValues {
	return {
		name: place.name,
		category: place.category,
		district: place.district,
		address: place.address,
		lat: String(place.lat),
		lng: String(place.lng),
		openingHours: toEditableOpeningHours(place.openingHours),
		priceRange: toEditablePriceRange(place.priceRange),
		phoneSuffix: formatWhatsappAfter62(place.phone ?? ""),
		description: place.description,
		status: place.status ?? "published",
	};
}

export function validateAndBuildAdminPlaceUpdate(
	values: AdminEditPlaceFormValues,
	fallback: { openingHours: string; priceRange: string },
): AdminEditPlaceValidationResult {
	if (values.name.trim().length < 2) {
		const message = "Nama tempat minimal 2 karakter.";
		return {
			ok: false,
			fieldErrors: { name: message },
			summaryError: message,
		};
	}

	const latTrimmed = values.lat.trim();
	const lngTrimmed = values.lng.trim();
	const parsedLat = Number(latTrimmed);
	const parsedLng = Number(lngTrimmed);

	if (
		!latTrimmed ||
		!lngTrimmed ||
		!Number.isFinite(parsedLat) ||
		!Number.isFinite(parsedLng)
	) {
		return {
			ok: false,
			fieldErrors: {
				...(!latTrimmed || !Number.isFinite(parsedLat)
					? { lat: "Latitude harus berupa angka yang valid." }
					: {}),
				...(!lngTrimmed || !Number.isFinite(parsedLng)
					? { lng: "Longitude harus berupa angka yang valid." }
					: {}),
			},
			summaryError:
				"Koordinat lintang dan bujur harus berupa angka yang valid.",
		};
	}

	let formattedHours = fallback.openingHours;
	if (values.openingHours.trim()) {
		const hoursCheck = parseOpeningHoursValue(values.openingHours);
		if (hoursCheck.error) {
			return {
				ok: false,
				fieldErrors: { openingHours: hoursCheck.error },
				summaryError: hoursCheck.error,
			};
		}
		formattedHours = hoursCheck.formatted;
	}

	let formattedPrice = fallback.priceRange;
	if (values.priceRange.trim()) {
		const priceCheck = parsePriceRangeValue(values.priceRange);
		if (priceCheck.error) {
			return {
				ok: false,
				fieldErrors: { priceRange: priceCheck.error },
				summaryError: priceCheck.error,
			};
		}
		formattedPrice = priceCheck.formatted;
	}

	const storedPhone = toStoredWhatsappNumber(values.phoneSuffix);
	if (storedPhone) {
		const waCheck = validateWhatsappNumber(storedPhone);
		if (!waCheck.valid) {
			const message =
				waCheck.error ?? "Masukkan nomor WhatsApp aktif yang valid.";
			return {
				ok: false,
				fieldErrors: { phoneSuffix: message },
				summaryError: message,
			};
		}
	}

	return {
		ok: true,
		payload: {
			name: values.name.trim(),
			category: values.category,
			district: values.district,
			address: values.address.trim(),
			lat: parsedLat,
			lng: parsedLng,
			openingHours: formattedHours,
			priceRange: formattedPrice,
			phone: storedPhone,
			description: values.description.trim(),
			status: values.status,
		},
	};
}
