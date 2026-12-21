import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"

import { ThemeToggler } from "@/components/ui/theme-toggler"

afterEach(() => {
  document.documentElement.classList.remove("dark")
  document.documentElement.style.colorScheme = ""
  localStorage.clear()
})

describe("ThemeToggler", () => {
  it("toggles and persists the selected theme", async () => {
    const user = userEvent.setup()

    render(<ThemeToggler aria-label="Toggle colour theme" />)

    expect(document.documentElement).not.toHaveClass("dark")

    await user.click(screen.getByRole("button", { name: "Toggle colour theme" }))

    expect(document.documentElement).toHaveClass("dark")
    expect(document.documentElement.style.colorScheme).toBe("dark")
    expect(localStorage.getItem("theme")).toBe("dark")

    await user.click(screen.getByRole("button", { name: "Toggle colour theme" }))

    expect(document.documentElement).not.toHaveClass("dark")
    expect(document.documentElement.style.colorScheme).toBe("light")
    expect(localStorage.getItem("theme")).toBe("light")
  })
})
