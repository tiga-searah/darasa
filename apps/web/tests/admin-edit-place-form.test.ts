import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	type AdminEditPlaceFormValues,
	toAdminEditPlaceDefaults,
	validateAndBuildAdminPlaceUpdate,
} from "../app/features/admin/utils/admin-edit-place-form";

function makeSamplePlace() {
	return {
		name: "Soto Bu Karmini",
		category: "Makanan berat" as const,
		district: "Batang Kota" as const,
		address: "Jl. Sudirman No. 12",
		lat: -6.9078,
		lng: 109.7302,
		openingHours: "06.00 - 15.00 WIB",
		priceRange: "Rp 12.000 - Rp 25.000",
		phone: "+628123456789",
		description: "Soto ayam kampung legendaris di pusat Batang.",
		status: "published" as const,
	};
}

describe("admin-edit-place-form helpers", () => {
	it("maps PlaceWithMetrics into editable react-hook-form defaults", () => {
		const defaults = toAdminEditPlaceDefaults(makeSamplePlace());
		assert.deepEqual(defaults, {
			name: "Soto Bu Karmini",
			category: "Makanan berat",
			district: "Batang Kota",
			address: "Jl. Sudirman No. 12",
			lat: "-6.9078",
			lng: "109.7302",
			openingHours: "06.00 - 15.00",
			priceRange: "12.000 - 25.000",
			phoneSuffix: "812-3456-789",
			description: "Soto ayam kampung legendaris di pusat Batang.",
			status: "published",
		});
	});

	it("validates coordinates, schedule, price range, and whatsapp number", () => {
		const base: AdminEditPlaceFormValues = toAdminEditPlaceDefaults(
			makeSamplePlace(),
		);

		const badName = validateAndBuildAdminPlaceUpdate(
			{ ...base, name: "A" },
			{
				openingHours: "06.00 - 15.00 WIB",
				priceRange: "Rp 12.000 - Rp 25.000",
			},
		);
		assert.equal(badName.ok, false);
		if (!badName.ok) {
			assert.ok(badName.fieldErrors.name);
		}

		const badCoords = validateAndBuildAdminPlaceUpdate(
			{ ...base, lat: "abc", lng: "" },
			{
				openingHours: "06.00 - 15.00 WIB",
				priceRange: "Rp 12.000 - Rp 25.000",
			},
		);
		assert.equal(badCoords.ok, false);
		if (!badCoords.ok) {
			assert.ok(badCoords.fieldErrors.lat);
			assert.ok(badCoords.fieldErrors.lng);
		}

		const badHours = validateAndBuildAdminPlaceUpdate(
			{ ...base, openingHours: "25.00 - 26.00" },
			{
				openingHours: "06.00 - 15.00 WIB",
				priceRange: "Rp 12.000 - Rp 25.000",
			},
		);
		assert.equal(badHours.ok, false);
		if (!badHours.ok) {
			assert.ok(badHours.fieldErrors.openingHours);
		}
	});

	it("builds normalized update payload and falls back to existing schedule/price when blank", () => {
		const base = toAdminEditPlaceDefaults(makeSamplePlace());
		const result = validateAndBuildAdminPlaceUpdate(
			{
				...base,
				name: "  Soto Ayam Bu Karmini  ",
				openingHours: "",
				priceRange: "",
				status: "archived",
			},
			{
				openingHours: "06.00 - 15.00 WIB",
				priceRange: "Rp 12.000 - Rp 25.000",
			},
		);

		assert.equal(result.ok, true);
		if (result.ok) {
			assert.equal(result.payload.name, "Soto Ayam Bu Karmini");
			assert.equal(result.payload.openingHours, "06.00 - 15.00 WIB");
			assert.equal(result.payload.priceRange, "Rp 12.000 - Rp 25.000");
			assert.equal(result.payload.status, "archived");
			assert.equal(result.payload.lat, -6.9078);
			assert.equal(result.payload.lng, 109.7302);
		}
	});
});
