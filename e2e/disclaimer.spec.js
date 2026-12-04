import { test, expect } from "@playwright/test";
import { mockSupabaseAuth, mockApi, login } from "./helpers/mocks";

test("disclaimer stays dismissed after acknowledgement and reload", async ({
  page,
}) => {
  await mockSupabaseAuth(page);
  await mockApi(page);
  await login(page);

  await expect(page).toHaveURL(/\/dashboard$/);

  const dialog = page.getByRole("dialog", { name: "Important information" });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: /I understand/ }).click();
  await expect(dialog).not.toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(dialog).not.toBeVisible();
});
