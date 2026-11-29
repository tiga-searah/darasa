import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db } from "../../database";
import { schema } from "../../database/schema";
import type { OpeningHours } from "../../database/schema/places";
import { parsePriceBounds } from "../../lib/price";
import { awardXp } from "../../lib/xp";
import type { Storage } from "../../lib/ports";
import { recomputePlaceStats } from "../../lib/ranking";
import type { SessionUser } from "../../lib/session";
import {
	ApiError,
	conflict,
	hashPassword,
	isUniqueViolation,
	notFound,
	paginationMeta,
} from "../../utils";
import { resolveMediaUrlMap } from "../media/service";
import type {
	AdminAnomaliesQueryType,
	AdminPlacesQueryType,
	ModerateReviewBodyType,
	ResolveAnomalyBodyType,
	UpdateVerificationBodyType,
	AdminSuggestionsQueryType,
	SuggestionDecisionBodyType,
	AdminUpdateUserBodyType,
	AdminUsersQueryType,
} from "./model";

export async function listAdminPlaces(
	storage: Storage | undefined,
	query: AdminPlacesQueryType,
) {
	const page = query.page ?? 1;
	const limit = query.limit ?? 20;
	const offset = (page - 1) * limit;
	const status = query.status ?? "all";

	const conditions: SQL[] = [];
	if (status !== "all") {
		conditions.push(eq(schema.places.status, status));
	}
	if (query.q?.trim()) {
		const q = `%${query.q.trim()}%`;
		conditions.push(
			or(
				ilike(schema.places.name, q),
				ilike(schema.places.address, q),
				ilike(schema.places.district, q),
			)!,
		);
	}
	if (query.district?.trim()) {
		conditions.push(eq(schema.places.district, query.district.trim()));
	}
	if (query.verified === "community") {
		conditions.push(eq(schema.places.communityVerified, true));
	} else if (query.verified === "owner") {
		conditions.push(eq(schema.places.ownerVerified, true));
	} else if (query.verified === "both") {
		conditions.push(
			and(
				eq(schema.places.communityVerified, true),
				eq(schema.places.ownerVerified, true),
			)!,
		);
	} else if (query.verified === "none") {
		conditions.push(
			and(
				eq(schema.places.communityVerified, false),
				eq(schema.places.ownerVerified, false),
			)!,
		);
	}
	const where = conditions.length > 0 ? and(...conditions) : undefined;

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
			.orderBy(desc(schema.places.createdAt))
			.limit(limit)
			.offset(offset),
		db.select({ total: count() }).from(schema.places).where(where),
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
		const [updated] = await tx
			.update(schema.reviews)
			.set({ status: body.status, updatedAt: new Date() })
			.where(eq(schema.reviews.id, reviewId))
			.returning();
		if (!updated) throw notFound("Review");

		await recomputePlaceStats(tx, updated.placeId);
		return updated;
	});
}

export async function listAnomalies(query: AdminAnomaliesQueryType) {
	const page = query.page ?? 1;
	const limit = query.limit ?? 20;
	const offset = (page - 1) * limit;
	const status = query.status ?? "open";

	const conditions: SQL[] = [];
	if (status !== "all") {
		conditions.push(eq(schema.anomalyFlags.status, status));
	}
	if (query.q?.trim()) {
		const q = `%${query.q.trim()}%`;
		conditions.push(
			or(ilike(schema.places.name, q), ilike(schema.anomalyFlags.reason, q))!,
		);
	}
	if (query.kind) conditions.push(eq(schema.anomalyFlags.kind, query.kind));
	if (query.placeId) {
		conditions.push(eq(schema.anomalyFlags.placeId, query.placeId));
	}
	const where = conditions.length > 0 ? and(...conditions) : undefined;

	const [rows, totalRows] = await Promise.all([
		db
			.select({
				id: schema.anomalyFlags.id,
				kind: schema.anomalyFlags.kind,
				status: schema.anomalyFlags.status,
				metrics: schema.anomalyFlags.metrics,
				reason: schema.anomalyFlags.reason,
				resolutionNote: schema.anomalyFlags.resolutionNote,
				resolvedAt: schema.anomalyFlags.resolvedAt,
				createdAt: schema.anomalyFlags.createdAt,
				place: {
					id: schema.places.id,
					slug: schema.places.slug,
					name: schema.places.name,
				},
				review: {
					id: schema.reviews.id,
					rating: schema.reviews.rating,
					status: schema.reviews.status,
					body: schema.reviews.body,
				},
				user: {
					id: schema.users.id,
					name: schema.users.name,
					email: schema.users.email,
				},
			})
			.from(schema.anomalyFlags)
			.innerJoin(
				schema.places,
				eq(schema.anomalyFlags.placeId, schema.places.id),
			)
			.leftJoin(
				schema.reviews,
				eq(schema.anomalyFlags.reviewId, schema.reviews.id),
			)
			.leftJoin(schema.users, eq(schema.anomalyFlags.userId, schema.users.id))
			.where(where)
			.orderBy(desc(schema.anomalyFlags.createdAt))
			.limit(limit)
			.offset(offset),
		db
			.select({ total: count() })
			.from(schema.anomalyFlags)
			.innerJoin(
				schema.places,
				eq(schema.anomalyFlags.placeId, schema.places.id),
			)
			.where(where),
	]);

	const total = totalRows[0]?.total ?? 0;
	return {
		data: rows.map((r) => ({
			...r,
			resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
			createdAt: r.createdAt.toISOString(),
			review: r.review?.id ? r.review : null,
			user: r.user?.id ? r.user : null,
		})),
		meta: paginationMeta(page, limit, total),
	};
}

const ANOMALY_RESOLUTION_STATUS = {
	cleared: "dismissed",
	flagged_hold: "confirmed",
	confirmed: "confirmed",
	dismissed: "dismissed",
} as const;

export async function resolveAnomaly(
	user: SessionUser,
	flagId: string,
	body: ResolveAnomalyBodyType,
) {
	return db.transaction(async (tx) => {
		const [flag] = await tx
			.select()
			.from(schema.anomalyFlags)
			.where(eq(schema.anomalyFlags.id, flagId))
			.for("update");
		if (!flag) throw notFound("Anomaly flag");
		if (flag.status !== "open") {
			throw conflict("Anomaly flag already resolved");
		}

		const mappedStatus = ANOMALY_RESOLUTION_STATUS[body.status];

		const [updated] = await tx
			.update(schema.anomalyFlags)
			.set({
				status: mappedStatus,
				resolvedById: user.id,
				resolvedAt: new Date(),
				resolutionNote: body.note ?? null,
			})
			.where(eq(schema.anomalyFlags.id, flagId))
			.returning();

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
		conditions.push(
			or(
				ilike(schema.places.name, q),
				ilike(schema.users.name, q),
				ilike(schema.users.email, q),
				ilike(schema.placeSuggestions.note, q),
			)!,
		);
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
	const [
		[claimsRow],
		[suggestionsRow],
		[anomaliesRow],
		[placesRow],
	] = await Promise.all([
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
			.from(schema.anomalyFlags)
			.where(eq(schema.anomalyFlags.status, "open")),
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
		openAnomalies: anomaliesRow?.total ?? 0,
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
		conditions.push(
			or(ilike(schema.users.name, q), ilike(schema.users.email, q))!,
		);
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
