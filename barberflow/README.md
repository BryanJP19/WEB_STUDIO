# ✂ BarberFlow

Web app for barbershops: online booking with real availability, online or in-store payments, a schedule for each barber, an owner dashboard, a waitlist, loyalty rewards, and automatic reminders.

- **Frontend:** React 18 + Vite + React Router · plain CSS (variables in `:root`, Flexbox/Grid, responsive, dark mode)
- **Backend:** Node.js + Express 5 · modular layout (`routes → controllers → services → repositories`) · zod validation · centralized error handling
- **Database:** PostgreSQL/Supabase **or** Microsoft SQL Server, chosen with `DB_CLIENT`. For development, embedded Postgres (**PGlite**) with nothing to install.
- **Payments:** Stripe Checkout + webhook (or a simulated gateway) and recording of in-store payments
- **Notifications:** WhatsApp (Twilio) and email (SMTP), decoupled, with a *mock* mode

---

## Quick start (2 minutes, no database)

```bash
cd barberflow
npm install
cp server/.env.example server/.env
npm run db:reset      # creates the schema in ./server/.data and loads test data
npm run dev           # API → http://localhost:4000/api · Web → http://localhost:5173
```

| Access | Email | Password |
|---|---|---|
| Admin / owner | `admin@barberflow.local` | `Admin123!` |
| Barber | `carlos@barberflow.local` (also `luis@`, `miguel@`, `andres@`) | `Barber123!` |
| Coupons | `BIENVENIDO10` (10%), `COMBO200` (RD$200) | — |

Tests: `npm test` (11 integration tests against in-memory Postgres, including concurrent double-booking attempts).

---

## Architecture

```
barberflow/
├── package.json                 # npm workspaces: server + client
├── server/
│   ├── .env.example
│   ├── db/
│   │   ├── postgres/            # 001_schema.sql · 002_views.sql · supabase_rls.sql
│   │   └── mssql/               # 001_schema.sql · 002_views.sql · 003_procedures.sql
│   ├── scripts/                 # migrate.js · seed.js
│   ├── tests/api.test.js
│   └── src/
│       ├── server.js · app.js
│       ├── config/env.js        # all configuration, from .env
│       ├── db/
│       │   ├── index.js         # picks the driver from DB_CLIENT
│       │   ├── drivers/         # pglite.js · postgres.js (Supabase) · mssql.js
│       │   ├── sql.js           # :named params → $1 / @name, portable INSERT/UPDATE/LOCK
│       │   ├── executor.js      # shared API: query · one · insert · update · lock
│       │   ├── migrate.js · seed.js
│       ├── repositories/        # SQL only (portable across engines)
│       ├── services/            # business rules
│       │   ├── availabilityService.js  pricingService.js  bookingService.js
│       │   ├── appointmentService.js   waitlistService.js reminderService.js
│       │   ├── metricsService.js       catalogService.js  authService.js  jobService.js
│       │   ├── payments/        # mockProvider · stripeProvider
│       │   └── notifications/   # channels (WhatsApp/email) · templates · notificationService
│       ├── controllers/         # thin: HTTP ↔ service
│       ├── routes/              # public · payments · auth · staff · admin · jobs
│       ├── middlewares/         # auth (JWT + roles) · validate (zod) · rateLimit · errorHandler
│       ├── validators/schemas.js
│       └── utils/               # time · money · phone · code · errors
└── client/
    ├── .env.example · vite.config.js (proxy /api → :4000)
    └── src/
        ├── api/client.js        # fetch + JWT
        ├── context/             # Auth · Config · Toast
        ├── styles/              # variables.css (tokens) · base.css
        ├── components/          # layouts, Modal, SlotPicker, ui (each with its own .css)
        └── pages/
            ├── Home · Login · MockPayment
            ├── booking/         # BookingPage (5 steps) · CheckoutStep · WaitlistForm · BookingDetail · FindBooking
            ├── barber/          # Agenda (day/week/list) · AppointmentDrawer · Blocks · Earnings
            └── admin/           # Dashboard · Barbers · Services · Clients · Promos · Waitlist · Settings
```

### Data layer: switching engines without touching services

Repositories write SQL with **named parameters** (`:barberId`, `IN (:ids)`) and stay within the ANSI subset that both engines share (`OFFSET … FETCH`, `COALESCE`, `CASE`). `src/db/sql.js` handles the differences:

| | PostgreSQL / Supabase / PGlite | SQL Server |
|---|---|---|
| Parameters | `$1, $2…` | `@name` |
| Insert and return | `INSERT … RETURNING *` | `INSERT … OUTPUT INSERTED.* VALUES …` |
| Row lock | `SELECT … FOR UPDATE` | `SELECT … WITH (UPDLOCK, HOLDLOCK)` |
| Dates | `DATE` → `'YYYY-MM-DD'` | `DATE` → `'YYYY-MM-DD'` (normalized in the driver) |

Appointment times are stored as **local date (`DATE`) + minutes from midnight (`INT`)**: no time zone traps, and overlaps are a single comparison.

---

## Database schema

```mermaid
erDiagram
  branches ||--o{ barbers : has
  users ||--o| barbers : "logs in as"
  barbers ||--o{ barber_schedules : "work hours"
  barbers ||--o{ barber_blocks : "blocks"
  barbers ||--o{ appointments : serves
  clients ||--o{ appointments : books
  branches ||--o{ appointments : ""
  appointments ||--|{ appointment_services : includes
  services ||--o{ appointment_services : ""
  appointments ||--o{ payments : ""
  promo_codes ||--o{ appointments : discounts
  clients ||--o{ waitlist : waits
  appointments ||--o{ notifications : ""
```

| Table | Key contents |
|---|---|
| `branches` | branches |
| `users` | admin and barber logins (bcrypt) |
| `barbers` | specialty, color, `commission_type` (`percent`/`fixed`) + `commission_value`, active flag |
| `barber_schedules` | shifts per weekday (several per day → split shift) |
| `barber_blocks` | lunch, breaks, and absences by date |
| `services` | category, duration, price, and **optional commission override** |
| `clients` | phone (unique), `VIP,Frecuente` tags, **style card** (`hair_type`, `style_notes`, `preferences`), `visits_count`, `rewards_available` |
| `appointments` | unique `BF-XXXXXXXX` code, date + minutes, 7 statuses, subtotal/discount/tip/total/deposit/paid, payment hold (`hold_expires_at`), reminder flags |
| `appointment_services` | snapshot of name/price/duration and the **commission calculated** at booking time |
| `payments` | `card_online · cash · transfer · card_pos` × `deposit · full · balance · tip`, provider status, `refunded_amount` |
| `promo_codes` | % or fixed amount, validity dates, usage limit |
| `waitlist` | desired date and time range, barber or "any", services |
| `notifications` | log of every message sent or simulated |
| `settings` | deposit, cancellation window, tips, loyalty, reminders |

**Views:** `v_appointment_details` and `v_barber_daily_earnings` (both engines).
**SQL Server stored procedures:** `sp_barber_busy`, `sp_dashboard_metrics`, `sp_barber_commissions`. **Postgres function:** `fn_barber_busy`.
**Indexes** on the hot paths: availability (`barber_id, appt_date, start_min`), schedule, metrics, reminders, holds, waitlist.

---

## Implementation phases

### Phase 1: Database + Express backend
`db/**`, `src/db/**`, `src/repositories/**`, `src/middlewares/**`, `src/config/env.js`, `scripts/*`, `.env.example`, seed.

How to test it:
```bash
npm run db:reset -w server
npm run dev -w server
curl localhost:4000/api/health
curl "localhost:4000/api/public/services"
```

### Phase 2: Booking flow and payments
`availabilityService`, `pricingService`, `bookingService`, `payments/*`, `notifications/*`, `public.routes`, `payments.routes`. Frontend: `pages/booking/*`, `SlotPicker`, `MockPayment`.

- **Real availability**: the barber's work hours − active appointments − blocks − times already past, in steps of `SLOT_STEP_MIN`. With "any barber", it merges every barber's open slots and gives the booking to the least busy one.
- **No double bookings**: the booking transaction locks the barber's row and checks again before inserting (tested with 6 simultaneous requests).
- **Online payment**: the appointment is created as `pending` with a hold of `HOLD_MINUTES`. The webhook (or the simulated gateway) confirms it as `confirmed` (deposit) or `paid` (full). If the payment arrives after the hold has expired, the appointment is reactivated if the slot is still free, or refunded automatically.
- **Tip** of 5/10/15% or a custom amount, **coupon**, **loyalty reward**, **deposit** as % or a fixed amount.
- **Cancellation/rescheduling** from `/cita/:code` with phone verification. Inside the window, everything is refunded. Outside it, the deposit is kept and the rest is refunded (partial refunds in Stripe).

How to test it: open http://localhost:5173/reservar → Centro → Carlos → Fade + Barba → pick a time → 10% tip, `BIENVENIDO10`, "Depósito" → simulated gateway → "Pagar". The confirmation shows the code and the balance due. The simulated WhatsApp message appears in the API console.

### Phase 3: Barber schedule + Admin dashboard + extras
`appointmentService`, `metricsService`, `catalogService`, `waitlistService`, `reminderService`, `jobService`, `staff.routes`, `admin.routes`, `jobs.routes`. Frontend: `pages/barber/*`, `pages/admin/*`.

- **Barber**: day/week/list view on a timeline with lunch breaks and blocks. Appointment detail with status changes (`Pendiente → Confirmada → Pagada → En silla → Completada`, `Cancelada`, `No-show`), in-store payments (cash/transfer/card + tip), rescheduling, and an editable **style card**. Blocks. Earnings: commission per service + tips, by period.
- **Admin**: metrics (revenue for the day and month, completed appointments, % no-shows, performance per barber, upcoming appointments), CRUD for barbers (with a work-hours editor and login access), services, coupons, clients (history, tags, card), waitlist, and settings.
- **Extras**: required deposit and configurable window, a **waitlist** with automatic notice when a slot opens, **24 h / 2 h reminders**, coupons, and loyalty (every N visits → X% off, automatic `Frecuente` tag).

How to test it: sign in as `carlos@…` → open an appointment → "Pasar a silla" → record the balance → "Completar" → check **Ganancias**. Sign in as `admin@…` → **Panel**, **Agenda** (all barbers), **Ajustes** → "Ejecutar tareas ahora" (sends due reminders).

---

## Connecting real services

### Supabase (PostgreSQL)
1. Create a project → *Project Settings → Database → Connection string → Session pooler*.
2. In `server/.env`: `DB_CLIENT=supabase`, `DATABASE_URL=postgresql://…`, `DB_SSL=true`.
3. `npm run migrate -w server && npm run seed -w server`.
   `supabase_rls.sql` enables RLS on every table: the public `anon` key can only read active services and branches. Everything else goes through the API.

### Microsoft SQL Server
1. Create the database: `CREATE DATABASE BarberFlow;`
2. In `server/.env`: `DB_CLIENT=mssql` and `MSSQL_SERVER/PORT/DATABASE/USER/PASSWORD` (for Azure SQL: `MSSQL_ENCRYPT=true`, `MSSQL_TRUST_CERT=false`).
3. `npm run migrate -w server && npm run seed -w server` (runs `db/mssql/*.sql`, split on `GO`). You can also run the scripts by hand in SSMS/Azure Data Studio.

> The SQL Server driver and scripts are written for T-SQL, but this repository's automated tests run on Postgres (PGlite). Run `npm run migrate` + the booking flow against your instance before going to production.

### Stripe
```
PAYMENT_PROVIDER=stripe
STRIPE_SECRET_KEY=sk_test_…
STRIPE_WEBHOOK_SECRET=whsec_…   # stripe listen --forward-to localhost:4000/api/payments/webhook
```
Events handled: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `checkout.session.async_payment_failed`. Refunds (full or partial) go through `refunds.create`.

### WhatsApp and email
- `WHATSAPP_PROVIDER=twilio` + `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`.
- `EMAIL_PROVIDER=smtp` + `SMTP_*`.
- To add another provider (Meta Cloud API, Resend…), implement `send()` in `services/notifications/channels.js`. Templates live in `templates.js`.

### Scheduled tasks
Reminders 24 h / 2 h before, releasing unpaid bookings, and the waitlist.
- One server: `JOBS_ENABLED=true` (runs every `JOBS_INTERVAL_SEC`).
- Serverless or several instances: `JOBS_ENABLED=false` and an external cron calling:
  ```bash
  curl -X POST -H "x-cron-secret: $CRON_SECRET" https://api.your-domain.com/api/jobs/run
  ```
  Every task is idempotent: running it twice sends nothing twice.

---

## Main API

| Method | Route | Role |
|---|---|---|
| GET | `/api/public/config · branches · barbers · services` | public |
| GET | `/api/public/availability?branch_id&barber_id=any&date&service_ids=1,2` | public |
| POST | `/api/public/quote` | public |
| POST | `/api/bookings` · GET `/api/bookings/:code` | public |
| POST | `/api/bookings/:code/cancel · reschedule · checkout` | public (+ phone) |
| POST | `/api/waitlist` | public |
| POST | `/api/payments/webhook` · `/api/payments/mock/:id/confirm\|fail` | gateway |
| POST | `/api/auth/login` · GET `/api/auth/me` | — |
| GET | `/api/staff/agenda · blocks · earnings · appointments/:id · clients/:id` | barber/admin |
| PATCH/POST | `/api/staff/appointments/:id/status · payments · reschedule` | barber/admin |
| CRUD | `/api/admin/barbers · services · branches · promos · clients · waitlist · settings` | admin |
| GET | `/api/admin/metrics?date` | admin |
| POST | `/api/jobs/run` | cron/admin |

Errors always come back as `{ "error": { "code", "message", "details?" } }`.

## Production

- Set a long, random `JWT_SECRET` (the server will not start in production without one).
- `npm run build` → serve `client/dist` as a static site (with an SPA rewrite to `index.html`) and the API wherever runs Node (Render, Railway, Fly, a VM, Azure App Service…). If they live on different domains: `VITE_API_URL` in the client and `CORS_ORIGINS`/`APP_URL` on the server.
- The rate limiter is in-memory (one instance). With several instances, use a shared one or your hosting provider's WAF.
