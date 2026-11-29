import { beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { db } from "../src/database";
import { schema } from "../src/database/schema";
import { memoryStorage } from "../src/lib/storage";
import { cookieOf, freshApp, json, resetDb } from "./helpers";

const PNG = new Uint8Array([
	0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4,
]);

async function setupUserAndCat(storage = memoryStorage()) {
	const app = freshApp({ storage });
	const reg = await app.handle(
		new Request("http://test/api/auth/register", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				name: "Arya",
				email: "p@b.test",
				password: "min8chars",
			}),
		}),
	);
	const cookie = cookieOf(reg)!;
	const [cat] = await db
		.insert(schema.categories)
		.values({ name: "Warung", slug: "warung", sortOrder: 1 })
		.returning();
	return { app, cookie, cat };
}

describe("POST /places", () => {
	beforeEach(resetDb);

	test("creates a published place with committed photos and sets coverMediaId", async () => {
		const storage = memoryStorage();
		const { app, cookie, cat } = await setupUserAndCat(storage);

		// upload + commit a photo
		const up = await app.handle(
			new Request("http://test/api/media/uploads", {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({
					purpose: "place_photo",
					mime: "image/png",
					sizeBytes: 12,
				}),
			}),
		);
		const { id: mediaId } = (await json(up)).data;
		const row = await db.query.media.findFirst({ where: { id: mediaId } });
		await storage.put(row!.key, PNG, "image/png");
		await app.handle(
			new Request(`http://test/api/media/${mediaId}/commit`, {
				method: "POST",
				headers: { cookie },
			}),
		);

		const res = await app.handle(
			new Request("http://test/api/places", {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({
					name: "Warung Bu Tini",
					categoryId: cat.id,
					latitude: -6.9123,
					longitude: 109.7301,
					address: "Jl. Raya Batang No. 12",
					photoMediaIds: [mediaId],
				}),
			}),
		);
		expect(res.status).toBe(201);
		const body = await json(res);
		expect(body.data.slug).toStartWith("warung-bu-tini-");
		expect(body.data.photos.length).toBe(1);
		expect(body.data.coverUrl).toBeTruthy();

		const dbPlace = await db.query.places.findFirst({
			where: { id: body.data.id },
		});
		expect(dbPlace!.status).toBe("published");
		expect(dbPlace!.ownerVerified).toBe(false);
		expect(body.data.ownerId).toBeNull();

		const listRes = await app.handle(new Request("http://test/api/places"));
		expect(listRes.status).toBe(200);
		const listBody = await json(listRes);
		expect(listBody.data.some((p: { id: string }) => p.id === body.data.id)).toBe(true);
	});

	test("enforces 3 submissions per user per day with 429", async () => {
		const { app, cookie, cat } = await setupUserAndCat();
		const post = (name: string) =>
			app.handle(
				new Request("http://test/api/places", {
					method: "POST",
					headers: { "content-type": "application/json", cookie },
					body: JSON.stringify({
						name,
						categoryId: cat.id,
						latitude: -6.91,
						longitude: 109.73,
					}),
				}),
			);
		expect((await post("P1")).status).toBe(201);
		expect((await post("P2")).status).toBe(201);
		expect((await post("P3")).status).toBe(201);
		const fourth = await post("P4");
		expect(fourth.status).toBe(429);
		expect((await json(fourth)).error.code).toBe("RATE_LIMITED");
	});

	test("accepts openingHours object payload", async () => {
		const { app, cookie, cat } = await setupUserAndCat();
		const res = await app.handle(
			new Request("http://test/api/places", {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({
					name: "Warung Jam",
					categoryId: cat.id,
					latitude: -6.91,
					longitude: 109.73,
					openingHours: { mon: { open: "08:00", close: "20:00" }, sun: null },
				}),
			}),
		);
		expect(res.status).toBe(201);
	});

	test("persists district, priceRange (with parsed priceMin/priceMax), and string openingHours on POST and PATCH", async () => {
		const { app, cookie, cat } = await setupUserAndCat();
		const res = await app.handle(
			new Request("http://test/api/places", {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({
					name: "Warung Harga",
					categoryId: cat.id,
					latitude: -6.91,
					longitude: 109.73,
					district: "Batang",
					priceRange: "Rp 10.000 - 25.000",
					openingHours: "08:00 - 21:00 setiap hari",
				}),
			}),
		);
		expect(res.status).toBe(201);
		const created = (await json(res)).data;
		expect(created.district).toBe("Batang");
		expect(created.priceRange).toBe("Rp 10.000 - 25.000");
		expect(created.openingHours).toBe("08:00 - 21:00 setiap hari");

		const row = await db.query.places.findFirst({
			where: { id: created.id },
		});
		expect(row?.priceMin).toBe(10000);
		expect(row?.priceMax).toBe(25000);

		// Promote user to admin and PATCH district & priceRange
		await db
			.update(schema.users)
			.set({ role: "admin" })
			.where(eq(schema.users.email, "p@b.test"));

		const patchRes = await app.handle(
			new Request(`http://test/api/places/${created.id}`, {
				method: "PATCH",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({
					district: "Subah",
					priceRange: "30rb - 60rb",
				}),
			}),
		);
		expect(patchRes.status).toBe(200);
		const patched = (await json(patchRes)).data;
		expect(patched.district).toBe("Subah");
		expect(patched.priceRange).toBe("30rb - 60rb");

		const updatedRow = await db.query.places.findFirst({
			where: { id: created.id },
		});
		expect(updatedRow?.priceMin).toBe(30000);
		expect(updatedRow?.priceMax).toBe(60000);
	});

	test("rejects >5 photoMediaIds with 422", async () => {
		const { app, cookie, cat } = await setupUserAndCat();
		const ids = Array.from({ length: 6 }, () => crypto.randomUUID());
		const res = await app.handle(
			new Request("http://test/api/places", {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({
					name: "Warung Banyak Foto",
					categoryId: cat.id,
					latitude: -6.91,
					longitude: 109.73,
					photoMediaIds: ids,
				}),
			}),
		);
		expect(res.status).toBe(422);
	});

	test("rejects unowned or wrong-purpose photoMediaIds with 403", async () => {
		const storage = memoryStorage();
		const { app, cookie, cat } = await setupUserAndCat(storage);
		const up = await app.handle(
			new Request("http://test/api/media/uploads", {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({
					purpose: "review_photo",
					mime: "image/png",
					sizeBytes: 12,
				}),
			}),
		);
		const { id: mediaId } = (await json(up)).data;
		const row = await db.query.media.findFirst({ where: { id: mediaId } });
		await storage.put(row!.key, PNG, "image/png");
		await app.handle(
			new Request(`http://test/api/media/${mediaId}/commit`, {
				method: "POST",
				headers: { cookie },
			}),
		);
		const res = await app.handle(
			new Request("http://test/api/places", {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({
					name: "Warung Salah Media",
					categoryId: cat.id,
					latitude: -6.91,
					longitude: 109.73,
					photoMediaIds: [mediaId],
				}),
			}),
		);
		expect(res.status).toBe(403);
	});

	test("accepts optional legalityDocumentMediaId on POST /places, restricts visibility, and auto-creates claim", async () => {
		const storage = memoryStorage();
		const { app, cookie, cat } = await setupUserAndCat(storage);
		const pdf = new Uint8Array([
			0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34,
		]);

		const up = await app.handle(
			new Request("http://test/api/media/uploads", {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({
					purpose: "claim_document",
					mime: "application/pdf",
					sizeBytes: pdf.length,
				}),
			}),
		);
		const { id: docId } = (await json(up)).data;
		const row = await db.query.media.findFirst({ where: { id: docId } });
		if (!row) throw new Error("Expected uploaded media row");
		await storage.put(row.key, pdf, "application/pdf");
		await app.handle(
			new Request(`http://test/api/media/${docId}/commit`, {
				method: "POST",
				headers: { cookie },
			}),
		);

		const res = await app.handle(
			new Request("http://test/api/places", {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({
					name: "Warung Pemilik Sendiri",
					categoryId: cat.id,
					latitude: -6.9123,
					longitude: 109.7301,
					legalityDocumentMediaId: docId,
				}),
			}),
		);
		expect(res.status).toBe(201);
		const created = (await json(res)).data;
		expect(created.legalityDocumentMediaId).toBe(docId);
		expect(created.legalityDocumentUrl).toBeTruthy();

		// Place is immediately published; legality document stays hidden from public
		const publicRes = await app.handle(
			new Request(`http://test/api/places/${created.slug}`),
		);
		expect(publicRes.status).toBe(200);
		const pubData = (await json(publicRes)).data;
		expect(pubData.legalityDocumentMediaId).toBeNull();
		expect(pubData.legalityDocumentUrl).toBeNull();
		expect(pubData.ownerId).toBeNull();

		// Auto-created pending claim exists for this place
		const claim = await db.query.businessClaims.findFirst({
			where: { placeId: created.id },
		});
		expect(claim).toBeTruthy();
		expect(claim!.status).toBe("pending");
		expect(claim!.evidence.documentMediaIds).toEqual([docId]);

		// Admin approves the claim -> place gets ownerVerified & user becomes owner
		const admReg = await app.handle(
			new Request("http://test/api/auth/register", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					name: "Admin",
					email: "adm-claim@b.test",
					password: "min8chars",
				}),
			}),
		);
		await db
			.update(schema.users)
			.set({ role: "admin" })
			.where(eq(schema.users.email, "adm-claim@b.test"));
		const admCookie = cookieOf(admReg)!;

		const approveRes = await app.handle(
			new Request(`http://test/api/admin/claims/${claim!.id}/approve`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: admCookie },
				body: JSON.stringify({ note: "Verified" }),
			}),
		);
		expect(approveRes.status).toBe(200);

		const afterRes = await app.handle(
			new Request(`http://test/api/places/${created.slug}`),
		);
		expect(afterRes.status).toBe(200);
		const afterData = (await json(afterRes)).data;
		expect(afterData.ownerVerified).toBe(true);
		expect(afterData.ownerId).toBe(claim!.claimantId);
	});
});

describe("place photos", () => {
	beforeEach(resetDb);

	test("POST adds photos and DELETE promotes next cover photo", async () => {
		const storage = memoryStorage();
		const { app, cookie, cat } = await setupUserAndCat(storage);
		const [place] = await db
			.insert(schema.places)
			.values({
				slug: "warung-foto",
				name: "Warung Foto",
				categoryId: cat.id,
				latitude: -6.91,
				longitude: 109.73,
				status: "published",
			})
			.returning();

		const commitPhoto = async () => {
			const up = await app.handle(
				new Request("http://test/api/media/uploads", {
					method: "POST",
					headers: { "content-type": "application/json", cookie },
					body: JSON.stringify({
						purpose: "place_photo",
						mime: "image/png",
						sizeBytes: 12,
					}),
				}),
			);
			const { id } = (await json(up)).data;
			const row = await db.query.media.findFirst({ where: { id } });
			await storage.put(row!.key, PNG, "image/png");
			await app.handle(
				new Request(`http://test/api/media/${id}/commit`, {
					method: "POST",
					headers: { cookie },
				}),
			);
			return id as string;
		};

		const m1 = await commitPhoto();
		const m2 = await commitPhoto();
		const add = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ photoMediaIds: [m1, m2] }),
			}),
		);
		expect(add.status).toBe(201);
		const added = (await json(add)).data;
		expect(added.length).toBe(2);

		const del = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos/${added[0].id}`, {
				method: "DELETE",
				headers: { cookie },
			}),
		);
		expect(del.status).toBe(204);

		const updated = await db.query.places.findFirst({
			where: { id: place.id },
		});
		expect(updated!.coverMediaId).toBe(m2);
	});

	test("DELETE resets coverMediaId to null when last photo is deleted", async () => {
		const storage = memoryStorage();
		const { app, cookie, cat } = await setupUserAndCat(storage);
		const [place] = await db
			.insert(schema.places)
			.values({
				slug: "warung-satu-foto",
				name: "Warung Satu Foto",
				categoryId: cat.id,
				latitude: -6.91,
				longitude: 109.73,
				status: "published",
			})
			.returning();

		const up = await app.handle(
			new Request("http://test/api/media/uploads", {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({
					purpose: "place_photo",
					mime: "image/png",
					sizeBytes: 12,
				}),
			}),
		);
		const { id: mediaId } = (await json(up)).data;
		const row = await db.query.media.findFirst({ where: { id: mediaId } });
		await storage.put(row!.key, PNG, "image/png");
		await app.handle(
			new Request(`http://test/api/media/${mediaId}/commit`, {
				method: "POST",
				headers: { cookie },
			}),
		);

		const add = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ photoMediaIds: [mediaId] }),
			}),
		);
		const added = (await json(add)).data;

		const del = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos/${added[0].id}`, {
				method: "DELETE",
				headers: { cookie },
			}),
		);
		expect(del.status).toBe(204);

		const updated = await db.query.places.findFirst({
			where: { id: place.id },
		});
		expect(updated!.coverMediaId).toBeNull();
	});

	test("DELETE returns 403 for unrelated user and 204 for approved owner or admin", async () => {
		const storage = memoryStorage();
		const { app, cookie, cat } = await setupUserAndCat(storage);
		const [place] = await db
			.insert(schema.places)
			.values({
				slug: "warung-auth",
				name: "Warung Auth",
				categoryId: cat.id,
				latitude: -6.91,
				longitude: 109.73,
				status: "published",
			})
			.returning();

		const commitPhoto = async () => {
			const up = await app.handle(
				new Request("http://test/api/media/uploads", {
					method: "POST",
					headers: { "content-type": "application/json", cookie },
					body: JSON.stringify({
						purpose: "place_photo",
						mime: "image/png",
						sizeBytes: 12,
					}),
				}),
			);
			const { id } = (await json(up)).data;
			const row = await db.query.media.findFirst({ where: { id } });
			await storage.put(row!.key, PNG, "image/png");
			await app.handle(
				new Request(`http://test/api/media/${id}/commit`, {
					method: "POST",
					headers: { cookie },
				}),
			);
			return id as string;
		};

		const m1 = await commitPhoto();
		const m2 = await commitPhoto();
		const add = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ photoMediaIds: [m1, m2] }),
			}),
		);
		const added = (await json(add)).data;

		const regOther = await app.handle(
			new Request("http://test/api/auth/register", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					name: "Other",
					email: "other@b.test",
					password: "min8chars",
				}),
			}),
		);
		const otherCookie = cookieOf(regOther)!;
		const otherUser = (await db.query.users.findFirst({
			where: { email: "other@b.test" },
		}))!;

		const del403 = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos/${added[0].id}`, {
				method: "DELETE",
				headers: { cookie: otherCookie },
			}),
		);
		expect(del403.status).toBe(403);

		await db.insert(schema.businessClaims).values({
			placeId: place.id,
			claimantId: otherUser.id,
			evidence: {
				note: "SIUP",
				documentMediaIds: [],
				contactPhone: "08123456789",
			},
			status: "approved",
		});
		const delOwner = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos/${added[0].id}`, {
				method: "DELETE",
				headers: { cookie: otherCookie },
			}),
		);
		expect(delOwner.status).toBe(204);

		const regAdmin = await app.handle(
			new Request("http://test/api/auth/register", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					name: "Admin",
					email: "admin@b.test",
					password: "min8chars",
				}),
			}),
		);
		const adminCookie = cookieOf(regAdmin)!;
		const adminUser = (await db.query.users.findFirst({
			where: { email: "admin@b.test" },
		}))!;
		await db
			.update(schema.users)
			.set({ role: "admin" })
			.where(eq(schema.users.id, adminUser.id));

		const delAdmin = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos/${added[1].id}`, {
				method: "DELETE",
				headers: { cookie: adminCookie },
			}),
		);
		expect(delAdmin.status).toBe(204);
	});

	test("POST on archived place returns 404 for outsiders", async () => {
		const storage = memoryStorage();
		const { app, cookie, cat } = await setupUserAndCat(storage);
		const [place] = await db
			.insert(schema.places)
			.values({
				slug: "warung-archived",
				name: "Warung Archived",
				categoryId: cat.id,
				latitude: -6.91,
				longitude: 109.73,
				status: "archived",
			})
			.returning();

		const res = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ photoMediaIds: [crypto.randomUUID()] }),
			}),
		);
		expect(res.status).toBe(404);
	});

	test("POST rejects duplicate or empty photoMediaIds with 422 and unowned media with 403", async () => {
		const storage = memoryStorage();
		const { app, cookie, cat } = await setupUserAndCat(storage);
		const [place] = await db
			.insert(schema.places)
			.values({
				slug: "warung-val",
				name: "Warung Val",
				categoryId: cat.id,
				latitude: -6.91,
				longitude: 109.73,
				status: "published",
			})
			.returning();

		const emptyRes = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ photoMediaIds: [] }),
			}),
		);
		expect(emptyRes.status).toBe(422);

		const dupId = crypto.randomUUID();
		const dupRes = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ photoMediaIds: [dupId, dupId] }),
			}),
		);
		expect(dupRes.status).toBe(422);

		const unownedRes = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ photoMediaIds: [crypto.randomUUID()] }),
			}),
		);
		expect(unownedRes.status).toBe(403);
	});

	test("POST accepts 6 photos and rejects 7 with 422", async () => {
		const storage = memoryStorage();
		const { app, cookie, cat } = await setupUserAndCat(storage);
		const user = (await db.query.users.findFirst({
			where: { email: "p@b.test" },
		}))!;
		const [place] = await db
			.insert(schema.places)
			.values({
				slug: "warung-six-photos",
				name: "Warung Six Photos",
				categoryId: cat.id,
				latitude: -6.91,
				longitude: 109.73,
				status: "published",
			})
			.returning();

		const sevenIds = Array.from({ length: 7 }, () => crypto.randomUUID());
		const res7 = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ photoMediaIds: sevenIds }),
			}),
		);
		expect(res7.status).toBe(422);

		const sixMedia = await Promise.all(
			Array.from({ length: 6 }, (_, i) =>
				db
					.insert(schema.media)
					.values({
						ownerId: user.id,
						purpose: "place_photo",
						key: `uploads/six-${i}.png`,
						mime: "image/png",
						sizeBytes: 100,
						status: "ready",
					})
					.returning()
					.then(([m]) => m.id),
			),
		);
		const res6 = await app.handle(
			new Request(`http://test/api/places/${place.id}/photos`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ photoMediaIds: sixMedia }),
			}),
		);
		expect(res6.status).toBe(201);
	});
});

describe("POST /api/places/:id/suggestions", () => {
	beforeEach(resetDb);

	test("returns 401 when unauthenticated", async () => {
		const app = freshApp();
		const res = await app.handle(
			new Request(`http://test/api/places/${crypto.randomUUID()}/suggestions`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ address: "Jl. Baru" }),
			}),
		);
		expect(res.status).toBe(401);
	});

	test("returns 422 on empty submission", async () => {
		const storage = memoryStorage();
		const { app, cookie, cat } = await setupUserAndCat(storage);
		const [place] = await db
			.insert(schema.places)
			.values({
				slug: "warung-empty-suggest",
				name: "Warung Empty Suggest",
				categoryId: cat.id,
				latitude: -6.91,
				longitude: 109.73,
				status: "published",
			})
			.returning();

		const res = await app.handle(
			new Request(`http://test/api/places/${place.id}/suggestions`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({}),
			}),
		);
		expect(res.status).toBe(422);
	});

	test("queues pending suggestion on unowned place, applies & awards +4 XP on admin approve", async () => {
		const storage = memoryStorage();
		const { app, cookie, cat } = await setupUserAndCat(storage);
		const user = (await db.query.users.findFirst({
			where: { email: "p@b.test" },
		}))!;
		const [place] = await db
			.insert(schema.places)
			.values({
				slug: "warung-suggest",
				name: "Warung Suggest",
				categoryId: cat.id,
				latitude: -6.91,
				longitude: 109.73,
				status: "published",
			})
			.returning();

		const res = await app.handle(
			new Request(`http://test/api/places/${place.id}/suggestions`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({
					address: "Jl. Baru",
					priceRange: "Rp 20.000 - Rp 40.000",
					note: "Jam buka baru",
				}),
			}),
		);
		expect(res.status).toBe(201);
		const body = await res.json();
		expect(body.data.status).toBe("pending");
		expect(body.data.patch.address).toBe("Jl. Baru");

		// Place is NOT updated yet and XP is NOT awarded yet
		const beforePlace = await db.query.places.findFirst({
			where: { id: place.id },
		});
		const beforeUser = await db.query.users.findFirst({
			where: { id: user.id },
		});
		expect(beforePlace?.address).toBeNull();
		expect(beforeUser?.xpTotal).toBe(user.xpTotal);

		// Admin lists & approves suggestion
		const admReg = await app.handle(
			new Request("http://test/api/auth/register", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					name: "Admin",
					email: "adm-suggest@b.test",
					password: "min8chars",
				}),
			}),
		);
		await db
			.update(schema.users)
			.set({ role: "admin" })
			.where(eq(schema.users.email, "adm-suggest@b.test"));
		const admCookie = cookieOf(admReg)!;

		const listRes = await app.handle(
			new Request("http://test/api/admin/suggestions?status=pending", {
				headers: { cookie: admCookie },
			}),
		);
		expect(listRes.status).toBe(200);
		expect((await json(listRes)).data).toHaveLength(1);

		const approveRes = await app.handle(
			new Request(
				`http://test/api/admin/suggestions/${body.data.id}/approve`,
				{
					method: "POST",
					headers: { "content-type": "application/json", cookie: admCookie },
					body: JSON.stringify({ note: "Valid" }),
				},
			),
		);
		expect(approveRes.status).toBe(200);
		expect((await json(approveRes)).data.status).toBe("approved");

		const updatedUser = await db.query.users.findFirst({
			where: { id: user.id },
		});
		const updatedPlace = await db.query.places.findFirst({
			where: { id: place.id },
		});
		expect(updatedPlace?.address).toBe("Jl. Baru");
		expect(updatedPlace?.priceRange).toBe("Rp 20.000 - Rp 40.000");
		expect(updatedPlace?.priceMin).toBe(20000);
		expect(updatedPlace?.priceMax).toBe(40000);
		expect(updatedUser?.xpTotal).toBe(user.xpTotal + 4);

		const notFoundRes = await app.handle(
			new Request("http://test/api/places/not-a-uuid/suggestions", {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ address: "Jl. Baru" }),
			}),
		);
		expect(notFoundRes.status).toBe(404);
	});

	test("rejects suggestion on owned place with 403 and supports admin reject", async () => {
		const storage = memoryStorage();
		const { app, cookie, cat } = await setupUserAndCat(storage);
		const [ownedPlace] = await db
			.insert(schema.places)
			.values({
				slug: "warung-owned",
				name: "Warung Owned",
				categoryId: cat.id,
				latitude: -6.91,
				longitude: 109.73,
				status: "published",
				ownerVerified: true,
			})
			.returning();

		const forbiddenRes = await app.handle(
			new Request(`http://test/api/places/${ownedPlace.id}/suggestions`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ address: "Jl. Palsu" }),
			}),
		);
		expect(forbiddenRes.status).toBe(403);

		const [unownedPlace] = await db
			.insert(schema.places)
			.values({
				slug: "warung-unowned-rej",
				name: "Warung Unowned",
				categoryId: cat.id,
				latitude: -6.92,
				longitude: 109.74,
				status: "published",
			})
			.returning();

		const sugRes = await app.handle(
			new Request(`http://test/api/places/${unownedPlace.id}/suggestions`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ address: "Jl. Salah" }),
			}),
		);
		expect(sugRes.status).toBe(201);
		const sugId = (await json(sugRes)).data.id;

		const admReg = await app.handle(
			new Request("http://test/api/auth/register", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					name: "Admin",
					email: "adm-rej@b.test",
					password: "min8chars",
				}),
			}),
		);
		await db
			.update(schema.users)
			.set({ role: "admin" })
			.where(eq(schema.users.email, "adm-rej@b.test"));
		const admCookie = cookieOf(admReg)!;

		const rejRes = await app.handle(
			new Request(`http://test/api/admin/suggestions/${sugId}/reject`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: admCookie },
				body: JSON.stringify({ note: "Invalid" }),
			}),
		);
		expect(rejRes.status).toBe(200);
		expect((await json(rejRes)).data.status).toBe("rejected");

		const afterPlace = await db.query.places.findFirst({
			where: { id: unownedPlace.id },
		});
		expect(afterPlace?.address).toBeNull();
	});
});
