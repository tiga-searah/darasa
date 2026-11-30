import { Elysia, t } from "elysia";
import type { Storage } from "../../lib/ports";
import { requireAdmin } from "../../plugins/guard";
import {
	AdminPlacesQuery,
	AdminPlacesResponse,
	AdminPlaceVerificationResponse,
	AdminReviewModerationResponse,
	AdminSuggestionDecisionResponse,
	AdminSuggestionsQuery,
	AdminSuggestionsResponse,
	AdminSummaryResponse,
	AdminUpdateUserBody,
	AdminUserResponse,
	AdminUsersQuery,
	AdminUsersResponse,
	ModerateReviewBody,
	SuggestionDecisionBody,
	UpdateVerificationBody,
} from "./model";
import {
	adminUpdateUser,
	approveSuggestion,
	getAdminSummary,
	listAdminPlaces,
	listAdminSuggestions,
	listAdminUsers,
	moderateReview,
	rejectSuggestion,
	updatePlaceVerification,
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
		async (ctx) =>
			listAdminPlaces(storageFrom(ctx), ctx.query, ctx.sessionUser),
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
