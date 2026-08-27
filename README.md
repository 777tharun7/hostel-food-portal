# HostelMate — Smart Meal & Leave Management System (v2.0)

A comprehensive, full-stack web application designed to eliminate hostel food wastage, streamline multi-level leave approvals, provide parent visibility, and resolve student complaints efficiently.

## 🌟 Key Features

1. **Role-Based Portals**:
   - **Student Portal**: Daily Tiffin, Lunch, and Dinner opt-in/opt-out toggles, leave application with expected return time, Digital QR Security Pass, Complaint Box, and 30-day response history.
   - **Parent Portal**: Real-time meal status for linked children, attendance %, pending term fees status, leave approval queue (Approve / Reject buttons), online fee payment simulation, and activity stream.
   - **Warden Portal**: Hostel overview stats, **AI Food Demand Prediction & Donut Chart**, automated 10% safety buffer calculation, mess cost & food savings tracker, leave approval queue, **Students Currently Out** roster, notice publisher, and student complaint resolution queue.
2. **AI Food Wastage & Cost Savings Engine**:
   - Predicts exact meal demand based on attendance trends, active leave counts, and day-of-week historical opt-in rates.
   - Calculates daily food saved (**22 kg**) and mess budget savings (**₹ 1,870**).
3. **Digital QR Security Pass System**:
   - Generates unique Digital Outing Passes (`🎫 HM-PASS-xxxx`) for approved leave requests.
4. **Real-Time Notification Center 🔔**:
   - Live header bell dropdown with unread badge counters across all portals.
5. **Online Fee Payment Gateway Simulator 💳**:
   - Supports UPI (Google Pay, PhonePe, Paytm), Card, and Net Banking payments with instant receipt generation.
6. **Student Complaint Box / Helpdesk 📩**:
   - Category-based reporting (Food Quality, Maintenance, Hygiene, Water/Electricity, Roommate/Noise, Other) with optional anonymous submission and Warden response tracking.
7. **Interactive Dark / Light Theme Toggle 🌙**:
   - Persistent theme switcher built into the design system.

---

## 🛠️ Tech Stack

- **Backend:** Node.js + Express
- **Database:** SQLite (file-based via `better-sqlite3` with WAL mode & foreign keys)
- **Auth:** JWT authentication + bcrypt password hashing
- **Frontend:** Vanilla HTML5 / Custom CSS3 (Variables, Flexbox/Grid, Dark Mode) / JS (Fetch API)

---

## 🚀 Running Locally

```bash
# 1. Go to backend directory
cd backend

# 2. Install dependencies
pnpm install

# 3. Start the server
npm start
```

Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 🔑 Demo Accounts:
- **Student:** `student@example.com` / `password123`
- **Parent:** `parent@example.com` / `password123`
- **Warden:** `warden@example.com` / `password123`
