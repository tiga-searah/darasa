import type { PlaceWithMetrics } from "~/context/darasa-types";
import {
	toEditableOpeningHours,
	toEditablePriceRange,
} from "~/lib/place-validation";
import type { BatangDistrict, PlaceCategory } from "~/lib/types";
import { formatWhatsappAfter62 } from "~/lib/whatsapp";

export interface UpdateInfoFormValues {
	name: string;
	category: PlaceCategory;
	district: BatangDistrict;
	address: string;
	hours: string;
	price: string;
	phoneSuffix: string;
	description: string;
	note: string;
}

export interface UpdateInfoChangedFields {
	name: boolean;
	category: boolean;
	district: boolean;
	address: boolean;
	hours: boolean;
	price: boolean;
	phone: boolean;
	description: boolean;
}

export function toUpdateInfoDefaults(
	place?: Pick<
		PlaceWithMetrics,
		| "name"
		| "category"
		| "district"
		| "address"
		| "openingHours"
		| "priceRange"
		| "phone"
		| "description"
	>,
): UpdateInfoFormValues {
	return {
		name: place?.name ?? "",
		category: place?.category ?? "Makanan berat",
		district: place?.district ?? "Batang Kota",
		address: place?.address ?? "",
		hours: toEditableOpeningHours(place?.openingHours ?? ""),
		price: toEditablePriceRange(place?.priceRange ?? ""),
		phoneSuffix: formatWhatsappAfter62(place?.phone ?? ""),
		description: place?.description ?? "",
		note: "",
	};
}

export function computeUpdateInfoChangedFields(
	values: UpdateInfoFormValues,
	place:
		| Pick<
				PlaceWithMetrics,
				| "name"
				| "category"
				| "district"
				| "address"
				| "openingHours"
				| "priceRange"
				| "phone"
				| "description"
		  >
		| undefined,
	isAdmin: boolean,
): UpdateInfoChangedFields {
	if (!place) {
		return {
			name: false,
			category: false,
			district: false,
			address: false,
			hours: false,
			price: false,
			phone: false,
			description: false,
		};
	}

	return {
		name: isAdmin && values.name.trim() !== place.name.trim(),
		category: isAdmin && values.category !== place.category,
		district: isAdmin && values.district !== place.district,
		address: values.address.trim() !== place.address.trim(),
		hours:
			values.hours.trim() !== toEditableOpeningHours(place.openingHours).trim(),
		price:
			values.price.trim() !== toEditablePriceRange(place.priceRange).trim(),
		phone:
			values.phoneSuffix.trim() !==
			formatWhatsappAfter62(place.phone ?? "").trim(),
		description: values.description.trim() !== place.description.trim(),
	};
}
