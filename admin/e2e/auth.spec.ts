import { expect, type Page, test } from "@playwright/test"

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100"

/** Sign in through the local preview so the journey needs no Supabase project. */
async function previewSignIn(page: Page) {
  await page.goto("/login")
  await page.getByRole("button", { name: /Preview the panel with sample data/ }).click()
}

test.describe("the sign-in guard", () => {
  test("sends an unauthenticated visitor to the sign-in page and says why", async ({ page }) => {
    await page.goto("/projects")

    await expect(page).toHaveURL(/\/login\?reason=expired/)
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible()
  })

  test("rejects a tampered session cookie", async ({ context, page }) => {
    await context.addCookies([{ name: "leafclutch_admin", value: "not.a.signed.value", url: BASE }])

    await page.goto("/projects")

    await expect(page).toHaveURL(/\/login\?reason=expired/)
  })

  test("keeps a signed-in visitor away from the sign-in page", async ({ page }) => {
    await previewSignIn(page)
    await expect(page).toHaveURL(`${BASE}/`)

    await page.goto("/login")

    await expect(page).toHaveURL(`${BASE}/`)
  })
})

test.describe("the sign-in page", () => {
  test("offers preview access and the reset link in preview mode", async ({ page }) => {
    await page.goto("/login")

    await expect(
      page.getByRole("button", { name: /Preview the panel with sample data/ }),
    ).toBeVisible()
    await expect(page.getByRole("button", { name: /Forgotten your password/ })).toBeVisible()
    await expect(page.getByLabel("Email")).toBeVisible()
  })

  test("keeps a same-site next target", async ({ page }) => {
    await page.goto("/login?next=/no-access")

    await page.getByRole("button", { name: /Preview the panel with sample data/ }).click()

    await expect(page).toHaveURL(`${BASE}/no-access`)
    await expect(page.getByRole("heading", { name: "No access" })).toBeVisible()
  })

  test("discards an off-site next target instead of following it", async ({ page }) => {
    const foreign: string[] = []
    page.on("request", (request) => {
      if (new URL(request.url()).hostname === "evil.test") foreign.push(request.url())
    })

    await page.goto("/login?next=https://evil.test/steal")

    await page.getByRole("button", { name: /Preview the panel with sample data/ }).click()

    await expect(page).toHaveURL(`${BASE}/`)
    expect(foreign).toEqual([])
  })
})
