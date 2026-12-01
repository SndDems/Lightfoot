import { expect, test } from "@playwright/test";

test("search filters narrow the results and live in the URL", async ({ page }) => {
  await page.goto("/stays?from=paris");
  const heading = page.getByRole("heading", { name: /within reach|No stays match/ });
  await expect(heading).toHaveText("16 stays within reach");

  await page.getByLabel("Travel time").selectOption("120");
  await expect(page).toHaveURL(/max_minutes=120/);
  await expect(heading).not.toHaveText("16 stays within reach");
});

test("the home page shows the closest stays from the remembered city", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await expect(main.getByText("Closest escapes from Paris")).toBeVisible();
  await expect(main.getByRole("link", { name: /See all 16 stays/ })).toBeVisible();
});

test("stay pages are described for search engines", async ({ page, request }) => {
  await page.goto("/stays/maison-de-la-baie?from=lyon&guests=4");
  // One canonical URL, whatever the search that led here.
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/stays\/maison-de-la-baie$/);
  const jsonLd = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}");
  expect(jsonLd).toMatchObject({ "@type": "LodgingBusiness", name: "Maison de la Baie" });

  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/stays/maison-de-la-baie</loc>");
});

test("an unknown stay shows the not-found page, kept out of search results", async ({ page }) => {
  await page.goto("/stays/nowhere-at-all");
  await expect(page.getByRole("heading", { name: "This path doesn't lead anywhere" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
});
