import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isNavItemActive } from "../app/components/shell/nav-helpers";
import {
	ADD_PLACE_DRAFT_STORAGE_KEY,
	clearAddPlaceDraft,
	createDefaultAddPlaceDraft,
	isDistrictDefaultCoords,
	loadAddPlaceDraft,
	parseAddPlaceDraft,
	saveAddPlaceDraft,
} from "../app/features/contributions/utils/add-place-draft-storage";

function createMemoryStorage(maxChars?: number) {
	const map = new Map<string, string>();
	return {
		getItem(key: string) {
			return map.get(key) ?? null;
		},
		setItem(key: string, value: string) {
			if (maxChars !== undefined && value.length > maxChars) {
				throw new Error("QuotaExceededError");
			}
			map.set(key, value);
		},
		removeItem(key: string) {
			map.delete(key);
		},
	};
}

describe("isNavItemActive", () => {
	it("keeps Verifikasi Admin and Pengguna mutually exclusive", () => {
		assert.equal(isNavItemActive("/admin", "/admin"), true);
		assert.equal(isNavItemActive("/admin", "/admin/places/soto/edit"), true);
		assert.equal(isNavItemActive("/admin", "/admin/users"), false);
		assert.equal(isNavItemActive("/admin", "/admin/users/u-1"), false);

		assert.equal(isNavItemActive("/admin/users", "/admin/users"), true);
		assert.equal(isNavItemActive("/admin/users", "/admin/users/u-1"), true);
		assert.equal(isNavItemActive("/admin/users", "/admin"), false);
	});

	it("handles home and standard routes", () => {
		assert.equal(isNavItemActive("/", "/"), true);
		assert.equal(isNavItemActive("/", "/explore"), false);
		assert.equal(isNavItemActive("/contribute", "/contribute/add-place"), true);
		assert.equal(isNavItemActive("/owner", "/owner"), true);
	});
});

describe("add-place-draft-storage", () => {
	it("saves, loads, and clears non-default drafts", () => {
		const storage = createMemoryStorage();
		const draft = {
			...createDefaultAddPlaceDraft(),
			name: "Warung Megono",
			address: "Jl. Pemuda No. 12",
		};

		saveAddPlaceDraft(draft, storage);
		assert.ok(storage.getItem(ADD_PLACE_DRAFT_STORAGE_KEY));

		const loaded = loadAddPlaceDraft(storage);
		assert.deepEqual(loaded, draft);

		clearAddPlaceDraft(storage);
		assert.equal(loadAddPlaceDraft(storage), null);
	});

	it("removes storage when saving an unmodified default draft", () => {
		const storage = createMemoryStorage();
		saveAddPlaceDraft(
			{ ...createDefaultAddPlaceDraft(), name: "Sementara" },
			storage,
		);
		assert.ok(storage.getItem(ADD_PLACE_DRAFT_STORAGE_KEY));

		saveAddPlaceDraft(createDefaultAddPlaceDraft(), storage);
		assert.equal(storage.getItem(ADD_PLACE_DRAFT_STORAGE_KEY), null);
	});

	it("falls back to stripping oversized attachments when storage quota is exceeded", () => {
		const storage = createMemoryStorage(500);
		const draft = {
			...createDefaultAddPlaceDraft(),
			name: "Warung Soto",
			photoPreview: `data:image/png;base64,${"A".repeat(1000)}`,
			legalityDocumentName: "nib.pdf",
			legalityDocumentUrl: `data:application/pdf;base64,${"B".repeat(1000)}`,
		};

		saveAddPlaceDraft(draft, storage);
		const loaded = loadAddPlaceDraft(storage);
		assert.equal(loaded?.name, "Warung Soto");
		assert.equal(loaded?.photoPreview, "");
		assert.equal(loaded?.legalityDocumentUrl, "");
	});

	it("safely ignores malformed JSON and normalizes invalid enums", () => {
		assert.equal(parseAddPlaceDraft("{broken-json"), null);
		const parsed = parseAddPlaceDraft(
			JSON.stringify({
				name: "Kedai Kopi",
				category: "Kategori Tidak Ada",
				district: "Kecamatan Tidak Ada",
			}),
		);
		assert.equal(parsed?.name, "Kedai Kopi");
		assert.equal(parsed?.category, "Makanan berat");
		assert.equal(parsed?.district, "Batang Kota");
		assert.equal(isDistrictDefaultCoords(createDefaultAddPlaceDraft()), true);

		const legacyDistrict = parseAddPlaceDraft(
			JSON.stringify({
				name: "Warung Pantai",
				district: "Sigandu & Klidang",
			}),
		);
		assert.equal(legacyDistrict?.district, "Kandeman");
	});
});
