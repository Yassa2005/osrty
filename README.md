# osrty

**Coptic Orthodox University Families Management Platform** — an MVP web
application for managing university-family service years: servants,
beneficiaries, meeting plans, QR-based attendance, evaluations, a shared
library, and role-based dashboards.

This is a working full-stack app, not a mockup. The parts described below are
implemented with real logic (auth, roles, QR generation, attendance windows,
plan-to-meeting generation, multi-family beneficiary identity, audit log,
evaluations). A few larger nice-to-haves (PDF export beyond print-friendly
pages, deeper analytics/reporting, SMS, full multi-language UI switch) are
scaffolded or left as documented next steps — see **"What's implemented vs.
what's next"** below.

---

## 1. Architecture

```
osrty/
├── server/                  Node.js + Express + MongoDB (Mongoose) API
│   ├── src/
│   │   ├── config/db.js
│   │   ├── middleware/       auth, role checks, audit logging, error handler
│   │   ├── models/           17 Mongoose models (see section 5)
│   │   ├── routes/           REST endpoints, grouped by resource
│   │   ├── utils/            JWT, QR generation, email
│   │   └── seed/seed.js      demo data + test accounts
│   ├── package.json
│   └── .env.example
│
└── client/                  React + Vite + Tailwind (mobile-first UI)
    ├── src/
    │   ├── pages/            one file/group per screen
    │   ├── components/       Layout, ProtectedRoute
    │   ├── context/          AuthContext
    │   └── api.js            axios client with JWT interceptor
    ├── package.json
    └── .env.example
```

**Stack note:** the build request draft suggested TypeScript; this project
uses plain JavaScript end-to-end (Node/Express/MongoDB, React) to match what
was actually asked for in our conversation, so there's nothing extra to learn
before you can read and modify the code.

---

## 2. Technology stack

- **Backend:** Node.js, Express, MongoDB, Mongoose, JWT auth, bcryptjs,
  `qrcode` (QR image generation), `nodemailer` (email), `helmet` +
  `express-rate-limit` (security basics).
- **Frontend:** React 18, Vite, React Router, Tailwind CSS, `html5-qrcode`
  (camera-based QR scanning), axios.
- **Database:** MongoDB (local or Atlas).

---

## 3. Prerequisites

- [Node.js](https://nodejs.org) v18 or newer (v22 was used to build this)
- npm (comes with Node)
- A MongoDB database — either:
  - MongoDB installed locally, **or**
  - A free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) cluster (recommended, no local install needed)
- Git Bash (if you're on Windows) or any terminal

---

## 4. Local setup

### 4.1 Server

```bash
cd server
cp .env.example .env
# open .env and set MONGODB_URI, JWT_SECRET at minimum (see section 7)
npm install
npm run seed     # creates demo data + prints test login credentials
npm run dev       # starts the API on http://localhost:5000
```

### 4.2 Client

In a second terminal:

```bash
cd client
cp .env.example .env
npm install
npm run dev       # starts the UI on http://localhost:5173
```

Open **http://localhost:5173** — the Vite dev server proxies `/api` requests
to `http://localhost:5000` automatically (see `client/vite.config.js`).

### 4.3 Test accounts (created by `npm run seed`)

| Role | Login | Password |
|---|---|---|
| Super Admin | `superadmin@osrty.app` | `SuperAdmin@123` |
| Admin | `admin@osrty.app` | `Admin@123` |
| Family Secretary | `secretary@osrty.app` | `Secretary@123` |
| Family Servant | `mina.servant@osrty.app` | `Servant@123` |
| Family Servant | `marina.servant@osrty.app` | `Servant@123` |
| Family Servant | `youssef.servant@osrty.app` | `Servant@123` |

You can log in with either the email or the national ID shown in
`server/src/seed/seed.js`.

**Change every one of these passwords (or re-seed with your own data) before
any real deployment.**

---

## 5. Data model

`User`, `Family`, `FamilyYear`, `FamilyMembership`, `Beneficiary`,
`BeneficiaryFamilyAssociation`, `MeetingPlan`, `Meeting`, `Attendance`,
`ServantEvaluation`, `SecretaryEvaluation`, `LibraryItem`, `Speaker`,
`FamilyRegistrationRequest`, `AdminRequest`, `Notification`, `AuditLog`,
`PasswordRecoveryRequest`.

Key design decisions worth knowing before you extend this:

- **Family vs. FamilyYear vs. FamilyMembership** — `Family` is the
  permanent entity; `FamilyYear` is one row per service year; membership
  (who's an active servant/secretary) lives in `FamilyMembership`, scoped to
  a specific `FamilyYear`, so history is never lost when someone leaves or a
  year ends.
- **Beneficiary is a global identity** keyed by national ID.
  `BeneficiaryFamilyAssociation` is the many-to-many join table that lets the
  same person be linked to several families without duplicate records.
- **QR codes never encode personal data.** Both servants and beneficiaries
  get a permanent opaque token (`SRV_<uuid>` / `BEN_<uuid>`) stored on their
  record; the QR image just encodes that token.
- **Attendance** is a single collection distinguishing `SERVANT` vs.
  `BENEFICIARY` rows, with a partial unique index preventing duplicate scans
  per meeting per person.
- **AuditLog** is append-only — there is no update/delete route for it.

---

## 6. Business rules implemented

- A servant cannot be active in more than one family (checked server-side by
  national ID in `POST /api/servants`).
- A beneficiary can belong to multiple families; adding an existing national
  ID associates the existing global identity instead of duplicating it, and
  returns a warning plus the other families involved.
- QR attendance is only accepted from **1 hour before** to **1 hour after** a
  meeting's start time (`Meeting.getWindow()` in `models/Meeting.js`).
- The first 30 minutes of a meeting are the **prayer window** — a scan inside
  it marks both prayer and meeting presence; after it, meeting presence only.
- Only the Family Secretary can officially record servant attendance
  (enforced by `requireRole('FAMILY_SECRETARY')` on the servant-attendance
  routes).
- Duplicate attendance for the same person/meeting is rejected at the
  database level (partial unique indexes) in addition to the app-level check.
- Secretary→servant evaluations are visible to the servant themselves, their
  Secretary, and Admins.
- Servant→Secretary evaluations are anonymous: the submitter is stored
  (`select: false` on the schema) for auditability only, and is never
  returned by any API response — the Secretary only ever sees the aggregate
  score and free-text feedback.
- Meeting Plans (Quarterly/Half-Year/Annual) generate every occurrence of the
  chosen weekday between a start and end date automatically
  (`generateMeetingDates()` in `routes/plans.js`).
- Starting a new service year never auto-copies meetings, attendance,
  evaluations, or reports — only servants/beneficiaries, and only if
  explicitly requested (`POST /api/family-years/start-new-year`).
- Passwords are always hashed with bcrypt; a Super Admin's password reset
  requires another Super Admin's approval before the reset link becomes
  usable.

---

## 7. Environment variables

See `server/.env.example` and `client/.env.example` — every variable is
documented inline. The important ones to set before running anything real:

- `MONGODB_URI` — your database connection string.
- `JWT_SECRET` — a long random string (`openssl rand -hex 32` works well).
- `EMAIL_DRY_RUN=true` (default) — while true, activation/reset/notification
  emails are printed to the server console instead of actually sent, so you
  can develop without an SMTP account. Set it to `false` and fill in the
  `SMTP_*` variables once you have a real mail provider.

---

## 8. Deploying + putting it on a domain

This is a two-part deployment: the API (`server/`) and the static frontend
(`client/`) are deployed separately, then a domain points at the frontend
(and the frontend talks to the API's own URL).

### 8.1 Database — MongoDB Atlas
1. Create a free cluster at mongodb.com/cloud/atlas.
2. Create a database user (username/password).
3. Under Network Access, allow access from anywhere (`0.0.0.0/0`) for
   simplicity, or your host's specific IP ranges for tighter security.
4. Copy the connection string — this is your `MONGODB_URI`.

### 8.2 API — e.g. Render or Railway
1. Push this project to a GitHub repo.
2. Create a new **Web Service** pointing at the `server/` folder
   (Render/Railway both support a "root directory" setting).
3. Build command: `npm install`. Start command: `npm start`.
4. Add all the variables from `server/.env.example` in the host's
   environment-variables UI (use your real `MONGODB_URI`, a strong
   `JWT_SECRET`, real SMTP credentials, and set `EMAIL_DRY_RUN=false`).
5. Once deployed, note the API's public URL, e.g.
   `https://osrty-api.onrender.com`.
6. Run the seed script once against production if you want starter data:
   most hosts give you a one-off shell/console to run
   `npm run seed` — do this carefully, since it wipes existing data.

### 8.3 Frontend — e.g. Vercel or Netlify (or the same host as the API)
1. Create a new site pointing at the `client/` folder.
2. Build command: `npm run build`. Output directory: `dist`.
3. Set `VITE_API_URL` to your deployed API URL + `/api`, e.g.
   `https://osrty-api.onrender.com/api`.
4. Deploy — you'll get a URL like `https://osrty.vercel.app`.

### 8.4 Domain
1. Buy a domain (Namecheap, GoDaddy, Google Domains successor registrars,
   etc.).
2. In your frontend host's dashboard, add your custom domain
   (e.g. `osrty.app` or `app.osrty.app`).
3. The host will show you DNS records to add (usually a `CNAME` or `A`
   record) — add those in your domain registrar's DNS settings.
4. Wait for DNS to propagate (a few minutes to a few hours), then your app
   is live at your domain with automatic HTTPS (most hosts handle this for
   you).
5. Update `CLIENT_URL` in the **server's** environment variables to your
   final domain, and update the CORS origin accordingly — the server already
   reads `CLIENT_URL` for both CORS and links inside emails.

I'm glad to walk through any of these steps live once you're ready — screen
by screen — since each host's dashboard looks a little different.

---

## 9. Security notes

- No plaintext passwords anywhere; bcrypt with a cost factor of 12.
- All role checks are enforced server-side (`middleware/auth.js`), never
  trusted from the client.
- National ID values and ID images are only returned by the API to
  Admin/Super Admin/the person themself — regular list endpoints for other
  roles should be extended to strip these fields before exposing them
  publicly if you add more public-facing views later (see next steps).
- Rate limiting is applied globally to `/api/*` (`express-rate-limit`).
- `helmet` sets standard security headers.
- QR codes never contain national IDs or other personal data — only an
  opaque per-person token.
- The audit log has no update/delete route — it's append-only by design.

---

## 10. What's implemented vs. what's next

**Implemented and working end-to-end:**
Auth (JWT + roles), family + admin request/approval flows, servant
add/deactivate with the uniqueness rule, beneficiary add with the
multi-family rule, QR generation for both servants and beneficiaries, the
attendance scanner (camera + manual fallback) with the time-window and
prayer-period logic, plan creation with automatic meeting generation, the
printable meeting-day summary, servant evaluations, anonymous
secretary evaluations, a global library (Admin-managed), a speaker
directory, in-app + email (or dry-run console) notifications, upcoming
birthdays, the audit log, year-end transition with selective copy, and
role-specific dashboards for all four roles.

**Scaffolded / recommended next steps** (not because they're hard, but to
keep this first delivery focused and reviewable):
- **PDF export** — meeting/family/servant summaries are currently
  print-optimized HTML (`window.print()`); wiring in a PDF library
  (e.g. `pdf-lib` or Puppeteer) for a one-click download is a natural
  next step.
- **Full year-end report suite** — `GET /api/reports/family` and
  `/api/reports/servant/:id` cover Levels 1 and 3 from the spec; Levels
  2, 4, 5, 6 (secretary/beneficiary/attendance/meeting-level rollups) share
  the same data and are straightforward to add as new endpoints.
- **Full language switching (AR/EN/Mixed)** — the UI is built mixed
  Arabic/English with RTL layout by default; a real `i18n` library
  (e.g. `react-i18next`) would be the next step for a live 3-way toggle.
- **File uploads** (national ID images, profile photos) — the schema has
  the fields (`nationalIdImageUrl`, `profileImageUrl`); wiring an actual
  upload flow (e.g. to S3-compatible storage) is the next step — for now
  these fields accept any URL string, so you could start with links to
  images uploaded elsewhere.
- **Family/servant/beneficiary search UI** — the backend has straightforward
  filtering to add; a dedicated search bar in the client is next.
- **Deletion-approval workflow for destructive actions** — the archive
  pattern (never hard-delete) is in place throughout; a dedicated
  "recovery/deletion requests" queue for Admin approval (beyond the
  password-recovery queue that already exists) is a natural extension.

None of the above are stubs that pretend to work — they're simply not
built yet, and the data model was designed so they can be added without
restructuring anything.

---

## 11. Development commands reference

```bash
# Server
cd server
npm install         # install dependencies
npm run dev          # start with auto-reload (nodemon)
npm start            # start without auto-reload
npm run seed          # wipe DB and load demo data

# Client
cd client
npm install
npm run dev           # start dev server (http://localhost:5173)
npm run build          # production build -> client/dist
npm run preview         # preview the production build locally
```
