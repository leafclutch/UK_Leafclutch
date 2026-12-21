import { expect, test } from "@playwright/test"

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100"

test.describe("the session routes", () => {
  test("sign-out clears the session and returns to the guard", async ({ page }) => {
    await page.goto("/login")
    await page.getByRole("button", { name: /Preview the panel with sample data/ }).click()
    await expect(page).toHaveURL(`${BASE}/`)

    const response = await page.request.post("/api/auth/sign-out", {
      headers: { origin: BASE },
    })
    expect(response.status()).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true })

    await page.goto("/projects")
    await expect(page).toHaveURL(/\/login\?reason=expired/)
  })

  test("sign-out refuses a cross-site caller", async ({ page }) => {
    const response = await page.request.post("/api/auth/sign-out", {
      headers: { origin: "https://evil.test" },
    })

    expect(response.status()).toBe(403)
  })

  test("the preview route refuses a cross-site caller without setting a session", async ({
    context,
    page,
  }) => {
    const response = await page.request.post("/api/auth/preview", {
      headers: { origin: "https://evil.test" },
    })

    expect(response.status()).toBe(403)
    expect((await context.cookies()).map((cookie) => cookie.name)).not.toContain("leafclutch_admin")
    await page.goto("/projects")
    await expect(page).toHaveURL(/\/login\?reason=expired/)
  })
})
