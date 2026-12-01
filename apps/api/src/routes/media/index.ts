import { Elysia, t } from "elysia";
import type { SessionUser } from "../../lib/session";
import { requireStorage } from "../../plugins/deps";
import { requireAuth } from "../../plugins/guard";
import {
	CommitResponse,
	UploadBody,
	UploadResponse,
	UrlResponse,
} from "./model";
import {
	beginUpload,
	commitUpload,
	deleteUpload,
	getMediaUrl,
} from "./service";

export const mediaRoutes = new Elysia({ prefix: "/media" }).group("", (app) =>
	app
		.use(requireAuth)
		.post(
			"/uploads",
			{
				body: UploadBody,
				response: { 201: t.Object({ data: UploadResponse }) },
			},
			async (ctx) => {
				ctx.set.status = 201;
				return {
					data: await beginUpload(requireStorage(ctx), {
						userId: (ctx.sessionUser as SessionUser).id,
						...ctx.body,
					}),
				};
			},
		)
		.post(
			"/:id/commit",
			{
				params: t.Object({ id: t.String({ format: "uuid" }) }),
				response: { 200: t.Object({ data: CommitResponse }) },
			},
			async (ctx) => ({
				data: await commitUpload(requireStorage(ctx), {
					userId: (ctx.sessionUser as SessionUser).id,
					id: ctx.params.id,
				}),
			}),
		)
		.get(
			"/:id/url",
			{
				params: t.Object({ id: t.String({ format: "uuid" }) }),
				response: { 200: t.Object({ data: UrlResponse }) },
			},
			async (ctx) => {
				const user = ctx.sessionUser as SessionUser;
				return {
					data: await getMediaUrl(requireStorage(ctx), {
						userId: user.id,
						isAdmin: user.role === "admin",
						id: ctx.params.id,
					}),
				};
			},
		)
		.delete(
			"/:id",
			{ params: t.Object({ id: t.String({ format: "uuid" }) }) },
			async (ctx) => {
				const user = ctx.sessionUser as SessionUser;
				await deleteUpload(requireStorage(ctx), {
					userId: user.id,
					isAdmin: user.role === "admin",
					id: ctx.params.id,
				});
				return new Response(null, { status: 204 });
			},
		),
);
