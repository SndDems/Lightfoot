// End-to-end tests: a real browser against the production build of the site
// and a real Django API on a fresh, seeded database.
//
//   npm run test:e2e                               (Python on your PATH)
//   PYTHON=.venv\Scripts\python npm run test:e2e   (Windows venv, relative to backend/)
import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Ports apart from the usual dev servers (8000, 3000), so both can run at once.
const API_URL = "http://127.0.0.1:8100";
const SITE_URL = "http://127.0.0.1:3100";
const python = process.env.PYTHON ?? "python";
const database = `sqlite:///${path.join(os.tmpdir(), "lightfoot-e2e.sqlite3").replaceAll("\\", "/")}`;

export default defineConfig({
  testDir: "e2e",
  workers: 1, // the tests share one database
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: SITE_URL,
    locale: "en-GB",
    timezoneId: "Europe/Paris",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      name: "API",
      cwd: "../backend",
      // A clean database every run: migrate, empty it, then load the demo content.
      command: [
        `${python} manage.py migrate --noinput`,
        `${python} manage.py flush --noinput`,
        `${python} manage.py seed --demo-accounts`,
        `${python} manage.py runserver 127.0.0.1:8100 --noreload`,
      ].join(" && "),
      url: `${API_URL}/health`,
      env: { DATABASE_URL: database, DJANGO_DEBUG: "true", DJANGO_CSRF_TRUSTED_ORIGINS: SITE_URL },
      timeout: 120_000,
    },
    {
      name: "Website",
      command: "npm run build && npx next start --hostname 127.0.0.1 --port 3100",
      url: `${SITE_URL}/robots.txt`,
      env: { API_URL, SITE_URL },
      timeout: 300_000,
    },
  ],
});
