import { z } from "zod";

export const statuses = ["pending", "in_transit", "delivered", "cancelled"] as const;
export const labels: Record<Status, string> = {
  pending: "Pending",
  in_transit: "In transit",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
export type Status = (typeof statuses)[number];
const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v,
    "Enter a valid calendar date",
  );
export const shipmentInput = z
  .object({
    tracking_number: z
      .string()
      .trim()
      .min(3)
      .max(40)
      .regex(/^[A-Z0-9-]+$/, "Use uppercase letters, numbers and hyphens"),
    customer_name: z.string().trim().min(2).max(100),
    origin: z.string().trim().min(2).max(100),
    destination: z.string().trim().min(2).max(100),
    status: z.enum(statuses),
    shipping_cost: z
      .number()
      .finite()
      .min(0)
      .max(1000000)
      .refine(
        (n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.000001,
        "Use at most two decimal places",
      ),
    estimated_delivery: calendarDate,
    notes: z.string().trim().max(2000).default(""),
  })
  .strict();
export type ShipmentInput = z.infer<typeof shipmentInput>;
export const shipmentSchema = shipmentInput
  .extend({
    id: z.number().int().positive(),
    created_at: z.string().datetime({ offset: true }),
    updated_at: z.string().datetime({ offset: true }),
    estimated_delivery: z
      .string()
      .transform((v) => v.slice(0, 10))
      .pipe(calendarDate),
    notes: z
      .string()
      .nullable()
      .transform((v) => v ?? ""),
  })
  .strip();
export type Shipment = z.infer<typeof shipmentSchema>;
export const pageSchema = z.object({
  items: z.array(shipmentSchema),
  page: z.number().int(),
  page_size: z.number().int(),
  total_items: z.number().int(),
  total_pages: z.number().int(),
  has_next_page: z.boolean(),
  has_previous_page: z.boolean(),
});
export type ShipmentPage = z.infer<typeof pageSchema>;
export const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  status: z.enum(statuses).optional(),
  search: z.string().trim().max(40).default(""),
});
export function summarize(items: Shipment[]) {
  const distribution = statuses.map((status) => ({
    status,
    name: labels[status],
    count: items.filter((item) => item.status === status).length,
  }));
  return {
    total: items.length,
    active: items.filter((s) => s.status === "pending" || s.status === "in_transit").length,
    delivered: distribution[2].count,
    cost:
      items
        .filter((s) => s.status !== "cancelled")
        .reduce((sum, s) => sum + Math.round(s.shipping_cost * 100), 0) / 100,
    distribution,
  };
}
export type Summary = ReturnType<typeof summarize>;
export const money = (n: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" }).format(n);
