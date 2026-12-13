import type { Page } from "@playwright/test";
import { labels, summarize, type Shipment, type Status } from "../../src/lib/shipments";
import { shipmentFixture } from "../support/fixtures";

export const PAGE_SIZE = 8;
const cycle = Object.keys(labels) as Status[];

export const seed = (count = 12): Shipment[] =>
  Array.from({ length: count }, (_, i) =>
    shipmentFixture({
      id: i + 1,
      tracking_number: `GPL-TEST-${String(i + 1).padStart(3, "0")}`,
      status: cycle[i % 4],
      // The first record is always overdue, the rest never are.
      estimated_delivery: i === 0 ? "2020-01-01" : "2099-01-01",
    }),
  );

/**
 * Stands in for this app's /api routes, so the interface can be driven into any state without
 * touching the real project. It proves nothing about Anythink: tests/live does that.
 */
export async function mockApi(
  page: Page,
  options: { items?: Shipment[]; operator?: boolean } = {},
) {
  const state = {
    items: options.items ?? seed(),
    operator: options.operator ?? false,
    /** When set, data requests fail with this message. */
    failure: null as string | null,
    delay: 0,
    writes: [] as Array<{ method: string; body: unknown }>,
  };

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const path = url.pathname.replace("/api/", "");

    if (path === "session") {
      if (method === "POST") {
        if (request.postDataJSON().password !== "correct")
          return route.fulfill({ status: 401, json: { error: "Incorrect operator password." } });
        state.operator = true;
      }
      if (method === "DELETE") state.operator = false;
      return route.fulfill({ json: { operator: state.operator, readOnly: false } });
    }

    if (state.delay) await new Promise((resolve) => setTimeout(resolve, state.delay));
    if (state.failure) return route.fulfill({ status: 502, json: { error: state.failure } });
    if (path === "summary") return route.fulfill({ json: summarize(state.items) });

    const id = Number(path.split("/")[1]);
    if (method === "POST") {
      const created = shipmentFixture({ ...request.postDataJSON(), id: state.items.length + 1 });
      state.writes.push({ method, body: request.postDataJSON() });
      state.items.push(created);
      return route.fulfill({ status: 201, json: created });
    }
    if (method === "PUT" || method === "PATCH") {
      state.writes.push({ method, body: request.postDataJSON() });
      state.items = state.items.map((item) =>
        item.id === id ? { ...item, ...request.postDataJSON() } : item,
      );
    }
    if (id) return route.fulfill({ json: state.items.find((item) => item.id === id) });

    const current = Number(url.searchParams.get("page") ?? 1);
    const search = (url.searchParams.get("search") ?? "").toUpperCase();
    const status = url.searchParams.get("status");
    const matches = state.items
      .filter(
        (item) => item.tracking_number.includes(search) && (!status || item.status === status),
      )
      .reverse();
    const pages = Math.ceil(matches.length / PAGE_SIZE);
    return route.fulfill({
      json: {
        items: matches.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
        page: current,
        page_size: PAGE_SIZE,
        total_items: matches.length,
        total_pages: pages,
        has_next_page: current < pages,
        has_previous_page: current > 1,
      },
    });
  });
  return state;
}
