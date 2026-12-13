import { describe, expect, it } from "vitest";
import { money, querySchema, shipmentInput, shipmentSchema, summarize } from "@/lib/shipments";
import { shipmentFixture, shipmentInputFixture, upstreamRecord } from "../support/fixtures";

const errorFor = (field: string, value: unknown) => {
  const result = shipmentInput.safeParse({ ...shipmentInputFixture, [field]: value });
  return result.success
    ? undefined
    : result.error.issues.find((issue) => issue.path[0] === field)?.message;
};

describe("shipmentInput", () => {
  it("accepts a valid shipment", () => {
    expect(shipmentInput.parse(shipmentInputFixture)).toEqual(shipmentInputFixture);
  });

  it("normalises the tracking number to uppercase", () => {
    const parsed = shipmentInput.parse({ ...shipmentInputFixture, tracking_number: " gpl-9 " });
    expect(parsed.tracking_number).toBe("GPL-9");
  });

  it.each([
    ["tracking_number", "A", "Enter at least 3 characters"],
    ["tracking_number", "GPL 001", "Use only letters, numbers and hyphens"],
    ["customer_name", " ", "Enter at least 2 characters"],
    ["shipping_cost", Number.NaN, "Enter a cost"],
    ["shipping_cost", -1, "Cost cannot be negative"],
    ["shipping_cost", 1.005, "Use at most two decimal places"],
    ["estimated_delivery", "2026-02-30", "Enter a valid calendar date"],
    ["estimated_delivery", "", "Enter a valid calendar date"],
  ])("explains an invalid %s (%j)", (field, value, message) => {
    expect(errorFor(field, value)).toBe(message);
  });

  it("rejects unknown fields and statuses", () => {
    expect(shipmentInput.safeParse({ ...shipmentInputFixture, locked: false }).success).toBe(false);
    expect(errorFor("status", "lost")).toBeDefined();
  });
});

describe("shipmentSchema", () => {
  it("maps an Anythink record to the app model", () => {
    const shipment = shipmentSchema.parse(upstreamRecord());
    expect(shipment.estimated_delivery).toBe("2026-12-20");
    expect(shipment.notes).toBe("");
    expect(shipment).not.toHaveProperty("__name");
  });
});

describe("querySchema", () => {
  it("applies defaults and rejects an unknown status", () => {
    expect(querySchema.parse({})).toEqual({ page: 1, search: "" });
    expect(querySchema.safeParse({ status: "lost" }).success).toBe(false);
    expect(querySchema.safeParse({ page: "0" }).success).toBe(false);
  });
});

describe("summarize", () => {
  const items = [
    shipmentFixture({
      id: 1,
      status: "pending",
      shipping_cost: 0.1,
      estimated_delivery: "2026-12-12",
    }),
    shipmentFixture({
      id: 2,
      status: "in_transit",
      shipping_cost: 0.2,
      estimated_delivery: "2026-12-13",
    }),
    shipmentFixture({
      id: 3,
      status: "delivered",
      shipping_cost: 10,
      estimated_delivery: "2026-12-01",
    }),
    shipmentFixture({
      id: 4,
      status: "cancelled",
      shipping_cost: 99,
      estimated_delivery: "2026-12-01",
    }),
  ];

  it("counts shipments and excludes cancelled ones from the value", () => {
    const summary = summarize(items, "2026-12-13");
    expect(summary).toMatchObject({ total: 4, active: 2, delivered: 1, cost: 10.3 });
    expect(summary.distribution.map((entry) => entry.count)).toEqual([1, 1, 1, 1]);
  });

  it("counts only active shipments past their delivery date as overdue", () => {
    expect(summarize(items, "2026-12-13").overdue).toBe(1);
  });

  it("lists the next active deliveries, earliest first, and at most four", () => {
    const { upcoming } = summarize([...items].reverse(), "2026-12-13");
    expect(upcoming.map((shipment) => shipment.id)).toEqual([1, 2]);

    const many = Array.from({ length: 6 }, (_, i) => shipmentFixture({ id: i + 1 }));
    expect(summarize(many).upcoming).toHaveLength(4);
  });
});

it("formats money in euros", () => {
  expect(money(1234.5)).toBe("€1,234.50");
});
