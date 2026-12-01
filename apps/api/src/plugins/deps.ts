import type { Storage } from "../lib/ports";

function isStorageLike(value: unknown): value is Storage {
	if (!value || typeof value !== "object") return false;
	return (
		"presignPut" in value &&
		typeof value.presignPut === "function" &&
		"presignGet" in value &&
		typeof value.presignGet === "function" &&
		"put" in value &&
		typeof value.put === "function" &&
		"get" in value &&
		typeof value.get === "function" &&
		"stat" in value &&
		typeof value.stat === "function" &&
		"delete" in value &&
		typeof value.delete === "function" &&
		"publicUrl" in value &&
		typeof value.publicUrl === "function"
	);
}

/**
 * `deps` is decorated on the root app and resolved there, so child route plugins
 * only read it; a per-request fallback would rebuild the S3 adapter every time.
 */
export function storageFrom(ctx: unknown): Storage | undefined {
	if (!ctx || typeof ctx !== "object" || !("deps" in ctx)) return undefined;
	const { deps } = ctx;
	if (!deps || typeof deps !== "object" || !("storage" in deps)) {
		return undefined;
	}
	return isStorageLike(deps.storage) ? deps.storage : undefined;
}

export function requireStorage(ctx: unknown): Storage {
	const storage = storageFrom(ctx);
	if (!storage) throw new Error("Storage dependency is missing");
	return storage;
}
