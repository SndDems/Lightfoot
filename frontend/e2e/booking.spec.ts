import { expect, test } from "@playwright/test";

test("a new traveller finds a stay, books it with the journey, then cancels", async ({ page }) => {
  await page.goto("/stays?from=lyon");
  await expect(page.getByRole("heading", { name: /stays within reach/ })).toBeVisible();
  // The stay's card (the distance map links to it too).
  await page.getByRole("link", { name: /^Illustration of Moulin de la Cisse/ }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Moulin de la Cisse" })).toBeVisible();
  // The widget quotes the first free weekend straight away.
  await expect(page.getByText("Total", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sign in to book" }).click();

  // Signing up from there brings the traveller back to the stay.
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/register\?next=/);
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Email").fill(`ada-${Date.now()}@example.com`);
  await page.getByLabel("Password").fill("slow-trains-and-sea-air");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/stays\/moulin-de-la-cisse/);

  await page.getByRole("button", { name: "Book stay + journey" }).click();
  await expect(page).toHaveURL(/\/trips\?booked=LF-/);
  await expect(page.getByRole("status")).toContainText("You're going to Moulin de la Cisse!");

  const trip = page.getByRole("listitem").filter({ hasText: "Moulin de la Cisse" });
  await expect(trip.getByText("confirmed", { exact: true })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await trip.getByRole("button", { name: "Cancel trip" }).click();
  await expect(trip.getByText("cancelled", { exact: true })).toBeVisible();
  await expect(trip.getByRole("button", { name: "Cancel trip" })).toHaveCount(0);
});

test("a wrong password is refused; the demo traveller then sees their trips", async ({ page }) => {
  await page.goto("/login");
  const form = page.locator("form");
  await form.getByLabel("Email").fill("demo@lightfoot.test");
  await form.getByLabel("Password").fill("not-the-password");
  await form.getByRole("button", { name: "Sign in" }).click();
  await expect(form.getByRole("alert")).toHaveText("That email and password don't match an account.");

  await form.getByLabel("Password").fill("walk-lightly-2026");
  await form.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/trips$/);
  await expect(page.getByRole("heading", { name: "My trips" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: /LF-[A-Z0-9]{6}/ })).toHaveCount(3);
});
