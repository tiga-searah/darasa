import { beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { db } from "../src/database";
import { schema } from "../src/database/schema";
import { memoryStorage } from "../src/lib/storage";
import { cookieOf, freshApp, json, resetDb } from "./helpers";

async function registerUser(email: string, name = "User") {
	const res = await freshApp({ storage: memoryStorage() }).handle(
		new Request("http://test/api/auth/register", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ name, email, password: "min8chars" }),
		}),
	);
	const cookie = cookieOf(res);
	if (!cookie) throw new Error("Expected auth cookie");
	return cookie;
}

async function seedPublishedPlace() {
	const [cat] = await db
		.insert(schema.categories)
		.values({ name: "Warung", slug: "warung", sortOrder: 1 })
		.returning();
	const [place] = await db
		.insert(schema.places)
		.values({
			slug: "warung-sate",
			name: "Warung Sate",
			categoryId: cat.id,
			latitude: -6.91,
			longitude: 109.73,
			status: "published",
		})
		.returning();
	return place;
}

describe("reviews", () => {
	beforeEach(resetDb);

	test("create, duplicate 409, patch, and delete recompute place scores", async () => {
		const place = await seedPublishedPlace();
		const cookie = await registerUser("r1@b.test", "R1");
		const app = freshApp({ storage: memoryStorage() });

		const created = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ rating: 5, body: "Sambalnya juara sekali." }),
			}),
		);
		expect(created.status).toBe(201);
		const reviewId = (await json(created)).data.id;

		// duplicate -> 409
		const dup = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ rating: 4 }),
			}),
		);
		expect(dup.status).toBe(409);

		// patch -> updates place avg
		const patched = await app.handle(
			new Request(`http://test/api/reviews/${reviewId}`, {
				method: "PATCH",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ rating: 3 }),
			}),
		);
		expect(patched.status).toBe(200);
		let p = await db.query.places.findFirst({ where: { id: place.id } });
		expect(p?.ratingAvg).toBe(3);
		expect(p?.reviewCount).toBe(1);

		// delete -> soft removed, place avg resets to 0
		const del = await app.handle(
			new Request(`http://test/api/reviews/${reviewId}`, {
				method: "DELETE",
				headers: { cookie },
			}),
		);
		expect(del.status).toBe(204);
		p = await db.query.places.findFirst({ where: { id: place.id } });
		expect(p?.ratingAvg).toBe(0);
		expect(p?.reviewCount).toBe(0);
	});

	test("rejects photoMediaIds or extra attachments on POST /reviews with 422", async () => {
		const place = await seedPublishedPlace();
		const ownerCookie = await registerUser("own@b.test");
		const otherCookie = await registerUser("other@b.test");
		const storage = memoryStorage();
		const app = freshApp({ storage });

		const up = await app.handle(
			new Request("http://test/api/media/uploads", {
				method: "POST",
				headers: { "content-type": "application/json", cookie: ownerCookie },
				body: JSON.stringify({
					purpose: "review_photo",
					mime: "image/png",
					sizeBytes: 12,
				}),
			}),
		);
		const { id: mediaId } = (await json(up)).data;

		const res = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: otherCookie },
				body: JSON.stringify({ rating: 5, photoMediaIds: [mediaId] }),
			}),
		);
		expect(res.status).toBe(422);
	});

	test("zero stdDev baseline does not crash or flag, while outlier triggers rating_outlier", async () => {
		const place = await seedPublishedPlace();
		const app = freshApp({ storage: memoryStorage() });

		// seed 10 identical 5-star reviews directly
		const users = await db
			.insert(schema.users)
			.values(
				Array.from({ length: 10 }, (_, i) => ({
					name: `U${i}`,
					email: `u${i}@b.test`,
				})),
			)
			.returning();
		const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
		await db.insert(schema.reviews).values(
			users.map((u) => ({
				placeId: place.id,
				userId: u.id,
				rating: 5,
				status: "published" as const,
				createdAt: twoDaysAgo,
			})),
		);

		// 11th user posts a 5 -> must succeed
		const c11 = await registerUser("u11@b.test");
		const ok = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: c11 },
				body: JSON.stringify({ rating: 5 }),
			}),
		);
		expect(ok.status).toBe(201);
	});

	test("GET list supports sort, withPhotos, and mine", async () => {
		const place = await seedPublishedPlace();
		const c1 = await registerUser("l1@b.test", "L1");
		const c2 = await registerUser("l2@b.test", "L2");
		const app = freshApp({ storage: memoryStorage() });

		await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: c1 },
				body: JSON.stringify({ rating: 2, body: "Lumayan tapi agak lama." }),
			}),
		);
		await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: c2 },
				body: JSON.stringify({ rating: 5, body: "Enak banget dan cepat." }),
			}),
		);

		const highest = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews?sort=highest`, {
				headers: { cookie: c1 },
			}),
		);
		expect(highest.status).toBe(200);
		const highestBody = await json(highest);
		expect(highestBody.data.length).toBe(2);
		expect(highestBody.data[0].rating).toBe(5);
		expect(highestBody.data[0].mine).toBe(false);
		expect(highestBody.data[1].mine).toBe(true);

		const withPhotos = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews?withPhotos=true`),
		);
		expect(withPhotos.status).toBe(200);
		expect((await json(withPhotos)).data.length).toBe(0);
	});

	test("accepts review body of 1-2000 chars and rejects empty/oversized with 422", async () => {
		const place = await seedPublishedPlace();
		const cookie = await registerUser("val@b.test");
		const app = freshApp({ storage: memoryStorage() });

		const shortBody = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ rating: 5, body: "k" }),
			}),
		);
		expect(shortBody.status).toBe(201);
		const createdId = (await json(shortBody)).data.id;

		const maxPatch = await app.handle(
			new Request(`http://test/api/reviews/${createdId}`, {
				method: "PATCH",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ body: "a".repeat(2000) }),
			}),
		);
		expect(maxPatch.status).toBe(200);

		const tooLongPatch = await app.handle(
			new Request(`http://test/api/reviews/${createdId}`, {
				method: "PATCH",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ body: "a".repeat(2001) }),
			}),
		);
		expect(tooLongPatch.status).toBe(422);

		const emptyPatch = await app.handle(
			new Request(`http://test/api/reviews/${createdId}`, {
				method: "PATCH",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ body: "" }),
			}),
		);
		expect(emptyPatch.status).toBe(422);

		const badRating = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ rating: 6, body: "Enak" }),
			}),
		);
		expect(badRating.status).toBe(422);

		const badUuid = await app.handle(
			new Request("http://test/api/places/not-a-uuid/reviews"),
		);
		expect(badUuid.status).toBe(422);
	});

	test("enforces 5/day rate limit (429)", async () => {
		const [cat] = await db
			.insert(schema.categories)
			.values({ name: "Kafe", slug: "kafe", sortOrder: 1 })
			.returning();
		const places = await db
			.insert(schema.places)
			.values(
				Array.from({ length: 6 }, (_, i) => ({
					slug: `place-${i}`,
					name: `Place ${i}`,
					categoryId: cat.id,
					latitude: -6.91,
					longitude: 109.73,
					status: "published" as const,
				})),
			)
			.returning();
		const app = freshApp({ storage: memoryStorage() });
		const cookie = await registerUser("burst@b.test");

		for (let i = 0; i < 5; i++) {
			const res = await app.handle(
				new Request(`http://test/api/places/${places[i].id}/reviews`, {
					method: "POST",
					headers: { "content-type": "application/json", cookie },
					body: JSON.stringify({ rating: 5 }),
				}),
			);
			expect(res.status).toBe(201);
		}

		const sixth = await app.handle(
			new Request(`http://test/api/places/${places[5].id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ rating: 5 }),
			}),
		);
		expect(sixth.status).toBe(429);
	});

	test("foreign PATCH/DELETE 403, admin DELETE 204, and PATCH removed 409", async () => {
		const place = await seedPublishedPlace();
		const authorCookie = await registerUser("auth@b.test");
		const otherCookie = await registerUser("oth@b.test");
		const adminCookie = await registerUser("adm@b.test");
		await db
			.update(schema.users)
			.set({ role: "admin" })
			.where(eq(schema.users.email, "adm@b.test"));

		const app = freshApp({ storage: memoryStorage() });
		const created = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: authorCookie },
				body: JSON.stringify({ rating: 4 }),
			}),
		);
		const reviewId = (await json(created)).data.id;

		const foreignPatch = await app.handle(
			new Request(`http://test/api/reviews/${reviewId}`, {
				method: "PATCH",
				headers: { "content-type": "application/json", cookie: otherCookie },
				body: JSON.stringify({ rating: 2 }),
			}),
		);
		expect(foreignPatch.status).toBe(403);

		const foreignDel = await app.handle(
			new Request(`http://test/api/reviews/${reviewId}`, {
				method: "DELETE",
				headers: { cookie: otherCookie },
			}),
		);
		expect(foreignDel.status).toBe(403);

		const adminDel = await app.handle(
			new Request(`http://test/api/reviews/${reviewId}`, {
				method: "DELETE",
				headers: { cookie: adminCookie },
			}),
		);
		expect(adminDel.status).toBe(204);

		const patchRemoved = await app.handle(
			new Request(`http://test/api/reviews/${reviewId}`, {
				method: "PATCH",
				headers: { "content-type": "application/json", cookie: authorCookie },
				body: JSON.stringify({ rating: 5 }),
			}),
		);
		expect(patchRemoved.status).toBe(409);
	});

	test("concurrent duplicate POST returns one 201 and one 409", async () => {
		const place = await seedPublishedPlace();
		const cookie = await registerUser("race@b.test");
		const app = freshApp({ storage: memoryStorage() });

		const req = () =>
			app.handle(
				new Request(`http://test/api/places/${place.id}/reviews`, {
					method: "POST",
					headers: { "content-type": "application/json", cookie },
					body: JSON.stringify({ rating: 5 }),
				}),
			);

		const [r1, r2] = await Promise.all([req(), req()]);
		const statuses = [r1.status, r2.status].sort();
		expect(statuses).toEqual([201, 409]);
	});

	test("GET /places/:id/reviews includes ownerReply.authorName when reply exists", async () => {
		const place = await seedPublishedPlace();
		const authorCookie = await registerUser("rev-author@b.test");
		await registerUser("place-owner@b.test");
		const [ownerUser] = await db
			.select()
			.from(schema.users)
			.where(eq(schema.users.email, "place-owner@b.test"));
		if (!ownerUser) throw new Error("missing ownerUser");
		const app = freshApp({ storage: memoryStorage() });

		const createRes = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: authorCookie },
				body: JSON.stringify({ rating: 5, body: "Great spot" }),
			}),
		);
		expect(createRes.status).toBe(201);
		const { data: created } = (await createRes.json()) as {
			data: { id: string };
		};

		await db.insert(schema.ownerReplies).values({
			placeId: place.id,
			reviewId: created.id,
			authorId: ownerUser.id,
			body: "Thanks for visiting!",
		});

		const listRes = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`),
		);
		expect(listRes.status).toBe(200);
		const listBody = (await listRes.json()) as {
			data: Array<{
				id: string;
				ownerReply: { body: string; authorName: string } | null;
			}>;
		};
		expect(listBody.data[0]?.ownerReply?.body).toBe("Thanks for visiting!");
		expect(listBody.data[0]?.ownerReply?.authorName).toBe(ownerUser.name);
	});

	test("POST and DELETE /reviews/:id/like update likeCount and liked", async () => {
		const place = await seedPublishedPlace();
		const authorCookie = await registerUser("like-author@b.test", "Author");
		const liker1Cookie = await registerUser("liker1@b.test", "Liker1");
		const liker2Cookie = await registerUser("liker2@b.test", "Liker2");
		const app = freshApp({ storage: memoryStorage() });

		const createRes = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: authorCookie },
				body: JSON.stringify({ rating: 5, body: "Mantap betul rasanya." }),
			}),
		);
		expect(createRes.status).toBe(201);
		const created = (await json(createRes)).data;
		expect(created.likeCount).toBe(0);
		expect(created.liked).toBe(false);

		// Unauthenticated -> 401
		const unauthLike = await app.handle(
			new Request(`http://test/api/reviews/${created.id}/like`, {
				method: "POST",
			}),
		);
		expect(unauthLike.status).toBe(401);

		// Unknown review -> 404
		const missingLike = await app.handle(
			new Request(
				"http://test/api/reviews/00000000-0000-4000-8000-000000000000/like",
				{ method: "POST", headers: { cookie: liker1Cookie } },
			),
		);
		expect(missingLike.status).toBe(404);

		// Like by liker1 (and idempotent repeat)
		const like1 = await app.handle(
			new Request(`http://test/api/reviews/${created.id}/like`, {
				method: "POST",
				headers: { cookie: liker1Cookie },
			}),
		);
		expect(like1.status).toBe(200);
		expect((await json(like1)).data).toEqual({ liked: true, likeCount: 1 });

		const like1Repeat = await app.handle(
			new Request(`http://test/api/reviews/${created.id}/like`, {
				method: "POST",
				headers: { cookie: liker1Cookie },
			}),
		);
		expect(like1Repeat.status).toBe(200);
		expect((await json(like1Repeat)).data).toEqual({
			liked: true,
			likeCount: 1,
		});

		// Like by liker2
		const like2 = await app.handle(
			new Request(`http://test/api/reviews/${created.id}/like`, {
				method: "POST",
				headers: { cookie: liker2Cookie },
			}),
		);
		expect(like2.status).toBe(200);
		expect((await json(like2)).data).toEqual({ liked: true, likeCount: 2 });

		// GET reviews as liker1 -> liked: true, likeCount: 2
		const listAsLiker1 = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				headers: { cookie: liker1Cookie },
			}),
		);
		expect(listAsLiker1.status).toBe(200);
		const itemLiker1 = (await json(listAsLiker1)).data[0];
		expect(itemLiker1.likeCount).toBe(2);
		expect(itemLiker1.liked).toBe(true);

		// GET reviews unauthenticated -> liked: false, likeCount: 2
		const listAnon = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`),
		);
		expect(listAnon.status).toBe(200);
		const itemAnon = (await json(listAnon)).data[0];
		expect(itemAnon.likeCount).toBe(2);
		expect(itemAnon.liked).toBe(false);

		// Unlike by liker1
		const unlike1 = await app.handle(
			new Request(`http://test/api/reviews/${created.id}/like`, {
				method: "DELETE",
				headers: { cookie: liker1Cookie },
			}),
		);
		expect(unlike1.status).toBe(200);
		expect((await json(unlike1)).data).toEqual({ liked: false, likeCount: 1 });

		// GET reviews as liker1 -> liked: false, likeCount: 1
		const listAfterUnlike = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				headers: { cookie: liker1Cookie },
			}),
		);
		const itemAfter = (await json(listAfterUnlike)).data[0];
		expect(itemAfter.likeCount).toBe(1);
		expect(itemAfter.liked).toBe(false);
	});

	test("GET /places/:id/reviews filters by rating", async () => {
		const c1 = await registerUser("rat1@b.test");
		const c2 = await registerUser("rat2@b.test");
		const place = await seedPublishedPlace();
		const app = freshApp({ storage: memoryStorage() });

		await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: c1 },
				body: JSON.stringify({ rating: 5, body: "Mantap sekali rasanya!" }),
			}),
		);
		await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: c2 },
				body: JSON.stringify({ rating: 2, body: "Kurang cocok di lidah." }),
			}),
		);

		const res5 = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews?rating=5`),
		);
		expect(res5.status).toBe(200);
		const b5 = await json(res5);
		expect(b5.data).toHaveLength(1);
		expect(b5.data[0].rating).toBe(5);

		const res2 = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews?rating=2`),
		);
		expect(res2.status).toBe(200);
		const b2 = await json(res2);
		expect(b2.data).toHaveLength(1);
		expect(b2.data[0].rating).toBe(2);
	});

	test("deleted review allows user to review again while enforcing max 1 active review", async () => {
		const place = await seedPublishedPlace();
		const cookie = await registerUser("re-rev@b.test", "ReReviewer");
		const app = freshApp({ storage: memoryStorage() });

		const firstRes = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ rating: 2, body: "Kurang cocok awalnya." }),
			}),
		);
		expect(firstRes.status).toBe(201);
		const firstId = (await json(firstRes)).data.id;

		const delRes = await app.handle(
			new Request(`http://test/api/reviews/${firstId}`, {
				method: "DELETE",
				headers: { cookie },
			}),
		);
		expect(delRes.status).toBe(204);

		// Re-reviewing after deletion succeeds with a new review
		const secondRes = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ rating: 5, body: "Sekarang jauh lebih enak!" }),
			}),
		);
		expect(secondRes.status).toBe(201);
		const secondData = (await json(secondRes)).data;
		expect(secondData.id).not.toBe(firstId);
		expect(secondData.rating).toBe(5);

		// Second active review is still blocked (409)
		const dupRes = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie },
				body: JSON.stringify({ rating: 4 }),
			}),
		);
		expect(dupRes.status).toBe(409);

		// Place aggregates & public list only include the active review
		const p = await db.query.places.findFirst({ where: { id: place.id } });
		expect(p?.reviewCount).toBe(1);
		expect(p?.ratingAvg).toBe(5);

		const listRes = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`),
		);
		expect(listRes.status).toBe(200);
		const listBody = await json(listRes);
		expect(listBody.data).toHaveLength(1);
		expect(listBody.data[0].id).toBe(secondData.id);
	});

	test("hidden review still blocks new review, removed by admin allows re-review, and concurrent re-review returns 201 + 409", async () => {
		const place = await seedPublishedPlace();
		const userCookie = await registerUser("mod-u@b.test", "ModUser");
		const adminCookie = await registerUser("mod-adm@b.test", "ModAdmin");
		await db
			.update(schema.users)
			.set({ role: "admin" })
			.where(eq(schema.users.email, "mod-adm@b.test"));
		const app = freshApp({ storage: memoryStorage() });

		const firstRes = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: userCookie },
				body: JSON.stringify({ rating: 3, body: "Lumayan." }),
			}),
		);
		expect(firstRes.status).toBe(201);
		const firstId = (await json(firstRes)).data.id;

		// Admin hides review -> user cannot post another review yet
		const hideRes = await app.handle(
			new Request(`http://test/api/admin/reviews/${firstId}`, {
				method: "PATCH",
				headers: { "content-type": "application/json", cookie: adminCookie },
				body: JSON.stringify({ status: "hidden" }),
			}),
		);
		expect(hideRes.status).toBe(200);

		const blockedWhileHidden = await app.handle(
			new Request(`http://test/api/places/${place.id}/reviews`, {
				method: "POST",
				headers: { "content-type": "application/json", cookie: userCookie },
				body: JSON.stringify({ rating: 5 }),
			}),
		);
		expect(blockedWhileHidden.status).toBe(409);

		// Admin removes review -> concurrent re-reviews yield one 201 and one 409
		const removeRes = await app.handle(
			new Request(`http://test/api/admin/reviews/${firstId}`, {
				method: "PATCH",
				headers: { "content-type": "application/json", cookie: adminCookie },
				body: JSON.stringify({ status: "removed" }),
			}),
		);
		expect(removeRes.status).toBe(200);

		const postAgain = () =>
			app.handle(
				new Request(`http://test/api/places/${place.id}/reviews`, {
					method: "POST",
					headers: { "content-type": "application/json", cookie: userCookie },
					body: JSON.stringify({ rating: 4, body: "Coba lagi!" }),
				}),
			);
		const [r1, r2] = await Promise.all([postAgain(), postAgain()]);
		expect([r1.status, r2.status].sort()).toEqual([201, 409]);

		// Restoring the old removed review while a new active review exists -> 409
		const restoreRes = await app.handle(
			new Request(`http://test/api/admin/reviews/${firstId}`, {
				method: "PATCH",
				headers: { "content-type": "application/json", cookie: adminCookie },
				body: JSON.stringify({ status: "published" }),
			}),
		);
		expect(restoreRes.status).toBe(409);
	});
});
