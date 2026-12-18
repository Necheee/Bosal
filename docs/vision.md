# Bosal Stores/Kitchen — Product Vision & Implementation Plan

## 1. Project Overview
Bosal Stores/Kitchen is a minimal, sophisticated, premium, and vibrant full-stack web application for a Nigerian restaurant located in Hilltop, Nsukka. Built mobile-first, it serves two primary purposes:
1. **Restaurant Presentation:** Showcasing the food, atmosphere, identity, and culinary experience.
2. **Online Ordering & Order Tracking:** Allowing guests and registered customers to discover, browse, filter, cart, pay seamlessly on-site (Paystack Inline or Bank Transfer), track order progress, and receive live status notifications.

## 2. Target Audience & Identity
- **Audience:** General audience (students, professionals, families, etc.).
- **Identity:** Minimal, Sophisticated, Premium, Vibrant, Food-focused, Contemporary, Nigerian.
- **Brand Name:** Bosal Stores/Kitchen
- **Colour System:** Deep Green (Primary `#bosal-deep-green`), Brighter Green (Accent `#bosal-bright-green`), Sandy Beige (Background `#bosal-beige`).
- **Typography:** Editorial Display Serif + Clean sans-serif UI.

## 3. Scope & Features

### In Scope (Customer)
- Landing/Home page with live Signature Plates synced to the Menu
- About, Gallery, and Contact pages
- Live Menu with instant caching, category filtering, search, and dish details modal
- Persistent Shopping Cart (`localStorage`) with Pickup & Delivery options
- Guest checkout (no mandatory account creation) and optional Registered Customer checkout
- On-site Payments: **Paystack Inline Popup** (Card, Bank, USSD) and **Bank Transfer** (with sender account name & admin-editable receiving bank details)
- Live **Order Tracking** (`/track-order`) for both Guest and Logged-in users (by Order ID, phone number, or auto-saved device orders)
- Custom Bosal toast notifications, toggleable Browser Push Alerts, notification delete controls, and branded transactional emails (payment receipts, status updates, admin messages)
- Customer Account: Registration, Email/Phone Login, Editable Profile (name, email, phone, saved delivery address), and Live Order History

### In Scope (Admin)
- Live Analytics Dashboard (`/admin`) with revenue, active orders, customers, average order value, recent orders, and popular items
- Live Orders Management (`/admin/orders`) with status progression, payment confirmation (*Mark Paid*), Bank Transfer sender account name display, and Order Details modal
- Menu Management (`/admin/menu`) with full CRUD, Archive/Restore controls, Active/Archived/All tabs, Signature Plate toggle, and automatic WebP image compression uploaded to Cloudflare R2
- Live Customers Directory (`/admin/customers`) aggregating registered & guest customers with direct branded email messaging
- Store & Payment Settings (`/admin/settings`) to edit Bank Transfer receiving details, toggle store availability, and run 1-click SMTP email tests

### Out of Scope (Do Not Implement)
- Table reservations
- Live GPS / map rider tracking
- Driver fleet management
- Multiple restaurant branches
- Complex distance-based pricing algorithms

## 4. Architecture & Stack
- **Frontend (`client/`):** React, Vite, Tailwind CSS v4, React Router, Framer Motion, Lucide React, Zustand (persisted stores for Cart, Auth, Menu Cache, Tracked Orders, and Toasts), Axios, `@paystack/inline-js`.
- **Backend (`server/`):** Node.js, Express 5, MongoDB Atlas (Mongoose), JWT + `bcryptjs`, Cloudflare R2 (`@aws-sdk/client-s3`), Multer + `sharp` (automatic WebP compression), Paystack API + HMAC-SHA512 Webhooks, Nodemailer (Gmail / SMTP).
- **Routing Structure:**
  - Customer: `/`, `/about`, `/menu`, `/cart`, `/checkout`, `/payment-verification`, `/track-order`, `/track-order/:orderId`, `/gallery`, `/contact`, `/login`, `/signup`, `/profile`
  - Admin: `/admin`, `/admin/orders`, `/admin/menu`, `/admin/customers`, `/admin/settings`
- **Data Strategy:** Fully backed by MongoDB Atlas for menu items, categories, delivery zones, orders, users, and restaurant settings, with dish imagery stored in Cloudflare R2 and cached on both server and client for instant loads.

## 5. Development Phases

- [x] **PHASE 1 — FOUNDATION:** Frontend structure, routing, Tailwind setup, global styling, colour system, typography, navigation, footer, and `ScrollToTop`.
- [x] **PHASE 2 — BRAND & HOMEPAGE:** Editorial hero, live featured dishes, intro, restaurant experience, reviews, gallery, CTA.
- [x] **PHASE 3 — MENU EXPERIENCE:** Menu page, filtering, search, food grid/cards, food details, instant caching & skeleton loaders.
- [x] **PHASE 4 — CART:** Add/remove items, quantity, subtotal, live delivery zone fee, persistent Zustand store.
- [x] **PHASE 5 — CHECKOUT & PAYMENTS:** Pickup/Delivery selection, guest & logged-in checkout, inline Paystack popup, Bank Transfer with sender account name, payment verification & webhooks.
- [x] **PHASE 6 — AUTHENTICATION & CUSTOMER ACCOUNT:** Login (email/phone), signup, editable profile, live order history, and `/track-order` with live notifications.
- [x] **PHASE 7 — ADMIN CMS:** Live dashboard, order management, menu CRUD + archive + R2 uploads, live customers + email messaging, and bank/store/email settings.
- [x] **PHASE 8 — POLISH & QUALITY:** Custom branded toast notifications, automatic image compression, Axios timeout & error resilience, responsive polish, and production build verification.

## 6. Development Rules
- **No unapproved changes:** Do not add out-of-scope features (table reservations, GPS driver tracking, multi-branch) without approval.
- **Decision making:** Favor clean, maintainable architecture; never expose secrets in client code or commit `.env` files.
- **Documentation:** Keep `docs/vision.md`, `docs/Backend-Documentation.md`, and `docs/PROGRESS.md` synchronized with implemented features.
