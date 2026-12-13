import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSummary, listShipments, updateShipment } from "@/lib/server/anythink";
import { shipmentInputFixture, upstreamPage, upstreamRecord } from "../support/fixtures";
import { json, networkError, status, stubEnv, stubUpstream } from "../support/upstream";

beforeEach(() => stubEnv());
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Anythink client", () => {
  it("lists records with the documented path, key header and filter operators", async () => {
    const calls = stubUpstream(json(upstreamPage([upstreamRecord()])));
    const page = await listShipments({ page: 2, search: "GPL", status: "pending" });

    expect(page.items[0].estimated_delivery).toBe("2026-12-20");
    expect(calls[0].url.pathname).toBe("/org/1234/entities/shipments/items");
    expect(Object.fromEntries(calls[0].url.searchParams)).toEqual({
      page: "2",
      pageSize: "8",
      sortBy: "id",
      sortDirection: "desc",
      tracking_number: "C:GPL",
      status: "pending",
    });
    expect(calls[0].headers.get("x-api-key")).toBe("ak_test_0000000000000000");
  });

  it("drops the comma that Anythink would read as a second filter condition", async () => {
    const calls = stubUpstream(json(upstreamPage([])));
    await listShipments({ page: 1, search: "GPL,NC:001" });
    expect(calls[0].url.searchParams.get("tracking_number")).toBe("C:GPLNC:001");
  });

  it("retries a read after a transient failure", async () => {
    const calls = stubUpstream(networkError(), status(503), json(upstreamPage([])));
    await expect(listShipments({ page: 1, search: "" })).resolves.toMatchObject({ items: [] });
    expect(calls).toHaveLength(3);
  });

  it("never retries a write, so a timeout cannot apply it twice", async () => {
    const calls = stubUpstream(networkError());
    await expect(updateShipment(1, shipmentInputFixture)).rejects.toMatchObject({ status: 502 });
    expect(calls).toHaveLength(1);
  });

  it("fails fast when asked to wait for longer than a request should take", async () => {
    stubUpstream(status(429, { "Retry-After": "60" }));
    await expect(listShipments({ page: 1, search: "" })).rejects.toMatchObject({
      status: 503,
      code: "RATE_LIMITED",
    });
  });

  it.each([
    [401, 502, "UPSTREAM_ERROR"],
    [403, 502, "UPSTREAM_ERROR"],
    [404, 404, "NOT_FOUND"],
    [400, 400, "UPSTREAM_REJECTED"],
  ])("maps upstream %i to %i %s", async (upstream, expected, code) => {
    stubUpstream(status(upstream));
    await expect(updateShipment(1, shipmentInputFixture)).rejects.toMatchObject({
      status: expected,
      code,
    });
  });

  it("rejects a record that does not match the model", async () => {
    stubUpstream(json(upstreamPage([upstreamRecord({ status: "lost" })])));
    await expect(listShipments({ page: 1, search: "" })).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  });

  it("reads every page for the summary", async () => {
    const calls = stubUpstream(
      json(upstreamPage([upstreamRecord()], { has_next_page: true, total_pages: 2 })),
      json(upstreamPage([upstreamRecord({ id: 2, status: "delivered" })], { page: 2 })),
    );
    await expect(getSummary()).resolves.toMatchObject({ total: 2, active: 1, delivered: 1 });
    expect(calls.map((call) => call.url.searchParams.get("page"))).toEqual(["1", "2"]);
  });
});
