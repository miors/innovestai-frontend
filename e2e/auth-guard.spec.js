import { test, expect } from "@playwright/test";

test("logged-out user is redirected to /auth from /dashboard", async ({
  page,
}) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/auth$/);
});

test("unknown routes end up on /auth when logged out", async ({ page }) => {
  await page.goto("/does-not-exist");
  await expect(page).toHaveURL(/\/auth$/);
});
