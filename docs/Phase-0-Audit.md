# Phase 0: Existing Project Audit

> **Note:** This document captures the initial Phase 0 audit conducted before building the backend, followed by a reconciliation summary of what was implemented.

---

## 1. Initial Frontend Structure
The frontend is a Vite + React + TailwindCSS application located at `client/`.
At audit time, it used:
- `react-router-dom` for routing
- `zustand` for state management (`authStore.js`, `cartStore.js`)
- `lucide-react` for icons
- `framer-motion` for animations

## 2. Initial Routes Audited
**Customer/Public Routes:**
- `/` - Home
- `/menu` - Menu browsing
- `/cart` - Shopping cart
- `/checkout` - Guest and registered customer checkout
- `/about`, `/gallery`, `/contact` - Informational pages
- `/login`, `/signup` - Authentication
- `/profile` - Customer profile and order history

**Admin Routes:**
- `/admin` - Dashboard
- `/admin/orders` - Order management
- `/admin/menu` - Menu and category management
- `/admin/customers` - Customer view

## 3. Initial Mock Data Identified
Before backend integration, the frontend relied on static mock data in `client/src/data/mockData.js` and hardcoded arrays inside admin pages:
- `featuredDishes`, `menuCategories`, `menuItems` (replaced by live MongoDB `/api/menu*`)
- Hardcoded Admin Dashboard stats & recent orders (replaced by live `/api/orders`)
- Hardcoded Admin Orders & Admin Customers (replaced by live `/api/orders` & `/api/orders/customers`)
- Hardcoded Bank Transfer details (replaced by editable `/api/restaurant/status`)
- `reviews` & `galleryImages` (retained as static editorial showcase content)

## 4. Planned vs. Implemented API Mapping (Post-Implementation Reconciliation)

| Domain | Planned Endpoint(s) | Implemented Live Endpoint(s) |
| :--- | :--- | :--- |
| **Authentication & Profile** | `/api/auth/register`, `/login`, `/me` | `POST /api/auth/register`, `POST /api/auth/login` (email or phone), `GET /api/auth/me`, `PUT /api/auth/profile` |
| **Menu & Categories** | `GET /api/menu` | `GET /api/menu`, `GET /api/menu/categories`, `GET /api/menu/featured` (cached), `GET /api/menu/admin`, `POST/PUT/DELETE /api/menu/:id`, `PATCH /api/menu/:id/archive`, `POST/PUT /api/menu/categories` |
| **Restaurant & Bank Settings** | `GET/PUT /api/restaurant/status` | `GET /api/restaurant/status`, `PUT /api/restaurant/status` (includes editable `bankDetails`), `POST /api/restaurant/test-email` |
| **Delivery Zones** | `GET/POST /api/delivery-zones` | `GET /api/delivery-zones`, `POST /api/delivery-zones`, `PUT /api/delivery-zones/:id` |
| **Checkout & Paystack** | `/api/orders/checkout`, `/api/payments/*` | `GET /api/orders/payment-config`, `POST /api/orders/checkout` (Paystack inline `access_code` + Bank Transfer), `GET /api/orders/verify/:reference`, `POST /api/orders/:orderId/retry-payment`, `POST /api/webhooks/paystack` |
| **Order Tracking & History** | `/api/users/orders` | `GET /api/orders/my-orders`, `GET /api/orders/track/:orderId`, `GET /api/orders/track-phone/:phone` |
| **Admin Orders & Customers** | `/api/admin/orders` | `GET /api/orders`, `PUT /api/orders/:id/status`, `GET /api/orders/customers`, `POST /api/orders/customers/email` |
| **Cloud Image Uploads** | *(Added in Phase 10)* | `POST /api/upload` (auto WebP compression via `sharp` → Cloudflare R2), `GET /api/upload/file/:folder/:filename` |

### Additional Routes Added After Phase 0
- **Customer:** `/payment-verification`, `/track-order`, `/track-order/:orderId`
- **Admin:** `/admin/settings`

For full details on each implementation phase and technical solutions, see [Backend-Documentation.md](./Backend-Documentation.md) and [PROGRESS.md](./PROGRESS.md).
