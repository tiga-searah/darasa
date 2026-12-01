import type { PlaceWithMetrics } from "~/context/darasa-types";
import type { ContributorLevelInfo } from "~/data/contribute-xp";
import type { ApiAdminUserItem } from "~/lib/api-client";
import { toIso } from "~/lib/api-mappers";
import { getContributorLevel } from "~/lib/contributor-xp";
import type { BusinessClaim, PlaceEditSuggestion } from "~/lib/types";

export const ROLE_BADGE_VARIANT: Record<
	ApiAdminUserItem["role"],
	"secondary" | "yellow" | "outline"
> = {
	user: "secondary",
	owner: "yellow",
	admin: "outline",
};

export function formatAdminUserDate(
	value: Date | string,
	includeTime = false,
): string {
	const date = new Date(toIso(value));
	if (Number.isNaN(date.getTime())) return "-";
	return date.toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
		...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
	});
}

export type FetchAdminUsersPage = (
	page: number,
	limit: number,
	signal?: AbortSignal,
) => Promise<{
	data: ApiAdminUserItem[];
	meta: { totalPages: number };
}>;

const LOOKUP_PAGE_LIMIT = 50;

/**
 * Scan paginated `/api/admin/users` responses to locate a user by ID when
 * `/admin/users/:userId` is opened directly without route state.
 */
export async function findAdminUserById(
	userId: string,
	fetchPage: FetchAdminUsersPage,
	signal?: AbortSignal,
): Promise<ApiAdminUserItem | null> {
	const targetId = userId.trim();
	if (!targetId) return null;

	let page = 1;
	let totalPages = 1;

	while (page <= totalPages) {
		if (signal?.aborted) return null;
		const res = await fetchPage(page, LOOKUP_PAGE_LIMIT, signal);
		const match = res.data.find((item) => item.id === targetId);
		if (match) return match;
		totalPages = Math.max(0, res.meta.totalPages);
		page += 1;
	}

	return null;
}

export interface StatusBreakdown<T> {
	items: T[];
	total: number;
	pending: number;
	approved: number;
	rejected: number;
}

export interface AdminUserStats {
	levelInfo: ContributorLevelInfo;
	submittedPlaces: PlaceWithMetrics[];
	suggestions: StatusBreakdown<PlaceEditSuggestion>;
	claims: StatusBreakdown<BusinessClaim>;
}

function summarizeByStatus<
	T extends { status: "pending" | "approved" | "rejected" },
>(items: T[]): StatusBreakdown<T> {
	let pending = 0;
	let approved = 0;
	let rejected = 0;
	for (const item of items) {
		if (item.status === "pending") pending += 1;
		else if (item.status === "approved") approved += 1;
		else if (item.status === "rejected") rejected += 1;
	}
	return {
		items,
		total: items.length,
		pending,
		approved,
		rejected,
	};
}

export function computeAdminUserStats(
	user: Pick<ApiAdminUserItem, "id" | "xpTotal">,
	input: {
		places: PlaceWithMetrics[];
		claims: BusinessClaim[];
		editSuggestions: PlaceEditSuggestion[];
	},
): AdminUserStats {
	const submittedPlaces = input.places.filter(
		(place) => place.submittedByUserId === user.id,
	);
	const userSuggestions = input.editSuggestions.filter(
		(suggestion) => suggestion.proposerId === user.id,
	);
	const userClaims = input.claims.filter(
		(claim) => claim.claimantUserId === user.id,
	);

	return {
		levelInfo: getContributorLevel(user.xpTotal),
		submittedPlaces,
		suggestions: summarizeByStatus(userSuggestions),
		claims: summarizeByStatus(userClaims),
	};
}
