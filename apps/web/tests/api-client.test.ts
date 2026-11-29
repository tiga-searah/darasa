import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { ApiClientError, api, createEdenClient } from "../app/lib/api-client";
import { dataUrlToBlob, uploadMedia } from "../app/lib/media-upload";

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
	}) as unknown as typeof fetch;
	return calls;
}

afterEach(() => {
	globalThis.fetch = originalFetch;
});

describe("Eden Treaty client", () => {
	it("sends credentials: include and parses { data } via unwrap", async () => {
		const calls = mockFetch(
			() =>
				new Response(JSON.stringify({ data: [] }), {
					status: 200,
					headers: { "Content-Type": "application/json" },
				}),
		);

		const res = await api.categories.list();
		assert.deepEqual(res, { data: [] });
		assert.equal(calls.length, 1);
		assert.ok(calls[0].url.endsWith("/api/categories"));
		assert.equal(calls[0].init?.credentials, "include");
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
			await api.auth.login({ email: "a@b.com", password: "123" });
		} catch (err) {
			caught = err;
		}

		assert.ok(caught instanceof ApiClientError);
		assert.equal(caught.status, 422);
		assert.equal(caught.code, "VALIDATION_ERROR");
		assert.equal(
			caught.message,
			"Data yang dikirim tidak valid. Periksa kembali isian Anda.",
		);
		assert.deepEqual(caught.fields, { email: "Invalid email" });
	});

	it("handles 204 No Content on logout", async () => {
		const calls = mockFetch(() => new Response(null, { status: 204 }));
		await api.auth.logout();
		assert.equal(calls.length, 1);
		assert.ok(calls[0].url.endsWith("/api/auth/logout"));
		assert.equal(calls[0].init?.method?.toUpperCase(), "POST");
	});

	it("serializes places.list query parameters via Eden Treaty", async () => {
		const calls = mockFetch(() =>
			Response.json({
				data: [],
				meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
			}),
		);

		await api.places.list({
			q: "soto",
			district: "Batang Kota",
			onlyHiddenGem: "true",
			page: 2,
		});

		assert.equal(calls.length, 1);
		const url = new URL(calls[0].url);
		assert.equal(url.pathname, "/api/places");
		assert.equal(url.searchParams.get("q"), "soto");
		assert.equal(url.searchParams.get("district"), "Batang Kota");
		assert.equal(url.searchParams.get("onlyHiddenGem"), "true");
		assert.equal(url.searchParams.get("page"), "2");
		assert.equal(createEdenClient() !== null, true);
	});

	it("calls DELETE /api/places/:id/photos/:photoId on deletePhoto", async () => {
		const calls = mockFetch(() => new Response(null, { status: 204 }));
		await api.places.deletePhoto("plc-1", "ph-2");
		assert.equal(calls.length, 1);
		assert.ok(calls[0].url.endsWith("/api/places/plc-1/photos/ph-2"));
		assert.equal(calls[0].init?.method?.toUpperCase(), "DELETE");
	});

	it("calls PATCH /api/auth/me on updateProfile", async () => {
		const calls = mockFetch(() =>
			Response.json({
				data: {
					id: "usr-1",
					name: "Siti",
					email: "siti@example.com",
					role: "user",
					avatarUrl: null,
					xpTotal: 0,
					hasPassword: true,
					linkedProviders: [],
					createdAt: "2026-11-29T00:00:00.000Z",
				},
			}),
		);
		const res = await api.auth.updateProfile({
			name: "Siti",
			email: "siti@example.com",
		});
		assert.equal(res.data.name, "Siti");
		assert.equal(calls.length, 1);
		assert.ok(calls[0].url.endsWith("/api/auth/me"));
		assert.equal(calls[0].init?.method?.toUpperCase(), "PATCH");
	});
});

describe("media upload", () => {
	it("decodes data URL into a Blob and uploads via 3-step presign -> PUT -> commit", async () => {
		const png1x1 =
			"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
		const blob = dataUrlToBlob(png1x1);
		assert.equal(blob.type, "image/png");
		assert.ok(blob.size > 0);

		const calls = mockFetch((url) => {
			if (url.endsWith("/api/media/uploads")) {
				return Response.json(
					{
						data: {
							id: "med-1",
							uploadUrl: "https://storage.local/tmp/med-1.png",
							method: "PUT",
							headers: { "Content-Type": "image/png" },
							expiresIn: 600,
						},
					},
					{ status: 201 },
				);
			}
			if (url === "https://storage.local/tmp/med-1.png") {
				return new Response(null, { status: 200 });
			}
			if (url.endsWith("/api/media/med-1/commit")) {
				return Response.json({
					data: {
						id: "med-1",
						url: "https://cdn.local/places/med-1.png",
						mime: "image/png",
						sizeBytes: blob.size,
					},
				});
			}
			return new Response("Not Found", { status: 404 });
		});

		const uploaded = await uploadMedia({
			dataUrl: png1x1,
			purpose: "place_photo",
		});

		assert.deepEqual(uploaded, {
			id: "med-1",
			url: "https://cdn.local/places/med-1.png",
		});
		assert.equal(calls.length, 3);
		assert.equal(calls[1].url, "https://storage.local/tmp/med-1.png");
		assert.equal(calls[1].init?.method, "PUT");
	});
});
