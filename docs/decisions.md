# Design decisions

Why Lightfoot is built the way it is, what each choice costs, and what I'd change at a larger scale.

## 1. Django for the domain, Next.js for the website

Lightfoot's hard parts are on the server. It plans journeys, estimates carbon, prices quotes and prevents double bookings. Curators also need a back office. Django brings the ORM, migrations, authentication and an admin that only needed a theme and a dashboard ([`config/admin_site.py`](../backend/config/admin_site.py)).

The website is Next.js with the App Router. Server Components query Django directly during rendering, so pages arrive with their content. That matters for SEO and for the first paint on a phone. Browser calls go through a `/api/*` rewrite in [`next.config.ts`](../frontend/next.config.ts), so Django's cookies are first-party on the site's own domain. That decision underpins how authentication works (section 3).

## 2. GraphQL next to REST

REST came first, for one client. GraphQL arrived with the mobile app:

- **Each client asks for what it renders.** A mobile search card needs nine fields and a short journey summary; the web card needs 16 fields plus the full journey. Both use the same `stays` query with a different selection.
- **One round trip per page.** The home page needs the closest stays, how many are within four hours and the platform's impact. That's [one query](../frontend/src/lib/queries.ts) with aliases, where REST needed three requests or a custom endpoint.
- **A typed contract.** The schema is committed ([`schema.graphql`](../backend/graphql_api/schema.graphql)), and a backend test fails if it's stale. The website and the app each run a test that validates every query they send against it. Renaming a field in Django breaks CI, not production.

What it costs, and how each cost is contained:

| Cost | Mitigation |
| --- | --- |
| No HTTP caching for POST queries | Caching happens where the work is: the search cache in Django (section 5), and `"use cache"` in Next.js for reference data. |
| N+1 queries from nested resolvers | Resolvers don't touch the ORM. They call the same services as REST, which prefetch, so a search is 3 queries whatever the selection. |
| One query can ask for a lot | Depth, alias and token limits, and paginated search (100 results at most). |
| Two APIs to maintain | Both are thin layers over [`stays/services.py`](../backend/stays/services.py) and [`stays/search.py`](../backend/stays/search.py), and a test checks they return the same results. |

**Why no mutations?** Signing in and booking stay on REST, where Django's session and CSRF protections are mature and tested. That keeps the GraphQL endpoint read-only and free of session state. So it's safe to exempt from CSRF and to open to other origins with CORS (for the app's web build), never with cookies.

**Why snake_case?** The schema uses the same names as the REST payloads and the models, so the web app's TypeScript types serve both APIs, and switching a page from REST to GraphQL changed no component. Switching to camelCase is one config flag.

## 3. Authentication: Django sessions, not JWTs

- The session lives in an `HttpOnly` cookie, so JavaScript can't read it, and an XSS bug can't steal it. Thanks to the `/api` proxy, it's a first-party cookie with `SameSite=Lax`.
- **CSRF:** Django's double-submit token. The site reads the `csrftoken` cookie and sends it back in `X-CSRFToken`. DRF only enforces CSRF for signed-in users, so the sign-in and sign-up views opt in explicitly. That blocks login CSRF, where an attacker's site signs you into the attacker's account.
- Sign-in is rate-limited (20 attempts a minute per client), and passwords go through Django's four validators. The email doubles as the username.
- **Sign-out is server-side:** the session is deleted, so there's no token left to expire or revoke.

Why not JWTs? They make sense across domains or between services. Here, one site talks to one API through its own proxy. Sessions give revocation and simplicity, without storing tokens in JavaScript.

**Mobile.** The app is read-only for now: it browses and compares, then hands over to the website to book. Booking in the app would need token authentication. I'd use short-lived access tokens with a refresh token stored in the platform's secure storage (expo-secure-store), issued by a dedicated endpoint, rather than cookies in a native HTTP client.

## 4. Bookings that can't collide

[`build_quote`](../backend/bookings/services.py) checks the dates (not in the past, at most a year ahead, at most 21 nights), the party size and the transport mode. Then it checks for overlapping confirmed bookings. Booking runs in a transaction that first locks the stay's row (`select_for_update`). On PostgreSQL, two people booking the same nights at once queue on that lock, and the second sees the first's booking (SQLite serialises writes anyway). A database constraint also guarantees check-out is after check-in.

A booking keeps a snapshot of its quote: prices, footprint, journey. Changing a price or an emission factor later never rewrites a traveller's history.

## 5. Caching search with versioned keys

See [performance.md](performance.md) for the measurements. Instead of working out which cached searches a change affects, every cache key includes version tokens that signals replace on each change. The catalogue version covers stays, cities and features. The availability version covers bookings, and only searches with dates include it, so a booking doesn't empty everyone's cache. Old entries are never read again and expire on their own. The cache is in-process in development and Redis in production, because invalidation must reach every worker.

## 6. The carbon model

Every emission factor lives in one file, [`stays/journeys.py`](../backend/stays/journeys.py), and the site publishes them on its "How we count" page. They're rounded averages in line with ADEME and the EEA. They're good for comparing options, but they're not certified accounting, and the site says so. Rail and coach journeys end at the stay's nearest station and add a real last mile. Car emissions are shared by the party, while train and coach emissions are per seat. The comparison is always against driving your own petrol car to a conventional hotel.

## 7. Rendering and SEO with Next.js

- **Cache Components (partial prerendering).** Each page's static shell is prerendered at build time. Whatever depends on the URL, the remembered home city (a cookie) or live data streams in behind `<Suspense>`. `next build` never needs the API.
- **Canonical URLs.** A stay page visited with `?from=lyon&guests=4` declares `/stays/<slug>` as canonical, so search engines index it once.
- **Sitemap.** Built per request and cached for an hour, so new stays appear without a rebuild.
- **Structured data.** Stay pages carry schema.org `LodgingBusiness` JSON-LD: address, coordinates, price range, and sustainability features as amenities. `<` is escaped so content can't close the script tag.
- **Share images.** Each stay gets its own, generated with `next/og`.
- **A known limit.** Because the shell streams first, an unknown stay can't return a real 404 status. It renders the not-found page with `noindex`, which keeps it out of search results.

## 8. The mobile app

The app uses Expo SDK 58 with Expo Router (file-based routes, like the website) and TanStack Query for server state. The search list loads ten stays at a time as you scroll (GraphQL `limit`/`offset`), with pull to refresh. It uses the same palette as the website, and coloured bands by landscape stand in for photos. Booking hands over to the website with the same search, rather than duplicating payment and accounts in two places.

## 9. Tests and CI

| Layer | Coverage | What's tested |
| --- | ---: | --- |
| Backend (59 tests) | 90% | Journey and carbon rules, search filters, quotes and validation, bookings and overlaps, auth and CSRF, the search cache and its invalidation, GraphQL (parity with REST, pagination, errors, limits), CORS, the curator admin and its permissions, the demo seed, and that the committed schema is current. |
| Website (41 tests) | 44% | The booking widget (quoting, debouncing, errors, booking with the CSRF token), the sign-in form (safe redirects, field errors), helpers, JSON-LD escaping, components, and every GraphQL query against the schema. |
| Mobile (16 tests) | 94% | Both screens against a fake API (search, filters, infinite scroll, errors, the hand-over to the website), the GraphQL client, components, and every query against the schema. |
| End-to-end (6 tests) | | In Chromium against the production build and a real Django API: sign up, book and cancel a stay; sign in; search filters; the home page; SEO tags and the sitemap; the not-found page. |

The website's unit coverage looks low because its pages are async Server Components, which Vitest can't render. The end-to-end tests cover those pages, along with what only a real browser shows: the `/api` proxy, session and CSRF cookies across two servers, and redirects. Each project fails CI if its coverage drops below a floor set just under today's level (88%, 40% and 90% of lines).

CI also runs Ruff, ESLint and TypeScript, checks that migrations match the models, runs Django's `check --deploy` with production settings, builds the website without an API, runs `expo-doctor`, and posts the search benchmark and coverage to the run's summary.

## 10. At a larger scale

- **PostgreSQL**, so the booking lock is a real row lock (SQLite serialises writes instead), with an exclusion constraint on booking date ranges to enforce no-overlap in the database itself.
- **Search:** a geographic pre-filter in SQL, then journeys precomputed per departure city and stay.
- **Mobile booking:** token authentication (section 3), then GraphQL mutations, or the REST endpoints behind tokens.
- **Observability:** request tracing and per-query timing, so the next slow path shows up in a dashboard rather than in a profiler session.
