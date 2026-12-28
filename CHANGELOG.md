# Backrey Bases — Run Log & Change History

Tracks what was added/changed in each work session and when code was last pushed to GitHub.

---

## GitHub Push Status
- **Last commit pushed to `origin/main`:** `b0b199b`
- **Last push date:** `2026-12-23 19:43:25 +0530`
- **Last commit message:** `feat(admin): show delivery address in orders and add product photo upload`
- **Current status:** Pushed to `origin/main` on `2026-12-26` (triggers Render `autoDeploy: true`)

---

## Run: 2026-12-28 (Part 2) — Targeted DB Row-Diff Sync & Public Tracking Privacy (`dev` branch)
- **Committed / Pushed:** Yes (pushed to `dev` and merged to `main` on `2026-12-28`)
- **Tests:** `npm test` (**48 / 48 passed**) + mock-DB diff check (**1 SQL query** to update 1 order out of 1,000+)

### Why We Made These Changes
- Previously, every single order or status click re-saved **every row in the database** (`upsertAll()`), which would choke Supabase free tier once order count hits the thousands (e.g. 200 orders/day). Now Supabase only saves **the exact row(s) that changed**.
- Previously, the public `/track` API returned the full `customer` object (address, landmark, email, notes) in the JSON response even though the UI hid them. Now zero personal info is returned publicly.

### Changes Made
- **Targeted Row-Diff Sync (`backend/db/postgres.js`):**
  - Kept `upsertAll()` strictly for one-time initial seeding on an empty database.
  - Added lightweight in-memory row fingerprints (`buildSnapshot`, `collectDirtyChanges`, `applyDiff`).
  - Only opens a DB connection if at least 1 row changed; updates/inserts/deletes **only dirty rows** inside a transaction; commits fingerprint only after `COMMIT` succeeds (failed writes retry automatically).
  - Exported `resetSyncSnapshot()` and called it inside `backend/db/seedRealCatalog.js` after catalog wipe.
- **Public Tracking API Privacy (`backend/controllers/customerController.js`):**
  - Added `sanitizePublicOrder()` on both `GET /api/orders/lookup` and `GET /api/orders/:orderNo`.
  - Strips `customer` (name, mobile, email, address, landmark, city, notes), `internalNotes`, `paymentId`, `reservationId`, `customerId`, `wholesalerId`, `invoiceNo`, `price_list_id`, `stock_location_id`.

### Files Changed
- Modified: `backend/db/postgres.js`, `backend/db/seedRealCatalog.js`, `backend/controllers/customerController.js`

---

## Run: 2026-12-28 — Phase 2 Speed & UX Polish (`dev` branch)
- **Committed / Pushed:** Yes (pushed to `dev` and merged to `main` on `2026-12-28`)
- **Tests:** `npm test` (in-memory mode) — **48 / 48 passed**

### Why We Made These Changes
- Make the site noticeably faster on mobile data without changing how anything works or adding heavy packages, and replace plain `"Loading..."` text with smooth shimmer skeleton loaders so every page feels responsive and well-made.

### Changes Made
- **Optimized WebP Images (82.2% smaller):** Converted all 10 JPGs in `website/public/images/` to resized (max 960px) WebP (`3.67 MB → 651 KB`). Kept original `.jpg` files as safe fallback so old links/DB rows never break.
- **Gzip Compression & Smart Caching:** Added lightweight `compression` middleware and `Cache-Control` headers (`7 days` for images, `1 hour` for CSS/JS, `no-cache` for HTML so updates appear immediately).
- **Dynamic Live URLs:** Replaced hardcoded `http://localhost:3000` links in WhatsApp invoice resend and QR poster PDF with `PUBLIC_BASE_URL` / request host.
- **Skeleton Loaders (0 extra JS deps):** Added pure-CSS shimmer skeleton loaders across Admin tables & Order Detail modal, `/wholesale` dashboard loading, and `/track` order lookup.
- **Lazy-Loading & CLS Protection:** Added `loading="lazy" decoding="async"` and explicit `width`/`height` attributes to category tiles, cart thumbs, admin product thumbs, and POS cards.
- **Reminder:** Run `node backend/db/seedRealCatalog.js` once against live Supabase when ready so stored product image URLs switch to `.webp` too.

### Update (2026-12-28) — Full Skeleton Loader Coverage in Admin
- **Why:** Earlier pass missed the static `"Loading..."` HTML placeholders inside Admin tables/modals (Products, Stock & Inventory, Audit Log, Transfers, Price Log, Dashboard, Invoices, Notifications, Staff, Order Detail, QR Poster), so those briefly flashed plain text instead of shimmer skeletons like `/wholesale` did.
- Replaced all **17** static `"Loading..."` placeholders in `admin/public/index.html` and added `tableSkeleton()` loading triggers to all **12** remaining `load*` functions + QR Poster modal in `admin/public/js/admin.js`.
- Verified **zero** plain `"Loading..."` table/modal placeholders remain anywhere in Admin.

### Files Changed
- Modified: `package.json`, `package-lock.json`, `backend/server.js`, `backend/controllers/adminController.js`, `backend/services/invoiceService.js`, `backend/db/seedRealCatalog.js`, `website/public/index.html`, `website/public/js/app.js`, `website/public/track.html`, `website/public/wholesale.html`, `website/public/js/wholesale.js`, `admin/public/styles/admin.css`, `admin/public/js/admin.js`
- Added: `website/public/images/*.webp` (10 files)

---

## Run: 2026-12-26 — Launch Readiness, Legal Pages, Bug Fixes & Copy Cleanup

### Status
- **Committed / Pushed:** Yes (pushed to `origin/main` on `2026-12-26`)
- **Automated Tests:** `npm test` (in-memory mode) — **48 / 48 passed** (`m2`, `m3`, `m5`, `m678`, `admin`, `leftover`)
- **Live Browser Check:** Verified on `http://localhost:3001/` across desktop (`1280×800`), tablet (`862×769`), and mobile (`390×844`)

### 1. Legal Policy Pages (replaced 404s)
- **Why:** Clicking Privacy, Terms, or No-Refund in the footer previously showed broken "404 Not Found" error pages, which looks untrustworthy to real customers and is bad for launching a food business. Now shoppers clearly see the rules — especially that fresh bakery items aren't refundable unless there is a genuine problem like mold, expiry, or damage.
- Added `/privacy` (`website/public/privacy.html`) — standard bakery privacy policy.
- Added `/terms` (`website/public/terms.html`) — general ordering, freshness, allergens, wholesale, Punjab jurisdiction.
- Added `/no-refund` (`website/public/no-refund.html`) — strict no-refund policy for perishable bakery goods **except** genuine quality/order issues (expired, moldy, spoiled, damaged/broken seal in transit, or wrong/short item), with 24-hour photo-proof reporting steps and 3–7 business day refund timeline.
- Registered all 3 routes in `backend/server.js`.

### 2. Storefront, `/track` & `/wholesale` Bug Fixes
- **Why:** Several things were broken when opening the site on phones and normal laptops — the storefront made you scroll sideways on mobile, the cart got cut off, the close button sat right on top of the stock badge, the `Paid` badge vanished on wholesale orders, the order lookup popped up an ugly browser popup instead of a neat message, and the wholesale month dropdown was stuck on old months. These fixes make the site feel smooth, clean, and reliable for real customers.
- Fixed severe mobile horizontal overflow (`847px` → `375px` on `390px` viewport) and cart drawer clipping across mobile/tablet widths (`website/public/styles/main.css`, `whirlpool.css`).
- Scoped `.stock-badge` `position: absolute` inside `.product-image-wrap` so:
  - Product Detail modal `✕` button no longer overlaps `● In stock`.
  - Wholesale portal `Paid` status badge is no longer displaced / invisible.
- Hidden mobile bottom cart bar on tablet/desktop (`>=768px`) and kept its total consistent on `Items Subtotal`.
- Added SVG favicon (`website/public/icon.svg`) across storefront pages (so browser tabs show the logo cleanly with no 404 errors).
- Fixed broken search debounce in `website/public/js/app.js` (so typing doesn't spam extra requests on every single letter) and removed blank `src=""` on `#modalImg`.
- Simplified `/track` (`website/public/track.html`) to a **single input** (`Order Number OR 10-digit Mobile Number`) backed by `GET /api/orders/lookup?q=...`, replaced native `alert()` with an inline error banner, and added support/legal footer.
- Wholesale portal (`website/public/wholesale.html`, `wholesale.js`):
  - Added **Resend OTP** button with 30-second cooldown (so shopkeepers aren't stuck if an OTP doesn't arrive).
  - Replaced hardcoded Oct/Nov 2026 months with dynamic last-12-months dropdown (includes **December 2026**).
  - Updated header/copy with operating hours & Punjab/Jammu delivery note.

### 3. Punjab / Jammu Delivery Areas & Checkout Updates
- **Why:** The site previously showed a fake Bengaluru address and let anyone from anywhere enter any pincode. Now normal customers can only order inside **Phagwara & Jalandhar**, bulk/wholesale buyers get **all of Punjab & Jammu**, pincodes fill in automatically so people make fewer mistakes, and the shop's real hours (**8 AM – 9 PM**) are clearly shown everywhere. No FSSAI number is shown yet since you don't need it on the site right now.
- Created shared `backend/config/deliveryAreas.js` + `GET /api/delivery-areas`:
  - **Normal / Retail orders:** Phagwara (8 areas) & Jalandhar (11 areas) **only**.
  - **Wholesale / Bulk / Factory orders:** **60 areas across all Punjab + Jammu** (`Jammu City`, `Samba`, `Kathua`).
- Checkout (`website/public/checkout.html`, `checkout.js`) now uses a **Delivery Area dropdown** that **auto-fills Pincode and City / State**, with server-side validation in `POST /api/checkout/start`.
- Checkout is **delivery only** (no store pickup).
- **Delivery Date / Time Slot** is **hidden for normal customers** and shown **only for Wholesale** users.
- Operating hours set to **`8:00 AM – 9:00 PM (Daily)`** across storefront, legal pages, `/track`, `/wholesale`, invoices, and Admin Settings.
- Removed fake Bengaluru/Indiranagar address (left blank/optional in Admin Settings for owner to add later).
- No FSSAI number displayed anywhere.

### 4. Admin UI Fixes & Operations Controls
- **Why:** A few admin screens were awkward or missing everyday tools the bakery owner actually needs — like searching orders, cancelling/refunding an order, deleting an old product, managing staff accounts, previewing the QR poster before printing, and keeping the mobile menu from locking the screen. Customer name, phone, and address were locked on paid orders so original order records can't be accidentally changed — while correction notes print right on the kitchen/delivery packing slip.
- Fixed stuck mobile sidebar backdrop when resizing from `<900px` to desktop (`admin.css`, `admin.js`).
- Kept desktop `1280×800` topbar action buttons on one row, widened sidebar slightly, fixed clipped `Top Customers & Statements` header (`min-width: 0`), and kept mobile tables scrolling inside their wrappers without overflowing the viewport.
- **Orders:**
  - Added debounced search (`Order #, name, phone`) + `Cancelled` / `Refunded` filters.
  - Added Owner-only **Cancel Order** / **Mark Refunded** controls (with optional stock restore & reason logging).
  - Added Owner-only **Edit Order** modal with **Name, Phone, Address, Landmark, Customer Notes LOCKED** after payment; only **Delivery Date / Time Slot** (wholesale) and **Internal / Packing Slip Notes** are editable.
  - Updated `backend/db/postgres.js` to persist `customer_json` on conflict so edited wholesale delivery slots survive restarts.
  - Updated `generatePackingSlipPDF` so customer notes, **address correction / internal notes**, and **delivery slot** print on the packing slip.
- **Products:** Added **Pack Size** column (showing `Wholesale: Pack of 3` / `per 3 pcs` for loaves so nobody is confused why wholesale pack price looks higher than 1 retail piece) and Owner-only **Delete** button (`DELETE /api/admin/products/:id`).
- **Staff:** Added `Status` (`Active`/`Inactive`) + **Edit**, **Reset Password**, **Deactivate/Reactivate** actions (`PATCH /api/admin/staff/:id`), persisted `is_active` in PostgreSQL, and blocked deactivated users at login/auth.
- **Settings:** Added **Operating Hours** and **Flat Delivery Fee (₹)**; made Bakery Address optional.
- **QR Code Poster:** Replaced instant PDF download & webview-problematic PDF `<iframe>` with a clean HTML preview card modal (`Print` + `Download PDF`), and fixed a `settings` vs `storeSettings` typo in `backend/services/invoiceService.js`.

### 5. DB-Offline Safe Mode & Warning Banners
- **Why:** If the database ever goes down briefly, taking paid orders into temporary server memory would risk losing those orders when the server restarts. Instead, the site stays online, politely pauses checkout with a WhatsApp fallback, and shows the owner/staff a clear guide on what works, what doesn't, and to contact their developer.
- Updated `/api/health` (`backend/routes/index.js`) to expose `db_offline_safe_mode` and `checkout_paused` when running in production without PostgreSQL (or with `SIMULATE_DB_OFFLINE=true`).
- Blocked `POST /api/checkout/start` with HTTP `503` during safe mode so no paid order is ever taken into temporary RAM.
- Added customer notice banner + disabled `Pay Now` on storefront/checkout with WhatsApp fallback (`+91 8219775396`, 8:00 AM – 9:00 PM).
- Added Admin `#dbOfflineBanner` explaining what won't work (OTP logins, saved orders, live stock/price/staff edits, invoices/reports), what still works (browsing & WhatsApp), and to contact the developer.

### 6. Copy & Pricing Mismatch Cleanup
- **Why:** Leftover template words about pizza bases, burger buns, and Bengaluru made the bakery look unfinished and confused retail buyers with wholesale prices inside product descriptions. Cleaning everything up makes the whole site match the actual Pav, Kulcha & Loaves business in Punjab.
- Removed wholesale pricing text (*"MRP ₹80 / Wholesale ₹70"*, *"₹100 wholesale pack of 3"*, etc.) from retail-facing descriptions in `backend/db/seedRealCatalog.js`.
- Replaced remaining leftover pizza/burger/Bengaluru strings in fallback images, Admin headings, Add Product modal placeholders/categories, customer shop placeholder, wholesale default state, and `wholesale.html` placeholder title.
- Updated seeded demo order `#BB-900123` inside `applyRealCatalog()` to real catalog items (**Normal White Loaf** × 6 packs of 3 + **Bombay Pav** × 10 packs) in **Model Town Market, Phagwara, Punjab**.
- **Left exposed intentionally (dev phase):** Demo login credentials on `/admin/` and `/wholesale`.

### Files Changed in This Run
**Modified:**
- `admin/public/index.html`
- `admin/public/js/admin.js`
- `admin/public/styles/admin.css`
- `backend/controllers/adminController.js`
- `backend/controllers/customerController.js`
- `backend/db/postgres.js`
- `backend/db/schema.sql`
- `backend/db/seedRealCatalog.js`
- `backend/models/store.js`
- `backend/routes/adminRoutes.js`
- `backend/routes/customerRoutes.js`
- `backend/routes/index.js`
- `backend/server.js`
- `backend/services/invoiceService.js`
- `website/public/checkout.html`
- `website/public/index.html`
- `website/public/js/api.js`
- `website/public/js/app.js`
- `website/public/js/checkout.js`
- `website/public/js/wholesale.js`
- `website/public/styles/main.css`
- `website/public/styles/whirlpool.css`
- `website/public/track.html`
- `website/public/wholesale.html`

**Added:**
- `backend/config/deliveryAreas.js`
- `website/public/icon.svg`
- `website/public/privacy.html`
- `website/public/terms.html`
- `website/public/no-refund.html`
- `CHANGELOG.md` (this file)

### Intentionally Deferred / Held
- **Held as future upsell features** (tracked privately in `.git/info/exclude`'d `PERSONAL_IDEAS_LEDGER.md`): Serviceable Pincodes rules, Free Delivery Threshold, Credit / Khata Ledger, Live Driver Map Tracking, Editable Emergency Support Contact Card.
- **Deferred security hardening (still building):** Password hashing, removing demo login credentials from HTML, signed cookie sessions, payment webhook signature verification, rate limiting, automated DB backups.
- **Reminder:** If Supabase already holds the old seeded product descriptions, run `node backend/db/seedRealCatalog.js` when ready to refresh them in the live DB.

---

## Template for Future Runs

```markdown
## Run: YYYY-MM-DD — Short Title
- **Committed / Pushed:** Yes (`<commit-hash>` on YYYY-MM-DD) / No
- **Tests:** `<result>`
### Changes Made
- **Why:** Explain simply why we did this.
- What changed...
### Files Changed
- ...
```
