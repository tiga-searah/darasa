import { type Treaty, treaty } from "@elysia/eden";
import type { App } from "../../../api/src/app";

export class ApiClientError extends Error {
	status: number;
	code: string;
	fields?: Record<string, string>;

	constructor(
		status: number,
		code: string,
		message: string,
		fields?: Record<string, string>,
	) {
		super(message);
		this.name = "ApiClientError";
		this.status = status;
		this.code = code;
		this.fields = fields;
	}
}

function getApiOrigin(): string {
	const configured = import.meta.env?.VITE_API_URL;
	if (configured) return configured;
	if (typeof window !== "undefined" && window.location?.origin) {
		return window.location.origin;
	}
	return "http://localhost:3000";
}

export function createEdenClient() {
	return treaty<App>(getApiOrigin(), {
		fetch: { credentials: "include" },
		parseDate: false,
		fetcher: ((input, init) => globalThis.fetch(input, init)) as typeof fetch,
	});
}

const _edenTypeRef = null as unknown as ReturnType<typeof createEdenClient>;

async function unwrap<T>(
	promise: Promise<{
		data: T;
		error: { status: unknown; value: unknown } | null;
	}>,
): Promise<NonNullable<T>> {
	const { data, error } = await promise;
	if (error) {
		const status = typeof error.status === "number" ? error.status : 500;
		let code = "HTTP_ERROR";
		let message = `Request failed (${status})`;
		let fields: Record<string, string> | undefined;

		const raw = error.value;
		if (raw && typeof raw === "object" && "error" in raw) {
			const errObj = (
				raw as {
					error?: {
						code?: string;
						message?: string;
						fields?: Record<string, string>;
					};
				}
			).error;
			if (errObj?.code) code = errObj.code;
			if (errObj?.message) message = errObj.message;
			if (errObj?.fields) fields = errObj.fields;
		} else if (typeof raw === "string" && raw.length > 0) {
			message = raw;
		}

		throw new ApiClientError(status, code, message, fields);
	}
	return data as NonNullable<T>;
}

export type ApiUser = Treaty.Data<typeof _edenTypeRef.api.auth.me.get>["data"];
export type ApiCategory = Treaty.Data<
	typeof _edenTypeRef.api.categories.get
>["data"][number];
export type ApiPlaceListItem = Treaty.Data<
	typeof _edenTypeRef.api.places.get
>["data"][number];
export type ApiPlaceDetail = Treaty.Data<
	ReturnType<typeof _edenTypeRef.api.places>["get"]
>["data"];
export type ApiReviewItem = Treaty.Data<
	ReturnType<typeof _edenTypeRef.api.places>["reviews"]["get"]
>["data"][number];
export type ApiClaimItem = Treaty.Data<
	ReturnType<typeof _edenTypeRef.api.places>["claims"]["post"]
>["data"];
export type ApiMyClaimItem = Treaty.Data<
	typeof _edenTypeRef.api.claims.mine.get
>["data"][number];
export type ApiAdminClaimItem = Treaty.Data<
	typeof _edenTypeRef.api.admin.claims.get
>["data"][number];
export type ApiOwnerPlaceItem = Treaty.Data<
	typeof _edenTypeRef.api.owner.places.get
>["data"][number];
export type ApiAdminPlaceItem = Treaty.Data<
	typeof _edenTypeRef.api.admin.places.get
>["data"][number];
export type ApiAdminAnomalyItem = Treaty.Data<
	typeof _edenTypeRef.api.admin.anomalies.get
>["data"][number];
export type ApiAdminSummary = Treaty.Data<
	typeof _edenTypeRef.api.admin.summary.get
>["data"];
export type ApiAdminSuggestionItem = Treaty.Data<
	typeof _edenTypeRef.api.admin.suggestions.get
>["data"][number];
export type ApiAdminUserItem = Treaty.Data<
	typeof _edenTypeRef.api.admin.users.get
>["data"][number];
export type ApiContributionsData = Treaty.Data<
	typeof _edenTypeRef.api.me.contributions.get
>["data"];

export const api = {
	auth: {
		me: () => unwrap(createEdenClient().api.auth.me.get()),
		login: (body: Parameters<typeof _edenTypeRef.api.auth.login.post>[0]) =>
			unwrap(createEdenClient().api.auth.login.post(body)),
		register: (
			body: Parameters<typeof _edenTypeRef.api.auth.register.post>[0],
		) => unwrap(createEdenClient().api.auth.register.post(body)),
		updateProfile: (
			body: Parameters<typeof _edenTypeRef.api.auth.me.patch>[0],
		) => unwrap(createEdenClient().api.auth.me.patch(body)),
		logout: () => unwrap(createEdenClient().api.auth.logout.post()),
	},
	categories: {
		list: () => unwrap(createEdenClient().api.categories.get()),
	},

	places: {
		list: (
			query?: NonNullable<
				Parameters<typeof _edenTypeRef.api.places.get>[0]
			>["query"],
			options?: { signal?: AbortSignal },
		) =>
			unwrap(
				createEdenClient().api.places.get({
					query,
					...(options?.signal ? { fetch: { signal: options.signal } } : {}),
				}),
			),
		hiddenGems: (
			query?: NonNullable<
				Parameters<(typeof _edenTypeRef.api.places)["hidden-gems"]["get"]>[0]
			>["query"],
			options?: { signal?: AbortSignal },
		) =>
			unwrap(
				createEdenClient().api.places["hidden-gems"].get({
					query,
					...(options?.signal ? { fetch: { signal: options.signal } } : {}),
				}),
			),
		detail: (slug: string) =>
			unwrap(createEdenClient().api.places({ id: slug }).get()),
		reviews: (
			placeId: string,
			query?: NonNullable<
				Parameters<
					ReturnType<typeof _edenTypeRef.api.places>["reviews"]["get"]
				>[0]
			>["query"],
			options?: { signal?: AbortSignal },
		) =>
			unwrap(
				createEdenClient()
					.api.places({ id: placeId })
					.reviews.get({
						query,
						...(options?.signal ? { fetch: { signal: options.signal } } : {}),
					}),
			),
		recordView: (placeId: string) =>
			unwrap(createEdenClient().api.places({ id: placeId }).view.post()),
		create: (body: Parameters<typeof _edenTypeRef.api.places.post>[0]) =>
			unwrap(createEdenClient().api.places.post(body)),
		addPhotos: (placeId: string, photoMediaIds: string[]) =>
			unwrap(
				createEdenClient()
					.api.places({ id: placeId })
					.photos.post({ photoMediaIds }),
			),
		deletePhoto: (placeId: string, photoId: string) =>
			unwrap(
				createEdenClient()
					.api.places({ id: placeId })
					.photos({ photoId })
					.delete(),
			),
		suggestUpdate: (
			placeId: string,
			body: Parameters<
				ReturnType<typeof _edenTypeRef.api.places>["suggestions"]["post"]
			>[0],
		) =>
			unwrap(
				createEdenClient().api.places({ id: placeId }).suggestions.post(body),
			),
		activity: (limit?: number) =>
			unwrap(createEdenClient().api.activity.get({ query: { limit } })),
	},

	bookmarks: {
		list: (
			query?: NonNullable<
				Parameters<typeof _edenTypeRef.api.bookmarks.get>[0]
			>["query"],
			options?: { signal?: AbortSignal },
		) =>
			unwrap(
				createEdenClient().api.bookmarks.get({
					query,
					...(options?.signal ? { fetch: { signal: options.signal } } : {}),
				}),
			),
		add: (placeId: string) =>
			unwrap(createEdenClient().api.places({ id: placeId }).bookmark.post()),
		remove: (placeId: string) =>
			unwrap(createEdenClient().api.places({ id: placeId }).bookmark.delete()),
	},

	reviews: {
		create: (
			placeId: string,
			body: Parameters<
				ReturnType<typeof _edenTypeRef.api.places>["reviews"]["post"]
			>[0],
		) =>
			unwrap(createEdenClient().api.places({ id: placeId }).reviews.post(body)),
		delete: (reviewId: string) =>
			unwrap(createEdenClient().api.reviews({ id: reviewId }).delete()),
		like: (reviewId: string) =>
			unwrap(createEdenClient().api.reviews({ id: reviewId }).like.post()),
		unlike: (reviewId: string) =>
			unwrap(createEdenClient().api.reviews({ id: reviewId }).like.delete()),
	},

	claims: {
		submit: (
			placeId: string,
			evidence: Parameters<
				ReturnType<typeof _edenTypeRef.api.places>["claims"]["post"]
			>[0]["evidence"],
		) =>
			unwrap(
				createEdenClient()
					.api.places({ id: placeId })
					.claims.post({ evidence }),
			),
		mine: () => unwrap(createEdenClient().api.claims.mine.get()),
	},

	owner: {
		places: () => unwrap(createEdenClient().api.owner.places.get()),
		updatePlace: (
			placeId: string,
			body: Parameters<
				ReturnType<typeof _edenTypeRef.api.owner.places>["patch"]
			>[0],
		) =>
			unwrap(createEdenClient().api.owner.places({ id: placeId }).patch(body)),
		reviews: (
			placeId: string,
			query?: NonNullable<
				Parameters<
					ReturnType<typeof _edenTypeRef.api.owner.places>["reviews"]["get"]
				>[0]
			>["query"],
		) =>
			unwrap(
				createEdenClient().api.owner.places({ id: placeId }).reviews.get({
					query,
				}),
			),
		reply: (reviewId: string, body: { body: string }) =>
			unwrap(
				createEdenClient().api.owner.reviews({ id: reviewId }).reply.put(body),
			),
	},

	admin: {
		summary: () => unwrap(createEdenClient().api.admin.summary.get()),
		places: (
			query?: NonNullable<
				Parameters<typeof _edenTypeRef.api.admin.places.get>[0]
			>["query"],
			options?: { signal?: AbortSignal },
		) =>
			unwrap(
				createEdenClient().api.admin.places.get({
					query,
					...(options?.signal ? { fetch: { signal: options.signal } } : {}),
				}),
			),
		claims: (
			query?: NonNullable<
				Parameters<typeof _edenTypeRef.api.admin.claims.get>[0]
			>["query"],
			options?: { signal?: AbortSignal },
		) =>
			unwrap(
				createEdenClient().api.admin.claims.get({
					query,
					...(options?.signal ? { fetch: { signal: options.signal } } : {}),
				}),
			),
		anomalies: (
			query?: NonNullable<
				Parameters<typeof _edenTypeRef.api.admin.anomalies.get>[0]
			>["query"],
			options?: { signal?: AbortSignal },
		) =>
			unwrap(
				createEdenClient().api.admin.anomalies.get({
					query,
					...(options?.signal ? { fetch: { signal: options.signal } } : {}),
				}),
			),
		suggestions: (
			query?: NonNullable<
				Parameters<typeof _edenTypeRef.api.admin.suggestions.get>[0]
			>["query"],
			options?: { signal?: AbortSignal },
		) =>
			unwrap(
				createEdenClient().api.admin.suggestions.get({
					query,
					...(options?.signal ? { fetch: { signal: options.signal } } : {}),
				}),
			),
		approveSuggestion: (suggestionId: string, note?: string) =>
			unwrap(
				createEdenClient()
					.api.admin.suggestions({ id: suggestionId })
					.approve.post(note !== undefined ? { note } : {}),
			),
		rejectSuggestion: (suggestionId: string, note?: string) =>
			unwrap(
				createEdenClient()
					.api.admin.suggestions({ id: suggestionId })
					.reject.post(note !== undefined ? { note } : {}),
			),
		approveClaim: (claimId: string, note?: string) =>
			unwrap(
				createEdenClient()
					.api.admin.claims({ id: claimId })
					.approve.post(note !== undefined ? { note } : {}),
			),
		rejectClaim: (claimId: string, note?: string) =>
			unwrap(
				createEdenClient()
					.api.admin.claims({ id: claimId })
					.reject.post(note !== undefined ? { note } : {}),
			),
		setVerification: (
			placeId: string,
			body: Parameters<
				ReturnType<
					typeof _edenTypeRef.api.admin.places
				>["verification"]["patch"]
			>[0],
		) =>
			unwrap(
				createEdenClient()
					.api.admin.places({ id: placeId })
					.verification.patch(body),
			),
		updatePlace: (
			placeId: string,
			body: Parameters<ReturnType<typeof _edenTypeRef.api.places>["patch"]>[0],
		) => unwrap(createEdenClient().api.places({ id: placeId }).patch(body)),
		resolveAnomaly: (
			flagId: string,
			body: Parameters<
				ReturnType<typeof _edenTypeRef.api.admin.anomalies>["resolve"]["post"]
			>[0],
		) =>
			unwrap(
				createEdenClient()
					.api.admin.anomalies({ id: flagId })
					.resolve.post(body),
			),
		users: (
			query?: NonNullable<
				Parameters<typeof _edenTypeRef.api.admin.users.get>[0]
			>["query"],
			options?: { signal?: AbortSignal },
		) =>
			unwrap(
				createEdenClient().api.admin.users.get({
					query,
					...(options?.signal ? { fetch: { signal: options.signal } } : {}),
				}),
			),
		updateUser: (
			userId: string,
			body: Parameters<
				ReturnType<typeof _edenTypeRef.api.admin.users>["patch"]
			>[0],
		) =>
			unwrap(
				createEdenClient().api.admin.users({ id: userId }).patch(body),
			),
	},

	contributions: {
		mine: () => unwrap(createEdenClient().api.me.contributions.get()),
	},

	media: {
		requestUpload: (
			body: Parameters<typeof _edenTypeRef.api.media.uploads.post>[0],
		) => unwrap(createEdenClient().api.media.uploads.post(body)),
		commit: (mediaId: string) =>
			unwrap(createEdenClient().api.media({ id: mediaId }).commit.post()),
	},
};
