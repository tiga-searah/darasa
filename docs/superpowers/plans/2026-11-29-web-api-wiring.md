# Frontend-to-API Wiring Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire `apps/web/app/` from its localStorage prototype store to the live `apps/api` REST endpoints (`/api/*`) for auth, discovery, place detail, bookmarks, review likes, views, contributions/XP, claims, owner dashboard, and admin moderation.

**Architecture:** Add a Vite `/api` dev proxy (`localhost:5173/api` -> `localhost:3000/api`), a lightweight typed `api-client.ts` + `media-upload.ts` + `api-mappers.ts`, and convert `DarasaProvider` (`darasa-store.tsx`) to hydrate from `/api` and execute async API mutations while preserving `useDarasa()`'s component-facing state shape.

**Tech Stack:** React 19, React Router v8, Vite 8, TypeScript, `bun:test`.

**Spec:** `apps/api/API.md` + `apps/api/src/routes/*` + `apps/web/app/`.

## Global Constraints

- All API calls use `credentials: "include"` so `darasa_session` HttpOnly cookie is sent and received.
- Use relative `/api/...` paths by default (proxied by Vite in dev; overridable via `VITE_API_URL`).
- Never break `bun run typecheck` (`@darasa/web` and `@darasa/api`), `bun run build`, or existing `apps/web` unit tests.
- Never silently swallow API errors on mutations — surface `ApiClientError.message` via form error or `notify(..., "info")`.

## Review Focus

- Unauthenticated visitor on initial load: `GET /api/auth/me` returns `401`; store must treat `401` as visitor (`role: "visitor"`) without throwing or redirecting.
- `place-detail.tsx` opened directly by URL `/places/:slug`: `getPlaceDetail(slug)` + `listPlaceReviews(place.id)` must load full photos, reviews, and `ratingHistogram` even before/alongside store list hydration.
- File uploads (`add-place-form.tsx`, `update-info-form.tsx`, `claim.tsx`): `dataUrl` or `File` must go through `POST /api/media/uploads` -> `PUT uploadUrl` -> `POST /api/media/:id/commit` -> `mediaId` before calling `/places`, `/photos`, or `/claims`.
- `GoogleAuthButton`: must redirect to `${VITE_API_URL ?? ""}/api/auth/google?redirectTo=...` so OAuth works with same-origin proxy without requiring `VITE_API_URL`.

---

### Task 1: Vite `/api` Proxy, Typed API Client & Media Upload Helper

**Files:**
- Modify: `apps/web/vite.config.ts`
- Create: `apps/web/app/lib/api-client.ts`
- Create: `apps/web/app/lib/media-upload.ts`
- Test: `apps/web/app/lib/api-client.test.ts`

**Interfaces:**
- Produces `apps/web/app/lib/api-client.ts`:
  - `export class ApiClientError extends Error { status: number; code: string; fields?: Record<string, string> }`
  - `export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T>`
  - Typed endpoint wrappers under `export const api = { auth, categories, places, bookmarks, reviews, claims, owner, admin, contributions, media }`
- Produces `apps/web/app/lib/media-upload.ts`:
  - `export function dataUrlToBlob(dataUrl: string): Blob`
  - `export async function uploadMedia(input: { file?: File; dataUrl?: string; mime?: string; purpose: "place_photo" | "review_photo" | "claim_document" }): Promise<{ id: string; url: string }>`

- [ ] **Step 1: Write failing unit tests in `apps/web/app/lib/api-client.test.ts`**

Test:
- `apiFetch` prepends `/api` (or `VITE_API_URL`), sets `credentials: "include"`, parses `{ data }`.
- `apiFetch` throws `ApiClientError` with `status`, `code`, `message`, `fields` on non-2xx `{ error }` JSON.
- `apiFetch` handles `204 No Content` cleanly.
- `dataUrlToBlob` decodes `data:image/png;base64,...` into a `Blob` with matching `type` and `size > 0`.

- [ ] **Step 2: Run test to verify failure**

Run: `bun test apps/web/app/lib/api-client.test.ts`

- [ ] **Step 3: Implement `vite.config.ts` proxy, `api-client.ts`, and `media-upload.ts`**

- [ ] **Step 4: Run tests and typecheck**

Run: `bun test apps/web/app/lib/api-client.test.ts && bun run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

---

### Task 2: API Mappers, `DarasaProvider` Hydration, Auth, Bookmarks, Likes & Views

**Files:**
- Create: `apps/web/app/lib/api-mappers.ts`
- Modify: `apps/web/app/lib/types.ts` (`UserAccount` adds `xpTotal?: number`)
- Modify: `apps/web/app/context/darasa-types.ts` (make mutation methods return `Promise<...>`)
- Modify: `apps/web/app/context/darasa-store.tsx`
- Test: `apps/web/app/lib/api-mappers.test.ts`

**Interfaces:**
- Produces `apps/web/app/lib/api-mappers.ts`:
  - `mapApiUserToAccount(user)`
  - `mapApiPlaceListItem(item, reviews?)` -> `PlaceWithMetrics`
  - `mapApiPlaceDetail(detail, reviews)` -> `PlaceWithMetrics`
  - `mapApiReview(review)` -> `ReviewItem` (with `likeCount`, `liked`)
  - `mapApiClaim(claim)` -> `BusinessClaim`
  - `mapApiAdminPlace(place)` -> `CulinaryPlace`
  - `mapApiAnomaly(anomaly)` -> `AnomalyFlag`
  - `mapApiContribution(item)` -> `ContributionActivity`
- Updates `DarasaProvider`:
  - Hydrates on mount via `api.auth.me()` (401 -> visitor), `api.categories.list()`, `api.places.list({ limit: 50 })`, plus authenticated `bookmarks`, `contributions`, `claims`, `owner.places`, and `admin.*` when applicable.
  - Wires `loginWithCredentials`, `registerAccount`, `logout` to `api.auth.*` + re-hydration.
  - Wires `toggleBookmark` -> `api.bookmarks.add` / `remove`.
  - Wires `toggleReviewLike` -> `api.reviews.like` / `unlike` (using real server `likeCount` & `liked`).
  - Wires `recordPlaceView` -> `api.places.recordView`.

- [ ] **Step 1: Write failing unit tests in `apps/web/app/lib/api-mappers.test.ts`**

Test mapping of `PlaceListItem`, `PlaceDetail`, `ReviewItem`, `AdminClaimItem`, `AdminAnomalyItem` (verifying `dismissed -> cleared`, `confirmed -> flagged_hold`, `communityVerified`/`ownerVerified` -> `VerificationStatus`, `openingHours` object -> formatted string).

- [ ] **Step 2: Run test to verify failure**

Run: `bun test apps/web/app/lib/api-mappers.test.ts`

- [ ] **Step 3: Implement `api-mappers.ts`, update `types.ts`, `darasa-types.ts`, and `darasa-store.tsx` hydration/auth/bookmarks/likes/views**

- [ ] **Step 4: Run tests and typecheck**

Run: `bun test apps/web/app/lib/api-mappers.test.ts && bun run typecheck` (note: update any callers in Task 3 if typecheck flags async return types, or keep compatible until Task 3).

- [ ] **Step 5: Commit**

---

### Task 3: Wire Write Flows, Async Callers & `place-detail.tsx` Server Fetch

**Files:**
- Modify: `apps/web/app/context/darasa-store.tsx` (`submitPlace`, `submitReview`, `deleteReview`, `addPlacePhoto`, `suggestPlaceUpdate`, `submitClaim`, `reviewClaim`, `updatePlaceProfile`, `replyToReview`, `setPlaceVerification`, `resolveAnomalyFlag`)
- Modify: `apps/web/app/routes/login.tsx` (`await loginWithCredentials`)
- Modify: `apps/web/app/routes/register.tsx` (`await registerAccount`)
- Modify: `apps/web/app/routes/place-detail.tsx` (fetch `api.places.detail(slug)` + `api.places.reviews(id)`, `await submitReview` / `deleteReview`)
- Modify: `apps/web/app/components/contribute/add-place-form.tsx` (`await onSubmitPlace`)
- Modify: `apps/web/app/components/contribute/write-review-form.tsx` (`await onSubmitReview`)
- Modify: `apps/web/app/components/contribute/update-info-form.tsx` (`await onSuggestUpdate` / `onAddPhoto`)
- Modify: `apps/web/app/routes/claim.tsx` (`await submitClaim` + pass `evidenceFile` if selected)
- Modify: `apps/web/app/routes/owner.tsx` (`await updatePlaceProfile`, `await replyToReview`)
- Modify: `apps/web/app/routes/admin.tsx` (`await reviewClaim`, `setPlaceVerification`, `resolveAnomalyFlag`)

- [ ] **Step 1: Wire all write methods in `darasa-store.tsx` to `api.*` + `uploadMedia`**
- [ ] **Step 2: Update all route/component callers to `await` async actions and display `ApiClientError.message` on failure**
- [ ] **Step 3: Wire `place-detail.tsx` to load full detail + reviews from `api.places.detail(slug)` and `api.places.reviews(place.id)`**
- [ ] **Step 4: Run `bun run typecheck` across monorepo**

Run: `bun run typecheck`
Expected: 0 errors in `@darasa/web` and `@darasa/api`.

- [ ] **Step 5: Commit**

---

### Task 4: Google OAuth Proxy Support, Contribute XP Wiring & Full Build Verification

**Files:**
- Modify: `apps/web/app/components/auth/google-auth-button.tsx` (redirect to `${VITE_API_URL ?? ""}/api/auth/google?redirectTo=...` instead of requiring `VITE_API_URL` to be non-empty)
- Modify: `apps/web/app/routes/contribute.tsx` (use `currentUser.xpTotal` when present, falling back to `calculateContributorXp`)

- [ ] **Step 1: Update `google-auth-button.tsx` and `contribute.tsx`**
- [ ] **Step 2: Run full verification across monorepo**

Run:
- `bun test apps/web/app/lib/api-client.test.ts apps/web/app/lib/api-mappers.test.ts apps/web/app/data/contribute-xp.test.ts apps/web/app/components/contribute/add-place-validation.test.ts apps/web/app/lib/maps.test.ts apps/web/app/lib/places-preview-api.test.ts apps/web/app/lib/pagination.test.ts apps/web/app/lib/whatsapp.test.ts`
- `cd apps/api && bun test`
- `cd ../.. && bun run typecheck && bun run build`
Expected: All PASS, 0 errors.

- [ ] **Step 3: Commit**
