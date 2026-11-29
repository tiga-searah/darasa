# Product Requirements Document (PRD)

## Darasa --- Community-Curated Culinary Discovery Platform

**Document version:** 1.1 (Aligned with Current Implementation)\
**Product type:** Responsive web application\
**Primary launch area:** Batang Regency, Central Java, Indonesia\
**Theme alignment:** SDG 8 --- Decent Work and Economic Growth\
**Source:** _Software Development Proposal (2026)_ & Current Codebase

---

## 1. Product Overview

### 1.1 Product Summary

Darasa is a community-curated web platform that helps people discover culinary businesses in Batang Regency, including micro, small, and lesser-known food businesses (warung, street vendors, and home kitchens) that have limited digital visibility.

The platform presents culinary places with their location, photos, ratings, price ranges, opening hours, and user reviews. Community members earn contributor XP and levels by submitting new places, ratings, written reviews, photos, and info edit suggestions. Business owners are not required to create or actively manage an account for their businesses to appear on the platform. Owners who are ready to manage their digital presence can claim an existing business profile and, after administrator approval, update their profile, view visit statistics, and reply to reviews.

Darasa uses two ranking modes---**Explore Score** and **Hidden Gem Score**---to balance overall quality with fair discovery for low-exposure businesses.

### 1.2 Problem Statement

Batang Regency's economic activity, including growth around the Batang Integrated Industrial Estate (KITB), increases the movement of local residents, workers, and visitors and their need for accessible information about nearby food options.

At the same time, many local culinary SMEs have limited capacity or digital literacy to maintain online promotional profiles, websites, or delivery-app accounts. Good businesses remain difficult to discover when they have few reviews or low online exposure, while existing platforms amplify already-popular establishments.

Darasa addresses this gap through community-maintained listings, anti-popularity-bias discovery, and optional owner onboarding.

### 1.3 Product Vision & SDG 8 Alignment

Make local culinary businesses in Batang easier to discover through reliable, community-maintained information, while giving lesser-known SMEs a fairer opportunity to grow their customer reach (supporting **SDG 8: Decent Work and Economic Growth**).

### 1.4 Product Goals

1. Help residents, visitors, and incoming KITB workers find culinary places across Batang Regency.
2. Present practical business information, including location, photos, price range, opening hours, ratings, and reviews.
3. Motivate community contributions (new places, reviews, photos, edit suggestions) through XP and contributor level tiers.
4. Support discovery of quality businesses with low review volume and low view exposure through **Hidden Gem**.
5. Improve information reliability through graduated verification (Unverified, Community Verified, Owner Verified) and admin moderation.
6. Give business owners an optional, low-friction path to claim and manage their profiles.

### 1.5 Non-Goals

Darasa is not intended to provide:

- Food ordering or table reservations.
- Online payments or payment processing.
- Food delivery or courier management.
- Point-of-sale (POS) or cashier operations.
- Inventory or full internal business operations management.

---

## 2. Target Users and Roles

Darasa has four principal roles (`visitor`, `user`, `owner`, `admin`).

### 2.1 Visitor (`visitor`)

Unauthenticated users can browse and discover culinary places without signing in.

**Capabilities:**

- Browse Home spotlights, shelves, and latest community updates.
- Search and filter places in Explore by keyword, category, district, price tier, minimum rating, and verification status.
- View place details, photo galleries, rating breakdowns, reviews, owner replies, and map locations.
- Explore Hidden Gem recommendations.
- Switch between Light, Dark, and System themes.

### 2.2 Registered User (`user`)

Authenticated users (via email/password or Google OAuth) inherit all visitor capabilities and can contribute to the community.

**Capabilities:**

- Submit new culinary places (with interactive map picker or Google Maps link resolution).
- Write, edit, or delete their own ratings and reviews, and upload review/place photos.
- Like/upvote helpful reviews and bookmark places for later.
- Submit edit suggestions to update details on existing places.
- Track contribution history, XP, and contributor level tier on the Contribute dashboard.
- Submit a business profile claim and manage account settings (name, email, avatar, password).

### 2.3 Business Owner (`owner`)

A user is promoted to `owner` once their first business claim is approved by an administrator. Per-place management authority is enforced strictly through approved `business_claims` records.

**Capabilities:**

- Access the Business Owner Dashboard (`/owner`).
- Update basic business information (description, address, opening hours, price range, phone/WhatsApp).
- View place visit statistics (total views and daily view history).
- Reply to user reviews (one editable reply per review).

### 2.4 Administrator (`admin`)

Administrators oversee platform data quality, claims, and user moderation.

**Capabilities:**

- Review and approve or reject business-profile claims (including inspecting private claim documents).
- Manage culinary places (edit details, archive places, toggle `communityVerified` and `ownerVerified` statuses).
- Moderate user reviews (`published`, `hidden`, `removed`).
- Review and approve or reject community edit suggestions (`place_suggestions`).
- Manage user accounts (search, edit name/email/role) and inspect per-user XP and moderation statistics.

---

## 3. Product Scope

### 3.1 Implemented Features

- **Authentication & Account Management:** Email/password registration and login, Google OAuth, HTTP-only sliding session cookies, and self-service account settings (`/settings`).
- **Home Discovery (`/`):** Popular Spotlight carousel, Newest Places shelf, Hidden Gem shelf, Latest Community Updates feed, and Category/District directory.
- **Explore & Filtering (`/explore`):** Keyword search, category filter, Batang district filter, price tier filter, minimum rating filter, verification status filter, bookmarks-only filter, sorting, Grid/Map view toggle, and infinite scroll pagination.
- **Hidden Gem Discovery (`/hidden-gem`):** Dedicated discovery mode prioritizing high-rated places (`>= 4.0`) with low review counts and low view exposure.
- **Place Detail (`/places/:slug`):** Photo gallery, verification badge, category, district, price range, weekly opening hours, phone/WhatsApp contact, interactive map/Google Maps link, view counter, 1–5 star rating breakdown, review list with likes, and owner replies.
- **Bookmarks (`/bookmarks`):** Authenticated users can save and search bookmarked places with Grid/Map view toggle.
- **Community Contributions & Gamification (`/contribute/*`):**
  - Contribute Hub showing XP total, 15-tier contributor level progress, "Need Contributions" prompts, and contribution history timeline.
  - Add Place (`/contribute/add-place`) with live preview, Google Maps link resolver, and optional business legality document (`NIB/SKU/SIUP`).
  - Write Review (`/contribute/write-review`) with rating, text, and photo upload.
  - Suggest Info Update (`/contribute/update-info`) for proposing patches to address, opening hours, price range, phone, or description.
- **Media Upload Pipeline:** Two-step presigned S3/RustFS upload (`POST /media/uploads` → direct upload → `POST /media/:id/commit` with MIME/size verification), supporting public place/review photos and private claim documents.
- **Business Claiming (`/claim`):** Submission of claim evidence (`note`, `contactPhone`, `businessRole`, private documents) with unique constraints allowing at most one approved claim per place and one pending claim per user per place (several users may have pending claims on the same place; the admin decides).
- **Business Owner Dashboard (`/owner`):** Profile editing, daily/total view analytics, and review replies for claimed places.
- **Admin Console (`/admin/*`):** Tabs for Claims, Places (and `/admin/places/:slug/edit`), Edit Suggestions, and Users (and `/admin/users/:userId` detail/stats).

### 3.2 Geographic Scope

Initial focus is **Batang Regency, Central Java, Indonesia**, segmented into 7 districts: `Batang Kota`, `KITB / Gringsing`, `Sigandu & Klidang`, `Bandar`, `Limpung`, `Subah`, and `Tulis`.

---

## 4. Functional Requirements

Priority definitions: **Must** (core experience), **Should** (supporting capability), **Could** (optional/enhancement).

### 4.1 Authentication and Account Management

| ID     | Requirement                                                                                                                                  | Priority |
| :----- | :------------------------------------------------------------------------------------------------------------------------------------------- | :------- |
| FR-001 | The system must provide user registration and login pages with email/password validation and clear error messages.                           | Must     |
| FR-002 | The system should support Google OAuth sign-in and account linking.                                                                          | Should   |
| FR-003 | The system must associate all contributions (places, reviews, photos, suggestions, claims) with the submitting user account.                 | Must     |
| FR-004 | The system must enforce role-aware access control for `visitor`, `user`, `owner`, and `admin` roles using sliding HTTP-only session cookies. | Must     |
| FR-005 | Authenticated users should be able to update their profile name, email, avatar, and password via Account Settings.                           | Should   |

### 4.2 Explore, Search, Filters, and Bookmarks

| ID     | Requirement                                                                                                                                  | Priority |
| :----- | :------------------------------------------------------------------------------------------------------------------------------------------- | :------- |
| FR-006 | The system must display a browsable, paginated list of culinary places on Home and Explore.                                                  | Must     |
| FR-007 | Users must be able to search places by keyword and filter by category, Batang district, price tier, minimum rating, and verification status. | Must     |
| FR-008 | Users should be able to toggle between Grid/List and Map views, and bookmark places to view later on `/bookmarks`.                           | Should   |
| FR-009 | The Explore experience must provide direct access to Hidden Gem discovery mode.                                                              | Must     |

### 4.3 Culinary Place Details

| ID     | Requirement                                                                                                                                   | Priority |
| :----- | :-------------------------------------------------------------------------------------------------------------------------------------------- | :------- |
| FR-010 | Each place detail page must display name, category, district, verification badge, photos, average rating, rating breakdown, and user reviews. | Must     |
| FR-011 | The detail page must display GPS coordinates, interactive map preview, and external Google Maps link.                                         | Must     |
| FR-012 | The detail page should display address, weekly opening hours (WIB), price range, and phone/WhatsApp contact when available.                   | Should   |
| FR-013 | The system should track place detail views (`viewsTotal` and daily `place_stats`) to support owner analytics and Hidden Gem exposure decay.   | Should   |

### 4.4 Community Contributions & Gamification

| ID     | Requirement                                                                                                                                                                  | Priority |
| :----- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------- |
| FR-014 | Registered users must be able to submit a new culinary place with name, category, district, and GPS coordinates (via map picker or Google Maps URL resolver).                | Must     |
| FR-015 | Place submissions should support initial photos, opening hours, price range, phone, and an optional legality document (`NIB/SKU/SIUP`).                                      | Should   |
| FR-016 | Registered users should be able to propose info updates (`place_suggestions`) for existing places, subject to administrator approval.                                        | Should   |
| FR-017 | The system should award XP (`add_place`: +15, `write_review`: +8, `add_photo`: +5, `update_info`: +4) and display contributor levels (Levels 1–15) and contribution history. | Should   |

### 4.5 Ratings, Reviews, and Photos

| ID     | Requirement                                                                                                                          | Priority |
| :----- | :----------------------------------------------------------------------------------------------------------------------------------- | :------- |
| FR-018 | Registered users must be able to submit a rating (1–5) and optional written review (1–2000 characters) with optional photo uploads. | Must     |
| FR-019 | The system must enforce one review per user per place (submitting again updates in-place) and rate-limit review submissions.         | Must     |
| FR-020 | Users should be able to like/unlike reviews (`review_likes`).                                                                        | Could    |
| FR-021 | Media uploads must use a two-step presigned upload and commit flow with MIME and size validation.                                    | Must     |

### 4.6 Explore Ranking

| ID     | Requirement                                                                                                                                           | Priority |
| :----- | :---------------------------------------------------------------------------------------------------------------------------------------------------- | :------- |
| FR-022 | The system must calculate and store an `exploreScore` for each place based on average rating, review volume, review recency, and verification status. | Must     |
| FR-023 | Scores must be recomputed transactionally whenever reviews or verification statuses change.                                                           | Must     |

**Implemented Explore Score Formula** (`apps/api/src/lib/ranking.ts`):

$$\text{Explore Score} = 0.5 \cdot \frac{\text{ratingAvg}}{5} + 0.2 \cdot \min\left(\frac{\ln(1 + \text{reviewCount})}{\ln(51)}, 1\right) + 0.2 \cdot e^{-\max(0, \text{ageDays})/30} + 0.1 \cdot \text{verifyPart}$$

- `verifyPart`: `1.0` if `ownerVerified`, `0.5` if `communityVerified`, `0` otherwise.
- `recencyPart`: `0` if `lastReviewAt` is null, otherwise exponential decay with a 30-day time constant.

### 4.7 Hidden Gem

| ID     | Requirement                                                                                                                                | Priority |
| :----- | :----------------------------------------------------------------------------------------------------------------------------------------- | :------- |
| FR-024 | The system must provide a dedicated Hidden Gem discovery mode (`/hidden-gem`).                                                             | Must     |
| FR-025 | Hidden Gem eligibility must require `ratingAvg >= 4.0` and `reviewCount > 0` (with at least one written review displayed on the frontend). | Must     |
| FR-026 | Hidden Gem Score must prioritize high ratings with low review count and low view exposure.                                                 | Must     |

**Implemented Hidden Gem Score Formula** (`apps/api/src/lib/ranking.ts`):

$$\text{Hidden Gem Score} = \text{ratingAvg} \times \frac{1}{1 + \text{reviewCount} + \log_{10}(1 + \text{viewsTotal})}$$

### 4.8 Verification, Claiming, Owner Dashboard & Admin

| ID     | Requirement                                                                                                                                                                                          | Priority |
| :----- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------- |
| FR-027 | The system must distinguish between `unverified`, `community_verified`, and `owner_verified` statuses.                                                                                               | Must     |
| FR-028 | Business owners must be able to submit a claim (`business_claims`) with supporting note, contact phone, role, and private document uploads (`claim_document`).                                       | Must     |
| FR-029 | Several users may submit a `pending` claim for the same place; only one claim per place may be `approved` (admin decides, approving one rejects the other pending claims), and a user may have one pending claim per place.                                                                         | Must     |
| FR-030 | Upon claim approval by an admin, the place becomes `ownerVerified = true`, the claimant is granted `owner` role, and the owner can manage the profile, view stats, and reply to reviews on `/owner`. | Must     |
| FR-031 | Administrators must be able to manage places, review claims, moderate reviews (`published`, `hidden`, `removed`), approve/reject edit suggestions, and manage users and user stats on `/admin`.      | Must     |

---

## 5. Key User Workflows

1. **Discover a Place:** Visitor opens `/` or `/explore` → searches or filters by category/district/price/rating/verification → API returns places ordered by `exploreScore` (or `hiddenGemScore` on `/hidden-gem`) → visitor opens `/places/:slug` → `POST /places/:id/view` increments view metrics → displays gallery, map, rating breakdown, and reviews.
2. **Register & Log In:** User registers with email/password or Google OAuth → backend issues HTTP-only session cookie → user can contribute, bookmark, and manage profile in `/settings`.
3. **Contribute & Earn XP:** Logged-in user visits `/contribute` → selects Add Place, Write Review, or Update Info → uploads photos via presigned S3 flow (`/media/uploads` + `/commit`) → submits form → backend persists contribution, recomputes scores if applicable, logs `xp_events`, and increments `users.xpTotal`.
4. **Claim & Manage Business:** Owner submits claim + private documents on `/claim` → admin reviews on `/admin?tab=claims` → on approval, `places.ownerVerified = true` and `users.role = 'owner'` → owner edits profile, inspects daily views, and replies to reviews on `/owner`.
5. **Community Edit Suggestions:** Registered user submits suggested changes on `/contribute/update-info` → admin reviews diff on `/admin?tab=suggestions` → approval merges patch into `places` and awards +4 XP to proposer.

---

## 6. Data Model & Business Rules

### 6.1 Implemented Database Entities (PostgreSQL + Drizzle ORM)

| Entity            | Table                | Purpose                                                                                                             |
| :---------------- | :------------------- | :------------------------------------------------------------------------------------------------------------------ |
| User              | `users`              | Account credentials/profile, role (`user`/`owner`/`admin`), `xpTotal`.                                              |
| OAuth Account     | `oauth_accounts`     | Linked external identities (`google`).                                                                              |
| Session           | `sessions`           | Hashed session tokens with 30-day sliding / 180-day max expiry.                                                     |
| Category          | `categories`         | Place categories (`Makanan berat`, `Minuman`, `Street food`, `Dessert`).                                            |
| Culinary Place    | `places`             | Core place info, coordinates, district, hours, price bounds, verification flags, denormalized scores, `viewsTotal`. |
| Place Photo       | `place_photos`       | Ordered gallery images linked to `media`.                                                                           |
| Bookmark          | `bookmarks`          | User-saved places (unique per user + place).                                                                        |
| Edit Suggestion   | `place_suggestions`  | Community-proposed patches and admin review decisions.                                                              |
| Review            | `reviews`            | Ratings (1–5), body (1–2000 chars), moderation status (unique per user + place).                                   |
| Review Photo      | `review_photos`      | Photos attached to a review.                                                                                        |
| Owner Reply       | `owner_replies`      | Single editable owner response per review.                                                                          |
| Review Like       | `review_likes`       | User helpful/like votes per review.                                                                                 |
| Review Rate Limit | `review_rate_limits` | Tracks review submission timestamps per user.                                                                       |
| Place Stats       | `place_stats`        | Daily view counts (`placeId`, `day`, `views`).                                                                      |
| Business Claim    | `business_claims`    | Owner claim requests, `ClaimEvidence` JSON, and admin decision.                                                     |
| Media             | `media`              | Uploaded object metadata, `purpose`, `status` (`pending`/`ready`), `isPrivate`.                                     |
| XP Event          | `xp_events`          | Immutable ledger of contributor XP awards (`add_place`, `write_review`, `add_photo`, `update_info`).                |

### 6.2 Core Business Rules

1. A culinary place can be listed and discovered without an active business owner account.
2. Only registered users can submit places, reviews, photos, edit suggestions, bookmarks, review likes, or claims.
3. One review per user per place; resubmitting edits the existing review.
4. At most one `approved` claim per place (several `pending` claims may coexist and the admin decides); `owner` role alone never grants edit access without an approved claim for that place.
5. `communityVerified` and `ownerVerified` are independent boolean statuses.
6. Private claim documents (`isPrivate = true`) are accessible only via short-lived presigned GET URLs for the uploader or an administrator.

---

## 7. Non-Functional Requirements

| ID      | Category        | Requirement                                                                                                                |
| :------ | :-------------- | :------------------------------------------------------------------------------------------------------------------------- |
| NFR-001 | Usability       | Responsive interface supporting desktop sidebar and mobile navigation (`/more`), with Light/Dark/System themes.            |
| NFR-002 | Security        | Password hashing, SHA-256 hashed HTTP-only session cookies, role guards, and private bucket isolation for claim documents. |
| NFR-003 | Input Safety    | TypeBox schema validation at API boundaries and PostgreSQL check/unique constraints.                                       |
| NFR-004 | Performance     | Indexed denormalized scores (`exploreScore`, `hiddenGemScore`) and paginated queries for responsive search/filtering.      |
| NFR-005 | Maintainability | End-to-end TypeScript monorepo separating frontend (`apps/web`), feature-sliced backend (`apps/api`), and database schema. |

---

## 8. Implemented Screens & Routes

1. **Home (`/`)**: Popular Spotlight, Newest Places, Hidden Gems, Latest Updates, Category & District directory.
2. **Explore (`/explore`)**: Search, multi-facet filters, sorting, Grid/Map toggle, infinite scroll.
3. **Hidden Gem (`/hidden-gem`)**: Filtered list of eligible high-rating, low-exposure places.
4. **Place Detail (`/places/:slug`)**: Gallery, details, map preview, rating breakdown, reviews, likes, owner replies.
5. **Contribute Hub (`/contribute`)**: XP progress, level badge, "Need Contributions" prompts, contribution timeline.
6. **Add Place (`/contribute/add-place`)**: Submission form with live preview and map/Google Maps link picker.
7. **Write Review (`/contribute/write-review`)**: Standalone review submission flow.
8. **Update Info (`/contribute/update-info`)**: Community edit suggestion form.
9. **Bookmarks (`/bookmarks`)**: Saved places with search and Grid/Map view toggle.
10. **Claim Business (`/claim`)**: Business profile claim form with document upload.
11. **Owner Dashboard (`/owner`)**: Profile editor, daily/total view stats, review reply management.
12. **Admin Console (`/admin`, `/admin/places/:slug/edit`, `/admin/users/:userId`)**: Claims, Places, Edit Suggestions, and Users management + stats.
13. **Account Settings (`/settings`)**: Profile, avatar, and password management.
14. **More (`/more`)**: Mobile secondary navigation and theme controls.
15. **Auth (`/login`, `/register`)**: Email/password and Google OAuth authentication.

---

## 9. Technical Architecture and Technology Stack

| Area                      | Technology                                 | Role                                                    |
| :------------------------ | :----------------------------------------- | :------------------------------------------------------ |
| Monorepo / Build          | Turborepo                                  | Workspace orchestration and build pipeline              |
| Runtime / Package Manager | Bun (API & CLI), Node.js (Web SSR)         | JavaScript/TypeScript runtime                           |
| Primary Language          | TypeScript                                 | End-to-end type safety                                  |
| Frontend Framework        | React Router Framework v8 + React + Vite   | SSR/SPA routing and UI rendering                        |
| Styling & UI              | Tailwind CSS, Shadcn UI, GSAP              | Responsive UI components and animations                 |
| Mapping & Geolocation     | Leaflet, Google Maps Embed & Link Resolver | Interactive coordinate picking and place map preview    |
| Frontend-Backend RPC      | Eden Treaty (`@elysiajs/eden`)             | Type-safe API client                                    |
| Backend API               | ElysiaJS + OpenAPI                         | REST API and auto-generated `/api/docs`                 |
| ORM & Database            | Drizzle ORM + PostgreSQL 18                | Relational data persistence                             |
| Object Storage            | RustFS (S3-compatible)                     | Public photo storage and private claim document storage |
| Code Quality              | Biome                                      | Linting and formatting                                  |
| Deployment                | Docker + Docker Compose                    | Containerized multi-service deployment                  |

---

## 10. Validation & Testing

- **Backend API Tests (`apps/api/test/`):** Integration tests covering `auth`, `places-discovery`, `places-write`, `reviews`, `contributions`, `bookmarks`, `claims`, `owner`, and `admin`.
- **Frontend Tests (`apps/web/tests/`):** Unit tests covering `api-client`, `api-mappers`, `contribute-xp`, `admin-user-stats`, `maps`, `pagination`, `places-preview-api`, `error-messages`, `theme`, and `whatsapp`.
- **Static Checks:** `bun typecheck`, `bun lint`, `bun build`.

---

## 11. Operational & Open Questions

### 11.1 Resolved Implementation Decisions (Previously Open)

- **Claim Evidence:** Structured `ClaimEvidence` (`note`, `contactPhone`, `businessRole`, private `documentMediaIds`).
- **Review Rules:** 1–5 rating, optional 1–2000 char body, one review per user per place (edit-in-place), rate-limited.
- **Explore Score Normalization:** Rating normalized to `[0, 1]`, log volume capped at 50 reviews, 30-day exponential recency decay, verification weights `1.0` / `0.5` / `0`.
- **Hidden Gem Exposure:** Extended with `log10(1 + viewsTotal)` denominator decay.
- **Dashboard Statistics:** Daily and total place view counts tracked in `place_stats` and `places.viewsTotal`.

### 11.2 Remaining Open Questions for Production

1. What are the data retention, privacy, and image moderation policies for user-uploaded photos at scale?
2. What target SLAs (uptime, response latency, backup schedule) are required for production hosting?
3. Should automated WhatsApp Business API notifications be added later for claim approval/rejection updates?

---

## 12. Future Considerations

- **Z-Score Anomaly Flagging:** Automated statistical flagging (`|z| > 2.5`) of unusual rating spikes or bursts for administrator review (planned in initial proposal, deferred from current release).
- **Geographic Expansion:** Extending district taxonomy beyond Batang Regency.
- **Automated Owner Notifications:** Integrating WhatsApp Business API for claim status alerts.
- **Sustainability Models:** Promoted local listings or verified business badges after market validation.
