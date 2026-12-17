import { expect, type Page, test } from "@playwright/test"

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100"

async function previewSignIn(page: Page) {
  await page.goto("/login")
  await page.getByRole("button", { name: /Preview the panel with sample data/ }).click()
  await expect(page).toHaveURL(`${BASE}/`)
}

/** Render a CSS colour to its pixel value, so notations cannot differ. */
async function pixel(page: Page, css: string) {
  return page.evaluate((value) => {
    const canvas = document.createElement("canvas")
    canvas.width = 1
    canvas.height = 1
    const context = canvas.getContext("2d")
    if (!context) return "no-context"
    context.fillStyle = value
    context.fillRect(0, 0, 1, 1)

    return Array.from(context.getImageData(0, 0, 1, 1).data).join(",")
  }, css)
}

test.describe("screens behind the API", () => {
  test("the dashboard renders for the preview session", async ({ page }) => {
    await previewSignIn(page)

    await expect(page.getByRole("heading", { name: /^Welcome, .+\.$/ })).toBeVisible()
    await expect(page.getByRole("region", { name: /Awaiting review/ })).toBeVisible()
  })

  test("a collection index renders with no records", async ({ page }) => {
    await previewSignIn(page)
    await page.goto("/projects")

    await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible()
    await expect(page.getByText("No projects yet")).toBeVisible()
  })

  test("the media library renders", async ({ page }) => {
    await previewSignIn(page)
    await page.goto("/media")

    await expect(page.getByRole("heading", { name: "Media library" })).toBeVisible()
  })

  test("the sidebar navigates between screens", async ({ page }) => {
    await previewSignIn(page)
    await page
      .getByRole("link", { name: /Enquiries/ })
      .first()
      .click()

    await expect(page).toHaveURL(`${BASE}/enquiries`)
  })
})

test.describe("a signed-in session", () => {
  test("exports enquiries as a CSV", async ({ page }) => {
    await previewSignIn(page)

    const response = await page.request.get("/api/admin/enquiries/export?status=New")

    expect(response.status()).toBe(200)
    expect(response.headers()["content-type"]).toContain("text/csv")
    expect(response.headers()["content-disposition"]).toContain("enquiries.csv")
    expect(await response.text()).toContain("id,status")
  })

  test("signs out from the account menu", async ({ page }) => {
    await previewSignIn(page)
    await page.getByRole("button", { name: /Account menu for/ }).click()
    await page.getByText("Sign out").click()

    await expect(page).toHaveURL(`${BASE}/login`)
    await page.goto("/projects")
    await expect(page).toHaveURL(/\/login\?reason=expired/)
  })

  test("toggles to the charcoal surface from the shell", async ({ page }) => {
    await previewSignIn(page)
    const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)

    await page.getByRole("button", { name: "Toggle theme" }).click()
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains("dark")))
      .toBe(true)

    const after = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)

    expect(await pixel(page, after)).toBe(await pixel(page, "oklch(0.2 0 0)"))
    expect(await pixel(page, after)).not.toBe(await pixel(page, before))
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark")
  })
})
