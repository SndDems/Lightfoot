# Lightfoot

A booking platform for authentic, sustainable stays close to home. Every booking includes a low-carbon journey to get there. Travellers start from their home city and see curated stays they can reach by train, coach, bike or shared electric car. Each option shows its CO₂e footprint next to driving to a conventional hotel.

- **Backend:** Django 6.1 + Django REST Framework (`backend/`)
- **Frontend:** Next.js 16 (App Router, React 19, Tailwind CSS 4) (`frontend/`)

## Quick start (Windows)

First-time setup:

```bat
cd backend
py -3.13 -m venv .venv            :: or the full path to python.exe
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python manage.py migrate
.venv\Scripts\python manage.py seed

cd ..\frontend
npm install
```

Then run `dev.cmd` from the project root, or start the two servers yourself:

```bat
cd backend  && .venv\Scripts\python manage.py runserver 127.0.0.1:8000
cd frontend && npm run dev
```

| What | URL |
| --- | --- |
| Website | http://localhost:3000 |
| Curator admin (add/edit/publish stays) | http://127.0.0.1:8000/admin/ |
| Browsable API | http://127.0.0.1:8000/api/stays?from=paris |

`seed` creates two development accounts (only when `DJANGO_DEBUG` is on):

| Role | Email | Password |
| --- | --- | --- |
| Traveller | `demo@lightfoot.test` | `walk-lightly-2026` |
| Curator (admin) | `admin@lightfoot.test` | `curate-lightly-2026` |

The 16 stays, their hosts and their stories are fictional demo content. Payments are simulated.

## How it fits together

```
Browser ──► Next.js (localhost:3000)
              │  Server Components fetch Django directly (API_URL)
              │  Browser calls go to /api/* and are proxied to Django,
              │  so session + CSRF cookies are same-origin
              ▼
            Django REST API (127.0.0.1:8000) ──► SQLite (PostgreSQL in production)
```

### Backend (`backend/`)

| App | Responsibility |
| --- | --- |
| `stays` | Stays, sustainability features, departure cities; search and detail API; the journey and carbon engine in [`stays/journeys.py`](backend/stays/journeys.py) |
| `bookings` | Quotes and bookings ([`bookings/services.py`](backend/bookings/services.py)), overlap protection and cancellation |
| `accounts` | Email/password sign-up and sign-in using Django sessions, with CSRF protection and rate limiting |

**Curator admin.** Django's admin with Lightfoot's look. [`config/admin_site.py`](backend/config/admin_site.py) adds the dashboard (key numbers, upcoming arrivals), [`templates/admin/`](backend/templates/admin/) overrides the header, home page and login, and [`static/lightfoot/admin.css`](backend/static/lightfoot/admin.css) holds the theme, including dark mode. Its fonts (Inter and Fraunces, SIL OFL) are self-hosted, so the admin makes no third-party requests.

API endpoints (no trailing slashes):

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/catalog` | Origins, features, stay types, landscapes |
| GET | `/api/stays?from=&guests=&max_minutes=&type=&landscape=&features=&check_in=&check_out=&sort=` | `sort` = time, carbon, price, eco |
| GET | `/api/stays/<slug>?from=&guests=` | Includes every journey option and booked dates |
| POST | `/api/quote` | Price + footprint, no account needed |
| GET / POST | `/api/bookings` | Signed-in users only |
| POST | `/api/bookings/<reference>/cancel` | |
| GET | `/api/methodology`, `/api/impact` | Carbon assumptions; platform totals |
| GET / POST | `/api/auth/csrf`, `me`, `register`, `login`, `logout` | |

**Carbon model.** Each journey runs from home to the stay's nearest station by rail or coach, then covers the last mile by walking, lent bikes, a host pickup or a local bus. Car and bike trips go directly to the door. Emissions use rounded, ADEME/EEA-style factors per passenger-km (rail, coach) or per vehicle-km shared by the party (cars). The comparison case is your own petrol car plus a conventional hotel (20 kg CO₂e per night). All the factors live in one file and are published on the site's "How we count" page. They are estimates for comparing options, not certified accounting.

### Frontend (`frontend/src/`)

| Path | What |
| --- | --- |
| `app/page.tsx` | Home: search, "closest escapes" from your city, how it works |
| `app/stays/page.tsx` | Search with filters, sorting and a "distance from home" map |
| `app/stays/[slug]/page.tsx` | Stay detail, sustainability features, journey comparison, booking widget |
| `app/trips`, `app/login`, `app/register`, `app/methodology` | Account and info pages |
| `components/BookingWidget.tsx` | Live quote as dates, travellers or transport change |
| `components/StayArt.tsx` | Generated illustrations for each stay (stand-ins until hosts upload photos) |
| `lib/api.ts` / `lib/client.ts` | Server-side and browser-side API helpers |

The app uses Next 16's Cache Components: pages prerender a static shell, and anything that depends on the URL, the remembered home city (`lf_origin` cookie) or live data streams in through `<Suspense>`. `next build` doesn't need the API to be running.

## Tests and checks

```bat
cd backend  && .venv\Scripts\python manage.py test
cd frontend && npm run lint && npx tsc --noEmit && npm run build
```

## Configuration

| Variable | Where | Default |
| --- | --- | --- |
| `DJANGO_DEBUG` | backend | `True` |
| `DJANGO_SECRET_KEY` | backend | dev key (required when debug is off) |
| `DJANGO_ALLOWED_HOSTS` | backend | `localhost,127.0.0.1` |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | backend | `http://localhost:3000,http://127.0.0.1:3000` |
| `FRONTEND_URL` | backend (admin "View site" link) | `http://localhost:3000` |
| `API_URL` | frontend | `http://127.0.0.1:8000` |
| `ADMIN_URL` | frontend | `http://127.0.0.1:8000/admin/` |

## Before going live

- Switch to PostgreSQL (row locks then fully protect against double bookings), set the production env vars and serve over HTTPS.
- Connect a payment provider (e.g. Stripe) and real rail/coach booking APIs in place of the estimated fares.
- Let hosts upload photos, and add availability calendars and confirmation emails.
- Have the emission factors reviewed against the latest ADEME/EEA data for your markets.
