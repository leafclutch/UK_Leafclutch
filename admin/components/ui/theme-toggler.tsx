"use client"

import { useEffect, useState, type ComponentPropsWithoutRef } from "react"
import { Moon, Sun } from "lucide-react"
import { cn } from "@/lib/utils"

export function ThemeToggler({ className, onClick, ...props }: ComponentPropsWithoutRef<"button">) {
  const [isDark, setIsDark] = useState(false)

  useEffect(() => {
    const root = document.documentElement
    const sync = () => setIsDark(root.classList.contains("dark"))

    sync()
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ["class"] })

    return () => observer.disconnect()
  }, [])

  function toggleTheme() {
    const nextIsDark = !document.documentElement.classList.contains("dark")
    document.documentElement.classList.toggle("dark", nextIsDark)
    document.documentElement.style.colorScheme = nextIsDark ? "dark" : "light"
    localStorage.setItem("theme", nextIsDark ? "dark" : "light")
    setIsDark(nextIsDark)
  }

  return (
    <button
      type="button"
      onClick={(event) => {
        onClick?.(event)
        toggleTheme()
      }}
      className={cn(className)}
      {...props}
    >
      {isDark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
      <span className="sr-only">Toggle colour theme</span>
    </button>
  )
}
