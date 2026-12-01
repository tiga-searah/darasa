# Darasa

A community-curated culinary discovery web platform for Batang Regency, Central Java, Indonesia. Built for the **SEVENT X Software Development Competition (Web Category)** under the theme **SDG 8: Decent Work and Economic Growth (Solusi digital untuk mendukung pertumbuhan ekonomi dan lapangan kerja)**.

Darasa connects residents, industrial-estate workers (including around KITB), and visitors with local culinary micro-enterprises, including small street stalls and home-based food businesses that have no online presence.

---

## Problem & SDG 8 Alignment

As economic activity in Batang Regency expands around the Batang Integrated Industrial Estate (KITB), demand from workers and newcomers for accessible local food increases. However, many micro-scale culinary businesses and family-run warung lack the time, capital, or digital literacy to build websites, run social media, or compete with well-funded venues in popularity-driven directories. As a result, viable local businesses remain invisible online and lose foot traffic.

Darasa supports **SDG 8 (Decent Work and Economic Growth)** by lowering digital barriers for local culinary SMEs and redistributing discovery fairly:

- **Listed by the community, verified over time.** Any registered user can submit a food stall's location, price range, opening hours, photos, and reviews without waiting for the business owner to create an account or manage digital profiles first.
- **Fair visibility via Hidden Gem.** Alongside the primary ranking (_Explore Score_), _Hidden Gem_ surfaces places rated at least 4.0 with written reviews that still have low view exposure and review counts, preventing small stalls from being buried under viral chains.
- **Practical local discovery around KITB & Batang districts.** Search supports filtering by Batang districts, food categories, price tiers, verification status, minimum rating, and interactive map coordinates.
- **Graduated verification and business claims.** When owners are ready to manage their digital presence, they can claim an existing profile with supporting business documents (such as NIB, SKU, or SIUP) to unlock profile management and review replies.

---

## Features

### Discovery & Exploration

- **Explore (`/explore`)**: Keyword search, category and district filters, price tier and minimum rating filters, verification status filter, sorting, grid/list toggle, and infinite scroll.
- **Hidden Gems (`/hidden-gem`)**: Dedicated discovery feed for high-rated (`>= 4.0`) places with written reviews and low exposure.
- **Place Details (`/places/:slug`)**: Photo gallery, Leaflet location map, schedule and price summary, rating breakdown histogram, community reviews, likes, and bookmarking.

### Community Curation & XP

- **Contribution Dashboard (`/contribute`)**: Tracks user contributions (adding places, writing reviews, uploading photos, and suggesting info edits) with an XP and contributor level system.
- **Edit Suggestions**: Community members can propose updates to address, opening hours, price range, contact info, or descriptions on unclaimed places for administrator review.

### Business Owners & Administration

- **Business Claims (`/claim`) & Owner Dashboard (`/owner`)**: Approved owners can update their place details and reply to customer reviews.
- **Admin Console (`/admin`)**: Manages claim approvals with legality document previews, place verification (prioritizing unverified listings), edit suggestion moderation, and user account management (`/admin/users/:userId`).
- **Authentication & Settings (`/login`, `/register`, `/settings`)**: Email/password authentication, Google OAuth, and self-service profile, avatar, and password updates.

---

## Tech Stack

| Layer              | Technology                                                                                     |
| :----------------- | :--------------------------------------------------------------------------------------------- |
| Monorepo & Runtime | Turborepo, Bun (API & package manager), Node.js (Web SSR)                                      |
| Frontend           | React Router Framework v8, TypeScript, Tailwind CSS, Shadcn UI, React Hook Form, Leaflet, GSAP |
| Backend            | ElysiaJS, Drizzle ORM, TypeBox                                                                 |
| Database & Storage | PostgreSQL 18, RustFS (S3-compatible object storage)                                           |
| API Client         | Eden Treaty (end-to-end type-safe)                                                             |
| Code Quality       | Biome (linter & formatter)                                                                     |

---

## Repository Structure

```text
darasa/
├── apps/
│   ├── api/                 # ElysiaJS API, Drizzle ORM, PostgreSQL schema, and tests
│   │   ├── src/
│   │   │   ├── database/    # Database connection, relations, schema tables, and seed script
│   │   │   ├── lib/         # Ranking scores, session auth, Google OAuth, S3 storage, XP
│   │   │   ├── plugins/     # Auth/role guards, request dependency helpers, and error handler
│   │   │   └── routes/      # Feature modules (auth, places, reviews, claims, owner, admin, media)
│   │   └── test/            # API integration and unit tests
│   └── web/                 # React Router Framework v8 frontend
│       ├── app/
│       │   ├── components/  # Shared UI primitives (ui/), app shell (shell/), and shared/ components
│       │   ├── context/     # Centralized application state (darasa-store)
│       │   ├── data/        # Declarative static metadata (filters, Batang districts, XP, nav)
│       │   ├── features/    # Feature modules (admin, auth, contributions, home, owner, places)
│       │   ├── hooks/       # Shared React hooks (debounced value, infinite list)
│       │   ├── lib/         # Eden Treaty client, API mappers, validation, scoring, media helpers
│       │   └── routes/      # Route entry modules and routes.ts manifest
│       └── tests/           # Frontend unit tests
├── compose.yml              # Docker Compose stack (PostgreSQL, RustFS, migration, API, Web)
├── package.json             # Workspace scripts (dev, build, typecheck, test, lint, format, db)
├── PRD.md                   # Product requirements specification
└── turbo.json               # Turborepo pipeline configuration
```

---

## Getting Started

### Option 1: Docker Compose (Full Stack)

Ensure Docker and Docker Compose are installed, then run from the repository root:

```bash
docker compose up -d --build
```

Exposed services:

- Web frontend: `http://localhost:5173`
- Backend API: `http://localhost:3000`
- RustFS S3 API & console: `http://localhost:9000` and `http://localhost:9001`

### Option 2: Local Development

Prerequisites: **Bun** and **PostgreSQL** (plus **RustFS** or any S3-compatible storage for media uploads).

1. Install dependencies:

   ```bash
   bun install
   ```

2. Create the API environment file from the example template:

   ```bash
   cp apps/api/.env.example apps/api/.env
   ```

   Update `DATABASE_URL` and S3/Google OAuth credentials in `apps/api/.env` as needed. To run only PostgreSQL and RustFS with Docker:

   ```bash
   docker compose up -d postgres rustfs
   ```

3. Push the database schema and run the seed script:

   ```bash
   bun db push
   bun --cwd apps/api run db:seed
   ```

4. Start the development servers (API and Web in parallel):

   ```bash
   bun dev
   ```

---

## Scripts & Verification

```bash
bun typecheck     # TypeScript check across @darasa/api and @darasa/web
bun test          # Run workspace tests (API tests require a running PostgreSQL instance)
bun run build     # Production build via Turborepo
bun lint          # Check lint and formatting with Biome
bun format        # Format files with Biome
```

---

## License & Copyright

Copyright (c) 2026 **Team Lorem Ipsum**. All rights reserved.
