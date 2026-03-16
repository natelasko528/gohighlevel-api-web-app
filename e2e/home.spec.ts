import { test, expect } from "@playwright/test";

test.describe("Home and auth flows", () => {
  test("landing page loads and shows app title", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /GoHighLevel Management/i })
    ).toBeVisible();
  });

  test("login page is reachable", async ({ page }) => {
    const res = await page.goto("/login");
    expect(res?.status()).toBeLessThan(500);
    await expect(page).toHaveURL(/\/login/);
    const heading = page.getByRole("heading", { name: /sign in|log in/i });
    await expect(heading).toBeVisible({ timeout: 5000 });
  });

  test("connect page redirects to login when unauthenticated or shows connect CTA", async ({
    page,
  }) => {
    const res = await page.goto("/connect");
    expect(res?.status()).toBeLessThan(500);
    const url = page.url();
    const onLogin = /\/login/.test(url);
    const onConnect = /\/connect/.test(url);
    expect(onLogin || onConnect).toBe(true);
    if (onConnect) {
      await expect(
        page.getByRole("heading", { name: /connect.*GoHighLevel/i })
      ).toBeVisible({ timeout: 5000 });
    }
  });
});
