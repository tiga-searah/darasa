import {
	boolean,
	doublePrecision,
	index,
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { timestamps } from "./_shared";
import { users } from "./auth";
import { placeStatus, suggestionStatus } from "./enums";
import { media } from "./media";

export const categories = pgTable(
	"categories",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		name: text("name").notNull(),
		slug: text("slug").notNull(),
		icon: text("icon"),
		sortOrder: integer("sort_order").notNull().default(0),
	},
	(t) => [uniqueIndex("categories_slug_uq").on(t.slug)],
);

/** Weekly opening hours; `null` day = closed. Times are "HH:mm" local (WIB). */
export type OpeningHours =
	| Partial<
			Record<
				"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun",
				{ open: string; close: string }
			>
	  >
	| string;

export const places = pgTable(
	"places",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		slug: text("slug").notNull(),
		name: text("name").notNull(),
		categoryId: uuid("category_id")
			.notNull()
			.references(() => categories.id, { onDelete: "restrict" }),
		description: text("description"),
		address: text("address"),
		latitude: doublePrecision("latitude").notNull(),
		longitude: doublePrecision("longitude").notNull(),
		phone: text("phone"),
		openingHours: jsonb("opening_hours").$type<OpeningHours>(),
		/** FK to media; URL derived at serialization. */
		coverMediaId: uuid("cover_media_id").references(() => media.id, {
			onDelete: "set null",
		}),
		/** Optional legality document (NIB/SKU/SIUP) when an owner submits their own business. */
		legalityDocumentMediaId: uuid("legality_document_media_id").references(
			() => media.id,
			{ onDelete: "set null" },
		),
		status: placeStatus("status").notNull().default("published"),
		/** null for places seeded by the platform; FK keeps contributions attributed. */
		createdById: uuid("created_by_id").references(() => users.id, {
			onDelete: "set null",
		}),
		communityVerified: boolean("community_verified").notNull().default(false),
		ownerVerified: boolean("owner_verified").notNull().default(false),
		// Denormalized ranking inputs/outputs. Written by the review + verification
		// services, read by Explore/Hidden Gem; never hand-edited.
		ratingAvg: doublePrecision("rating_avg").notNull().default(0),
		reviewCount: integer("review_count").notNull().default(0),
		lastReviewAt: timestamp("last_review_at", { withTimezone: true }),
		exploreScore: doublePrecision("explore_score").notNull().default(0),
		hiddenGemScore: doublePrecision("hidden_gem_score").notNull().default(0),
		district: text("district"),
		priceRange: text("price_range"),
		priceMin: integer("price_min"),
		priceMax: integer("price_max"),
		viewsTotal: integer("views_total").notNull().default(0),
		...timestamps(),
	},
	(t) => [
		uniqueIndex("places_slug_uq").on(t.slug),
		index("places_status_explore_idx").on(t.status, t.exploreScore),
		index("places_status_hidden_gem_idx").on(t.status, t.hiddenGemScore),
		index("places_category_idx").on(t.categoryId),
		index("places_geo_idx").on(t.latitude, t.longitude),
	],
);

export const placePhotos = pgTable(
	"place_photos",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		placeId: uuid("place_id")
			.notNull()
			.references(() => places.id, { onDelete: "cascade" }),
		mediaId: uuid("media_id")
			.notNull()
			.references(() => media.id, { onDelete: "cascade" }),
		/** null = uploaded with the place submission or by staff. */
		uploadedById: uuid("uploaded_by_id").references(() => users.id, {
			onDelete: "set null",
		}),
		sortOrder: integer("sort_order").notNull().default(0),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(t) => [index("place_photos_place_idx").on(t.placeId, t.sortOrder)],
);

export const bookmarks = pgTable(
	"bookmarks",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		userId: uuid("user_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		placeId: uuid("place_id")
			.notNull()
			.references(() => places.id, { onDelete: "cascade" }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		uniqueIndex("bookmarks_user_place_uq").on(t.userId, t.placeId),
		index("bookmarks_user_idx").on(t.userId),
	],
);

export type PlaceSuggestionPatch = {
	address?: string | null;
	openingHours?: OpeningHours | null;
	priceRange?: string | null;
	phone?: string | null;
	description?: string | null;
};

export const placeSuggestions = pgTable(
	"place_suggestions",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		placeId: uuid("place_id")
			.notNull()
			.references(() => places.id, { onDelete: "cascade" }),
		userId: uuid("user_id")
			.notNull()
			.references(() => users.id, { onDelete: "cascade" }),
		status: suggestionStatus("status").notNull().default("pending"),
		patch: jsonb("patch").$type<PlaceSuggestionPatch>().notNull(),
		note: text("note"),
		reviewedById: uuid("reviewed_by_id").references(() => users.id, {
			onDelete: "set null",
		}),
		reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
		decisionNote: text("decision_note"),
		...timestamps(),
	},
	(t) => [
		index("place_suggestions_status_idx").on(t.status, t.createdAt),
		index("place_suggestions_place_idx").on(t.placeId, t.createdAt),
		index("place_suggestions_user_idx").on(t.userId, t.createdAt),
	],
);
