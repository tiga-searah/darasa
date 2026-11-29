import { Elysia, t } from "elysia";
import type { Storage } from "../../lib/ports";
import { requireAdmin } from "../../plugins/guard";
import {
	AdminAnomaliesQuery,
	AdminAnomaliesResponse,
	AdminAnomalyResolveResponse,
	AdminPlacesQuery,
	AdminPlacesResponse,
	AdminPlaceVerificationResponse,
	AdminReviewModerationResponse,
	ModerateReviewBody,
	ResolveAnomalyBody,
	UpdateVerificationBody,
	AdminSuggestionDecisionResponse,
	AdminSuggestionsQuery,
	AdminSuggestionsResponse,
	SuggestionDecisionBody,
	AdminSummaryResponse,
	AdminUpdateUserBody,
	AdminUserResponse,
	AdminUsersQuery,
	AdminUsersResponse,
} from "./model";
import {
	listAdminPlaces,
	listAnomalies,
	moderateReview,
	resolveAnomaly,
	updatePlaceVerification,
	approveSuggestion,
	listAdminSuggestions,
	rejectSuggestion,
	getAdminSummary,
	adminUpdateUser,
	listAdminUsers,
} from "./service";

const storageFrom = (ctx: unknown): Storage | undefined =>
	(ctx as { deps?: { storage?: Storage } }).deps?.storage;

export const adminRoutes = new Elysia({ prefix: "/admin" })
	.use(requireAdmin)
	.get(
		"/summary",
		{
			response: { 200: AdminSummaryResponse },
		},
		async () => ({ data: await getAdminSummary() }),
	)
	.get(
		"/places",
		{
			query: AdminPlacesQuery,
			response: { 200: AdminPlacesResponse },
		},
		async (ctx) => listAdminPlaces(storageFrom(ctx), ctx.query),
	)
	.patch(
		"/places/:id/verification",
		{
			params: t.Object({ id: t.String({ format: "uuid" }) }),
			body: UpdateVerificationBody,
			response: { 200: AdminPlaceVerificationResponse },
		},
		async ({ params, body }) => ({
			data: await updatePlaceVerification(params.id, body),
		}),
	)
	.patch(
		"/reviews/:id",
		{
			params: t.Object({ id: t.String({ format: "uuid" }) }),
			body: ModerateReviewBody,
			response: { 200: AdminReviewModerationResponse },
		},
		async ({ params, body }) => ({
			data: await moderateReview(params.id, body),
		}),
	)
	.get(
		"/anomalies",
		{
			query: AdminAnomaliesQuery,
			response: { 200: AdminAnomaliesResponse },
		},
		async ({ query }) => listAnomalies(query),
	)
	.post(
		"/anomalies/:id/resolve",
		{
			params: t.Object({ id: t.String({ format: "uuid" }) }),
			body: ResolveAnomalyBody,
			response: { 200: AdminAnomalyResolveResponse },
		},
		async ({ sessionUser, params, body }) => ({
			data: await resolveAnomaly(sessionUser, params.id, body),
		}),
	)
	.get(
		"/suggestions",
		{
			query: AdminSuggestionsQuery,
			response: { 200: AdminSuggestionsResponse },
		},
		async ({ query }) => listAdminSuggestions(query),
	)
	.post(
		"/suggestions/:id/approve",
		{
			params: t.Object({ id: t.String({ format: "uuid" }) }),
			body: SuggestionDecisionBody,
			response: { 200: AdminSuggestionDecisionResponse },
		},
		async ({ sessionUser, params, body }) => ({
			data: await approveSuggestion(sessionUser.id, params.id, body),
		}),
	)
	.post(
		"/suggestions/:id/reject",
		{
			params: t.Object({ id: t.String({ format: "uuid" }) }),
			body: SuggestionDecisionBody,
			response: { 200: AdminSuggestionDecisionResponse },
		},
		async ({ sessionUser, params, body }) => ({
			data: await rejectSuggestion(sessionUser.id, params.id, body),
		}),
	)
	.get(
		"/users",
		{
			query: AdminUsersQuery,
			response: { 200: AdminUsersResponse },
		},
		async ({ query }) => listAdminUsers(query),
	)
	.patch(
		"/users/:id",
		{
			params: t.Object({ id: t.String({ format: "uuid" }) }),
			body: AdminUpdateUserBody,
			response: { 200: AdminUserResponse },
		},
		async ({ params, body }) => ({
			data: await adminUpdateUser(params.id, body),
		}),
	);
