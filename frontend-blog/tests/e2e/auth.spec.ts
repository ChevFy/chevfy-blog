import { test, expect } from "@playwright/test";
import { login } from "./helpers";

// Set E2E_LIVE_BACKEND=1 (with a reachable Supabase + seeded admin user) to
// enable the login/logout flows below. By default the env has placeholder
// Supabase creds, so any sign-in request fails — those tests are deploy-gated.
const LIVE_BACKEND = process.env.E2E_LIVE_BACKEND === "1";

test.describe("admin auth", () => {
  // UX gate — middleware redirect. Backend-independent: when Supabase env is
  // absent/placeholder the middleware still redirects protected paths to login.
  test("redirects to login when visiting /admin unauthenticated", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
    await expect(page.getByRole("heading", { name: "เข้าสู่ระบบ" })).toBeVisible();
  });

  test("redirects a protected sub-route and preserves the target", async ({ page }) => {
    await page.goto("/admin/posts/new");
    await expect(page).toHaveURL(/\/admin\/login\?from=%2Fadmin%2Fposts%2Fnew/);
  });

  // Backend-independent: a sign-in against unreachable/placeholder Supabase
  // always fails, so the error surfaces regardless of credentials.
  test("shows an error for wrong credentials", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("อีเมล").fill("nobody@example.com");
    await page.getByLabel("รหัสผ่าน").fill("nope");
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await expect(page.getByText("อีเมลหรือรหัสผ่านไม่ถูกต้อง")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  // Requires live Supabase/DB + seeded admin user — deploy-gated.
  test.describe("live-backend login", () => {
    test.skip(
      !LIVE_BACKEND,
      "requires live Supabase + seeded admin user — deploy-gated (set E2E_LIVE_BACKEND=1)",
    );

    test("logs in with valid credentials and reaches the dashboard", async ({ page }) => {
      await login(page);
    });

    test("logout returns to the login screen", async ({ page }) => {
      await login(page);
      await page.getByRole("button", { name: "ออกจากระบบ" }).click();
      await expect(page).toHaveURL(/\/admin\/login/);
    });
  });
});
