import { defineConfig, devices } from "@playwright/test"

const port = Number(process.env.PORT ?? 3100)
const stubPort = Number(process.env.STUB_API_PORT ?? 8099)
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${port}`
const isCI = Boolean(process.env.CI)
const externalServer = Boolean(process.env.PLAYWRIGHT_BASE_URL)

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },
  // A cold dev server compiles a route on first visit; give the assertions room.
  expect: { timeout: 15_000 },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  // Local preview needs Supabase unset, so an empty value in the child
  // environment wins over .env.local. The stub stands in for the FastAPI
  // contract, which preview cannot reach without a token of its own. Point
  // PLAYWRIGHT_BASE_URL at a running server to skip both and use a real stack.
  webServer: externalServer
    ? undefined
    : [
        {
          command: "node e2e/stub-api.mjs",
          url: `http://127.0.0.1:${stubPort}/health`,
          reuseExistingServer: true,
          timeout: 30_000,
          env: { STUB_API_PORT: String(stubPort) },
        },
        {
          command: `npm run dev -- --port ${port}`,
          url: baseURL,
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            AUTH_PREVIEW: "1",
            AUTH_PREVIEW_API_TOKEN: "preview-session-token",
            APP_BASE_URL: baseURL,
            API_ORIGIN: `http://127.0.0.1:${stubPort}`,
            SUPABASE_URL: "",
            SUPABASE_PUBLISHABLE_KEY: "",
          },
        },
      ],
})
