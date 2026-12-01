import { eq } from "drizzle-orm";
import { db } from "../../database";
import { schema } from "../../database/schema";
import {
	ApiError,
	hashPassword,
	isUniqueViolation,
	verifyPassword,
} from "../../utils";

/** A user row as stored; `passwordHash` never leaves this module. */
type UserRow = typeof schema.users.$inferSelect;

const DUMMY_HASH = await Bun.password.hash(crypto.randomUUID(), {
	algorithm: "argon2id",
});

/** Anything that must be public: no hash, ever. */
export async function publicUser(user: UserRow, session?: { expiresAt: Date }) {
	const linked = await db
		.select({ provider: schema.oauthAccounts.provider })
		.from(schema.oauthAccounts)
		.where(eq(schema.oauthAccounts.userId, user.id));
	return {
		id: user.id,
		name: user.name,
		email: user.email,
		role: user.role,
		avatarUrl: user.avatarUrl,
		xpTotal: user.xpTotal,
		hasPassword: user.passwordHash !== null,
		linkedProviders: linked.map((row) => row.provider),
		createdAt: user.createdAt,
		...(session ? { session: { expiresAt: session.expiresAt } } : {}),
	};
}

export async function registerUser(input: {
	name: string;
	email: string;
	password: string;
}): Promise<UserRow> {
	const email = input.email.trim().toLowerCase();
	const existing = await db.query.users.findFirst({
		where: { email },
		columns: { id: true },
	});
	if (existing) throw new ApiError("CONFLICT", 409, "Email already registered");

	const passwordHash = await hashPassword(input.password);
	try {
		const [user] = await db
			.insert(schema.users)
			.values({ name: input.name, email, passwordHash })
			.returning();
		return user;
	} catch (error) {
		// Two concurrent registrations can both pass the check above; the unique
		// index is the real guard.
		if (isUniqueViolation(error))
			throw new ApiError("CONFLICT", 409, "Email already registered");
		throw error;
	}
}

export async function authenticate(input: {
	email: string;
	password: string;
}): Promise<UserRow> {
	const email = input.email.trim().toLowerCase();
	const user = await db.query.users.findFirst({ where: { email } });

	if (!user) {
		// Same hash cost as a real check, so timing does not reveal existence.
		await verifyPassword(input.password, DUMMY_HASH);
		throw new ApiError("UNAUTHENTICATED", 401, "Invalid email or password");
	}

	if (user.passwordHash === null)
		throw new ApiError(
			"OAUTH_ONLY_ACCOUNT",
			401,
			"This account uses Google sign-in",
		);

	if (!(await verifyPassword(input.password, user.passwordHash)))
		throw new ApiError("UNAUTHENTICATED", 401, "Invalid email or password");

	return user;
}

export async function getUserById(userId: string): Promise<UserRow | null> {
	const user = await db.query.users.findFirst({ where: { id: userId } });
	return user ?? null;
}

export async function updateProfile(
	userId: string,
	input: {
		name?: string;
		email?: string;
		avatarUrl?: string | null;
		currentPassword?: string;
		newPassword?: string;
	},
): Promise<UserRow> {
	const hasField =
		input.name !== undefined ||
		input.email !== undefined ||
		input.avatarUrl !== undefined ||
		input.newPassword !== undefined;
	if (!hasField) {
		throw new ApiError(
			"VALIDATION_ERROR",
			422,
			"At least one field is required",
		);
	}

	const user = await db.query.users.findFirst({ where: { id: userId } });
	if (!user) throw new ApiError("UNAUTHENTICATED", 401, "Not signed in");

	const updates: Partial<typeof schema.users.$inferInsert> = {
		updatedAt: new Date(),
	};
	if (input.name !== undefined) updates.name = input.name.trim();
	if (input.email !== undefined)
		updates.email = input.email.trim().toLowerCase();
	if (input.avatarUrl !== undefined) updates.avatarUrl = input.avatarUrl;

	if (input.newPassword !== undefined) {
		if (user.passwordHash !== null) {
			if (!input.currentPassword) {
				throw new ApiError(
					"VALIDATION_ERROR",
					422,
					"currentPassword is required to change password",
					{ "/currentPassword": "required" },
				);
			}
			if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
				throw new ApiError("FORBIDDEN", 403, "Current password is incorrect");
			}
		}
		updates.passwordHash = await hashPassword(input.newPassword);
	}

	try {
		const [updated] = await db
			.update(schema.users)
			.set(updates)
			.where(eq(schema.users.id, userId))
			.returning();
		return updated;
	} catch (error) {
		if (isUniqueViolation(error)) {
			throw new ApiError("CONFLICT", 409, "Email already registered");
		}
		throw error;
	}
}
