# Bosal Stores/Kitchen

A minimal, sophisticated, premium, and vibrant full-stack web application for a Nigerian restaurant located in Hilltop, Nsukka. Built mobile-first, it combines an editorial culinary showcase with complete online ordering, inline Paystack payments, Bank Transfer checkout, live order tracking, Cloudflare R2 media uploads, automated email notifications, and a live Admin CMS.

---

## Tech Stack

### Frontend (`client/`)
- **Framework & Build:** React + Vite
- **Styling & Animation:** Tailwind CSS v4, Framer Motion, Lucide React
- **Routing:** React Router (`ScrollToTop` enabled across all routes)
- **State & Caching:** Zustand (`persist` for Cart, Auth, Menu Cache, and Tracked Orders)
- **Payments & HTTP:** `@paystack/inline-js` (on-site payment popup), Axios

### Backend (`server/`)
- **Runtime & Framework:** Node.js, Express 5
- **Database:** MongoDB Atlas (Mongoose)
- **Auth & Security:** JWT, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`
- **Cloud Media & Compression:** Cloudflare R2 (`@aws-sdk/client-s3`), Multer, `sharp` (automatic WebP compression)
- **Payments & Email:** Paystack REST API + HMAC-SHA512 Webhooks, Nodemailer (Gmail / SMTP)

---

## Getting Started

### Prerequisites
- Node.js (v18 or higher)
- MongoDB Atlas URI
- Cloudflare R2 bucket & API token (Object Read & Write)
- Paystack Test/Live Secret Key (`sk_test_...` / `sk_live_...`)
- Gmail App Password or SMTP credentials (for transactional emails)

### 1. Backend Setup (`server/`)
```powershell
cd server
npm install
```
Copy `server/.env.example` to `server/.env` and fill in your credentials (`PORT`, `MONGODB_URI`, `CLIENT_URL`, `JWT_SECRET`, `CLOUDFARE_*`, `PAYSTACK_SECRET_KEY`, `EMAIL_*`, `ADMIN_EMAIL`).

Seed initial categories and dishes (optional):
```powershell
node seedData.js
```

Start the backend server (runs on `http://localhost:5001`, auto-reloads on `.js` and `.env` changes):
```powershell
npm run dev
```

### 2. Frontend Setup (`client/`)
Open a second terminal:
```powershell
cd client
npm install
npm run dev
```
Open your browser at `http://localhost:5173`.

---

## Key Application Routes

- **Storefront:** `/`, `/menu`, `/cart`, `/checkout`, `/track-order`, `/profile`, `/login`, `/signup`, `/about`, `/gallery`, `/contact`
- **Admin Panel:** `/admin` (Dashboard), `/admin/orders`, `/admin/menu`, `/admin/customers`, `/admin/settings`

---

## Project Documentation

- [docs/vision.md](./docs/vision.md) — Product vision, brand identity, scope, and full-stack architecture.
- [docs/Backend-Documentation.md](./docs/Backend-Documentation.md) — Phase-by-phase backend implementation log, problems encountered & solutions, and complete API reference.
- [docs/PROGRESS.md](./docs/PROGRESS.md) — Full-stack development milestones and technical troubleshooting journal.
- [docs/Phase-0-Audit.md](./docs/Phase-0-Audit.md) — Initial frontend audit and post-implementation reconciliation.

---

## Contribution Guidelines
- Never commit `.env` files or API secrets.
- Keep Git history clean by committing changes incrementally according to functionality with clear, plain-English commit messages.
