# Project Progress & Developer Journal

This document serves as a guide for collaborators to understand where Bosal Stores/Kitchen stands, the milestones completed across both frontend and backend, and the real technical challenges solved along the way.

---

## The Goal
Build a complete, mobile-first, full-stack web application for **Bosal Stores/Kitchen** combining an editorial restaurant presentation with live online ordering, on-page Paystack payments, Bank Transfer checkout, real-time order tracking & notifications, Cloudflare R2 media uploads, automated email notifications, and a live MongoDB-backed Admin CMS.

---

## Current Stage

**Full-Stack Frontend + Backend Integration is COMPLETE.** All mock data on the storefront, checkout, customer profile, and Admin CMS has been replaced with live MongoDB, Cloudflare R2, Paystack, and Nodemailer integrations.

### Milestones Completed

- [x] **Phase 1: Frontend Foundation** — Repository setup, routing scaffolding, Tailwind v4 styling, colour system, typography, Navbar, Footer, and automatic `ScrollToTop` on navigation.
- [x] **Phase 2: Brand & Homepage** — Editorial Hero, live Signature Plates (`FeaturedDishes.jsx` synced with MongoDB), restaurant intro, customer reviews, and photo gallery.
- [x] **Phase 3: Menu Experience & Instant Caching** — `/menu` with search, category filters, details modal, backend 60s in-memory cache + frontend persisted Zustand `menuStore` (`0ms` cached load) and shimmer skeletons.
- [x] **Phase 4: Persistent Cart** — Zustand `persist` (`localStorage`), normalized `_id` matching, add/remove/quantity controls, and Navbar badge. Cart stays intact until Paystack payment succeeds (or clears immediately when Bank Transfer checkout completes).
- [x] **Phase 5: Checkout, Paystack Inline & Bank Transfer** — Pickup/Delivery selection, live Delivery Zones, on-page `@paystack/inline-js` popup (no off-site redirect), server-side kobo amount/currency verification, HMAC-SHA512 webhooks, retry payment links, Bank Transfer sender account name, and admin-editable receiving bank details.
- [x] **Phase 6: Auth & Editable Customer Profiles** — Registration, Email-or-Phone login, JWT auth, persisted `authStore`, `/profile` with **Edit Profile** modal (name, email, phone, saved delivery address), and checkout auto-prefill.
- [x] **Phase 7: Live Order Tracking & Custom Notifications** — `/track-order` for both Guest and Logged-in users (Order ID or phone lookup, saved device orders), live 5-step progress tracker, background `OrderStatusWatcher` polling, custom Bosal toast notifications (zero browser `alert()` popups), toggleable **Browser Alerts: ON / OFF**, and per-item delete / Clear All controls.
- [x] **Phase 8: Admin CMS** — Live Analytics Dashboard (`/admin`), live Orders management with status dropdown, Bank Transfer sender name & Mark Paid (`/admin/orders`), Menu CRUD with Archive/Restore tabs & automatic WebP image compression to Cloudflare R2 (`/admin/menu`), live Customers aggregation & direct email composer (`/admin/customers`), and Store/Bank/Email Settings with 1-click Test Email (`/admin/settings`).
- [x] **Phase 9: Transactional Emails** — Branded Nodemailer (Gmail SMTP) templates for payment receipts, order status changes, admin-to-customer messages, and automatic admin new-order alerts.

---

## Struggles & Technical Challenges Resolved

For collaborators joining the project, review these resolved issues to avoid repeating them:

### 1. Express 5 Incompatibility with Legacy Sanitization Packages
- **Struggle:** Installing `express-mongo-sanitize` and `xss-clean` caused every API endpoint to crash with `TypeError: Cannot set property query of # which has only a getter` because Express 5 defines `req.query` as a read-only getter.
- **Resolution:** Removed both incompatible packages and retained `helmet`, strict Mongoose schema validation, and `express-rate-limit`.

### 2. Cloud Media Migration (Cloudinary → Cloudflare R2) & >5 MB Images
- **Struggle:** Cloudinary returned `401 cloud_name mismatch`, and after switching to Cloudflare R2 (`@aws-sdk/client-s3`), uploads initially returned `403 AccessDenied` due to a Read-Only R2 API token. Additionally, phone photos larger than 5 MB triggered upload size errors.
- **Resolution:** Upgraded the R2 API token to **Object Read & Write**, added `requestChecksumCalculation: 'WHEN_REQUIRED'`, added `/api/upload/file/:folder/:filename` streaming for private buckets, and implemented dual compression (browser `<canvas>` + server-side `sharp` WebP compression with a 30 MB raw limit).

### 3. `nodemon` Not Reloading `.env` Edits
- **Struggle:** After updating R2 or Paystack credentials in `server/.env`, the running dev server kept stale credentials in memory and returned `Unauthorized`.
- **Resolution:** Added `server/nodemon.json` watching both `src/` and `.env`.

### 4. MongoDB `_id` vs Frontend `id` Cart Collision
- **Struggle:** `cartStore.js` compared `item.id`, which was `undefined` on MongoDB documents (`_id`), causing different menu items to overwrite each other in the cart and disappear on refresh.
- **Resolution:** Normalized all cart items to `item._id || item.id` and wrapped `cartStore` in Zustand `persist`.

### 5. Staying On-Site for Paystack Payments
- **Struggle:** Redirecting users to `checkout.paystack.com` broke the seamless on-site feel.
- **Resolution:** Integrated `@paystack/inline-js` using `new PaystackPop().resumeTransaction(access_code, ...)` so customers pay in an inline modal directly on `/checkout` and immediately verify against `GET /api/orders/verify/:reference`.

### 6. React Router Scroll Retention & Admin Request Hanging
- **Struggle:** Navigating to new pages opened scrolled near the bottom, and Axios requests without timeouts could leave admin screens spinning if the backend restarted mid-request.
- **Resolution:** Added `<ScrollToTop />` in `App.jsx`, configured a `12s` timeout + safe `JSON.parse` interceptor in `client/src/api/axios.js`, and increased development rate limits.

### 7. Editor Linting & Image Hotlinking
- **Struggle:** Some external image hosts blocked hotlinking (`403`), VS Code HTML validators flagged Tailwind arbitrary bracket values, and ESLint flagged `framer-motion` JSX tags.
- **Resolution:** Hosted real dish photos on Cloudflare R2 (with safe fallbacks), used standard Tailwind utilities or inline `style={{}}` where needed, and kept `/* eslint-disable no-unused-vars */` where required.
