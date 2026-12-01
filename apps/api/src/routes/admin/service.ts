import {
	and,
	asc,
	count,
	desc,
	eq,
	ilike,
	or,
	type SQL,
	sql,
} from "drizzle-orm";
import { db } from "../../database";
import { schema } from "../../database/schema";
import type { OpeningHours } from "../../database/schema/places";
import type { Storage } from "../../lib/ports";
import { parsePriceBounds } from "../../lib/price";
import { recomputePlaceStats } from "../../lib/ranking";
import type { SessionUser } from "../../lib/session";
import { awardXp } from "../../lib/xp";
import {
	ApiError,
	conflict,
	hashPassword,
	isUniqueViolation,
	notFound,
	paginationMeta,
} from "../../utils";
import { resolveMediaUrlMap } from "../media/service";
import {
	appendExplorePlaceFilters,
	getPlaceSortOrder,
} from "../places/service";
import type {
	AdminPlacesQueryType,
	AdminSuggestionsQueryType,
	AdminUpdateUserBodyType,
	AdminUsersQueryType,
	ModerateReviewBodyType,
	SuggestionDecisionBodyType,
	UpdateVerificationBodyType,
} from "./model";

export async function listAdminPlaces(
	storage: Storage | undefined,
	query: AdminPlacesQueryType,
	viewer: SessionUser | null = null,
) {
	const page = query.page ?? 1;
	const limit = query.limit ?? 20;
	const offset = (page - 1) * limit;
	const status = query.status ?? "all";

	const conditions: SQL[] = [];
	if (status !== "all") {
		conditions.push(eq(schema.places.status, status));
	}
	if (query.verified === "both" || query.verified === "none") {
		const expected = query.verified === "both";
		const verifiedPair = and(
			eq(schema.places.communityVerified, expected),
			eq(schema.places.ownerVerified, expected),
		);
		if (verifiedPair) conditions.push(verifiedPair);
	}

	appendExplorePlaceFilters(
		conditions,
		{
			q: query.q,
			category: query.category,
			district: query.district,
			verified:
				query.verified && query.verified !== "both" && query.verified !== "none"
					? query.verified
					: undefined,
			minRating: query.minRating,
			priceTier: query.priceTier,
			onlyHiddenGem: query.onlyHiddenGem,
			onlyBookmarked: query.onlyBookmarked,
		},
		viewer,
	);

	const where = conditions.length > 0 ? and(...conditions) : undefined;
	const secondarySort =
		query.sort && query.sort !== "nearby"
			? getPlaceSortOrder(query.sort, sql<number | null>`NULL`)
			: [desc(schema.places.createdAt)];
	const orderBy = [
		asc(schema.places.ownerVerified),
		asc(schema.places.communityVerified),
		...secondarySort,
	];

	const [rows, totalRows] = await Promise.all([
		db
			.select({
				id: schema.places.id,
				slug: schema.places.slug,
				name: schema.places.name,
				categoryId: schema.places.categoryId,
				description: schema.places.description,
				address: schema.places.address,
				district: schema.places.district,
				priceRange: schema.places.priceRange,
				views: schema.places.viewsTotal,
				latitude: schema.places.latitude,
				longitude: schema.places.longitude,
				phone: schema.places.phone,
				openingHours: schema.places.openingHours,
				coverMediaId: schema.places.coverMediaId,
				legalityDocumentMediaId: schema.places.legalityDocumentMediaId,
				status: schema.places.status,
				createdById: schema.places.createdById,
				communityVerified: schema.places.communityVerified,
				ownerVerified: schema.places.ownerVerified,
				ratingAvg: schema.places.ratingAvg,
				reviewCount: schema.places.reviewCount,
				lastReviewAt: schema.places.lastReviewAt,
				exploreScore: schema.places.exploreScore,
				hiddenGemScore: schema.places.hiddenGemScore,
				createdAt: schema.places.createdAt,
				updatedAt: schema.places.updatedAt,
				category: {
					id: schema.categories.id,
					name: schema.categories.name,
					slug: schema.categories.slug,
				},
				createdBy: {
					id: schema.users.id,
					name: schema.users.name,
					email: schema.users.email,
				},
			})
			.from(schema.places)
			.innerJoin(
				schema.categories,
				eq(schema.places.categoryId, schema.categories.id),
			)
			.leftJoin(schema.users, eq(schema.places.createdById, schema.users.id))
			.where(where)
			.orderBy(...orderBy)
			.limit(limit)
			.offset(offset),
		db
			.select({ total: count() })
			.from(schema.places)
			.innerJoin(
				schema.categories,
				eq(schema.places.categoryId, schema.categories.id),
			)
			.where(where),
	]);

	const docUrlMap = await resolveMediaUrlMap(
		storage,
		rows.map((r) => r.legalityDocumentMediaId),
	);

	const total = totalRows[0]?.total ?? 0;
	return {
		data: rows.map((r) => ({
			...r,
			legalityDocumentUrl: r.legalityDocumentMediaId
				? (docUrlMap.get(r.legalityDocumentMediaId) ?? null)
				: null,
			lastReviewAt: r.lastReviewAt ? r.lastReviewAt.toISOString() : null,
			createdAt: r.createdAt.toISOString(),
			updatedAt: r.updatedAt.toISOString(),
			createdBy: r.createdBy?.id ? r.createdBy : null,
		})),
		meta: paginationMeta(page, limit, total),
	};
}

export async function updatePlaceVerification(
	placeId: string,
	body: UpdateVerificationBodyType,
) {
	return db.transaction(async (tx) => {
		const [place] = await tx
			.select()
			.from(schema.places)
			.where(eq(schema.places.id, placeId))
			.for("update");
		if (!place) throw notFound("Place");

		if (body.ownerVerified === false) {
			const [approvedClaim] = await tx
				.select({ id: schema.businessClaims.id })
				.from(schema.businessClaims)
				.where(
					and(
						eq(schema.businessClaims.placeId, placeId),
						eq(schema.businessClaims.status, "approved"),
					),
				)
				.limit(1);
			if (approvedClaim) {
				throw conflict(
					"Cannot clear owner verification while an approved claim exists",
				);
			}
		}

		const updates: Partial<typeof schema.places.$inferInsert> = {
			updatedAt: new Date(),
		};
		if (body.communityVerified !== undefined) {
			updates.communityVerified = body.communityVerified;
		}
		if (body.ownerVerified !== undefined) {
			updates.ownerVerified = body.ownerVerified;
		}

		await tx
			.update(schema.places)
			.set(updates)
			.where(eq(schema.places.id, placeId));

		if (body.ownerVerified === true && place.createdById) {
			await tx
				.update(schema.users)
				.set({ role: "owner" })
				.where(
					and(
						eq(schema.users.id, place.createdById),
						eq(schema.users.role, "user"),
					),
				);
		}

		await recomputePlaceStats(tx, placeId);
		const [refreshed] = await tx
			.select()
			.from(schema.places)
			.where(eq(schema.places.id, placeId));
		return refreshed;
	});
}

export async function moderateReview(
	reviewId: string,
	body: ModerateReviewBodyType,
) {
	return db.transaction(async (tx) => {
		let updated: typeof schema.reviews.$inferSelect | undefined;
		try {
			[updated] = await tx
				.update(schema.reviews)
				.set({ status: body.status, updatedAt: new Date() })
				.where(eq(schema.reviews.id, reviewId))
				.returning();
		} catch (err) {
			if (isUniqueViolation(err)) {
				throw conflict("User already has an active review for this place");
			}
			throw err;
		}
		if (!updated) throw notFound("Review");

		await recomputePlaceStats(tx, updated.placeId);
		return updated;
	});
}

export async function listAdminSuggestions(query: AdminSuggestionsQueryType) {
	const status = query.status ?? "pending";
	const page = query.page ?? 1;
	const limit = query.limit ?? 20;
	const offset = (page - 1) * limit;

	const conditions: SQL[] = [];
	if (status !== "all") {
		conditions.push(eq(schema.placeSuggestions.status, status));
	}
	if (query.q?.trim()) {
		const q = `%${query.q.trim()}%`;
		const searchCondition = or(
			ilike(schema.places.name, q),
			ilike(schema.users.name, q),
			ilike(schema.users.email, q),
			ilike(schema.placeSuggestions.note, q),
		);
		if (searchCondition) conditions.push(searchCondition);
	}
	const where = conditions.length > 0 ? and(...conditions) : undefined;

	const [rows, totalRows] = await Promise.all([
		db
			.select({
				id: schema.placeSuggestions.id,
				placeId: schema.placeSuggestions.placeId,
				userId: schema.placeSuggestions.userId,
				status: schema.placeSuggestions.status,
				patch: schema.placeSuggestions.patch,
				note: schema.placeSuggestions.note,
				reviewedById: schema.placeSuggestions.reviewedById,
				reviewedAt: schema.placeSuggestions.reviewedAt,
				decisionNote: schema.placeSuggestions.decisionNote,
				createdAt: schema.placeSuggestions.createdAt,
				updatedAt: schema.placeSuggestions.updatedAt,
				placeSlug: schema.places.slug,
				placeName: schema.places.name,
				userName: schema.users.name,
				userEmail: schema.users.email,
			})
			.from(schema.placeSuggestions)
			.leftJoin(
				schema.places,
				eq(schema.placeSuggestions.placeId, schema.places.id),
			)
			.leftJoin(
				schema.users,
				eq(schema.placeSuggestions.userId, schema.users.id),
			)
			.where(where)
			.orderBy(desc(schema.placeSuggestions.createdAt))
			.limit(limit)
			.offset(offset),
		db
			.select({ total: count() })
			.from(schema.placeSuggestions)
			.leftJoin(
				schema.places,
				eq(schema.placeSuggestions.placeId, schema.places.id),
			)
			.leftJoin(
				schema.users,
				eq(schema.placeSuggestions.userId, schema.users.id),
			)
			.where(where),
	]);

	const total = totalRows[0]?.total ?? 0;
	return {
		data: rows.map((r) => ({
			id: r.id,
			placeId: r.placeId,
			userId: r.userId,
			status: r.status,
			patch: r.patch,
			note: r.note,
			reviewedById: r.reviewedById,
			reviewedAt: r.reviewedAt,
			decisionNote: r.decisionNote,
			createdAt: r.createdAt,
			updatedAt: r.updatedAt,
			place: r.placeName
				? {
						id: r.placeId,
						slug: r.placeSlug ?? "",
						name: r.placeName,
					}
				: null,
			user: r.userName
				? {
						id: r.userId,
						name: r.userName,
						email: r.userEmail ?? "",
					}
				: null,
		})),
		meta: paginationMeta(page, limit, total),
	};
}

export async function approveSuggestion(
	adminId: string,
	suggestionId: string,
	body: SuggestionDecisionBodyType,
) {
	return db.transaction(async (tx) => {
		const [suggestion] = await tx
			.select()
			.from(schema.placeSuggestions)
			.where(eq(schema.placeSuggestions.id, suggestionId))
			.for("update");

		if (!suggestion) throw notFound("Suggestion");
		if (suggestion.status !== "pending") {
			throw conflict("Suggestion is not pending");
		}

		const [place] = await tx
			.select({ id: schema.places.id })
			.from(schema.places)
			.where(eq(schema.places.id, suggestion.placeId))
			.for("update");
		if (!place) throw notFound("Place");

		const patch = suggestion.patch;
		const updates: Partial<typeof schema.places.$inferInsert> = {
			updatedAt: new Date(),
		};
		if (patch.address !== undefined) updates.address = patch.address;
		if (patch.openingHours !== undefined) {
			updates.openingHours = patch.openingHours as OpeningHours | null;
		}
		if (patch.priceRange !== undefined) {
			const priceBounds = parsePriceBounds(patch.priceRange);
			updates.priceRange = patch.priceRange;
			updates.priceMin = priceBounds.min;
			updates.priceMax = priceBounds.max;
		}
		if (patch.phone !== undefined) updates.phone = patch.phone;
		if (patch.description !== undefined) {
			updates.description = patch.description;
		}

		await tx
			.update(schema.places)
			.set(updates)
			.where(eq(schema.places.id, suggestion.placeId));

		const [updated] = await tx
			.update(schema.placeSuggestions)
			.set({
				status: "approved",
				reviewedById: adminId,
				reviewedAt: new Date(),
				decisionNote: body.note ?? null,
				updatedAt: new Date(),
			})
			.where(eq(schema.placeSuggestions.id, suggestionId))
			.returning();

		await awardXp(tx, {
			userId: suggestion.userId,
			placeId: suggestion.placeId,
			action: "update_info",
			summary: suggestion.note?.trim() || "Usulkan pembaruan info",
		});

		return updated;
	});
}

export async function rejectSuggestion(
	adminId: string,
	suggestionId: string,
	body: SuggestionDecisionBodyType,
) {
	return db.transaction(async (tx) => {
		const [suggestion] = await tx
			.select()
			.from(schema.placeSuggestions)
			.where(eq(schema.placeSuggestions.id, suggestionId))
			.for("update");

		if (!suggestion) throw notFound("Suggestion");
		if (suggestion.status !== "pending") {
			throw conflict("Suggestion is not pending");
		}

		const [updated] = await tx
			.update(schema.placeSuggestions)
			.set({
				status: "rejected",
				reviewedById: adminId,
				reviewedAt: new Date(),
				decisionNote: body.note ?? null,
				updatedAt: new Date(),
			})
			.where(eq(schema.placeSuggestions.id, suggestionId))
			.returning();

		return updated;
	});
}

export async function getAdminSummary() {
	const [[claimsRow], [suggestionsRow], [placesRow]] = await Promise.all([
		db
			.select({ total: count() })
			.from(schema.businessClaims)
			.where(eq(schema.businessClaims.status, "pending")),
		db
			.select({ total: count() })
			.from(schema.placeSuggestions)
			.where(eq(schema.placeSuggestions.status, "pending")),
		db
			.select({ total: count() })
			.from(schema.places)
			.where(
				and(
					eq(schema.places.status, "published"),
					eq(schema.places.communityVerified, false),
					eq(schema.places.ownerVerified, false),
				),
			),
	]);

	return {
		pendingClaims: claimsRow?.total ?? 0,
		pendingSuggestions: suggestionsRow?.total ?? 0,
		unverifiedPlaces: placesRow?.total ?? 0,
	};
}

export async function listAdminUsers(query: AdminUsersQueryType) {
	const role = query.role ?? "all";
	const page = query.page ?? 1;
	const limit = query.limit ?? 20;
	const offset = (page - 1) * limit;

	const conditions: SQL[] = [];
	if (role !== "all") {
		conditions.push(eq(schema.users.role, role));
	}
	if (query.q?.trim()) {
		const q = `%${query.q.trim()}%`;
		const searchCondition = or(
			ilike(schema.users.name, q),
			ilike(schema.users.email, q),
		);
		if (searchCondition) conditions.push(searchCondition);
	}
	const where = conditions.length > 0 ? and(...conditions) : undefined;

	const [rows, totalRows] = await Promise.all([
		db
			.select({
				id: schema.users.id,
				name: schema.users.name,
				email: schema.users.email,
				role: schema.users.role,
				avatarUrl: schema.users.avatarUrl,
				xpTotal: schema.users.xpTotal,
				passwordHash: schema.users.passwordHash,
				createdAt: schema.users.createdAt,
				updatedAt: schema.users.updatedAt,
			})
			.from(schema.users)
			.where(where)
			.orderBy(desc(schema.users.createdAt))
			.limit(limit)
			.offset(offset),
		db.select({ total: count() }).from(schema.users).where(where),
	]);

	const total = totalRows[0]?.total ?? 0;
	return {
		data: rows.map(({ passwordHash, ...u }) => ({
			...u,
			hasPassword: passwordHash !== null,
		})),
		meta: paginationMeta(page, limit, total),
	};
}

export async function adminUpdateUser(
	userId: string,
	body: AdminUpdateUserBodyType,
) {
	const hasField =
		body.name !== undefined ||
		body.email !== undefined ||
		body.password !== undefined ||
		body.role !== undefined ||
		body.avatarUrl !== undefined;
	if (!hasField) {
		throw new ApiError(
			"VALIDATION_ERROR",
			422,
			"At least one field is required",
		);
	}

	const updates: Partial<typeof schema.users.$inferInsert> = {
		updatedAt: new Date(),
	};
	if (body.name !== undefined) updates.name = body.name.trim();
	if (body.email !== undefined) updates.email = body.email.trim().toLowerCase();
	if (body.password !== undefined) {
		updates.passwordHash = await hashPassword(body.password);
	}
	if (body.role !== undefined) updates.role = body.role;
	if (body.avatarUrl !== undefined) updates.avatarUrl = body.avatarUrl;

	try {
		const [updated] = await db
			.update(schema.users)
			.set(updates)
			.where(eq(schema.users.id, userId))
			.returning({
				id: schema.users.id,
				name: schema.users.name,
				email: schema.users.email,
				role: schema.users.role,
				avatarUrl: schema.users.avatarUrl,
				xpTotal: schema.users.xpTotal,
				passwordHash: schema.users.passwordHash,
				createdAt: schema.users.createdAt,
				updatedAt: schema.users.updatedAt,
			});
		if (!updated) throw notFound("User");

		const { passwordHash, ...rest } = updated;
		return {
			...rest,
			hasPassword: passwordHash !== null,
		};
	} catch (error) {
		if (isUniqueViolation(error)) {
			throw conflict("Email already registered");
		}
		throw error;
	}
}
