import { timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SUPPORTED_COLLECTIONS = new Set([
  "page-sections",
  "services",
  "service-categories",
  "projects",
  "proof-items",
  "faqs",
  "legal-pages",
  "products",
  "site-settings",
]);

const SUPPORTED_ACTIONS = new Set(["publish", "unpublish", "rollback"]);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEGAL_PATHS = [
  "/privacy",
  "/cookies",
  "/terms",
  "/accessibility",
] as const;

type RevalidationPayload = {
  collection: string;
  entity_id: string;
  version_id: string | null;
  action: string;
};

function jsonError(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message } },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json",
      },
    },
  );
}

function secretsMatch(provided: string, configured: string): boolean {
  const providedBuffer = Buffer.from(provided);
  const configuredBuffer = Buffer.from(configured);

  return (
    providedBuffer.length === configuredBuffer.length &&
    timingSafeEqual(providedBuffer, configuredBuffer)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validatePayload(value: unknown):
  | { payload: RevalidationPayload }
  | { error: string } {
  if (!isRecord(value)) {
    return { error: "Request body must be a JSON object." };
  }

  const keys = Object.keys(value);
  const expectedKeys = ["collection", "entity_id", "version_id", "action"];
  if (
    keys.length !== expectedKeys.length ||
    expectedKeys.some((key) => !Object.prototype.hasOwnProperty.call(value, key))
  ) {
    return { error: "Request body must contain only the supported fields." };
  }

  if (
    typeof value.collection !== "string" ||
    !SUPPORTED_COLLECTIONS.has(value.collection)
  ) {
    return { error: "Unsupported collection." };
  }

  if (
    typeof value.entity_id !== "string" ||
    !UUID_PATTERN.test(value.entity_id)
  ) {
    return { error: "entity_id must be a valid UUID." };
  }

  if (
    value.version_id !== null &&
    (typeof value.version_id !== "string" ||
      !UUID_PATTERN.test(value.version_id))
  ) {
    return { error: "version_id must be a valid UUID or null." };
  }

  if (typeof value.action !== "string" || !SUPPORTED_ACTIONS.has(value.action)) {
    return { error: "Unsupported action." };
  }

  if (value.action === "unpublish" && value.version_id !== null) {
    return { error: "Unpublish requests must use a null version_id." };
  }

  if (value.action !== "unpublish" && value.version_id === null) {
    return { error: "Publish and rollback requests require a version_id." };
  }

  return {
    payload: {
      collection: value.collection,
      entity_id: value.entity_id,
      version_id: value.version_id,
      action: value.action,
    },
  };
}

function invalidate(collection: string): void {
  switch (collection) {
    case "page-sections":
    case "services":
    case "service-categories":
    case "projects":
    case "proof-items":
    case "faqs":
      revalidateTag("landing", { expire: 0 });
      revalidatePath("/", "page");
      break;
    case "site-settings":
      revalidateTag("site", { expire: 0 });
      revalidateTag("landing", { expire: 0 });
      revalidatePath("/", "page");
      revalidatePath("/sitemap.xml", "page");
      break;
    case "legal-pages":
      revalidateTag("site", { expire: 0 });
      for (const key of ["privacy", "cookies", "terms", "accessibility"]) {
        revalidateTag(`legal-${key}`, { expire: 0 });
      }
      for (const path of LEGAL_PATHS) {
        revalidatePath(path, "page");
      }
      revalidatePath("/", "page");
      revalidatePath("/sitemap.xml", "page");
      break;
    case "products":
      // The current landing page does not render products.
      break;
  }
}

export async function POST(request: Request): Promise<Response> {
  const configuredSecret = process.env.REVALIDATE_SECRET;
  if (!configuredSecret) {
    return jsonError(
      503,
      "dependency_unavailable",
      "Revalidation is not configured.",
    );
  }

  const providedSecret = request.headers.get("X-Revalidate-Secret");
  if (!providedSecret || !secretsMatch(providedSecret, configuredSecret)) {
    return jsonError(401, "unauthorized", "Invalid revalidation credentials.");
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.split(";")[0].trim().toLowerCase() !== "application/json") {
    return jsonError(400, "malformed_request", "Request body must be JSON.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "malformed_request", "Request body must be valid JSON.");
  }

  const validation = validatePayload(body);
  if ("error" in validation) {
    return jsonError(400, "malformed_request", validation.error);
  }

  try {
    invalidate(validation.payload.collection);
  } catch {
    return jsonError(
      500,
      "revalidation_failed",
      "The cache could not be revalidated.",
    );
  }

  return Response.json(
    { revalidated: true },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json",
      },
    },
  );
}
