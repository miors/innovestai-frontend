import { test, expect } from "@playwright/test";
import { mockSupabaseAuth, mockApi, login } from "./helpers/mocks";

test("user can log in and reach the dashboard", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page);
  await login(page);

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("AAPL").first()).toBeVisible();
});

test("wrong credentials show an error and stay on /auth", async ({ page }) => {
  await mockSupabaseAuth(page, { fail: true });
  await login(page);

  await expect(page.getByText("Invalid login credentials")).toBeVisible();
  await expect(page).toHaveURL(/\/auth$/);
});

test("can toggle between log in and sign up", async ({ page }) => {
  await page.goto("/auth");
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Create account" }),
  ).toBeVisible();
});
