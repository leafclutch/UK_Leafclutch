import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/revalidate/route";

const { revalidateTagMock, revalidatePathMock } = vi.hoisted(() => ({
  revalidateTagMock: vi.fn(),
  revalidatePathMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidateTag: revalidateTagMock,
  revalidatePath: revalidatePathMock,
}));

const SECRET = "test-revalidation-secret";

function makeRequest(
  body: unknown = {
    collection: "page-sections",
    entity_id: "00000000-0000-4000-8000-000000000001",
    version_id: "00000000-0000-4000-8000-000000000002",
    action: "publish",
  },
  secret: string | null = SECRET,
  contentType = "application/json",
) {
  const headers = new Headers({ "Content-Type": contentType });
  if (secret !== null) {
    headers.set("X-Revalidate-Secret", secret);
  }

  return new Request("http://localhost/api/revalidate", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.stubEnv("REVALIDATE_SECRET", SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("POST /api/revalidate", () => {
  it("rejects missing authentication", async () => {
    const response = await POST(makeRequest(undefined, null));

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({
      error: { code: "unauthorized" },
    });
  });

  it("rejects an invalid secret", async () => {
    const response = await POST(makeRequest(undefined, "wrong-secret"));

    expect(response.status).toBe(401);
  });

  it("fails closed when the server secret is missing", async () => {
    delete process.env.REVALIDATE_SECRET;

    const response = await POST(makeRequest());

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      error: { code: "dependency_unavailable" },
    });
  });

  it("rejects non-JSON content", async () => {
    const response = await POST(makeRequest(undefined, SECRET, "text/plain"));

    expect(response.status).toBe(400);
  });

  it("rejects malformed JSON", async () => {
    const response = await POST(makeRequest("{", SECRET));

    expect(response.status).toBe(400);
  });

  it.each([
    [
      "unsupported collection",
      {
        collection: "tags",
        entity_id: "00000000-0000-4000-8000-000000000001",
        version_id: "00000000-0000-4000-8000-000000000002",
        action: "publish",
      },
    ],
    [
      "unsupported action",
      {
        collection: "page-sections",
        entity_id: "00000000-0000-4000-8000-000000000001",
        version_id: "00000000-0000-4000-8000-000000000002",
        action: "delete",
      },
    ],
    [
      "invalid entity UUID",
      {
        collection: "page-sections",
        entity_id: "not-a-uuid",
        version_id: "00000000-0000-4000-8000-000000000002",
        action: "publish",
      },
    ],
  ])("rejects %s", async (_description, body) => {
    const response = await POST(makeRequest(body));

    expect(response.status).toBe(400);
    expect(revalidateTagMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("rejects extra request fields", async () => {
    const response = await POST(
      makeRequest({
        collection: "page-sections",
        entity_id: "00000000-0000-4000-8000-000000000001",
        version_id: "00000000-0000-4000-8000-000000000002",
        action: "publish",
        tag: "landing",
      }),
    );

    expect(response.status).toBe(400);
  });

  it("revalidates landing content for a published page section", async () => {
    const response = await POST(makeRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revalidated: true });
    expect(revalidateTagMock).toHaveBeenCalledWith("landing", { expire: 0 });
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "page");
  });

  it("revalidates settings, landing routes and the sitemap", async () => {
    const response = await POST(
      makeRequest({
        collection: "site-settings",
        entity_id: "00000000-0000-4000-8000-000000000001",
        version_id: "00000000-0000-4000-8000-000000000002",
        action: "publish",
      }),
    );

    expect(response.status).toBe(200);
    expect(revalidateTagMock).toHaveBeenCalledWith("site", { expire: 0 });
    expect(revalidateTagMock).toHaveBeenCalledWith("landing", { expire: 0 });
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "page");
    expect(revalidatePathMock).toHaveBeenCalledWith("/sitemap.xml", "page");
  });

  it("revalidates all legal-page caches and routes", async () => {
    const response = await POST(
      makeRequest({
        collection: "legal-pages",
        entity_id: "00000000-0000-4000-8000-000000000001",
        version_id: "00000000-0000-4000-8000-000000000002",
        action: "publish",
      }),
    );

    expect(response.status).toBe(200);
    expect(revalidateTagMock).toHaveBeenCalledWith("site", { expire: 0 });
    for (const key of ["privacy", "cookies", "terms", "accessibility"]) {
      expect(revalidateTagMock).toHaveBeenCalledWith(`legal-${key}`, {
        expire: 0,
      });
    }
    for (const path of [
      "/privacy",
      "/cookies",
      "/terms",
      "/accessibility",
    ]) {
      expect(revalidatePathMock).toHaveBeenCalledWith(path, "page");
    }
    expect(revalidatePathMock).toHaveBeenCalledWith("/sitemap.xml", "page");
  });

  it("returns 500 when revalidation throws", async () => {
    revalidateTagMock.mockImplementationOnce(() => {
      throw new Error("cache failure");
    });

    const response = await POST(makeRequest());

    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({
      error: { code: "revalidation_failed" },
    });
  });
});
