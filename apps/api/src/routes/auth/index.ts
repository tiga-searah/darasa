import { type Cookie, Elysia, t } from "elysia";
import {
	clearSessionCookie,
	createSession,
	destroySession,
	extractSessionToken,
	resolveSession,
	SESSION_COOKIE,
	setSessionCookie,
} from "../../lib/session";
import { ApiError } from "../../utils";
import { LoginBody, RegisterBody, UpdateMeBody, UserResponse } from "./model";
import { oauthRoutes } from "./oauth";
import {
	authenticate,
	getUserById,
	publicUser,
	registerUser,
	updateProfile,
} from "./service";

const unauthenticated = () =>
	new ApiError("UNAUTHENTICATED", 401, "Not signed in");

async function requireSignedInSession(cookie: Record<string, Cookie>) {
	const token = extractSessionToken(cookie);
	if (!token) throw unauthenticated();
	const session = await resolveSession(token);
	if (!session) throw unauthenticated();
	if (session.renewedToken) {
		setSessionCookie(
			cookie[SESSION_COOKIE],
			session.renewedToken,
			session.expiresAt,
		);
	}
	return session;
}

export const authRoutes = new Elysia({ prefix: "/auth" })
	.use(oauthRoutes)
	.post(
		"/register",
		{ body: RegisterBody, response: { 201: t.Object({ data: UserResponse }) } },
		async ({ body, cookie, set }) => {
			const user = await registerUser(body);
			const { token, expiresAt } = await createSession(user.id);
			setSessionCookie(cookie[SESSION_COOKIE], token, expiresAt);
			set.status = 201;
			return { data: await publicUser(user) };
		},
	)
	.post(
		"/login",
		{ body: LoginBody, response: { 200: t.Object({ data: UserResponse }) } },
		async ({ body, cookie }) => {
			const user = await authenticate(body);
			const { token, expiresAt } = await createSession(user.id);
			setSessionCookie(cookie[SESSION_COOKIE], token, expiresAt);
			return { data: await publicUser(user) };
		},
	)
	.post("/logout", async ({ cookie }) => {
		const token = extractSessionToken(cookie);
		if (token) await destroySession(token);
		clearSessionCookie(cookie[SESSION_COOKIE]);
		return new Response(null, { status: 204 });
	})
	.get(
		"/me",
		{ response: { 200: t.Object({ data: UserResponse }) } },
		async ({ cookie }) => {
			const session = await requireSignedInSession(
				cookie as Record<string, Cookie>,
			);
			const user = await getUserById(session.user.id);
			if (!user) throw unauthenticated();
			return { data: await publicUser(user, session) };
		},
	)
	.patch(
		"/me",
		{ body: UpdateMeBody, response: { 200: t.Object({ data: UserResponse }) } },
		async ({ body, cookie }) => {
			const session = await requireSignedInSession(
				cookie as Record<string, Cookie>,
			);
			const updated = await updateProfile(session.user.id, body);
			return { data: await publicUser(updated, session) };
		},
	);
