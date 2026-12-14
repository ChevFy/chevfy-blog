import { test, expect, type Page } from "@playwright/test";
import { login } from "./helpers";

// The full CRUD flow requires a live backend end-to-end: a real Supabase
// session (login) AND the /api/admin/* route handlers backed by a reachable
// Postgres. The default env has placeholder creds, so every test here is
// deploy-gated. Set E2E_LIVE_BACKEND=1 against a staging/real backend to run.
const LIVE_BACKEND = process.env.E2E_LIVE_BACKEND === "1";
test.describe.configure({ mode: "serial" });
test.skip(
  !LIVE_BACKEND,
  "requires live Supabase + DB (admin session + /api/admin/* CRUD) — deploy-gated (set E2E_LIVE_BACKEND=1)",
);

// Create a post through the editor. Returns its title.
async function createPost(
  page: Page,
  opts: { title: string; body: string; publish: boolean },
) {
  await page.getByRole("link", { name: "เขียนบทความใหม่" }).click();
  await expect(page).toHaveURL(/\/admin\/posts\/new/);

  await page.getByLabel("ชื่อบทความ").fill(opts.title);
  await page.getByPlaceholder("## หัวข้อ").fill(opts.body);
  await page
    .getByRole("button", { name: opts.publish ? "เผยแพร่" : "บันทึกฉบับร่าง" })
    .click();

  await expect(page).toHaveURL(/\/admin$/);
}

test.beforeEach(async ({ page }) => {
  await login(page);
});

test("creates a published post and shows it in the dashboard", async ({ page }) => {
  const title = `E2E สร้าง ${Date.now()}`;
  await createPost(page, { title, body: "## หัวข้อ\n\nเนื้อหาทดสอบ", publish: true });

  const row = page.locator("li", { hasText: title });
  await expect(row).toBeVisible();
  await expect(row.getByText("เผยแพร่แล้ว")).toBeVisible();
});

test("markdown preview renders converted HTML", async ({ page }) => {
  await page.getByRole("link", { name: "เขียนบทความใหม่" }).click();
  await page.getByPlaceholder("## หัวข้อ").fill("## สวัสดี\n\n**ตัวหนา**");
  await page.getByRole("button", { name: "พรีวิว" }).click();

  const preview = page.locator(".prose-blog");
  await expect(preview.getByRole("heading", { name: "สวัสดี" })).toBeVisible();
  await expect(preview.locator("strong", { hasText: "ตัวหนา" })).toBeVisible();
});

test("edits an existing post title", async ({ page }) => {
  const title = `E2E แก้ไข ${Date.now()}`;
  await createPost(page, { title, body: "เนื้อหา", publish: true });

  const row = page.locator("li", { hasText: title });
  await row.getByRole("link", { name: "แก้ไข" }).click();
  await expect(page).toHaveURL(/\/admin\/posts\/.+\/edit/);

  const newTitle = `${title} (แก้แล้ว)`;
  await page.getByLabel("ชื่อบทความ").fill(newTitle);
  await page.getByRole("button", { name: "เผยแพร่" }).click();

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.locator("li", { hasText: newTitle })).toBeVisible();
});

test("toggles a draft to published from the dashboard", async ({ page }) => {
  const title = `E2E สลับ ${Date.now()}`;
  await createPost(page, { title, body: "เนื้อหา", publish: false });

  const row = page.locator("li", { hasText: title });
  await expect(row.getByText("ฉบับร่าง")).toBeVisible();

  await row.getByRole("button", { name: "เผยแพร่" }).click();
  await expect(row.getByText("เผยแพร่แล้ว")).toBeVisible();
});

test("deletes a post after confirming", async ({ page }) => {
  const title = `E2E ลบ ${Date.now()}`;
  await createPost(page, { title, body: "เนื้อหา", publish: true });

  const row = page.locator("li", { hasText: title });
  await row.getByRole("button", { name: "ลบ" }).click();

  const dialog = page.getByRole("dialog", { name: "ยืนยันการลบบทความ" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "ลบ" }).click();

  await expect(page.locator("li", { hasText: title })).toHaveCount(0);
});
