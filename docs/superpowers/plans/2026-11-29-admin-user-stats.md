# Admin User Detail & Statistics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `/admin/users/:userId` so admins can inspect a user's account data, XP/level statistics, and moderation/contribution activity using only existing API endpoints.

**Architecture:** Extract pure user-lookup and stats computation helpers in `apps/web/app/lib/admin-user-stats.ts`, mount a new route `admin/users/:userId` in `apps/web/app/routes.ts` rendered by `apps/web/app/routes/admin-user-detail.tsx`, and link each user in `AdminUsersTab` to that page while reusing `AdminEditUserDialog`.

**Tech Stack:** React Router v8, TypeScript, Shadcn UI, Tailwind CSS, Bun test (`node:test`), Biome.

**Spec:** `docs/superpowers/specs/2026-11-29-admin-user-stats-design.md`

## Global Constraints

- Zero new backend endpoints (`apps/api` untouched).
- Reuse `getContributorLevel` from `~/data/contribute-xp` and `AdminEditUserDialog` from `~/components/admin/admin-edit-user-dialog`.
- Admin role guard on `/admin/users/:userId` matching `apps/web/app/routes/admin-edit-place.tsx`.
- Keep all copy in Indonesian and follow Biome formatting (`bun lint` / `bun typecheck` clean).

## Review Focus

- Direct URL navigation / hard refresh without `location.state` finds the user across paginated `api.admin.users` responses and stops cleanly if `AbortSignal` aborts or `userId` does not exist.
- Non-admin or unauthenticated visitors see the admin access-required guard with login redirect back to `/admin/users/:userId`.
- Users with `0 XP`, no places, no suggestions, and no claims render clean zero/empty states without NaN or broken links.
- Editing a user on `/admin/users/:userId` immediately updates the displayed user profile data and `levelInfo` without needing a reload.
- Note on admin data pagination: `darasa-store` loads up to 50 places/claims/suggestions on hydration; stats reflect loaded admin records cleanly.

---

### Task 1: Pure user lookup, formatting, and stats helpers

**Files:**

- Create: `apps/web/app/lib/admin-user-stats.ts`
- Test: `apps/web/tests/admin-user-stats.test.ts`

**Interfaces:**

- Produces:
  - `ROLE_BADGE_VARIANT`
  - `formatAdminUserDate(value: Date | string, includeTime?: boolean): string`
  - `findAdminUserById(userId: string, fetchPage: (page: number, limit: number, signal?: AbortSignal) => Promise<{ data: ApiAdminUserItem[]; meta: { totalPages: number } }>, signal?: AbortSignal): Promise<ApiAdminUserItem | null>`
  - `computeAdminUserStats(user: Pick<ApiAdminUserItem, "id" | "xpTotal">, input: { places: PlaceWithMetrics[]; claims: BusinessClaim[]; editSuggestions: PlaceEditSuggestion[] }): AdminUserStats`

- [ ] **Step 1: Write failing tests in `apps/web/tests/admin-user-stats.test.ts`**
  - Test `findAdminUserById` returns matching user from page 2, returns `null` when absent or empty `userId`, and stops immediately if `signal.aborted`.
  - Test `computeAdminUserStats` computes `levelInfo` from `xpTotal`, filters `submittedPlaces` by `submittedByUserId`, partitions `editSuggestions` (`pending`, `approved`, `rejected`) by `proposerId`, and partitions `claims` (`pending`, `approved`, `rejected`) by `claimantUserId`.
  - Test `formatAdminUserDate` handles valid dates and invalid strings (`"-"`).
- [ ] **Step 2: Run `bun test apps/web/tests/admin-user-stats.test.ts` and verify it fails**
- [ ] **Step 3: Implement `apps/web/app/lib/admin-user-stats.ts`**
- [ ] **Step 4: Run `bun test apps/web/tests/admin-user-stats.test.ts` and verify all tests pass**

---

### Task 2: Admin user detail & statistics route

**Files:**

- Create: `apps/web/app/routes/admin-user-detail.tsx`
- Modify: `apps/web/app/routes.ts`

**Interfaces:**

- Consumes: `findAdminUserById`, `computeAdminUserStats`, `ROLE_BADGE_VARIANT`, `formatAdminUserDate` from `~/lib/admin-user-stats`, `AdminEditUserDialog` from `~/components/admin/admin-edit-user-dialog`, `useDarasa()` from `~/context/darasa-store`, `api.admin.users` from `~/lib/api-client`.
- Produces: Route `/admin/users/:userId`.

- [ ] **Step 1: Register `route("admin/users/:userId", "routes/admin-user-detail.tsx")` in `apps/web/app/routes.ts`**
- [ ] **Step 2: Create `apps/web/app/routes/admin-user-detail.tsx`**
  - Loading skeleton while `!hydrated` or fetching user by ID.
  - Admin role guard (`currentUser.role !== "admin"`) linking to `/login?redirect=/admin/users/${userId}`.
  - Not-found / fetch-error state with retry & back link to `/admin?tab=users`.
  - Profile header: avatar, name, role badge, email, security status (`Kata sandi aktif` / `OAuth Google`), joined & updated dates, and **Edit Akun** button opening `AdminEditUserDialog`.
  - XP & Contributor Level section: `xpTotal`, level + title badge, progress bar (`role="progressbar"`), next-level hint, and 4 summary metrics (`Tempat Diajukan`, `Usulan Edit`, `Klaim Usaha`, `Usaha Disetujui`).
  - Activity sections: submitted places (with links to `/places/:slug` & `/admin/places/:id/edit`), edit suggestions (with status badge + note), and business claims (with status badge + role).
  - Clear caption noting that detailed review/photo/XP-event breakdown is not available without a dedicated API endpoint.

---

### Task 3: Link `AdminUsersTab` to user detail page & deduplicate helpers

**Files:**

- Modify: `apps/web/app/components/admin/admin-users-tab.tsx`

- [ ] **Step 1: Replace local `ROLE_BADGE_VARIANT` / `formatJoinedDate` with imports from `~/lib/admin-user-stats`**
- [ ] **Step 2: Link user name to `/admin/users/${user.id}` with `state={{ user }}` and add a `Statistik` link button beside `Edit` in the Actions column**

---

### Task 4: Full verification

- [ ] **Step 1: Run `bun test` (or `bun --cwd apps/web test` / `bun test apps/web/tests`)**
- [ ] **Step 2: Run `bun typecheck`**
- [ ] **Step 3: Run `bun lint`**
- [ ] **Step 4: Run `bun --cwd apps/web build` (or `bun run --filter @darasa/web build`)**
