# Event Ticketing System

Organizers create events with limited tickets, attendees buy them (payment is
simulated), and door staff check them in with a QR code or a typed code.

Three rules are enforced on the server, and tested:

1. Tickets are never oversold.
2. A ticket gets someone in only once.
3. People can see and change only what they are allowed to.

**Stack:** Python 3.12, Django 5.2, Django REST Framework, PostgreSQL 16, Gunicorn ·
React 19, TypeScript, Vite 7, TanStack Query, Tailwind CSS 4 · Docker Compose, Nginx.

## Run it

```bash
docker compose up --build
```

Open <http://localhost:8080>. The first start runs the migrations and loads demo data.
No `.env` file is needed. To change a setting, copy `.env.example` to `.env`.

Stop with `docker compose down`. Add `-v` to also delete the database.

## Test logins

Password for all of them: `Demo12345!`

| Email | Role | What to try |
|---|---|---|
| organizer@example.com | Organizer | Dashboard, publish the draft, assign door staff |
| organizer2@example.com | Organizer | Owns nothing, so sees nothing of the first organizer's |
| attendee@example.com | Attendee | Buy tickets, show a QR code (one seeded ticket is already used) |
| attendee2@example.com | Attendee | A second buyer |
| staff@example.com | Door staff | Check in at the two published events |

Seeded events: **Addis Technology Summit** (plenty left), **Ethio-Jazz Evening**
(2 left) and **Product Design Workshop** (draft). Running the seed again creates nothing new.

## Test it

```bash
docker compose run --rm backend pytest
```

The concurrency tests use real threads against PostgreSQL: 20 buyers for 5 tickets,
and 10 simultaneous scans of one ticket.

Frontend type check and build:

```bash
cd frontend && npm ci && npm run build
```

## Develop without Docker

You need PostgreSQL running and a user that may create databases.

```bash
cd backend
python3.12 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
export DJANGO_SECRET_KEY=local DJANGO_DEBUG=true \
  DJANGO_CSRF_TRUSTED_ORIGINS=http://localhost:5173 \
  POSTGRES_DB=tickets POSTGRES_USER=postgres POSTGRES_PASSWORD=postgres
python manage.py migrate && python manage.py seed
python manage.py runserver

# second terminal
cd frontend && npm ci && npm run dev      # http://localhost:5173
```

## Using a phone as the door scanner

Browsers allow the camera only on `https://` or `localhost`. A phone opening
`http://192.168.x.x:8080` can still type codes, but cannot scan. To scan from a phone,
put the app behind HTTPS (a reverse proxy or a tunnel), add that host to
`DJANGO_ALLOWED_HOSTS` (keep `localhost`, the healthcheck uses it), add the full
`https://` origin to `DJANGO_CSRF_TRUSTED_ORIGINS`, and set `DJANGO_COOKIE_SECURE=true`.

## How it works

| Where | What |
|---|---|
| `backend/apps/tickets/services.py` | Purchase and check-in: the critical logic |
| `backend/apps/events/views.py` | Public and organizer APIs, row-locked editing |
| `backend/apps/accounts/permissions.py` | Role checks and the error format |
| `frontend/src/api/` | All server calls, CSRF handling |
| `frontend/src/pages/` | One folder per role |
| `frontend/src/index.css` | Colours, fonts and radii |

## Main decisions and why

- **Row lock on the event for purchases.** `select_for_update()` makes buyers of one
  event queue, so "is there room?" and "take the seats" cannot interleave. A database
  constraint (`tickets_sold <= capacity`) backs it up.
- **The same lock for editing.** Saving an edit writes the whole row. Locking first
  stops it writing back an old `tickets_sold`.
- **Check-in is one conditional `UPDATE`.** The database picks exactly one winner.
  Nothing reads, decides in Python, then saves.
- **Idempotency keys.** A resent purchase returns the first result. The browser makes
  a new key for every attempt and reuses one only when it got no response. Nginx's
  502, 503 and 504 count as no response, because Django may or may not have run.
- **Failed payments are kept** as `FAILED` orders, with no tickets and no capacity used.
- **Session cookies, not tokens.** The session cookie is httpOnly, so page scripts
  cannot read it. CSRF protection covers unsafe requests, including login and register.
- **404 for other people's things.** Querysets are filtered by owner, so the API does
  not reveal that someone else's event or ticket exists.
- **A wrong-event ticket reveals nothing** about its event or holder.
- **Codes** are 12 random characters from an alphabet without I, L, O or U, so they are
  hard to guess and hard to misread.
- **Organizer lists are not paginated,** so the dashboard totals cover every event.
- **The QR decoder is served by the app** instead of a public CDN, so scanning does not
  depend on a third party. It comes from `zxing-wasm`, installed with the scanner library.
- **Camera constraints are relaxed.** The scanner library's default requires 640×640,
  which ordinary 640×480 webcams cannot provide.

## What is unfinished

- No rate limiting on login, registration or check-in.
- Payment is simulated. No refunds, cancellations or transfers.
- No email: no verification, password reset or ticket delivery.
- No admin screen. Organizer and staff accounts come only from the seed command.
- **The Compose file seeds demo accounts with a public password on every start.**
  Remove `seed` from the backend command before any real deployment.
- A published event cannot be cancelled or unpublished, and ticket holders are not told
  about changes to it.
- Staff can check people in at any time before an event ends; there is no door-opening time.
- Check-in needs a connection. There is no offline mode.
- If a check-in response is lost, checking again says "Already used" with the time of
  the first scan. Staff have to judge that from the time shown.
- Deleting door staff stops them checking in, but keeps their past check-ins.
- There are no automated frontend tests.
- No HTTPS, backups, monitoring or CI.

## One week to production-ready

1. **HTTPS and secure cookies** — protects passwords and sessions, and enables camera scanning on phones.
2. **Remove demo seeding; require real secrets** — the current defaults are public.
3. **Rate limiting on login, register and check-in** — stops password and code guessing.
4. **Account management for organizers and staff** — today it needs a developer.
5. **Password reset and email verification** — the most common support request otherwise.
6. **Automated database backups with a tested restore** — tickets are money.
7. **CI running tests, type check and Docker build** — keeps the three rules from regressing.
8. **Error tracking and structured logs** — so failures are seen before users report them.

## Three months to production-ready

1. **A real payment provider** (for example Chapa or Telebirr) with signed webhooks and seat holds — the product cannot earn without it, and payment then happens outside the database lock.
2. **Email delivery of tickets** — attendees should not have to log in at the door.
3. **Cancellation and refunds** — events do get cancelled.
4. **Offline check-in with later sync** — venue networks fail at the worst moment. It needs careful conflict rules to keep single entry.
5. **Audit log of check-ins and event changes** — settles disputes.
6. **Ticket types and sales windows** (early bird, VIP) — the most requested organizer feature.
7. **Organizer exports and sales over time** — for accounting and planning.
8. **Browser end-to-end tests and a load test of on-sale traffic** — confirms behaviour under a real rush.
