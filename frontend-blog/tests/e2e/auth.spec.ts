import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test.describe("admin auth", () => {
  test("redirects to login when visiting /admin unauthenticated", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
    await expect(page.getByRole("heading", { name: "เข้าสู่ระบบ" })).toBeVisible();
  });

  test("redirects a protected sub-route and preserves the target", async ({ page }) => {
    await page.goto("/admin/posts/new");
    await expect(page).toHaveURL(/\/admin\/login\?from=%2Fadmin%2Fposts%2Fnew/);
  });

  test("shows an error for wrong credentials", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("ชื่อผู้ใช้").fill("admin");
    await page.getByLabel("รหัสผ่าน").fill("nope");
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await expect(page.getByText("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง")).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("logs in with valid credentials and reaches the dashboard", async ({ page }) => {
    await login(page);
  });

  test("logout returns to the login screen", async ({ page }) => {
    await login(page);
    await page.getByRole("button", { name: "ออกจากระบบ" }).click();
    await expect(page).toHaveURL(/\/admin\/login/);
  });
});
