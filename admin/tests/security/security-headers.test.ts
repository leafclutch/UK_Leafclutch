import type { NextConfig } from "next"
import { afterEach, describe, expect, it, vi } from "vitest"

async function loadConfig(): Promise<NextConfig> {
  vi.resetModules()
  const configModule = await import("../../next.config")
  return configModule.default
}

async function headers(config: NextConfig): Promise<Record<string, string>> {
  expect(config.headers).toBeTypeOf("function")

  const groups = await config.headers!()
  const group = groups.find((entry) => entry.source === "/(.*)")
  expect(group).toBeDefined()

  return Object.fromEntries(group!.headers.map(({ key, value }) => [key, value]))
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe("admin security headers (A-6)", () => {
  it("stops advertising the framework", async () => {
    const config = await loadConfig()

    expect(config.poweredByHeader).toBe(false)
  })

  it("denies framing, sniffing and referrer leakage on every path", async () => {
    const config = await loadConfig()
    const values = await headers(config)

    expect(values["X-Frame-Options"]).toBe("DENY")
    expect(values["X-Content-Type-Options"]).toBe("nosniff")
    expect(values["Referrer-Policy"]).toBe("strict-origin-when-cross-origin")
  })

  it("ships an enforceable CSP baseline (report-only until nonces exist)", async () => {
    const config = await loadConfig()
    const values = await headers(config)
    const csp = values["Content-Security-Policy-Report-Only"]

    expect(csp).toBeDefined()
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("base-uri 'self'")
    expect(values["Content-Security-Policy"]).toBeUndefined()
  })

  it("does not send HSTS from a non-production build", async () => {
    const config = await loadConfig()
    const values = await headers(config)

    expect(values["Strict-Transport-Security"]).toBeUndefined()
  })

  it("sends a one-year HSTS policy in production", async () => {
    vi.stubEnv("NODE_ENV", "production")
    const config = await loadConfig()
    const values = await headers(config)

    expect(values["Strict-Transport-Security"]).toContain("max-age=31536000")
    expect(values["Strict-Transport-Security"]).toContain("includeSubDomains")
  })
})
