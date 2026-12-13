import "server-only";
import { z } from "zod";
import { getEnv } from "./env";
import { AppError } from "./errors";
import {
  pageSchema,
  shipmentSchema,
  summarize,
  type Shipment,
  type ShipmentInput,
  type ShipmentQuery,
} from "../shipments";

export async function anythink<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit = {},
): Promise<T> {
  const env = getEnv();
  const method = init.method ?? "GET";
  for (let attempt = 0; attempt < 3; attempt++) {
    let response: Response;
    try {
      response = await fetch(`${env.ANYTHINK_API_ORIGIN}/org/${env.ANYTHINK_PROJECT_ID}${path}`, {
        ...init,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        headers: { "x-api-key": env.ANYTHINK_API_KEY, "Content-Type": "application/json" },
      });
    } catch {
      if (method === "GET" && attempt < 2) {
        await new Promise((r) => setTimeout(r, 300 * 2 ** attempt));
        continue;
      }
      throw new AppError(
        502,
        "UPSTREAM_UNAVAILABLE",
        "Anythink could not be reached. Please try again.",
      );
    }
    if (method === "GET" && [429, 502, 503, 504].includes(response.status) && attempt < 2) {
      const delay = Number(response.headers.get("Retry-After") ?? 0);
      if (delay > 3)
        throw new AppError(503, "RATE_LIMITED", "Anythink is busy. Please wait before retrying.");
      await new Promise((r) => setTimeout(r, delay > 0 ? delay * 1000 : 300 * 2 ** attempt));
      continue;
    }
    if (!response.ok) {
      if (response.status === 404)
        throw new AppError(404, "NOT_FOUND", "Shipment or entity not found.");
      if (response.status === 400)
        throw new AppError(
          400,
          "UPSTREAM_REJECTED",
          "Anythink rejected the change. Check the tracking number is unique and the record is unlocked.",
        );
      throw new AppError(
        502,
        "UPSTREAM_ERROR",
        "Anythink refused the request. Check server credentials and permissions.",
      );
    }
    if (response.status === 204) return schema.parse(undefined);
    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new AppError(502, "INVALID_RESPONSE", "Anythink returned an invalid response.");
    }
    const parsed = schema.safeParse(data);
    if (!parsed.success)
      throw new AppError(
        502,
        "INVALID_RESPONSE",
        "The Anythink response does not match the shipment model.",
      );
    return parsed.data;
  }
  throw new AppError(502, "UPSTREAM_UNAVAILABLE", "Anythink could not be reached.");
}
const PAGE_SIZE = 8;
const root = "/entities/shipments/items";

export function listShipments(query: ShipmentQuery, pageSize = PAGE_SIZE) {
  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(pageSize),
    sortBy: "id",
    sortDirection: "desc",
  });
  // Anythink reads a comma as "and another condition on this field", so never forward one.
  const search = query.search.replaceAll(",", "");
  if (search) params.set("tracking_number", `C:${search}`);
  if (query.status) params.set("status", query.status);
  return anythink(`${root}?${params}`, pageSchema);
}
export const getShipment = (id: number) => anythink(`${root}/${id}`, shipmentSchema);
export const createShipment = (data: ShipmentInput) =>
  anythink(root, shipmentSchema, { method: "POST", body: JSON.stringify(data) });
/** Anythink's PUT is partial: fields left out keep their value. It answers 204, so read back. */
export async function updateShipment(id: number, data: Partial<ShipmentInput>) {
  await anythink(`${root}/${id}`, z.undefined(), { method: "PUT", body: JSON.stringify(data) });
  return getShipment(id);
}
export async function getSummary() {
  const items: Shipment[] = [];
  for (let page = 1; page <= 100; page++) {
    const result = await listShipments({ page, search: "" }, 1000);
    items.push(...result.items);
    if (!result.has_next_page) return summarize(items);
  }
  throw new AppError(
    503,
    "REPORT_TOO_LARGE",
    "This report exceeds the supported size. Use a server aggregate for this project.",
  );
}
