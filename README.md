# Hostel Food Portal

A full-stack web app to reduce hostel food wastage by letting students opt in/out
of meals, and to route outing/leave requests through parent → warden approval.

## Tech stack
- **Backend:** Node.js + Express
- **Database:** SQLite (file-based, via `better-sqlite3` — no separate DB server needed)
- **Auth:** JWT tokens + bcrypt password hashing
- **Frontend:** Plain HTML/CSS/JS (no build step, no framework)

## Features
1. **Students** mark whether they'll eat today's tiffin/lunch/dinner.
2. **Students** submit outing/leave requests → **parent** approves first → then **warden**
   gives final approval. Rejection at either stage stops the chain.
3. **Warden** posts the daily menu and sees live counts of who's eating each meal,
   to plan quantities and cut wastage. Warden also gives final leave approval and
   maintains each student's fees/attendance record.
4. **Parents** see their linked children's fees status, attendance %, and whether
   each meal was eaten today — plus a queue of outing requests to approve.

## Project structure
```
hostel-food-portal/
├── backend/
│   ├── server.js          # Express app entry point
│   ├── db.js              # SQLite schema + connection
│   ├── middleware/auth.js # JWT verification + role guard
│   └── routes/
│       ├── auth.js        # register / login / link-parent
│       ├── meals.js       # menu + meal opt-in/out + summary
│       ├── leave.js       # leave request approval chain
│       ├── parent.js      # parent's children overview
│       └── warden.js      # student fee/attendance records
└── frontend/
    ├── index.html         # login
    ├── register.html      # signup (role-based fields)
    ├── student.html
    ├── parent.html
    ├── warden.html
    ├── css/style.css
    └── js/api.js           # shared fetch/auth helper
```

## Running it locally

```bash
cd backend
npm install
cp .env.example .env      # then edit JWT_SECRET to a long random string
npm start
```

Open **http://localhost:3000** in your browser. The SQLite database file
(`hostel.db`) is created automatically on first run — no setup needed.

## How accounts link together
- **Parents and wardens** just register normally.
- **Students** register with their **parent's email** (the parent must already
  have an account). This links the student to the parent so leave requests and
  the parent dashboard work. If the parent hasn't registered yet, the student
  can register without it and link later (see the `/api/auth/link-parent`
  endpoint — a UI hook for this is easy to add if you want it, currently it's
  API-only).
- There is no separate "add my child" flow for parents — linkage always starts
  from the student's side, since that's simpler and avoids needing an approval
  step just to link accounts. Let me know if you'd rather parents initiate it.

## Fees & attendance — important note
There's no real fee-payment gateway or attendance-scanning system integrated.
The warden can manually update each student's fees status and attendance % from
their dashboard. **If your college already has a fees or attendance system**,
tell me its API/database details and I can wire this app to read from it
directly instead of manual entry.

## Deploying for real use
This is a real runnable app, but it isn't hosted anywhere yet — I built it as a
codebase for you to deploy. Easiest free options for a student project:
- **Railway** or **Render**: push this to a GitHub repo, connect it, set the
  `JWT_SECRET` env var, and it builds/runs automatically. SQLite works fine on
  a single instance (avoid these if you need multiple server instances later —
  at that point move to PostgreSQL).
- Make sure to change `JWT_SECRET` in production, and never commit your real
  `.env` file (a `.gitignore` isn't included yet — add one for `node_modules/`,
  `.env`, and `hostel.db`).

## What's deliberately left out (tell me if you want these added)
- Password reset / email verification
- Push/email notifications when a request needs approval or gets decided
- Editing/cancelling a submitted meal response or leave request
- A parent-initiated way to add/invite a child
- Multi-hostel / multi-warden support (currently one shared pool of students)
