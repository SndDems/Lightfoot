# Lightfoot

[![CI](https://github.com/SndDems/Lightfoot/actions/workflows/ci.yml/badge.svg)](https://github.com/SndDems/Lightfoot/actions/workflows/ci.yml)

Lightfoot books authentic, sustainable stays close to home, with the low-carbon journey there included. Travellers start from their city and compare train, coach, bike and shared electric car by time, price and CO₂e, next to driving their own car.

**▶ Live demo: [lightfoot-omega.vercel.app](https://lightfoot-omega.vercel.app)**. Sign in as `demo@lightfoot.test` / `walk-lightly-2026` to book, or browse the [curator admin](https://lightfoot-api.onrender.com/admin/) as `admin@lightfoot.test` / `curate-lightly-2026` (read-only). The API runs on Render's free plan and sleeps when idle, so the first page can take about a minute to load.

**Website** (Next.js) · **Mobile app** (React Native, Expo) · **API** (Django, GraphQL + REST) · **CI** on every push

![The Lightfoot home page](docs/screenshots/web-home.png)

## Highlights

- **Search made 11× faster, then 75× with caching.** On 1,933 stays, a search from Paris went from 1,882 ms to 166 ms, and to 25 ms when cached. Each step was profiled and benchmarked, and has its own commit. → [Search performance](docs/performance.md)
- **One GraphQL schema for web and mobile.** Each client asks for the fields it renders, and the home page loads in one request. The schema is committed, and both clients test every query against it. → [Why GraphQL, and why REST stays](docs/decisions.md#2-graphql-next-to-rest)
- **SEO with Next.js.** Partial prerendering, canonical URLs, a live sitemap, schema.org JSON-LD and generated share images.
- **Security by default.** Session authentication through a same-origin proxy, CSRF on every write, rate-limited sign-in, and a GraphQL API that's read-only and capped in depth and size. → [Authentication](docs/decisions.md#3-authentication-django-sessions-not-jwts)
- **122 tests, from functions to a real browser.** 59 backend tests (90% line coverage), 41 web tests and 16 mobile tests (94%), plus 6 end-to-end tests that sign up, book and cancel a stay in Chromium against the real API. CI also runs lint, type checks, Django's deployment checks, a production build and the search benchmark, and fails if coverage drops. → [Testing](docs/decisions.md#9-tests-and-ci)

## Screenshots

| Search from Lyon | Every way to get there |
| --- | --- |
| ![Search results with filters and a distance map](docs/screenshots/web-search.png) | ![Journey comparison and live quote](docs/screenshots/web-stay-journeys.png) |
| **My trips** | **Curator admin** |
| ![A traveller's trips with their footprint](docs/screenshots/web-trips.png) | ![Admin dashboard with key numbers and upcoming arrivals](docs/screenshots/admin-dashboard.png) |

<p align="center">
  <img src="docs/screenshots/mobile-search.png" alt="Mobile app: stays within reach of Paris" width="260">
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-journeys.png" alt="Mobile app: journey options to a stay" width="260">
</p>

## Architecture

```mermaid
flowchart LR
    browser(["Browser"]) --> web
    phone(["Phone"]) --> app

    subgraph clients["Clients"]
        web["Website<br/>Next.js 16 · React 19<br/>(Vercel)"]
        app["Mobile app<br/>React Native · Expo<br/>TanStack Query"]
    end

    subgraph api["Django API (Docker)"]
        gql["/api/graphql<br/>Strawberry · read-only"]
        rest["REST · DRF<br/>sign-in, quotes, bookings"]
        services["Services<br/>search · journeys & carbon · quotes"]
        admin["Curator admin"]
    end

    web -- "GraphQL<br/>(Server Components)" --> gql
    web -- "/api/* proxy<br/>session + CSRF" --> rest
    app -- "GraphQL" --> gql
    gql --> services
    rest --> services
    services --> db[("SQLite / PostgreSQL")]
    admin --> db
    services --> cache[("Search cache<br/>in-process / Redis")]
```

- **Website.** Server Components query GraphQL during rendering. Browser calls go through the site's own `/api/*` proxy, so Django's session and CSRF cookies stay same-origin.
- **Mobile app.** Uses the same GraphQL schema with smaller selections. It hands over to the website to book.
- **API.** Both APIs are thin layers over the same services, so they share the search cache and return the same numbers.

## Quick start

You need Python 3.13 and Node.js 24 or later.

```bash
# API: http://127.0.0.1:8000 (admin at /admin/, GraphiQL at /api/graphql)
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed --demo-accounts
python manage.py runserver 127.0.0.1:8000

# Website: http://localhost:3000
cd frontend && npm install && npm run dev

# Mobile app: press w for the browser, or scan the QR code with Expo Go
cd mobile && npm install && npx expo start
```

On Windows, `dev.cmd` starts the API and the website in their own windows.

`seed --demo-accounts` loads 16 fictional stays and creates two accounts. The traveller has three upcoming trips.

| Role | Email | Password |
| --- | --- | --- |
| Traveller | `demo@lightfoot.test` | `walk-lightly-2026` |
| Curator (admin) | `admin@lightfoot.test` | `curate-lightly-2026` |

With `DJANGO_DEBUG` off, as on a public demo, the curator can view the whole admin but change nothing. Payments are simulated.

## How it fits together

### Backend (`backend/`)

| App | Responsibility |
| --- | --- |
| `stays` | Stays, sustainability features and departure cities. Search with its cache ([`search.py`](backend/stays/search.py)), and the journey and carbon engine ([`journeys.py`](backend/stays/journeys.py)). |
| `bookings` | Quotes and bookings ([`services.py`](backend/bookings/services.py)), overlap protection and cancellation. |
| `accounts` | Email and password sign-up and sign-in on Django sessions, with CSRF protection and rate limiting. |
| `graphql_api` | The GraphQL schema ([`schema.graphql`](backend/graphql_api/schema.graphql)): search, stay pages, quotes and reference data. |

**GraphQL** at `/api/graphql`, read-only:

```graphql
{
  stays(search: { origin: "lyon", max_minutes: 180, sort: "carbon" }, limit: 5) {
    count
    results { name region eco_score journey { label duration_minutes co2e_kg_per_person } }
  }
}
```

**REST** endpoints (no trailing slashes):

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/catalog` | Origins, features, stay types, landscapes |
| GET | `/api/stays?from=&guests=&max_minutes=&type=&landscape=&features=&check_in=&check_out=&sort=` | `sort` = time, carbon, price, eco |
| GET | `/api/stays/<slug>?from=&guests=` | Every journey option and the booked dates |
| POST | `/api/quote` | Price and footprint, no account needed |
| GET / POST | `/api/bookings` | Signed-in users only |
| POST | `/api/bookings/<reference>/cancel` | |
| GET | `/api/methodology`, `/api/impact` | Carbon assumptions, platform totals |
| GET / POST | `/api/auth/csrf`, `me`, `register`, `login`, `logout` | |

**Carbon model.** Each journey runs from home to the stay's nearest station by rail or coach, then covers the last mile by walking, lent bikes, a host pickup or a local bus. Car and bike trips go straight to the door. Emissions use rounded, ADEME/EEA-style factors per passenger-km (rail, coach) or per vehicle-km shared by the party (cars). The comparison is driving your own petrol car to a conventional hotel (20 kg CO₂e a night). The factors live in one file, and the site publishes them on its "How we count" page. They're estimates for comparing options, not certified accounting.

**Curator admin.** Django's admin with Lightfoot's look:
- [`config/admin_site.py`](backend/config/admin_site.py) adds the dashboard: key numbers and upcoming arrivals.
- [`templates/admin/`](backend/templates/admin/) overrides the header, the home page and the login page.
- [`static/lightfoot/admin.css`](backend/static/lightfoot/admin.css) holds the theme, including dark mode.

Its fonts (Inter and Fraunces, SIL OFL) are self-hosted, so the admin makes no third-party requests.

### Website (`frontend/src/`)

| Path | What |
| --- | --- |
| `app/page.tsx` | Home: search, closest escapes from your city, how it works |
| `app/stays/page.tsx` | Search with filters, sorting and a "distance from home" map |
| `app/stays/[slug]/page.tsx` | Stay page: features, journey comparison, booking widget, JSON-LD |
| `app/trips`, `app/login`, `app/register`, `app/methodology` | Account and information pages |
| `app/sitemap.ts`, `app/robots.ts`, `opengraph-image.tsx` | SEO: sitemap, crawler rules, share images |
| `lib/queries.ts` / `lib/api.ts` | GraphQL documents and the server-side data functions |
| `lib/client.ts` | Browser calls to REST (sign-in, quotes, bookings) |

The site uses Next.js 16's Cache Components. Each page prerenders a static shell, and anything that depends on the URL, the remembered home city (`lf_origin` cookie) or live data streams in through `<Suspense>`. `next build` doesn't need the API.

### Mobile app (`mobile/`)

Expo SDK 58 with Expo Router and TanStack Query:
- [`app/index.tsx`](mobile/app/index.tsx) searches from a departure city, with infinite scroll and pull to refresh.
- [`app/stays/[slug].tsx`](mobile/app/stays/[slug].tsx) shows a stay and every way to get there.
- Queries live in [`src/api/queries.ts`](mobile/src/api/queries.ts).

## Tests and checks

```bash
cd backend  && pip install -r requirements-dev.txt          # Ruff and coverage
cd backend  && ruff check . && coverage run manage.py test && coverage report
cd frontend && npm run lint && npm run typecheck && npm run test:coverage && npm run build
cd frontend && npm run test:e2e   # starts Django and the production site on ports 8100 and 3100
cd mobile   && npm run typecheck && npm run test:coverage
cd backend  && python manage.py benchmark_search            # search timings on 2,000 generated stays
```

`test:e2e` runs `python` from your PATH; to use the backend's virtualenv, set `PYTHON=.venv/bin/python` (on Windows, `PYTHON=.venv\Scripts\python`).

[CI](.github/workflows/ci.yml) runs all of these on every push, plus Django's `check --deploy` with production settings and `expo-doctor`.

## Configuration

| Variable | Where | Default |
| --- | --- | --- |
| `DJANGO_DEBUG` | backend | `True` |
| `DJANGO_SECRET_KEY` | backend | dev key (required when debug is off) |
| `DJANGO_ALLOWED_HOSTS` | backend | `localhost,127.0.0.1` |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | backend | `http://localhost:3000,http://127.0.0.1:3000` |
| `DJANGO_CORS_ALLOWED_ORIGINS` | backend (GraphQL only) | `http://localhost:8081,http://127.0.0.1:8081` |
| `DATABASE_URL` | backend | SQLite in `backend/db.sqlite3` |
| `REDIS_URL` | backend (search cache) | in-process cache |
| `FRONTEND_URL` | backend (admin "View site" link) | `http://localhost:3000` |
| `API_URL` | frontend | `http://127.0.0.1:8000` |
| `ADMIN_URL` | frontend | `http://127.0.0.1:8000/admin/` |
| `SITE_URL` | frontend (canonical URLs, sitemap; set at build time) | Vercel's production URL, else `http://localhost:3000` |
| `EXPO_PUBLIC_API_URL` | mobile | `http://127.0.0.1:8000` |
| `EXPO_PUBLIC_WEB_URL` | mobile ("Book on the web") | `http://localhost:3000` |

## Deployment

The website goes on Vercel and the API on Render's free plan, using the [Dockerfile](backend/Dockerfile) and [`render.yaml`](render.yaml). The steps and the free plan's trade-offs are in [docs/deploy.md](docs/deploy.md).

## Before a real launch

- Move to PostgreSQL and Redis, and add an exclusion constraint so overlapping bookings are impossible at the database level.
- Connect a payment provider (e.g. Stripe), and real rail and coach booking APIs in place of the estimated fares.
- Add token authentication so the app can book, not just browse.
- Let hosts upload photos, and add availability calendars and confirmation emails.
- Have the emission factors reviewed against the latest ADEME/EEA data for your markets.

More in [docs/decisions.md](docs/decisions.md).
