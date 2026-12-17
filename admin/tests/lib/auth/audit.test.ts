import { afterEach, describe, expect, it, vi } from "vitest"

import { requestMetadata } from "@/lib/auth/audit"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("requestMetadata", () => {
  it("records the trusted proxy hop, not the client-settable first value", () => {
    const request = new Request("https://admin.test/", {
      headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.7" },
    })

    expect(requestMetadata(request).ip).toBe("203.0.113.7")
  })

  it("prefers the configured trusted header", () => {
    vi.stubEnv("TRUSTED_IP_HEADER", "cf-connecting-ip")
    const request = new Request("https://admin.test/", {
      headers: { "cf-connecting-ip": "198.51.100.9", "x-forwarded-for": "1.2.3.4" },
    })

    expect(requestMetadata(request).ip).toBe("198.51.100.9")
  })
})
