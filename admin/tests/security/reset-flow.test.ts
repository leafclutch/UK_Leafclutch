import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

// Vitest runs with the package root (`admin/`) as the working directory.
const ROOT = process.cwd()

function read(relative: string): string {
  return readFileSync(join(ROOT, relative), "utf8")
}

/** Source under `app/` and `features/` that the browser can ship. */
function clientSources(): string[] {
  const files: string[] = []

  for (const base of ["app", "features"]) {
    for (const relative of readdirSync(join(ROOT, base), { recursive: true }) as string[]) {
      if (!/\.(ts|tsx)$/.test(relative)) continue
      files.push(join(ROOT, base, relative))
    }
  }

  return files
}

describe("password recovery never puts Supabase tokens in the URL (A-5)", () => {
  it("no longer exposes the raw-token exchange route", () => {
    expect(existsSync(join(ROOT, "app", "api", "auth", "recovery", "exchange"))).toBe(false)
  })

  it("does not read tokens from the URL fragment", () => {
    const screen = read("features/auth/reset-password-screen.tsx")

    expect(screen).not.toMatch(/location\.hash/)
    expect(screen).not.toMatch(/\baccess_token\b/)
    expect(screen).not.toMatch(/\brefresh_token\b/)
    expect(screen).not.toMatch(/recovery\/exchange/)
  })

  it("no shipped client code posts raw tokens for exchange", () => {
    const offenders = clientSources().filter((file) =>
      readFileSync(file, "utf8").includes("recovery/exchange"),
    )

    expect(offenders).toEqual([])
  })

  it("the proxy still exchanges the PKCE code server-side", () => {
    const proxy = read("proxy.ts")

    expect(proxy).toMatch(/exchangeCodeForSession/)
    expect(proxy).toMatch(/searchParams\.has\("code"\)/)
  })
})
