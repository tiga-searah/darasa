import { Elysia, t } from "elysia";
import { storageFrom } from "../../plugins/deps";
import { requireAuth } from "../../plugins/guard";
import { PaginatedPlacesResponse } from "../places/model";
import { BookmarkListQuery, BookmarkToggleResponse } from "./model";
import { addBookmark, listBookmarks, removeBookmark } from "./service";

export const bookmarkRoutes = new Elysia()
	.use(requireAuth)
	.get(
		"/bookmarks",
		{
			query: BookmarkListQuery,
			response: { 200: PaginatedPlacesResponse },
		},
		async (ctx) => listBookmarks(storageFrom(ctx), ctx.query, ctx.sessionUser),
	)
	.post(
		"/places/:id/bookmark",
		{
			params: t.Object({ id: t.String({ format: "uuid" }) }),
			response: { 200: BookmarkToggleResponse },
		},
		async ({ params, sessionUser }) => ({
			data: await addBookmark(params.id, sessionUser),
		}),
	)
	.delete(
		"/places/:id/bookmark",
		{
			params: t.Object({ id: t.String({ format: "uuid" }) }),
			response: { 200: BookmarkToggleResponse },
		},
		async ({ params, sessionUser }) => ({
			data: await removeBookmark(params.id, sessionUser),
		}),
	);
