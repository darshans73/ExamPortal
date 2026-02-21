# Secure Examination Data Management Portal

A production-ready, full-stack web application for managing examination data with role-based access control, audit logging, and data integrity.

## 🏗️ Tech Stack

| Layer        | Technology                                   |
| ------------ | -------------------------------------------- |
| **Frontend** | React 18, Vite, Tailwind CSS, Chart.js       |
| **Backend**  | Node.js, Express.js                          |
| **Database** | MySQL 8+                                     |
| **Auth**     | JWT (Access + Refresh tokens)                |
| **Security** | bcrypt, Helmet, CORS, Rate Limiting, AES-256 |

---

## 📁 Project Structure

```
batman/
├── backend/                  # Express.js API server
│   ├── config/
│   │   ├── database.js       # MySQL connection pool
│   │   ├── schema.sql        # Database schema
│   │   └── seed.js           # Initial data seeder
│   ├── controllers/          # Business logic
│   │   ├── authController.js
│   │   ├── userController.js
│   │   ├── studentController.js
│   │   ├── examController.js
│   │   ├── marksController.js
│   │   └── analyticsController.js
│   ├── middleware/
│   │   ├── auth.js           # JWT auth + RBAC
│   │   ├── auditLog.js       # Audit trail
│   │   └── validators.js     # Input validation
│   ├── routes/               # API route definitions
│   ├── utils/
│   │   ├── encryption.js     # AES-256 for sensitive data
│   │   └── helpers.js        # API response helpers
│   ├── .env                  # Environment config
│   └── server.js             # Entry point
│
└── frontend/                 # React + Vite SPA
    ├── src/
    │   ├── components/
    │   │   ├── layout/AppLayout.jsx   # Sidebar + Topbar
    │   │   └── ui/                   # Reusable UI components
    │   ├── context/AuthContext.jsx    # Auth state management
    │   ├── pages/                    # All route pages
    │   ├── utils/api.js              # Axios config + API methods
    │   └── index.css                 # Tailwind + design system
    └── vite.config.js
```

---

## ⚙️ Setup

### 1. Prerequisites

- Node.js 18+
- MySQL 8+
- npm

### 2. Database Setup

```sql
-- Create the database
CREATE DATABASE exam_portal;

-- Run the schema
mysql -u root -p exam_portal < backend/config/schema.sql
```

### 3. Backend Setup

```bash
cd backend
npm install

# Edit .env with your actual DB credentials
cp .env .env.local

# Seed the database with sample data
node config/seed.js

# Start server
npm run dev
```

### 4. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

---

## 🔑 Default Credentials (after seeding)

| Role        | Email                  | Password     |
| ----------- | ---------------------- | ------------ |
| **Admin**   | admin@examportal.com   | Admin@123456 |
| **Faculty** | faculty@examportal.com | Faculty@123  |
| **Student** | alice@examportal.com   | Student@123  |

---

## 🌐 API Endpoints

| Route                                   | Description                |
| --------------------------------------- | -------------------------- |
| `POST /api/auth/login`                  | JWT login                  |
| `GET /api/auth/me`                      | Current user profile       |
| `GET /api/users`                        | List users (Admin)         |
| `GET /api/students`                     | List students              |
| `GET /api/exams`                        | List exams                 |
| `POST /api/marks/schedule/:id`          | Submit marks (Faculty)     |
| `POST /api/marks/results/calculate/:id` | Calculate results (Admin)  |
| `POST /api/marks/results/publish/:id`   | Publish results (Admin)    |
| `GET /api/marks/results/verify/:uuid`   | Public result verification |
| `GET /api/analytics/dashboard`          | Admin dashboard stats      |

---

## 🔒 Security Features

- ✅ JWT Access + Refresh Token rotation
- ✅ bcrypt password hashing (10 rounds)
- ✅ Role-Based Access Control (Admin / Faculty / Student)
- ✅ AES-256 encryption for Aadhaar numbers
- ✅ SQL injection prevention via prepared statements
- ✅ XSS/CSRF protection via Helmet.js
- ✅ Rate limiting on auth endpoints
- ✅ Account lockout after 5 failed logins
- ✅ Audit trail for all critical actions
- ✅ 30-minute session auto-timeout
- ✅ QR code verification for published marksheets

---

## 📊 Roles & Permissions

| Feature         | Admin | Faculty | Student  |
| --------------- | ----- | ------- | -------- |
| User Management | ✅    | ❌      | ❌       |
| Student CRUD    | ✅    | Read    | Own only |
| Exam Management | ✅    | ✅      | ❌       |
| Marks Entry     | ✅    | ✅      | ❌       |
| Results Publish | ✅    | ❌      | ❌       |
| View Results    | ✅    | ✅      | Own only |
| Analytics       | ✅    | Limited | ❌       |
| Audit Logs      | ✅    | ❌      | ❌       |
