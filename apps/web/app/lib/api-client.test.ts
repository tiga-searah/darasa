import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { ApiClientError, api, apiFetch } from "./api-client";
import { dataUrlToBlob, uploadMedia } from "./media-upload";

type FetchCall = { url: string; init?: RequestInit };

const originalFetch = globalThis.fetch;

function mockFetch(
	handler: (url: string, init?: RequestInit) => Response | Promise<Response>,
): FetchCall[] {
	const calls: FetchCall[] = [];
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = typeof input === "string" ? input : input.toString();
		calls.push({ url, init });
		return handler(url, init);
	}) as typeof fetch;
	return calls;
}

afterEach(() => {
	globalThis.fetch = originalFetch;
});

describe("apiFetch", () => {
	it("prepends /api, sets credentials include, and sets JSON content-type for string bodies", async () => {
		const calls = mockFetch(
			() =>
				new Response(JSON.stringify({ data: { ok: true } }), {
					status: 200,
					headers: { "Content-Type": "application/json" },
				}),
		);

		const res = await apiFetch<{ data: { ok: boolean } }>("/health", {
			method: "POST",
			body: JSON.stringify({ hello: "world" }),
		});

		assert.deepEqual(res, { data: { ok: true } });
		assert.equal(calls.length, 1);
		assert.equal(calls[0].url, "/api/health");
		assert.equal(calls[0].init?.credentials, "include");
		const headers = new Headers(calls[0].init?.headers);
		assert.equal(headers.get("Content-Type"), "application/json");
	});

	it("preserves explicit Content-Type header and skips Content-Type when body is not a string", async () => {
		const calls = mockFetch(() => new Response(null, { status: 204 }));

		const out = await apiFetch<void>("/auth/logout", {
			method: "POST",
			headers: { "Content-Type": "text/plain" },
			body: "bye",
		});
		assert.equal(out, undefined);
		assert.equal(
			new Headers(calls[0].init?.headers).get("Content-Type"),
			"text/plain",
		);

		await apiFetch<void>("/places/123/view", { method: "POST" });
		assert.equal(
			new Headers(calls[1].init?.headers).has("Content-Type"),
			false,
		);
	});

	it("throws ApiClientError with status, code, message, and fields on error JSON", async () => {
		mockFetch(
			() =>
				new Response(
					JSON.stringify({
						error: {
							code: "VALIDATION_ERROR",
							message: "Invalid input",
							fields: { email: "Invalid email" },
						},
					}),
					{ status: 422, headers: { "Content-Type": "application/json" } },
				),
		);

		let caught: unknown;
		try {
			await apiFetch("/auth/login", { method: "POST", body: "{}" });
		} catch (err) {
			caught = err;
		}

		assert.ok(caught instanceof ApiClientError);
		assert.equal(caught.status, 422);
		assert.equal(caught.code, "VALIDATION_ERROR");
		assert.equal(caught.message, "Invalid input");
		assert.deepEqual(caught.fields, { email: "Invalid email" });
	});

	it("throws ApiClientError with fallback code when error body is non-JSON", async () => {
		mockFetch(
			() =>
				new Response("Bad Gateway", {
					status: 502,
					statusText: "Bad Gateway",
				}),
		);

		await assert.rejects(
			() => apiFetch("/categories"),
			(err: unknown) =>
				err instanceof ApiClientError &&
				err.status === 502 &&
				err.code === "HTTP_ERROR",
		);
	});
});

describe("api endpoints", () => {
	it("serializes places.list query parameters and omits undefined values", async () => {
		const calls = mockFetch(() =>
			Response.json({
				data: [],
				meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
			}),
		);

		await api.places.list({
			q: "soto",
			onlyHiddenGem: true,
			minRating: 4,
			district: undefined,
			page: 2,
		});

		assert.equal(calls.length, 1);
		const url = new URL(calls[0].url, "http://localhost");
		assert.equal(url.pathname, "/api/places");
		assert.equal(url.searchParams.get("q"), "soto");
		assert.equal(url.searchParams.get("onlyHiddenGem"), "true");
		assert.equal(url.searchParams.get("minRating"), "4");
		assert.equal(url.searchParams.get("page"), "2");
		assert.equal(url.searchParams.has("district"), false);
	});

	it("calls expected methods and paths for auth, bookmarks, reviews, claims, owner, admin, contributions", async () => {
		const calls = mockFetch(() => Response.json({ data: {} }));

		await api.auth.login({ email: "a@b.com", password: "secret" });
		await api.auth.me();
		await api.bookmarks.add("p1");
		await api.bookmarks.remove("p1");
		await api.reviews.like("r1");
		await api.reviews.unlike("r1");
		await api.claims.mine();
		await api.owner.reply("r1", { body: "Thanks!" });
		await api.admin.approveClaim("c1", "Looks good");
		await api.admin.setVerification("p1", { ownerVerified: true });
		await api.contributions.mine();

		assert.deepEqual(
			calls.map((c) => `${c.init?.method ?? "GET"} ${c.url}`),
			[
				"POST /api/auth/login",
				"GET /api/auth/me",
				"POST /api/places/p1/bookmark",
				"DELETE /api/places/p1/bookmark",
				"POST /api/reviews/r1/like",
				"DELETE /api/reviews/r1/like",
				"GET /api/claims/mine",
				"PUT /api/owner/reviews/r1/reply",
				"POST /api/admin/claims/c1/approve",
				"PATCH /api/admin/places/p1/verification",
				"GET /api/me/contributions",
			],
		);
	});
});

describe("media-upload", () => {
	it("converts base64 dataUrl to Blob with matching mime and bytes", async () => {
		const dataUrl = "data:image/png;base64,iVBORw0KGgo=";
		const blob = dataUrlToBlob(dataUrl);
		assert.equal(blob.type, "image/png");
		assert.equal(blob.size, 8);
		const bytes = new Uint8Array(await blob.arrayBuffer());
		assert.deepEqual(Array.from(bytes.slice(0, 4)), [0x89, 0x50, 0x4e, 0x47]);
	});

	it("throws on invalid dataUrl", () => {
		assert.throws(() => dataUrlToBlob("not-a-data-url"));
	});

	it("runs 3-step presigned upload flow for dataUrl and returns { id, url }", async () => {
		const calls = mockFetch((url) => {
			if (url === "/api/media/uploads") {
				return Response.json(
					{
						data: {
							id: "m-1",
							uploadUrl: "https://s3.example.test/put/m-1",
							method: "PUT",
							headers: { "Content-Type": "image/png" },
							expiresIn: 300,
						},
					},
					{ status: 201 },
				);
			}
			if (url === "https://s3.example.test/put/m-1") {
				return new Response(null, { status: 200 });
			}
			if (url === "/api/media/m-1/commit") {
				return Response.json({
					data: {
						id: "m-1",
						url: "https://cdn.example.test/m-1.png",
						mime: "image/png",
						sizeBytes: 8,
					},
				});
			}
			return new Response("Not found", { status: 404 });
		});

		const result = await uploadMedia({
			dataUrl: "data:image/png;base64,iVBORw0KGgo=",
			purpose: "place_photo",
		});

		assert.deepEqual(result, {
			id: "m-1",
			url: "https://cdn.example.test/m-1.png",
		});
		assert.equal(calls.length, 3);
		assert.equal(calls[0].url, "/api/media/uploads");
		assert.equal(calls[1].url, "https://s3.example.test/put/m-1");
		assert.equal(calls[1].init?.method, "PUT");
		assert.equal(calls[2].url, "/api/media/m-1/commit");
	});
});
