import { expect, test } from "@playwright/test"

/**
 * Render a CSS colour to its actual pixel value.
 *
 * Computed styles serialise the same colour in different notations (`oklch()`
 * from a token, `lab()` on the element that used it), so equality is compared
 * on the painted result instead of the string.
 */
async function pixel(page: import("@playwright/test").Page, css: string) {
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

async function themeState(page: import("@playwright/test").Page) {
  return page.evaluate(() => ({
    dark: document.documentElement.classList.contains("dark"),
    stored: localStorage.getItem("theme"),
    body: getComputedStyle(document.body).backgroundColor,
  }))
}

const CHARCOAL = "oklch(0.2 0 0)"
const LIGHT_SURFACE = "oklch(0.95 0.005 265)"
const OLD_NAVY = "oklch(0.165 0.025 264)"

test.describe("the colour theme", () => {
  test("paints the charcoal surface when the system asks for dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" })
    await page.goto("/login")

    const state = await themeState(page)

    expect(state.dark).toBe(true)
    expect(await pixel(page, state.body)).toBe(await pixel(page, CHARCOAL))
    expect(await pixel(page, state.body)).not.toBe(await pixel(page, OLD_NAVY))
  })

  test("keeps the light surface when the system asks for light", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await page.goto("/login")

    const state = await themeState(page)

    expect(state.dark).toBe(false)
    expect(await pixel(page, state.body)).toBe(await pixel(page, LIGHT_SURFACE))
    expect(await pixel(page, state.body)).not.toBe(await pixel(page, CHARCOAL))
  })

  test("lets a stored choice override the system preference", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("theme", "dark"))
    await page.emulateMedia({ colorScheme: "light" })

    // The theme loader is a beforeInteractive script; in dev it can land just
    // after DOMContentLoaded, so assert the settled state, not the first tick.
    await page.goto("/login")

    const state = await themeState(page)
    expect(state.dark).toBe(true)
    expect(await pixel(page, state.body)).toBe(await pixel(page, CHARCOAL))
  })

  test("remembers the stored choice across a reload", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await page.goto("/login")

    expect((await themeState(page)).dark).toBe(false)

    // The shell toggle is unreachable without a backend, so store the choice the
    // way it does and reload to prove the start-up script honours it.
    await page.evaluate(() => localStorage.setItem("theme", "dark"))
    await page.reload()

    const state = await themeState(page)

    expect(state.dark).toBe(true)
    expect(await pixel(page, state.body)).toBe(await pixel(page, CHARCOAL))
  })
})
