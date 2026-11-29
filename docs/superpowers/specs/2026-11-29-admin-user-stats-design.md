# Admin User Detail & Statistics Design

**Date:** 2026-11-29
**Status:** Approved

## Intent & Why

Administrators need a dedicated page under the Users admin section to inspect both a user's account details (name, email, role, login/security status, joined & updated timestamps) and their statistics (XP total, contributor level/progress, and contribution/moderation activity) without adding any new backend endpoints.

## Constraints

- **No new backend endpoints:** Use existing endpoints only (`GET /api/admin/users`, `GET /api/admin/places`, `GET /api/admin/claims`, `GET /api/admin/suggestions`, `PATCH /api/admin/users/:id`).
- **Existing UI & code conventions:** React Router Framework v8, Shadcn UI primitives (`Badge`, `Button`, `Card` or clean bordered sections matching `admin.tsx` / `admin-edit-place.tsx`), Indonesian UI copy, Biome formatting/linting.
- **Honest scope:** Review count, uploaded photo count, and per-transaction `xp_events` timeline are not available for arbitrary users without a new backend endpoint, so the page surfaces `xpTotal`, level/progress (`getContributorLevel`), and the activity items available from admin data (`places` submitted, `editSuggestions`, `claims`).

## Approaches Considered

- **Approach A (Chosen): Per-user detail & statistics page (`/admin/users/:userId`)**
  - Mirrors `/admin/places/:placeId/edit`. Linked from each user row in `AdminUsersTab` (name link + "Statistik" button) with `location.state.user` for instant load, falling back to paginating `api.admin.users({ page, limit: 50 })` when opened directly by URL or refreshed.
  - Reuses `AdminEditUserDialog` directly on the page for editing account info.
- **Approach B (Rejected): Global cross-user leaderboard/summary page (`/admin/users/stats`)**
  - Does not directly center individual account data (email, security status, per-user activity) and adds an extra step to inspect one user.

## Architecture & Files

1. `apps/web/app/lib/admin-user-stats.ts` — Pure helpers:
   - `findAdminUserById(userId, fetchPage, signal)` to locate a user across paginated `api.admin.users` responses when `location.state` is absent.
   - `computeAdminUserStats(user, { places, claims, editSuggestions })` to compute `levelInfo`, submitted places, edit suggestion counts/items, and claim counts/items.
   - Shared `ROLE_BADGE_VARIANT` & `formatAdminDate` helpers so `admin-users-tab.tsx` and `admin-user-detail.tsx` do not duplicate formatting logic.
2. `apps/web/app/routes.ts` — Register `route("admin/users/:userId", "routes/admin-user-detail.tsx")` inside `app-layout.tsx`.
3. `apps/web/app/routes/admin-user-detail.tsx` — Admin-guarded page showing account info, XP/level card, metric summary, activity lists (submitted places, edit suggestions, business claims), and `AdminEditUserDialog`.
4. `apps/web/app/components/admin/admin-users-tab.tsx` — Link user name and add "Statistik" action button to `/admin/users/${user.id}` passing `{ user }` in route state; reuse shared role badge/date helpers.
