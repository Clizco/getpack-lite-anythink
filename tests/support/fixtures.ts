import type { Shipment, ShipmentInput } from "@/lib/shipments";

export const shipmentInputFixture: ShipmentInput = {
  tracking_number: "GPL-TEST-001",
  customer_name: "Nordwind Logistics",
  origin: "Hamburg",
  destination: "Vienna",
  status: "pending",
  shipping_cost: 142.5,
  estimated_delivery: "2026-12-20",
  notes: "",
};

export function shipmentFixture(overrides: Partial<Shipment> = {}): Shipment {
  return {
    ...shipmentInputFixture,
    id: 1,
    created_at: "2026-12-13T17:35:00.000000Z",
    updated_at: "2026-12-13T17:35:00.000000Z",
    ...overrides,
  };
}

/** The record shape Anythink returns: dates carry a time, and system properties are included. */
export function upstreamRecord(overrides: Record<string, unknown> = {}) {
  return {
    ...shipmentFixture(),
    estimated_delivery: "2026-12-20T00:00:00",
    notes: null,
    locked: false,
    __name: "GPL-TEST-001",
    ...overrides,
  };
}

export function upstreamPage(items: unknown[], overrides: Record<string, unknown> = {}) {
  return {
    items,
    page: 1,
    page_size: 8,
    total_items: items.length,
    total_pages: 1,
    has_next_page: false,
    has_previous_page: false,
    retrieval_time: 4,
    ...overrides,
  };
}
