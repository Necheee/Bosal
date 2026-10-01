# Phase 0: Existing Project Audit

## 1. Frontend Structure
The frontend is a Vite + React + TailwindCSS application located at `client/`.
It uses:
- `react-router-dom` for routing
- `zustand` for state management (`authStore.js`, `cartStore.js`)
- `react-hook-form` for form handling
- `lucide-react` for icons

## 2. Current Routes
**Customer/Public Routes:**
- `/` - Home
- `/menu` - Menu browsing
- `/cart` - Shopping cart
- `/checkout` - Guest and registered customer checkout
- `/about`, `/gallery`, `/contact` - Informational pages
- `/login`, `/signup` - Authentication
- `/profile` - Customer profile and order history

**Admin Routes (Protected):**
- `/admin` - Dashboard
- `/admin/orders` - Order management
- `/admin/menu` - Menu and category management
- `/admin/customers` - Customer view

## 3. Mock Data Identification
Currently, the frontend uses static data from `client/src/data/mockData.js`:
- `featuredDishes`
- `reviews`
- `galleryImages`
- `menuCategories`
- `menuItems`

## 4. Required Backend Integration Points (API Map)

### Authentication (`/api/auth`)
- `POST /api/auth/register` - Create customer account
- `POST /api/auth/login` - Authenticate customer/admin
- `POST /api/auth/logout` - Clear session/token
- `GET /api/auth/me` - Get current user profile
- `POST /api/auth/verify-email` - Email verification
- `POST /api/auth/reset-password` - Password reset flow

### Menu & Restaurant (`/api/menu`, `/api/restaurant`)
- `GET /api/menu` - Fetch available menu items and categories
- `GET /api/delivery-zones` - Fetch active delivery zones and fees
- `GET /api/restaurant/status` - Check if restaurant is open and accepting orders

### Cart & Checkout (`/api/orders`, `/api/payments`)
- `POST /api/orders/checkout` - Validate cart items, calculate totals server-side, and create a `Pending Payment` order.
- `POST /api/payments/initialize` - Initialize Paystack transaction for the order.
- `POST /api/payments/verify` - Verify Paystack payment and transition order to `Pending`.

### Customer Profile (`/api/users`)
- `GET /api/users/orders` - Fetch customer's order history.

### Admin Operations (`/api/admin`)
- `GET /api/admin/orders` - View all orders
- `PUT /api/admin/orders/:id/status` - Update order status (Confirmed, Preparing, Out for Delivery, Delivered)
- `POST /api/admin/menu` - Create menu item (with image upload)
- `PUT /api/admin/menu/:id` - Edit menu item, change price, toggle availability
- `DELETE /api/admin/menu/:id` - Soft delete/remove menu item
- `POST /api/admin/categories` - Manage categories
- `POST /api/admin/delivery-zones` - Manage delivery zones and fees
- `PUT /api/admin/restaurant/status` - Toggle ordering availability

## 5. Next Steps: Phase 1
We will begin setting up the backend foundation in the `server/` folder:
- Initialize Node.js/Express
- Setup MongoDB connection
- Create centralized error handling and security middleware
- Setup environment configurations (development/production)
