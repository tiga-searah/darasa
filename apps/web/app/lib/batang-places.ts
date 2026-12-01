import { BATANG_DISTRICTS, LEGACY_DISTRICT_MAP } from "~/data/batang-places";
import type { BatangDistrict } from "~/lib/types";

const BATANG_DISTRICT_SET: ReadonlySet<string> = new Set(BATANG_DISTRICTS);

export function normalizeBatangDistrict(
	value: string | null | undefined,
): BatangDistrict {
	if (value && BATANG_DISTRICT_SET.has(value)) {
		return value as BatangDistrict;
	}
	if (value && value in LEGACY_DISTRICT_MAP) {
		return LEGACY_DISTRICT_MAP[value];
	}
	return "Batang Kota";
}
