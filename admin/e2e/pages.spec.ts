import { expect, test } from "@playwright/test"

test.describe("public pages", () => {
  test("renders the no-access page with a way back", async ({ page }) => {
    await page.goto("/no-access")

    await expect(page.getByRole("heading", { name: "No access" })).toBeVisible()
    await expect(page.getByText("Back to the dashboard")).toBeVisible()
    await expect(page.locator('a[href="/"]')).toHaveCount(1)
  })

  test("gives the sign-in page its own title", async ({ page }) => {
    await page.goto("/login")

    await expect(page).toHaveTitle(/Sign in/)
  })

  test("guards an unknown path behind the sign-in page", async ({ page }) => {
    await page.goto("/no-such-page")

    await expect(page).toHaveURL(/\/login\?reason=expired/)
  })
})
