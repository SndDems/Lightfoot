# Deploying Lightfoot

The website goes on **Vercel** and the Django API on **Render**'s free plan. Both read the repository directly, so the whole setup is a few forms to fill in. The API is a plain Docker image ([`backend/Dockerfile`](../backend/Dockerfile)), so any container host works too.

```
Browser ──► Vercel (Next.js) ──/api/* rewrite──► Render (Django, Docker)
Phone   ──────────── /api/graphql ─────────────►
```

## 1. The API on Render

1. In Render, choose **New → Blueprint** and pick this repository. Render reads [`render.yaml`](../render.yaml) and proposes a `lightfoot-api` web service.
2. Leave `FRONTEND_URL`, `DJANGO_CSRF_TRUSTED_ORIGINS` and `DJANGO_CORS_ALLOWED_ORIGINS` empty for now, and deploy.
3. Note the service URL, for example `https://lightfoot-api.onrender.com`. Check that `/health` answers `ok`, and that `/api/graphql` answers a query:

   ```bash
   curl -s https://lightfoot-api.onrender.com/api/graphql \
     -H 'Content-Type: application/json' \
     -d '{"query":"{ impact { stays trips } }"}'
   ```

On each start, the container migrates the database and runs `seed --demo-accounts`. That loads the stays, a demo traveller with three upcoming trips, and a **read-only** curator account, so the public demo can share both sets of credentials.

## 2. The website on Vercel

1. In Vercel, choose **Add New → Project**, import this repository and set **Root Directory** to `frontend`. Vercel detects Next.js.
2. Add the environment variables:

   | Variable | Value |
   | --- | --- |
   | `API_URL` | `https://lightfoot-api.onrender.com` |
   | `ADMIN_URL` | `https://lightfoot-api.onrender.com/admin/` |

   `SITE_URL` is optional: canonical URLs, the sitemap and share images fall back to Vercel's production URL.
3. Deploy, and note the site's URL, for example `https://lightfoot.vercel.app`.

The build doesn't call the API, so it succeeds even while Render is asleep.

## 3. Connect the two

Back in Render, set the variables you left empty to the Vercel URL, then redeploy:

| Variable | Value | Why |
| --- | --- | --- |
| `FRONTEND_URL` | `https://lightfoot.vercel.app` | The admin's "View site" link |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | `https://lightfoot.vercel.app` | Sign-in and booking forms post through the Vercel proxy with this origin |
| `DJANGO_CORS_ALLOWED_ORIGINS` | `https://lightfoot.vercel.app` | Only needed if you host the mobile app's web build; harmless otherwise |

Then put the site's URL at the top of the README.

## 4. The mobile app

Point the app at the deployed API and open it in Expo Go:

```bash
cd mobile
EXPO_PUBLIC_API_URL=https://lightfoot-api.onrender.com \
EXPO_PUBLIC_WEB_URL=https://lightfoot.vercel.app \
npx expo start
```

## Free-plan trade-offs

- **Cold starts.** A free Render instance sleeps after about 15 minutes without traffic; the next visitor waits roughly a minute while it wakes up.
- **The demo resets.** Without `DATABASE_URL`, the API uses SQLite on the container's disk, which is wiped when the instance restarts. The demo then starts fresh, re-seeded with the same content.
- **One worker.** `WEB_CONCURRENCY=1` because the search cache lives in each process's memory. With several workers, one worker wouldn't see another's invalidation.

For a lasting deployment, add a Postgres database (`DATABASE_URL`, e.g. Render Postgres or Neon) and Redis (`REDIS_URL`, e.g. Render Key Value). After that, you can raise `WEB_CONCURRENCY`.
