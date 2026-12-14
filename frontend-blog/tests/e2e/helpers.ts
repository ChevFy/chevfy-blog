import { expect, type Page } from "@playwright/test";

/** Log in through the real login form and land on the dashboard. */
export async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("ชื่อผู้ใช้").fill("admin");
  await page.getByLabel("รหัสผ่าน").fill("chevfy2026");
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(
    page.getByRole("heading", { name: "บทความทั้งหมด" }),
  ).toBeVisible();
}
