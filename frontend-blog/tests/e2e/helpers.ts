import { expect, type Page } from "@playwright/test";

/**
 * Admin credentials for E2E. The rewired login uses Supabase Auth
 * (email + password), so a *successful* login requires a live Supabase
 * project + an allowlisted admin user — these are deploy-gated.
 * Override via env when running against a real/staging backend.
 */
export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@chevfy.dev";
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "chevfy2026";

/**
 * Log in through the real Supabase email/password form and land on the
 * dashboard. Only succeeds against a live Supabase backend with the admin
 * user seeded — callers that depend on a session must be skipped when the
 * backend is absent (see the deploy-gated describe blocks).
 */
export async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("อีเมล").fill(ADMIN_EMAIL);
  await page.getByLabel("รหัสผ่าน").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(
    page.getByRole("heading", { name: "บทความทั้งหมด" }),
  ).toBeVisible();
}
