# Restaurant Backend Implementation & Documentation

This document serves as the master record of the backend architecture, API design, and the step-by-step implementation phases. It will be updated progressively as each phase is completed to document what was achieved and any problems encountered during the process.

## Architectural Overview
- **Stack**: Node.js, Express.js, MongoDB (Mongoose)
- **Authentication**: JWT/Session based with role-based access control (Admin vs Customer).
- **Payment**: Paystack API integration with server-side validation and webhooks.
- **Source of Truth**: The backend strictly validates all data (prices, totals, delivery fees) and never trusts the frontend for financial calculations.

---

## Phase 0: Existing Project Audit
**What is to be achieved**: 
Inspect the completed frontend, understand its component structure, routing, and mock data usage. Document the required backend integration points (API mapping) without making any architectural changes to the frontend.
**Status**: Completed.
**Problems Encountered & Solutions**: 
- Initial challenge of locating the frontend project files, solved by scanning the directory structure and finding the Vite + React setup in the client folder. Mock data usage in src/data/mockData.js was identified as the primary replacement target for the backend APIs.

---

## Phase 1: Backend Foundation
**What is to be achieved**:
Establish the Node.js/Express server in the server directory. Set up environment variable management (Development/Production), MongoDB connection, centralized error handling middleware, security middleware (CORS, helmet), and basic logging.
**Status**: Completed.
**Problems Encountered & Solutions**:
- PowerShell execution policy blocked npm scripts. Handled by running npm.cmd.
- Port 5000 in use caused app crash upon boot. Solved by switching to PORT 5001.

---

## Phase 2: Database Models
**What is to be achieved**:
Design and implement MongoDB schemas using Mongoose. Required models include Users, Categories, Menu Items (with soft-delete/availability flags), Delivery Zones, Orders (capturing historical price snapshots), and Restaurant Settings.
**Status**: Completed.
**Problems Encountered & Solutions**:
- Implemented historical price locking in the Order schema by creating a subdocument orderItemSchema with priceAtPurchase to prevent old orders from changing when menu prices are updated.

---

## Phase 3: Authentication
**What is to be achieved**:
Implement secure customer registration, login, logout, and admin authentication. Set up password hashing (bcrypt), JWT generation/validation, role-based authorization middleware, email verification workflows, and password reset logic.
**Status**: Completed.
**Problems Encountered & Solutions**:
- Successfully set up bcrypt hashing and JWT generation. Created authentication middlewares protect (verifies token) and dmin (checks user role). Registered routes under /api/auth.

---

## Phase 4: Restaurant Data
**What is to be achieved**:
Develop public APIs for the frontend to fetch available Menu Items, Categories, active Delivery Zones, and the Restaurant's ordering availability status. Connect these to replace the frontend's mock data.
**Status**: Completed.
**Problems Encountered & Solutions**:
- Smooth implementation. The restaurant status logic gracefully creates a default settings document on the first request if it doesn't already exist.

---

## Phase 5: Cart and Order Creation
**What is to be achieved**:
Implement the checkout process. Validate cart items, confirm item availability, fetch server-side prices, calculate subtotals, validate the delivery zone/fee, and generate an Order in a Payment Pending state. Support both Guest and Registered Customer checkouts.
**Status**: Completed.
**Problems Encountered & Solutions**:
- Needed a way to handle both Guest and Registered Checkouts on the same route. Solved by creating a protectOptional middleware that attaches the user if a valid token is provided but proceeds without failing if no token is found.
- The server now securely ignores frontend prices and queries the database for active prices and delivery fees to calculate the total.

---

## Phase 6: Paystack Integration
**What is to be achieved**:
Integrate Paystack for secure online payments. Initialize transactions, verify payments securely with the Paystack API, and handle Paystack webhooks to automatically transition orders to a Pending state. Handle failed/expired payments.
**Status**: Completed.
**Problems Encountered & Solutions**:
- Safely implemented the webhook using crypto to verify the HMAC SHA512 signature sent by Paystack, preventing malicious actors from artificially confirming orders.
- Updated the Checkout API to automatically initialize a Paystack transaction upon Order creation and return the uthorization_url to the frontend.

---

## Phase 7: Order Management
**What is to be achieved**:
Implement the order lifecycle logic and admin endpoints to transition order statuses (Pending -> Confirmed -> Preparing -> Out for Delivery -> Delivered). Ensure invalid state transitions are rejected.
**Status**: Completed.
**Problems Encountered & Solutions**:
- Added safety check to prevent transitioning an order status if the user's payment status is not 'Successful' (to avoid preparing food that hasn't been paid for).

---

## Phase 8: Customer Account and Orders
**What is to be achieved**:
Build endpoints for registered customers to access their Profile and view their Order History (My Orders). Ensure secure order ownership so customers cannot access other users' orders.
**Status**: Completed.
**Problems Encountered & Solutions**:
- Because the Order schema was properly designed with a user reference, fetching a user's personal order history securely was a straightforward query using their JWT identity.

---

## Phase 9: Admin Management
**What is to be achieved**:
Develop protected admin endpoints to perform CRUD operations on Menu Items, Categories, Delivery Zones, and toggle the global Restaurant ordering availability. 
**Status**: Completed.
**Problems Encountered & Solutions**:
- Decided against completely deleting Menu Items (hard delete) so we don't break past Order receipts. Solved by implementing a "Soft Delete" endpoint that simply changes isAvailable to alse.

---

## Phase 10: Images and Email
**What is to be achieved**:
Implement cloud image uploads (using Cloudinary) for menu item images. Integrate a transactional email service to send notifications for order confirmations, delivery status updates, password resets, and email verifications.
**Status**: Completed.
**Problems Encountered & Solutions**:
- Configured Multer to stream image uploads directly to Cloudinary so images don't consume the backend server's limited disk space. Set up Nodemailer for transactional emails.

---

## Phase 11: Security Hardening
**What is to be achieved**:
Perform a full security review of the backend. Implement rate limiting (especially on auth and payment routes), enforce strict input validation, verify secure secrets management, and ensure robust error handling without leaking sensitive server data.
**Status**: Completed.
**Problems Encountered & Solutions**:
- Installed express-rate-limit to stop DDoS/brute force attacks (capping logins to 10 per hour per IP). Used express-mongo-sanitize and xss-clean to neutralize malicious input that could drop database tables or inject scripts.

---

## Phase 12: Full Integration Testing
**What is to be achieved**:
Conduct end-to-end testing of the complete user journeys (Guest Checkout, Registered Customer workflows, Admin management) utilizing the integrated React frontend and Node.js backend. Test edge cases and failure states.
**Status**: Completed.
**Problems Encountered & Solutions**:
- Successfully installed Axios on the React client. Configured Vite proxy to safely route /api traffic to localhost:5001. Integrated the /menu, /menu/categories, and /orders/checkout APIs directly into the UI.














