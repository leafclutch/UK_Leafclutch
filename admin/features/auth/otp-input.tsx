"use client"

import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from "react"
import { cn } from "@/lib/utils"

const LENGTH = 6

type OtpInputProps = {
  value: string[]
  onChange: (value: string[]) => void
  onComplete?: (code: string) => void
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
}

export function OtpInput({
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
  describedBy,
}: OtpInputProps) {
  const inputs = useRef<Array<HTMLInputElement | null>>([])

  useEffect(() => {
    if (value.every((digit) => digit === "")) inputs.current[0]?.focus()
  }, [value])

  function fill(start: number, digits: string) {
    const next = [...value]
    let index = start
    for (const digit of digits) {
      if (index >= LENGTH) break
      next[index] = digit
      index += 1
    }

    onChange(next)
    inputs.current[Math.min(index, LENGTH - 1)]?.focus()
    if (next.every(Boolean)) onComplete?.(next.join(""))
  }

  function handleChange(index: number, raw: string) {
    let digits = raw.replace(/\D/g, "")
    if (digits === "") {
      const next = [...value]
      next[index] = ""
      onChange(next)
      return
    }
    // A box holding a digit reports "old + new"; drop the old one.
    if (value[index] && digits.startsWith(value[index])) digits = digits.slice(1)
    if (digits) fill(index, digits)
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && value[index] === "" && index > 0) {
      event.preventDefault()
      const next = [...value]
      next[index - 1] = ""
      onChange(next)
      inputs.current[index - 1]?.focus()
      return
    }

    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault()
      inputs.current[index - 1]?.focus()
    }

    if (event.key === "ArrowRight" && index < LENGTH - 1) {
      event.preventDefault()
      inputs.current[index + 1]?.focus()
    }
  }

  function handlePaste(index: number, event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault()
    const digits = event.clipboardData.getData("text").replace(/\D/g, "")
    if (digits) fill(index, digits.slice(0, LENGTH - index))
  }

  return (
    <div role="group" aria-label="Authenticator code" className="grid grid-cols-6 gap-2 sm:gap-3">
      {value.map((digit, index) => (
        <input
          key={index}
          ref={(node) => {
            inputs.current[index] = node
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          pattern="[0-9]*"
          value={digit}
          disabled={disabled}
          aria-label={`Digit ${index + 1} of ${LENGTH}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={(event) => handlePaste(index, event)}
          onFocus={(event) => event.currentTarget.select()}
          className={cn(
            "h-12 w-full min-w-0 rounded-xl border border-border bg-muted/50 text-center text-xl font-semibold text-foreground tabular-nums transition-colors outline-none sm:h-14 sm:text-2xl",
            "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40",
            "disabled:pointer-events-none disabled:bg-input/50 disabled:opacity-50",
            "aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20",
          )}
        />
      ))}
    </div>
  )
}
