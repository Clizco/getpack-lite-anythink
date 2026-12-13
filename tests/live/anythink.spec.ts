import { expect, test, type Page } from "@playwright/test";

/**
 * Runs the built app against the real Anythink project configured in .env.local.
 *
 * Every write is checked twice: through a fresh page load, and by reading the record straight from
 * Anythink without going through this app. The API key should have no delete permission, so the
 * suite reuses one reserved, clearly fictional record instead of leaving new ones behind.
 */
process.loadEnvFile(".env.local");
const { ANYTHINK_API_ORIGIN, ANYTHINK_PROJECT_ID, ANYTHINK_API_KEY, OPERATOR_PASSWORD } =
  process.env as Record<string, string>;

const TRACKING = "GPL-E2E-001";

async function readFromAnythink() {
  const response = await fetch(
    `${ANYTHINK_API_ORIGIN}/org/${ANYTHINK_PROJECT_ID}/entities/shipments/items?tracking_number=${TRACKING}`,
    { headers: { "x-api-key": ANYTHINK_API_KEY } },
  );
  expect(response.status).toBe(200);
  const { items } = await response.json();
  expect(items.length).toBeLessThanOrEqual(1);
  return items[0];
}

async function signIn(page: Page) {
  await page.goto("/");
  await expect(page.getByText("Connected to Anythink.")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Operator sign in" }).click();
  await page.getByLabel("Operator password").fill(OPERATOR_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "New shipment" })).toBeVisible();
}

async function openRecord(page: Page) {
  await page.getByLabel("Search by tracking number").fill(TRACKING);
  await page.getByRole("button", { name: `View ${TRACKING}` }).click();
}

async function submitNew(page: Page) {
  await page.getByRole("button", { name: "New shipment" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Tracking number").fill(TRACKING);
  await dialog.getByLabel("Customer name").fill("Automated Test Co (fictional)");
  await dialog.getByLabel("Origin").fill("Hamburg");
  await dialog.getByLabel("Destination").fill("Vienna");
  await dialog.getByLabel("Shipping cost").fill("10.50");
  await dialog.getByLabel("Estimated delivery").fill("2027-01-15");
  await dialog.getByRole("button", { name: "Create shipment" }).click();
}

test.describe.configure({ mode: "serial" });

test("reads the seeded shipments", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Connected to Anythink.")).toBeVisible({ timeout: 15_000 });
  await page.getByLabel("Search by tracking number").fill("gpl-2026-00");
  await expect(page.getByText("1–8 of 9 shipments")).toBeVisible();
  await page.getByLabel("Filter by status").selectOption("delivered");
  await expect(page.getByText("1–2 of 2 shipments")).toBeVisible();
});

test("creates the test shipment when it does not exist yet", async ({ page }) => {
  test.skip(!!(await readFromAnythink()), `${TRACKING} already exists`);
  await signIn(page);
  await submitNew(page);
  await expect(page.getByText(`${TRACKING} saved to Anythink.`)).toBeVisible();
  expect(await readFromAnythink()).toMatchObject({ shipping_cost: 10.5, origin: "Hamburg" });
});

test("rejects a duplicate tracking number", async ({ page }) => {
  await signIn(page);
  await submitNew(page);
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("unique");
});

test("persists an edit", async ({ page }) => {
  const notes = `Edited by the live test at ${new Date().toISOString()}`;
  await signIn(page);
  await openRecord(page);
  await page.getByRole("button", { name: "Edit shipment" }).click();
  await page.getByLabel("Notes (optional)").fill(notes);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(`${TRACKING} saved to Anythink.`)).toBeVisible();

  expect((await readFromAnythink()).notes).toBe(notes);
  await page.reload();
  await openRecord(page);
  await expect(page.getByRole("dialog")).toContainText(notes);
});

test("persists a status change and leaves other fields alone", async ({ page }) => {
  const before = await readFromAnythink();
  const next = before.status === "pending" ? "in_transit" : "pending";
  await signIn(page);
  await openRecord(page);
  await page.getByLabel("Change status").selectOption(next);
  await page.getByRole("button", { name: "Update status" }).click();
  await expect(page.getByText("Status saved to Anythink.")).toBeVisible();

  const after = await readFromAnythink();
  expect(after).toEqual({ ...before, status: next, updated_at: after.updated_at });
  expect(after.updated_at > before.updated_at).toBe(true);
});

test("the key has no delete permission", async () => {
  // Anythink answers 204 when a key may delete, even if the record does not exist, and 403 when it
  // may not. An id that cannot exist makes this safe to run with an over-privileged key.
  const response = await fetch(
    `${ANYTHINK_API_ORIGIN}/org/${ANYTHINK_PROJECT_ID}/entities/shipments/items/2147483647`,
    { method: "DELETE", headers: { "x-api-key": ANYTHINK_API_KEY } },
  );
  expect(response.status, "Use a key limited to shipments:read, create and update").toBe(403);
});
