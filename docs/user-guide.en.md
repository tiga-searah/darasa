# Darasa User Guide (English)

> Other language: [Baca dalam Bahasa Indonesia](./user-guide.id.md) | [Documentation Index](./README.md)

**Darasa** is a community-curated culinary directory for **Batang Regency, Central Java, Indonesia**. Residents and visitors can look up traditional _warung_, street food stalls, beverage shops, and home-based kitchens across Batang's urban districts and around the Batang Integrated Industrial Estate (KITB).

## Table of Contents

1. [User Roles](#1-user-roles)
2. [Navigation, Themes, and Keyboard Shortcuts](#2-navigation-themes-and-keyboard-shortcuts)
3. [Registration, Login, and Account Settings](#3-registration-login-and-account-settings)
4. [Finding and Filtering Culinary Places](#4-finding-and-filtering-culinary-places)
5. [Place Details, Maps, and Bookmarks](#5-place-details-maps-and-bookmarks)
6. [Contributing and Contributor XP](#6-contributing-and-contributor-xp)
7. [Claiming and Managing a Business Profile](#7-claiming-and-managing-a-business-profile)
8. [Admin Verification Console](#8-admin-verification-console)
9. [Frequently Asked Questions](#9-frequently-asked-questions)

---

## 1. User Roles

Darasa divides access across four roles:

1. **Visitor (signed out)** can browse **Beranda / Home** (`/`), **Jelajah / Explore** (`/explore`), **Hidden Gems** (`/hidden-gem`), and place detail pages (`/places/:slug`). You can view photos, addresses, opening hours, price ranges, maps, ranking scores, reviews, and owner replies, and switch themes (**Light**, **Dark**, or **System**).
2. **Registered User (`user`)** keeps all visitor access and can bookmark places to **Disimpan** (`/bookmarks`), like helpful reviews, submit new places, write reviews, suggest info updates, upload place photos, earn contributor XP, and submit business claims.
3. **Business Owner (`owner`)** is granted automatically when an administrator approves your first business claim. This unlocks **Usahamu** (`/owner`) to edit claimed business profiles, check performance metrics, and reply to customer reviews.
4. **Administrator (`admin`)** accesses **Verifikasi Admin** (`/admin`) to review business claims, verify or edit places, process community edit suggestions, remove policy-violating reviews, and manage user accounts.

---

## 2. Navigation, Themes, and Keyboard Shortcuts

> Note on interface language: The Darasa web interface uses Indonesian labels. Both the exact UI labels and their English meanings appear below so you can follow along on screen.

### Desktop and Mobile Navigation

On desktop, the **left sidebar** links to **Beranda** (Home), **Jelajah** (Explore), **Hidden Gems**, **Kontribusi** (Contribute), and **Disimpan** (Bookmarks). Business owners also see **Usahamu** (Your Business), and administrators see **Verifikasi Admin** (Admin Verification). Collapse or expand the sidebar with the sidebar toggle or by pressing `[`. The top bar includes **Global Search** for searching by place name, category, or district, plus the **Masuk** (Sign In) button or profile menu in the top-right corner for **Pengaturan Akun** (Account Settings) and sign-out. Theme controls (**Light**, **Dark**, **System**) sit at the bottom of the sidebar.

On mobile, primary navigation moves to the bottom bar: **Beranda**, **Jelajah**, **Hidden Gems**, **Kontribusi**, and **Lainnya** (More, `/more`). Open **Lainnya** to reach **Disimpan**, **Usahamu**, **Verifikasi Admin**, and theme settings.

### Keyboard Shortcuts

Press `?` outside any text input to open the **Pintasan Keyboard** (Keyboard Shortcuts) dialog, which also lets you toggle single-key shortcuts on or off.

| Shortcut              | Action                                            |
| :-------------------- | :------------------------------------------------ |
| `Ctrl / ⌘ + K` or `/` | Focus global search                               |
| `?`                   | Open or close the shortcuts dialog                |
| `Esc`                 | Close search suggestions or the open dialog       |
| `[`                   | Collapse or expand the desktop sidebar            |
| `G` then `H`          | Open **Beranda / Home** (`/`)                     |
| `G` then `E`          | Open **Jelajah / Explore** (`/explore`)           |
| `G` then `G`          | Open **Hidden Gems** (`/hidden-gem`)              |
| `G` then `C`          | Open **Kontribusi / Contribute** (`/contribute`)  |
| `G` then `B`          | Open **Disimpan / Bookmarks** (`/bookmarks`)      |
| `G` then `S`          | Open **Pengaturan Akun / Settings** (`/settings`) |
| `↑` / `↓`             | Move through global search suggestions            |
| `←` / `→`             | Scroll Popular Spotlight or Home shelves          |
| `Home` / `End`        | Jump to the start or end of a Home shelf          |

---

## 3. Registration, Login, and Account Settings

### Creating an Account (`/register`)

Open **Daftar Akun** (Register) from the top-right header or profile menu. You can register with your **Full Name** (2 to 80 characters), a valid **Email Address**, and a **Password** (6 to 72 characters), or sign up directly with the **Google** button (Google OAuth).

### Signing In (`/login`)

Sign in with your registered email and password, or click the **Google** button if your account uses Google OAuth.

### Account Settings (`/settings`)

Once signed in, open **Pengaturan Akun** from the profile menu or press `G` then `S`. From here you can upload an avatar photo (JPG, PNG, or WebP, max 5 MB) or delete your existing one, update your display name and email address, and set or change your password (6 to 72 characters; accounts that already have a password must enter the current password first).

---

## 4. Finding and Filtering Culinary Places

### Home (`/`)

The Home page organizes Batang culinary listings into five sections:

- **Popular Spotlight:** Up to 5 top places ranked by review count, average rating, and _Explore Score_.
- **Pembaruan Komunitas Terbaru (Latest Community Updates):** Recent user reviews and newly added spots.
- **Hidden Gem Batang:** Horizontal shelf of high-rated places with low view exposure.
- **Baru Ditambahkan (Newly Added):** Most recently registered places.
- **Category & District Directory:** Click any category or Batang district to open **Jelajah** with that filter pre-applied.

### Explore (`/explore`)

Use **Jelajah** (`/explore`) to narrow down listings. Enter a keyword (matching name, category, district, address, or description) and combine any of these filters:

- **Category:** `Makanan berat` (Main meals), `Minuman` (Beverages), `Street food`, `Dessert`.
- **Batang District:** `Batang Kota`, `KITB / Gringsing`, `Sigandu & Klidang`, `Bandar`, `Limpung`, `Subah`, `Tulis`.
- **Price Tier:** `< Rp 25.000`, `Rp 25.000 - Rp 50.000`, `Rp 50.000 - Rp 100.000`, `> Rp 100.000`.
- **Minimum Rating:** `Semua Rating` (All), `2.0+`, `2.5+`, `3.0+`, `3.5+`, `4.0+`, `4.5+`.
- **Verification Status:** `Terverifikasi Pemilik` (Owner Verified), `Terverifikasi Komunitas` (Community Verified), or `Belum Terverifikasi` (Unverified).
- **Extra Toggles:** Hidden Gem only, and Bookmarked only.

Sort results by `Explore Score` (default), `Rating Tertinggi` (Highest Rating), `Ulasan Terbanyak` (Most Reviews), `Paling Sering Dilihat` (Most Viewed), `Terbaru Ditambahkan` (Newest), `Nama A-Z`, or `Nama Z-A`. Switch between **Grid** view and **Interactive Map** view using the view toggle.

### Hidden Gems (`/hidden-gem`)

**Hidden Gems** keeps smaller, well-rated stalls from getting buried under established, high-traffic spots. To qualify, a place needs an average rating of at least **4.0** and at least **1 written review**. Results are ordered by _Hidden Gem Score_, which gives higher weight to high-rated places that still have low review counts and low page views. You can filter the feed by keyword, category, Batang district, and verification status, and switch between Grid and Map views.

---

## 5. Place Details, Maps, and Bookmarks

Select any place card to open its **Place Detail** page (`/places/:slug`). It displays the photo gallery, category, verification badge, average rating, review count, view count, description, full address, district, weekly opening hours (WIB), price range, phone or WhatsApp number (when provided), and both **Explore Score** and **Hidden Gem Score**.

From a place page you can:

1. **Bookmark the place:** Click **Simpan** (sign-in required) to add it to **Disimpan** (`/bookmarks`), where you can search your saved spots and switch between Grid and Map views.
2. **Read and filter reviews:** Click any star bar (`1` to `5`) in the rating histogram to filter reviews by star rating, click **Suka** on helpful reviews, and read official owner replies posted beneath reviews.
3. **Check the map:** Inspect the pin on the **Lokasi di Batang** map preview or open **Google Maps** for directions.
4. **Take action:** Click **Tulis Rating & Ulasan** to submit a review via the modal, **Klaim Profil Usaha Ini** if the listing is unclaimed, or **Perbarui / Usulkan Edit** (available to signed-in users for unclaimed listings, and to administrators).

---

## 6. Contributing and Contributor XP

Registered users can add or update listings from **Kontribusi** (`/contribute`). The dashboard shows your total XP, level progress (Levels 1 through 15), **Butuh Kontribusi** prompts for listings missing reviews, photos, or phone numbers, and your personal contribution timeline.

| Contribution Action                                                      | XP Earned |
| :----------------------------------------------------------------------- | :-------: |
| **Tambah Tempat** (`/contribute/add-place`)                              |  +15 XP   |
| **Tulis Ulasan** (`/contribute/write-review` or place detail modal)      |   +8 XP   |
| **Add Place Photo** (via Update Info)                                    |   +5 XP   |
| **Perbarui Info / Approved Edit Suggestion** (`/contribute/update-info`) |   +4 XP   |

Levels run from **Level 1 (Penjelajah Baru)** at `0 XP`, **Level 2 (Penjelajah Aktif)** at `100 XP`, and **Level 3 (Pencicip Lokal)** at `220 XP`, up to **Level 15 (Duta Kuliner Batang)** at `5,200 XP`.

### Adding a New Place (`/contribute/add-place`)

1. Enter **Nama Tempat** (Place Name), **Kategori** (Category), **Kawasan** (District), and **Alamat lengkap** (Full Address).
2. Set **Jam Operasional** in 24-hour `HH.MM - HH.MM` format (or choose **Buka 24 Jam** / Open 24 Hours) and **Kisaran Harga** (between Rp 1,000 and Rp 10,000,000).
3. Write a short description covering signature dishes or seating/atmosphere.
4. Pick coordinates within Batang Regency by placing the pin on the interactive map, using your device's GPS button, or pasting a Google Maps link (short and full URLs resolve to coordinates automatically).
5. Upload an initial photo (JPG, PNG, or WebP, max 5 MB) and check the live card preview on the right.
6. Optionally attach a business legality document such as NIB, SKU, or SIUP (PDF, JPG, PNG, or WebP, max 10 MB) to assist verification.
7. Submit the form to publish the place and earn +15 XP.

### Writing a Review (`/contribute/write-review` or Place Detail Modal)

Each account may submit **one review per place**; resubmitting via the API updates your existing review in-place. Select a place you have not reviewed yet, pick **1 to 5 stars**, and write a comment of **1 to 2,000 characters**. On `/contribute/write-review`, you can tap quick impression tags to draft faster. Once published (+8 XP), Darasa recalculates both **Explore Score** and **Hidden Gem Score**.

### Updating Info and Managing Photos (`/contribute/update-info`)

Select a listing and edit its **Alamat** (address), **Jam operasional** (opening hours), **Kisaran harga** (price range), **Nomor WhatsApp** (phone), or **Deskripsi** (description), adding an optional note explaining the change.

Edit permissions depend on listing ownership:

- If the place is **unclaimed** and you are the **creator** (or an **administrator**), updates apply immediately.
- If the place is **unclaimed** and you are **not the creator**, your changes are queued as an **Edit Suggestion** for the creator or an administrator to review. You earn +4 XP once approved.
- If the place is **already claimed**, only its verified owner (via `/owner`) or an administrator can edit core details.

On the same page, you can upload new place photos (JPG, PNG, WebP, max 5 MB each, +5 XP) or delete photos you manage.

---

## 7. Claiming and Managing a Business Profile

Business owners do not need an account for their business to appear on Darasa. When you are ready to manage an existing listing yourself, submit a claim.

### Submitting a Claim (`/claim`)

1. Open your business's unclaimed **Place Detail** page and click **Klaim Profil Usaha Ini**.
2. Enter your role at the business (such as _Pemilik Usaha_ / Owner or _Manajer_), an active WhatsApp number (`+62...`), and a supporting note (max 2,000 characters).
3. Upload **1 to 5 supporting documents** (NIB, SKU, SIUP, or other proof in PDF, JPG, PNG, or WebP, max 10 MB per file). Claim documents are stored privately and can only be viewed by the uploader and administrators.
4. Submit the claim and track its status (`Menunggu` / Pending, `Disetujui` / Approved, `Ditolak` / Rejected) at the bottom of `/claim` or on `/owner`.

Several people may submit a claim for the same place as long as none has been approved yet; submitting is not an approval, because the admin decides. Each account can have one `pending` claim per place. Once an admin approves one claim, the other pending claims for that place are rejected automatically. If a claim is rejected, you can submit a new one.

### Using Usahamu (`/owner`)

Once an administrator approves your claim, your account receives the `owner` role, the listing displays the **Terverifikasi Pemilik** (Owner Verified) badge, and **Usahamu** (`/owner`) unlocks:

1. Select a business from **Usahamu** (if you own multiple claimed places, each appears in your list).
2. View place metrics: average rating, review count, total page views, **Explore Score**, and **Hidden Gem Score**.
3. Update **Nama usaha** (business name), **Alamat**, **Jam operasional**, **Kisaran harga**, **Nomor WhatsApp/telepon**, and **Deskripsi**. Category, district/map coordinates, and verification status are locked on the owner form; contact an administrator if location or category changes are needed.
4. Reply to customer reviews. Each review supports one editable owner reply (max 1,000 characters).

---

## 8. Admin Verification Console

Accounts with the `admin` role can open **Verifikasi Admin** (`/admin`) to view queue totals and work across four tabs:

- **Klaim Profil Usaha (`?tab=claims`):** Filter claims (`Semua`, `Menunggu`, `Disetujui`, `Ditolak`), inspect contact details and private legality documents, and approve or reject claims with an optional decision note.
- **Verifikasi & Edit Tempat (`?tab=places`):** Search places (unverified listings appear first), set status to **Terverifikasi Komunitas**, **Terverifikasi Pemilik** (when legality documents are present), or reset to **Belum Terverifikasi**. Admins can also open the full editor (`/admin/places/:slug/edit`) to modify any field, coordinates, photos, or archive status, and delete policy-violating reviews directly from any place detail page.
- **Usulan Edit (`?tab=suggestions`):** Inspect field diffs from community edit suggestions (`place_suggestions`), then approve (applies updates immediately and grants +4 XP to the proposer) or reject them.
- **Pengguna (`?tab=users`):** Search registered users, view per-user XP and contribution stats (`/admin/users/:userId`), and edit account name, email, or role.

---

## 9. Frequently Asked Questions

**Can I order food or pay online through Darasa?**
No. Darasa provides discovery information (location, price range, opening hours, phone/WhatsApp contact, photos, and reviews) so visitors can find local spots and visit or contact them directly.

**Do I need an account just to search for food?**
No. Signed-out visitors can browse Home, Explore, Hidden Gems, maps, and reviews. You only need an account to bookmark places, write or like reviews, submit or edit listings and photos, or claim a business.

**Why can't I edit a claimed business from the Contribute page?**
Claimed listings are locked against community edits so verified owner details are not overwritten. Updates to those listings must be made by the verified owner in **Usahamu** or by an administrator.

**Why isn't a 4.5-star place showing up in Hidden Gems?**
Hidden Gems requires an average rating of at least **4.0** and at least **1 written review**. Places that already have high review counts and views also score lower under _Hidden Gem Score_, allowing lesser-known spots to surface first.
