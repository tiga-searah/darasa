import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	computeUpdateInfoChangedFields,
	toUpdateInfoDefaults,
} from "../app/features/contributions/utils/update-info-form";

function makePlace() {
	return {
		name: "Warung Megono Pak Hadi",
		category: "Makanan berat" as const,
		district: "Batang Kota" as const,
		address: "Jl. Pemuda No. 4",
		openingHours: "07.00 - 14.00 WIB",
		priceRange: "Rp 10.000 - Rp 20.000",
		phone: "+628123456789",
		description: "Nasi megono hangat dengan tempe mendoan.",
	};
}

describe("update-info-form helpers", () => {
	it("maps place details into editable defaults and handles undefined place", () => {
		const place = makePlace();
		assert.deepEqual(toUpdateInfoDefaults(place), {
			name: "Warung Megono Pak Hadi",
			category: "Makanan berat",
			district: "Batang Kota",
			address: "Jl. Pemuda No. 4",
			hours: "07.00 - 14.00",
			price: "10.000 - 20.000",
			phoneSuffix: "812-3456-789",
			description: "Nasi megono hangat dengan tempe mendoan.",
			note: "",
		});

		assert.equal(toUpdateInfoDefaults(undefined).name, "");
	});

	it("detects admin-only and contributor-editable field changes accurately", () => {
		const place = makePlace();
		const defaults = toUpdateInfoDefaults(place);

		const modified = {
			...defaults,
			name: "Warung Megono Baru",
			address: "Jl. Pemuda No. 10",
		};

		const nonAdminChanges = computeUpdateInfoChangedFields(
			modified,
			place,
			false,
		);
		assert.equal(nonAdminChanges.name, false);
		assert.equal(nonAdminChanges.address, true);

		const adminChanges = computeUpdateInfoChangedFields(modified, place, true);
		assert.equal(adminChanges.name, true);
		assert.equal(adminChanges.address, true);
	});
});
