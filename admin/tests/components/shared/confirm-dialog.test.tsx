import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Trash2 } from "lucide-react"
import { describe, expect, it, vi } from "vitest"

import { ConfirmDialog } from "@/components/shared/confirm-dialog"

function props(overrides: Partial<React.ComponentProps<typeof ConfirmDialog>> = {}) {
  return {
    open: true,
    onOpenChange: vi.fn(),
    title: "Delete this project?",
    description: "It is removed for good. This cannot be undone.",
    confirmLabel: "Delete",
    confirmIcon: Trash2,
    onConfirm: vi.fn(),
    ...overrides,
  }
}

describe("ConfirmDialog", () => {
  it("states the decision and its consequence", () => {
    render(<ConfirmDialog {...props()} />)

    expect(screen.getByRole("dialog")).toBeInTheDocument()
    expect(screen.getByText("Delete this project?")).toBeInTheDocument()
    expect(screen.getByText("It is removed for good. This cannot be undone.")).toBeInTheDocument()
  })

  it("confirms with the labelled action", async () => {
    const onConfirm = vi.fn()
    render(<ConfirmDialog {...props({ onConfirm })} />)

    await userEvent.click(screen.getByRole("button", { name: /Delete/ }))

    expect(onConfirm).toHaveBeenCalled()
  })

  it("cancels without confirming", async () => {
    const onConfirm = vi.fn()
    const onOpenChange = vi.fn()
    render(<ConfirmDialog {...props({ onConfirm, onOpenChange })} />)

    await userEvent.click(screen.getByRole("button", { name: /Cancel/ }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it("names the pending state and blocks both buttons", () => {
    render(<ConfirmDialog {...props({ pending: true, pendingLabel: "Revoking…" })} />)

    expect(screen.getByRole("button", { name: /Revoking…/ })).toBeDisabled()
    expect(screen.getByRole("button", { name: /Cancel/ })).toBeDisabled()
  })

  it("falls back to a generic pending label", () => {
    render(<ConfirmDialog {...props({ pending: true })} />)

    expect(screen.getByRole("button", { name: /Working…/ })).toBeDisabled()
  })
})
