import { describe, expect, test } from "bun:test";
import type { Storage } from "../src/lib/ports";
import { requireStorage, storageFrom } from "../src/plugins/deps";

describe("deps plugin helpers", () => {
	test("extracts a valid storage adapter from Elysia context", () => {
		const storage: Storage = {
			presignPut: async () => "https://upload.example",
			presignGet: async () => "https://read.example",
			put: async () => {},
			get: async () => null,
			stat: async () => null,
			delete: async () => {},
			publicUrl: () => null,
		};
		const ctx = { deps: { storage } };
		expect(storageFrom(ctx)).toBe(storage);
		expect(requireStorage(ctx)).toBe(storage);
	});

	test("returns undefined or throws cleanly when storage is missing or malformed", () => {
		expect(storageFrom(null)).toBeUndefined();
		expect(storageFrom({})).toBeUndefined();
		expect(storageFrom({ deps: { storage: {} } })).toBeUndefined();
		expect(() => requireStorage({ deps: {} })).toThrow(
			"Storage dependency is missing",
		);
	});
});
