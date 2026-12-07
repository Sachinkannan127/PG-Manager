# PG / Hostel Management Application

A production-ready, full-stack PG (Paying Guest) and Hostel Management web application built with **React (Vite)**, **FastAPI**, **Beanie ODM & Motor (MongoDB 7 replica set)**, and **Razorpay**.

---

## 🚀 Key Features

### 🏢 1. Property, Room & Bed Management
- **Hierarchical Allocation:** Properties ➔ Rooms ➔ Beds.
- **Visual Bed Grid:** Color-coded status badges for **Vacant** (green), **Occupied** (indigo), and **Maintenance** (amber).
- **Bed Isolation:** Partial unique index on active beds in MongoDB guarantees a bed can never have two concurrent active tenancies.

### 👥 2. Roles & Permissions
- **Owner:** Full control over their own properties only. Complete ownership checks on every database query (denormalized `owner_id`).
- **Tenant:** View current dues, pay online via Razorpay, view invoice history, download PDF receipts, report maintenance issues, and view community notices.
- **Staff (Caretaker):** Dedicated desk displaying only complaints assigned to them, with status updating and activity commenting.

### 💰 3. Financials & Billing Automation
- **Money in Paise:** All currency stored as **integers in paise** (never floats) to eliminate floating-point arithmetic errors. Displayed formatted in Indian Rupees (₹).
- **Prorated First Month:** Automatic mid-month move-in proration calculated to the exact day.
- **Atomic Multi-Document Onboarding:** Property check, room check, vacant bed check, user creation, tenancy creation, and initial prorated invoice generation execute in a single **MongoDB transaction**.
- **Move-Out Settlement Workflow:** Automatically computes unpaid rent, deducts damage charges from deposit, generates final prorated invoice, marks tenancy ended, and vacates the bed.
- **Pure Function Late Fees:**
  $$\text{days\_late} = \max(0, \text{today} - (\text{due\_date} + \text{grace\_days}))$$
  $$\text{fee} = \min(\text{days\_late} \times \text{per\_day\_paise}, \text{late\_fee\_cap})$$
  Recomputed idempotently from dates every run—never incremented, preventing double-charging.
- **Scheduled Billing Job:** APScheduler cron running at **00:10 Asia/Kolkata** to generate current month's invoices via idempotent upsert `(tenancy_id, period_month)` and recalculate late fees.
- **PDF Rent Receipts:** Server-side generated downloadable PDF receipts using **ReportLab Platypus**.

### 💳 4. Razorpay Payments & Webhooks
- **Secure Order Generation:** Server-side order creation via official Razorpay SDK in background thread pool.
- **Signature Verification:** HMAC-SHA256 signature verification.
- **Webhook Source of Truth:** Direct `POST /api/payments/webhook` handling `payment.captured` and `payment.failed`.
- **Idempotency Guarantee:** Atomic `find_one_and_update({status: "created"})` transaction ensures duplicate webhooks or concurrent verification never double-credit an invoice.

### 🛠️ 5. Complaints & Notices
- **Lifecycle:** `open` ➔ `assigned` ➔ `in_progress` ➔ `resolved` ➔ `closed`.
- **Kanban Board & Table:** Drag/column view with priority and status tags.
- **Audit Trail:** Every status change and comment is appended into an embedded comments array with timestamps.
- **48-Hour Reopen Window:** Tenants can reopen resolved complaints within 48 hours of resolution.
- **Photo Uploads:** Secure upload handling for up to 3 photos (max 5 MB each, MIME validated, random UUID filenames).
- **Community Notices:** Broadcast notices to all properties or target a single specific property.

---

## 🔑 Demo Logins

After seeding the database, log in with any of these pre-configured accounts:

| Role | Email | Password | Details |
| :--- | :--- | :--- | :--- |
| **Owner** | `owner@pgmanager.com` | `Password@123` | Full dashboard, 2 properties, 11 rooms, 26 beds |
| **Tenant** | `tenant@pgmanager.com` | `Password@123` | Resident (Amit Patel) in Room 101, Bed A |
| **Caretaker** | `caretaker@pgmanager.com` | `Password@123` | Staff member (Ramesh) with assigned repairs |

> **Note:** The login screen also includes convenient **one-click demo login buttons** to populate credentials instantly.

---

## 🛠️ Tech Stack

### Frontend
- **Framework:** React 19 (Vite)
- **Routing:** React Router v7
- **Data Fetching:** TanStack React Query v5
- **Forms & Validation:** React Hook Form + Zod
- **Styling:** Tailwind CSS v4
- **Charts:** Recharts
- **Icons:** Lucide React
- **HTTP Client:** Axios with token interceptor and 401 automatic redirect

### Backend
- **Framework:** Python 3.11+ / FastAPI
- **Server:** Uvicorn (ASGI)
- **Database Driver:** Motor (AsyncIO MongoDB driver)
- **ODM:** Beanie ODM (Pydantic v2 document models)
- **Authentication:** JWT (`python-jose`) + `bcrypt`
- **Scheduler:** APScheduler (Asia/Kolkata timezone cron)
- **PDF Generation:** ReportLab
- **Rate Limiting:** SlowAPI
- **Payment Gateway:** Razorpay Python SDK

### Database & Testing
- **Database:** MongoDB 7 single-node replica set (`rs0`) for multi-document transaction support
- **Testing:** Pytest, pytest-asyncio, HTTPX `AsyncClient`, `mongomock-motor`

---

## 📋 Project Structure

```
pg-manager/
├── docker-compose.yml       # Single-node MongoDB 7 replica set with auto-init
├── .env.example             # Environment configuration template
├── README.md                # Documentation & setup guide
├── server/
│   ├── app/
│   │   ├── main.py          # FastAPI app factory, lifespan, CORS, rate limiting
│   │   ├── seed.py          # Seed script creating owner, properties, rooms, tenants, complaints
│   │   ├── core/
│   │   │   ├── config.py    # Pydantic BaseSettings loading from environment
│   │   │   ├── database.py  # Motor client & Beanie initialization
│   │   │   ├── security.py  # Bcrypt hashing & JWT token handling
│   │   │   ├── deps.py      # get_current_user & require_role dependencies
│   │   │   └── errors.py    # Custom exceptions & consistent JSON error handler
│   │   ├── models/          # Beanie Document models with indexes
│   │   │   ├── user.py, property.py, room.py, bed.py, tenancy.py,
│   │   │   ├── invoice.py, payment.py, complaint.py, notice.py
│   │   ├── schemas/         # Strict Pydantic request & response schemas
│   │   ├── routers/         # REST API routers (prefix /api)
│   │   ├── services/
│   │   │   ├── billing.py   # Monthly invoice generation & late fee recomputation
│   │   │   ├── late_fee.py  # Pure functions for late fees, due dates & proration
│   │   │   ├── payments.py  # Razorpay order, signature & idempotent capture
│   │   │   ├── receipts.py  # ReportLab PDF receipt generator
│   │   │   ├── emails.py    # Email notifications (console / SMTP)
│   │   │   └── storage.py   # File upload abstraction
│   │   └── jobs/
│   │       └── scheduler.py # APScheduler 00:10 daily billing cron
│   ├── tests/               # 14 Pytest unit & integration tests
│   ├── requirements.txt
│   └── pytest.ini
└── client/
    ├── src/
    │   ├── context/         # AuthContext with localStorage token persistence
    │   ├── api/             # Axios instance with auth interceptor
    │   ├── utils/           # Currency (₹ paise) and date formatters
    │   ├── components/      # Common UI: Modal, StatusBadge, Skeletons, EmptyState
    │   ├── pages/
    │   │   ├── auth/        # Login, Register, ChangePassword
    │   │   ├── owner/       # Dashboard, Properties, Rooms/Beds, Tenants, Invoices, Complaints, Notices
    │   │   ├── tenant/      # Home, Invoices, Complaints, Notices, Profile
    │   │   └── staff/       # AssignedComplaints
    │   ├── App.jsx          # Protected routing by role
    │   └── main.jsx
    └── vite.config.js       # Vite with proxy to FastAPI backend
```

---

## ⚙️ Installation & Setup

### 1. Prerequisites
- **Node.js** (v18+)
- **Python** (v3.11+)
- **Docker & Docker Compose** (for MongoDB replica set)

---

### 2. Database Options (MongoDB 7 Replica Set or MongoDB Atlas)

#### Option A: MongoDB Atlas (Cloud - Configured)
The project connects seamlessly to MongoDB Atlas, which provides native multi-document replica set transaction support out-of-the-box.
Configure `MONGODB_URL` in `server/.env`:
```env
MONGODB_URL=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/pg_manager?retryWrites=true&w=majority
DATABASE_NAME=pg_manager
```

#### Option B: Local Docker Replica Set
If running MongoDB locally via Docker:
```bash
docker compose up -d
```
Verify the replica set status:
```bash
docker exec -it pg_mongo mongosh --eval "rs.status().ok"
```
*(Should return `1`)*.

---

### 3. Backend Setup
1. Open a terminal in the `server` directory:
   ```bash
   cd server
   ```
2. Create and activate a Python virtual environment:
   ```bash
   # Windows PowerShell:
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1

   # Linux / macOS:
   python3 -m venv .venv
   source .venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Copy the environment configuration:
   ```bash
   cp .env.example .env
   ```
5. Seed the database with demo data:
   ```bash
   python -m app.seed
   ```
   *(This creates 1 owner, 1 caretaker, 2 properties, 11 rooms, 26 beds, 12 tenants with varied payment states, 15 complaints, and 5 notices)*.

6. Start the FastAPI backend server:
   ```bash
   # Using python module (recommended on Windows to avoid WDAC policy blocks):
   python -m uvicorn app.main:app --reload --port 8000

   # Or explicitly using the venv's python executable:
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
   ```
   - API Root: `http://localhost:8000`
   - Interactive Swagger API Docs: `http://localhost:8000/docs`

---

### 4. Frontend Setup
1. Open a new terminal in the `client` directory:
   ```bash
   cd client
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to:
   ```
   http://localhost:5173
   ```

---

## 🧪 Running Tests

The test suite contains **14 unit and integration tests** covering late fees, proration, auth, role guards, multi-document onboarding transactions, double-assignment prevention, idempotent webhook captures, and complaint lifecycles.

To run all tests:
```bash
cd server
pytest -v
```

All 14 tests run in an isolated in-memory mock MongoDB (`mongomock-motor`), requiring zero external dependencies:
```text
tests/test_auth.py::test_owner_register_and_login PASSED
tests/test_auth.py::test_owner_invite_tenant_and_forced_password_change PASSED
tests/test_complaints.py::test_complaint_full_lifecycle_and_reopen PASSED
tests/test_invoices_billing.py::test_invoice_ownership_and_isolation PASSED
tests/test_late_fee.py::test_days_in_month PASSED
tests/test_late_fee.py::test_due_date_clamping_for_short_months PASSED
tests/test_late_fee.py::test_late_fee_on_time PASSED
tests/test_late_fee.py::test_late_fee_within_grace PASSED
tests/test_late_fee.py::test_late_fee_one_day_past_grace PASSED
tests/test_late_fee.py::test_late_fee_cap_reached PASSED
tests/test_late_fee.py::test_proration_mid_month PASSED
tests/test_onboarding_transaction.py::test_tenant_onboarding_proration_and_double_assignment PASSED
tests/test_payments_webhook.py::test_razorpay_payment_and_webhook_idempotency PASSED
tests/test_properties_rooms.py::test_properties_crud_and_ownership_isolation PASSED
```

---

## 💳 Razorpay Test Mode & Webhook Configuration

### 1. Razorpay Test Credentials
In `server/.env`:
```env
RAZORPAY_KEY_ID=rzp_test_YOUR_KEY_ID
RAZORPAY_KEY_SECRET=YOUR_KEY_SECRET
RAZORPAY_WEBHOOK_SECRET=YOUR_WEBHOOK_SECRET
```

### 2. Testing Webhooks via ngrok
To receive real webhook callbacks from Razorpay during local development:
1. Start ngrok on port 8000:
   ```bash
   ngrok http 8000
   ```
2. Copy your forwarding HTTPS URL (e.g., `https://abc1234.ngrok-free.app`).
3. In the [Razorpay Dashboard](https://dashboard.razorpay.com/) (in **Test Mode**):
   - Go to **Settings** ➔ **Webhooks** ➔ **Add New Webhook**.
   - **Webhook URL:** `https://abc1234.ngrok-free.app/api/payments/webhook`
   - **Secret:** Enter your `RAZORPAY_WEBHOOK_SECRET`.
   - **Active Events:** Select `payment.captured` and `payment.failed`.
4. Trigger a payment from the Tenant portal. The webhook will receive the event, verify the signature, and credit the invoice atomically.

---

## 🔒 Security Architecture Highlights

1. **Strict Ownership Queries:** Every query verifies `owner_id == current_user.id` or `tenant_id == current_user.id`. Resources belonging to other users return `404 Not Found` (never `403`), preventing resource enumeration attacks.
2. **Pydantic Body Validation:** No raw request dicts are passed directly to database queries, preventing NoSQL operator injection (e.g. `{"$ne": null}`).
3. **Password Security:** Salted bcrypt hashing with forced password change on first login for all invited tenants and caretakers.
4. **Rate Limiting:** SlowAPI limiter protects the `/api/auth/login` endpoint against brute-force attacks.
5. **Security Headers Middleware:** Configured with `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection`, and `Strict-Transport-Security`.
6. **Upload Isolation:** Stored in `/uploads` behind a local storage service abstraction with strict file size (5 MB) and MIME type validation.

---

## 📜 License
MIT License. Built with ❤️ for PG & Hostel Operators.

