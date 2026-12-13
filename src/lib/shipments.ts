import { z } from "zod";

export const statuses = ["pending", "in_transit", "delivered", "cancelled"] as const;
export type Status = (typeof statuses)[number];
export const labels: Record<Status, string> = {
  pending: "Pending",
  in_transit: "In transit",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
export const isActive = (status: Status) => status === "pending" || status === "in_transit";

const INVALID_DATE = "Enter a valid calendar date";
/** A real `yyyy-MM-dd` day: the regex alone would accept 2026-02-30. */
const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, INVALID_DATE)
  .refine((value) => {
    const date = new Date(value);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, INVALID_DATE);

const text = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `Enter at least ${min} characters`)
    .max(max, `Use at most ${max} characters`);

const hasAtMostTwoDecimals = (value: number) =>
  Math.abs(value * 100 - Math.round(value * 100)) < 0.000001;

/** What an operator can write. Shared by the form and the API routes. */
export const shipmentInput = z
  .object({
    tracking_number: text(3, 40)
      .toUpperCase()
      .regex(/^[A-Z0-9-]+$/, "Use only letters, numbers and hyphens"),
    customer_name: text(2, 100),
    origin: text(2, 100),
    destination: text(2, 100),
    status: z.enum(statuses),
    shipping_cost: z
      .number("Enter a cost")
      .min(0, "Cost cannot be negative")
      .max(1_000_000, "Cost cannot exceed €1,000,000")
      .refine(hasAtMostTwoDecimals, "Use at most two decimal places"),
    estimated_delivery: calendarDate,
    notes: z.string().trim().max(2000, "Use at most 2000 characters").default(""),
  })
  .strict();
export type ShipmentInput = z.infer<typeof shipmentInput>;

export const statusInput = shipmentInput.pick({ status: true }).strict();

/** A record as returned by Anythink, narrowed to the fields this app uses. */
export const shipmentSchema = z.object({
  id: z.number().int().positive(),
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
  tracking_number: z.string(),
  customer_name: z.string(),
  origin: z.string(),
  destination: z.string(),
  status: z.enum(statuses),
  shipping_cost: z.number(),
  // Anythink returns `date` fields as a midnight timestamp.
  estimated_delivery: z
    .string()
    .transform((value) => value.slice(0, 10))
    .pipe(calendarDate),
  notes: z
    .string()
    .nullish()
    .transform((value) => value ?? ""),
});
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
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  status: z.enum(statuses).optional(),
  search: z.string().trim().max(40).default(""),
});
export type ShipmentQuery = z.infer<typeof querySchema>;

export const todayIso = () => new Date().toISOString().slice(0, 10);

export const isOverdue = (
  shipment: Pick<Shipment, "status" | "estimated_delivery">,
  today = todayIso(),
) => isActive(shipment.status) && shipment.estimated_delivery < today;

export function summarize(items: Shipment[], today = todayIso()) {
  const distribution = statuses.map((status) => ({
    status,
    name: labels[status],
    count: items.filter((item) => item.status === status).length,
  }));
  // Sum in cents: 0.1 + 0.2 must be 0.3.
  const cents = items
    .filter((item) => item.status !== "cancelled")
    .reduce((sum, item) => sum + Math.round(item.shipping_cost * 100), 0);

  const upcoming = items
    .filter((item) => isActive(item.status))
    .sort((a, b) => a.estimated_delivery.localeCompare(b.estimated_delivery) || a.id - b.id)
    .slice(0, 4);

  return {
    total: items.length,
    active: items.filter((item) => isActive(item.status)).length,
    overdue: items.filter((item) => isOverdue(item, today)).length,
    delivered: items.filter((item) => item.status === "delivered").length,
    cost: cents / 100,
    distribution,
    upcoming,
  };
}
export type Summary = ReturnType<typeof summarize>;

const euros = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" });
export const money = (value: number) => euros.format(value);

const shortDate = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
/** Formats a calendar day in UTC, so it never shifts with the visitor's time zone. */
export const formatDay = (day: string) => shortDate.format(new Date(day));
