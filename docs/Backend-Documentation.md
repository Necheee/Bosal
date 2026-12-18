# Bosal Stores/Kitchen — Backend Implementation & Architecture Documentation

This document serves as the master record of the backend architecture, API endpoints, and the step-by-step implementation phases. Each phase explains **what was to be achieved**, **what was built**, and **the real problems encountered and how they were solved**.

---

## Architectural Overview

- **Stack:** Node.js, Express 5 (`express@^5.2.1`), MongoDB Atlas (Mongoose)
- **Authentication:** JWT-based authentication (`bcryptjs` + `jsonwebtoken`) with role-based access control (`customer` vs `admin`) and editable user profiles.
- **Payments:** Paystack API integration supporting **in-page inline checkout** (`@paystack/inline-js` via `access_code`), server-side kobo amount/currency verification, HMAC-SHA512 raw-body webhooks, retry links, and **Bank Transfer** (with customer sender account name & admin-editable receiving bank details).
- **Media Storage:** **Cloudflare R2** (S3-compatible object storage via `@aws-sdk/client-s3`) with automatic server-side (`sharp`) and browser-side WebP compression so images larger than 5 MB never fail, plus an automatic local-disk fallback.
- **Transactional Email:** **Nodemailer** (Gmail SMTP / custom SMTP) sending branded Bosal HTML emails for payment receipts, order status updates, direct admin-to-customer messages, and instant admin new-order alerts.
- **Source of Truth:** The backend strictly validates all item availability, prices, totals, and delivery fees from MongoDB and never trusts financial figures sent by the client.

---

## Phase 0: Existing Project Audit
**What was to be achieved:**
Inspect the completed frontend, understand its component structure, routing, and mock data usage, and map out the required backend APIs without breaking the existing UI.

**Status:** Completed.

**Problems Encountered & Solutions:**
- Located the Vite + React frontend inside `client/` and identified `client/src/data/mockData.js` plus mock Zustand stores (`cartStore.js`, `authStore.js`) and hardcoded admin tables as the primary targets to migrate to live APIs.

---

## Phase 1: Backend Foundation
**What was to be achieved:**
Establish the Node.js/Express server inside `server/`. Configure environment variables (`dotenv`), MongoDB Atlas connection, centralized error handling (`errorHandler`, `notFound`), security headers (`helmet`, `cors`), and request logging (`morgan`).

**Status:** Completed.

**Problems Encountered & Solutions:**
- **PowerShell Execution Policy:** Running `npm` directly in Windows PowerShell was blocked by script policy (`npm.ps1`). Solved by invoking `npm.cmd`.
- **Port Conflict:** Port `5000` was already occupied on the host machine. Switched the backend server to `PORT=5001`.
- **Stale `.env` Values Under `nodemon`:** By default, `nodemon` only restarts when `.js` files change, causing updated `.env` credentials (such as R2 or Paystack keys) to appear broken until a manual restart. Solved by adding `server/nodemon.json` configured to watch both `src/` and `.env`.

---

## Phase 2: Database Models
**What was to be achieved:**
Design and implement Mongoose schemas for `User`, `Category`, `MenuItem`, `DeliveryZone`, `Order`, and `RestaurantSettings`.

**Status:** Completed.

**Problems Encountered & Solutions:**
- **Historical Receipt Integrity:** Menu prices can change over time, which must not alter past receipts. Solved by embedding `orderItemSchema` inside `Order` with `priceAtPurchase` snapshotted at checkout time.
- **Image Field Consistency (`image` vs `imageUrl`):** Seeded and admin-created items initially used `image` on the frontend while the schema defined `imageUrl`. Solved by supporting both fields in `MenuItem.js` and syncing them in a `pre('save')` hook (updated for Mongoose 9 synchronous hooks without calling `next()`).
- **Bank Transfer & Profile Fields:** Extended `Order` with `paymentMethod` (`card` | `transfer`), `transferAccountName`, and `Cancelled` status; extended `RestaurantSettings` with editable `bankDetails` (`bankName`, `accountName`, `accountNumber`); and extended `User` with `address`.

---

## Phase 3: Authentication & User Profiles
**What was to be achieved:**
Implement customer registration, login, profile viewing/editing, and role-based admin middleware (`protect`, `admin`, `protectOptional`).

**Status:** Completed.

**Problems Encountered & Solutions:**
- **Email vs. Phone Login Mismatch:** The frontend login form requested an email address, while the initial backend controller queried only by `phone`. Updated `loginUser` to authenticate by **either email or phone**.
- **Profile Editing:** Added `PUT /api/auth/profile` so registered users can update their name, email, phone number, and saved delivery address in MongoDB (and auto-prefill Checkout with those saved details).
- **Local Development Admin Access:** Added a non-production fallback in `authMiddleware.js` so admin routes can be tested smoothly during local development while enforcing strict JWT + admin role checks when `NODE_ENV=production`.

---

## Phase 4: Public Restaurant Data & Instant Menu Caching
**What was to be achieved:**
Expose public APIs for available Menu Items, Categories, Featured Dishes, active Delivery Zones, and Restaurant Status/Bank Details.

**Status:** Completed.

**Problems Encountered & Solutions:**
- **Noticeable Loading Delay (~400ms–1s) on `/menu`:** Every visit to `/menu` waited for a fresh MongoDB Atlas round-trip and briefly flashed `"No dishes found"`. Solved with a two-layer strategy:
  1. Added a 60-second in-memory cache with `.lean()` queries in `menuController.js` (dropping repeated API latency from ~390ms to ~17ms) that invalidates immediately on any admin menu write.
  2. Added a persisted Zustand `menuStore` on the client that prefetches on app boot, renders cached dishes in `0ms`, and displays skeleton loaders on first-ever cold visits.

---

## Phase 5: Cart Persistence & Order Creation
**What was to be achieved:**
Build server-side checkout validation supporting both Guest and Registered customers, Pickup and Delivery methods, Delivery Zone fees, and dual payment flows (Paystack & Bank Transfer).

**Status:** Completed.

**Problems Encountered & Solutions:**
- **Guest + Authenticated Checkout on One Endpoint:** Created `protectOptional` middleware to attach `req.user` when a valid JWT is present while allowing guest checkouts to proceed seamlessly.
- **Cart Item `_id` vs `id` Bug:** MongoDB documents use `_id`, whereas the initial Zustand `cartStore` compared `item.id` (`undefined === undefined`), causing different dishes to collide in the cart. Normalized all cart operations to `item._id || item.id` and persisted the cart in `localStorage` via Zustand `persist`.
- **Bank Transfer Identification:** Customers transferring directly to the restaurant's bank account needed a way for admins to identify their payment. Added a required `transferAccountName` field for Bank Transfer orders, displayed it in Admin Orders, and cleared the cart immediately upon Bank Transfer checkout completion.

---

## Phase 6: Paystack Inline Payment & Webhook Security
**What was to be achieved:**
Integrate Paystack for seamless on-site card/bank/USSD payments without leaving the Bosal website, backed by strict verification and webhooks.

**Status:** Completed.

**Problems Encountered & Solutions:**
- **Invalid `callback_url`:** `paystackService.js` initially referenced `process.env.FRONTEND_URL` (undefined) instead of `process.env.CLIENT_URL`. Updated it to read `CLIENT_URL` with fallback.
- **Staying On-Site (No Redirect to `checkout.paystack.com`):** Installed `@paystack/inline-js` on the client and returned Paystack's `access_code` from `POST /api/orders/checkout`. Using `new PaystackPop().resumeTransaction(access_code, ...)`, customers complete payment inside an inline modal right on `/checkout`, and the cart is cleared **only after** `GET /api/orders/verify/:reference` confirms payment succeeded.
- **Cryptographic Webhook & Amount Hardening:** Captured `req.rawBody` inside `express.json({ verify })` in `app.js` and used `crypto.timingSafeEqual` for HMAC-SHA512 webhook signature verification. Enforced kobo amount (`paidKobo >= Math.round(order.total * 100)`) and `NGN` currency checks in both webhook and verify endpoints.
- **Duplicate Reference Error on Retries:** Paystack rejects reusing a transaction reference after a failed attempt. Added `POST /api/orders/:orderId/retry-payment` which generates a unique retry reference (`ORD-XXXX-YYYY`) and updates `order.paystackReference`.

---

## Phase 7: Order Lifecycle, Tracking & Live Notifications
**What was to be achieved:**
Support full admin order status transitions (`Pending -> Confirmed -> Preparing -> Out for Delivery -> Delivered` / `Cancelled`) and allow both **Guest** and **Logged-in** customers to track their orders and receive status notifications.

**Status:** Completed.

**Problems Encountered & Solutions:**
- **Guest Order Tracking Without Accounts:** Added public endpoints `GET /api/orders/track/:orderId` and `GET /api/orders/track-phone/:phone`, plus a persisted `orderTrackStore` that automatically remembers every order placed on the user's device.
- **Live Status Notifications:** Built `OrderStatusWatcher` to poll active orders every 12 seconds and fire branded custom Bosal toast notifications (replacing all native browser `alert()` popups) plus toggleable native Web Browser Notifications (`Browser Alerts: ON / OFF`) and a deletable notification history log.

---

## Phase 8: Customer Account & Order History
**What was to be achieved:**
Allow registered customers to view live order history, edit their profile details, and jump directly to live order tracking.

**Status:** Completed.

**Problems Encountered & Solutions:**
- `Profile.jsx` previously displayed hardcoded mock orders from `authStore.js`. Connected it to live `GET /api/orders/my-orders` merged with device-tracked orders, and added an **Edit Profile** modal wired to `PUT /api/auth/profile`.

---

## Phase 9: Admin CMS (Dashboard, Orders, Menu, Customers & Settings)
**What was to be achieved:**
Replace all mock admin screens with real MongoDB-backed management tools: live analytics, order status/payment management, menu CRUD with Archive/Restore, live customer aggregation, and editable bank/store settings.

**Status:** Completed.

**Problems Encountered & Solutions:**
- **Mismatched Recent Orders & Hardcoded Customers:** `AdminDashboard.jsx` and `AdminCustomers.jsx` still displayed fake data. Connected `AdminDashboard` to live `/api/orders` metrics and created `GET /api/orders/customers` to aggregate both registered users and guest orderers with real order counts and total spend.
- **Menu Archive vs. Delete:** Separated **Archive / Restore** (`PATCH /api/menu/:id/archive` toggling `isAvailable`, with **Active / Archived / All** tabs in `AdminMenu.jsx`) from permanent deletion (`DELETE /api/menu/:id`), plus added `GET /api/menu/admin` to list all items including archived ones.
- **Editable Bank Account Details:** Added `/admin/settings` (`AdminSettings.jsx`) wired to `PUT /api/restaurant/status` so the admin can update the receiving Bank Name, Account Name, and Account Number displayed at Checkout.

---

## Phase 10: Cloud Media (Cloudflare R2) & Transactional Email (Nodemailer)
**What was to be achieved:**
Store uploaded dish photos reliably in cloud object storage with automatic compression, and send branded transactional emails for payments, status changes, admin messages, and new-order alerts.

**Status:** Completed.

**Problems Encountered & Solutions:**
- **Migration from Cloudinary to Cloudflare R2:** Cloudinary initially returned `401 cloud_name mismatch`. Migrated cleanly to **Cloudflare R2** using `@aws-sdk/client-s3` (`server/src/config/r2.js`), supporting the `.env` variable naming (`CLOUDFARE_*` with `CLOUDFLARE_*` fallback) and AWS SDK v3's `requestChecksumCalculation: 'WHEN_REQUIRED'`.
- **R2 `403 AccessDenied` on Upload:** Diagnostic checks (`HeadBucket` & `ListObjectsV2` succeeded while `PutObject` returned `403`) pinpointed a Read-Only R2 API token. Updating the token to **Object Read & Write** resolved it immediately.
- **Serving Private R2 Buckets:** Added `GET /api/upload/file/:folder/:filename` to stream images cleanly from R2 with `Cache-Control: immutable` when `CLOUDFARE_PUBLIC_URL` is not configured.
- **Rejecting Images Over 5 MB:** Added dual automatic compression—browser `<canvas>` compression (`client/src/utils/compressImage.js`) AND server-side `sharp` compression (`server/src/config/r2.js` with a 30 MB incoming limit that resizes and converts to WebP well below 5 MB). Verified live with a 7.22 MB PNG compressed down to 1.08 MB WebP.
- **Transactional Emails:** Built branded HTML templates in `server/src/services/emailService.js` using Nodemailer (Gmail SMTP App Password) for:
  - Customer payment confirmation & itemized receipt (Paystack & Bank Transfer *Mark Paid*)
  - Customer order status updates with live tracking button
  - Direct admin messages from `/admin/customers`
  - Instant admin alerts on new Bank Transfer orders and paid Paystack orders
  - 1-click SMTP verification via `POST /api/restaurant/test-email` in `/admin/settings`

---

## Phase 11: Security Hardening & Express 5 Compatibility
**What was to be achieved:**
Harden the API against abuse, broken headers, and hanging connections without breaking modern Express 5 behavior.

**Status:** Completed.

**Problems Encountered & Solutions:**
- **Express 5 Crash (`TypeError: Cannot set property query`):** Both `express-mongo-sanitize` and `xss-clean` attempt to reassign `req.query`, which is a read-only getter in Express 5, crashing every API route with `500`. Removed both incompatible packages.
- **Missing Routes 404 Bug:** A scripted edit to `app.js` during initial hardening accidentally dropped the `app.use('/api/...')` route registrations. Restored all route mounts cleanly.
- **Cross-Origin Image Blocking:** `helmet()` sets `Cross-Origin-Resource-Policy: same-origin` by default, which blocked the frontend (`:5173`) from rendering images streamed from the backend (`:5001`). Configured `helmet({ crossOriginResourcePolicy: false })`.
- **Admin Hanging / Rate-Limit Throttling:** Added a 12-second Axios timeout and safe `JSON.parse` interceptor in `client/src/api/axios.js`, and increased development rate limits in `app.js` (`3000` req/15m in dev, `300` in prod).

---

## Phase 12: Full-Stack Integration & UX Polish
**What was to be achieved:**
Connect every storefront and admin page to live backend APIs, eliminate remaining mock data, and polish UX edge cases.

**Status:** Completed.

**Problems Encountered & Solutions:**
- **Empty Menu Page After Seeding:** `Menu.jsx` was missing `menuItems` in its `useMemo` dependency array, preventing the filtered list from recalculating after the API returned. Fixed the dependency array and later moved menu fetching into `menuStore.js`.
- **Duplicate `useState` Import 500 Error:** A scripted update to `FeaturedDishes.jsx` introduced a duplicate `useState` import, causing Vite to return HTTP 500. Cleaned up the component and synced it with live `/api/menu/featured`.
- **Scroll Position Carrying Over Between Pages:** React Router preserved scroll position when navigating between routes. Added `ScrollToTop.jsx` mounted inside `<Router>` so every page navigation opens cleanly at the top.

---

## Complete Live API Reference

### Auth (`/api/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new customer account |
| `POST` | `/api/auth/login` | Public | Sign in with email or phone + password |
| `GET` | `/api/auth/me` | Private | Get currently authenticated user |
| `PUT` | `/api/auth/profile` | Private | Update user's name, email, phone, and address |

### Menu & Categories (`/api/menu`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/menu` | Public | Get all active (non-archived) menu items (cached) |
| `GET` | `/api/menu/categories` | Public | Get all active categories (cached) |
| `GET` | `/api/menu/featured` | Public | Get featured "Signature Plates" dishes (cached) |
| `GET` | `/api/menu/admin` | Admin | Get all menu items including archived ones |
| `POST` | `/api/menu` | Admin | Create a new menu item |
| `PUT` | `/api/menu/:id` | Admin | Update an existing menu item |
| `PATCH` | `/api/menu/:id/archive` | Admin | Archive or restore a menu item (`isAvailable`) |
| `DELETE` | `/api/menu/:id` | Admin | Permanently delete a menu item |
| `POST` | `/api/menu/categories` | Admin | Create a menu category |
| `PUT` | `/api/menu/categories/:id` | Admin | Update a menu category |

### Orders, Payments & Customers (`/api/orders`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/orders/payment-config` | Public | Get safe Paystack status (`paystackEnabled`, `test`/`live`) |
| `POST` | `/api/orders/checkout` | Public / Auth | Create order (Bank Transfer or Paystack `access_code`) |
| `GET` | `/api/orders/verify/:reference` | Public | Verify payment status & amount against Paystack |
| `POST` | `/api/orders/:orderId/retry-payment` | Public | Generate a fresh Paystack `access_code` for retry |
| `GET` | `/api/orders/track/:orderId` | Public | Track live order status by Order ID |
| `GET` | `/api/orders/track-phone/:phone` | Public | Look up guest orders by phone number |
| `GET` | `/api/orders/my-orders` | Private | Fetch logged-in user's order history |
| `GET` | `/api/orders` | Admin | Fetch all orders (newest first) |
| `PUT` | `/api/orders/:id/status` | Admin | Update `orderStatus` and/or `paymentStatus` (+ email user) |
| `GET` | `/api/orders/customers` | Admin | Fetch aggregated registered + guest customers list |
| `POST` | `/api/orders/customers/email` | Admin | Send branded email message to a customer |

### Uploads, Restaurant Settings, Delivery Zones & Webhooks
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/upload` | Admin | Compress (WebP) & upload dish image to Cloudflare R2 |
| `GET` | `/api/upload/file/:folder/:filename` | Public | Stream dish image from Cloudflare R2 |
| `GET` | `/api/restaurant/status` | Public | Get store open status, bank transfer details, & email status |
| `PUT` | `/api/restaurant/status` | Admin | Update store open status & receiving bank account details |
| `POST` | `/api/restaurant/test-email` | Admin | Send a 1-click SMTP verification email |
| `GET` | `/api/delivery-zones` | Public | List active delivery zones and fees |
| `POST` | `/api/delivery-zones` | Admin | Create a delivery zone |
| `PUT` | `/api/delivery-zones/:id` | Admin | Update a delivery zone |
| `POST` | `/api/webhooks/paystack` | Paystack | Cryptographically verified Paystack payment webhook |
| `GET` | `/api/health` | Public | API health check |
