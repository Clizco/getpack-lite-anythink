import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { mockApi } from "./mock-api";

const rows = (page: Page) => page.getByRole("table").locator("tbody tr");
const indicator = (page: Page, name: string) =>
  page.getByRole("region", { name: "Shipment indicators" }).locator("article", { hasText: name });

test.describe("browsing", () => {
  test("shows indicators, the status chart and the next deliveries", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await expect(indicator(page, "Total shipments").locator("strong")).toHaveText("12");
    await expect(indicator(page, "Active shipments")).toContainText("1 overdue");
    await expect(
      page.getByRole("img", { name: "Pending: 3, In transit: 3, Delivered: 3, Cancelled: 3" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /GPL-TEST-001.*Overdue/ })).toBeVisible();
  });

  test("searches, filters, and clears both", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await expect(rows(page)).toHaveCount(8);

    await page.getByLabel("Search by tracking number").fill("test-01");
    await expect(rows(page)).toHaveCount(3);
    await page.getByLabel("Filter by status").selectOption("cancelled");
    await expect(rows(page)).toHaveCount(1);

    await page.getByLabel("Filter by status").selectOption("delivered");
    await page.getByLabel("Search by tracking number").fill("nothing");
    await expect(page.getByRole("heading", { name: "No matching shipments" })).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(rows(page)).toHaveCount(8);
  });

  test("pages through results and returns to page one when filtering", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await expect(page.getByText("1–8 of 12 shipments")).toBeVisible();
    await page.getByRole("button", { name: "Next page" }).click();
    await expect(page.getByText("9–12 of 12 shipments")).toBeVisible();
    await page.getByLabel("Filter by status").selectOption("pending");
    await expect(page.getByText("1–3 of 3 shipments")).toBeVisible();
  });
});

test.describe("states", () => {
  test("announces loading", async ({ page }) => {
    const api = await mockApi(page);
    api.delay = 1500;
    await page.goto("/");
    await expect(page.getByText("Loading your shipments…")).toBeVisible();
    await expect(page.getByText("Loading shipment metrics…")).toBeVisible();
    await expect(rows(page)).toHaveCount(8);
  });

  test("explains a failure and recovers on retry", async ({ page }) => {
    const api = await mockApi(page);
    api.failure = "Anythink could not be reached. Please try again.";
    await page.goto("/");
    await expect(page.getByText("We couldn’t load your shipments")).toBeVisible();
    await expect(page.getByText("Anythink is unavailable.")).toBeVisible();

    api.failure = null;
    await page.getByRole("button", { name: "Try again" }).first().click();
    await expect(rows(page)).toHaveCount(8);
    await expect(page.getByText("Connected to Anythink.")).toBeVisible();
  });

  test("explains a lost connection", async ({ page }) => {
    await page.route("**/api/**", (route) => route.abort());
    await page.goto("/");
    await expect(page.getByText("You appear to be offline.").first()).toBeVisible();
  });

  test("has an empty state for a new workspace", async ({ page }) => {
    await mockApi(page, { items: [] });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "No shipments yet" })).toBeVisible();
  });
});

test.describe("editing", () => {
  test("visitors can read but are offered no way to write", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await page.getByRole("button", { name: "View GPL-TEST-012" }).click();
    await expect(page.getByRole("dialog")).toContainText("Hamburg");
    await expect(page.getByRole("button", { name: "Edit shipment" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Update status" })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "New shipment" })).toHaveCount(0);
  });

  test("signs in after a rejected password, and out again", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Operator sign in" }).click();
    await page.getByLabel("Operator password").fill("wrong");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(
      "Incorrect operator password.",
    );
    await page.getByLabel("Operator password").fill("correct");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("button", { name: "New shipment" })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("button", { name: "New shipment" })).toHaveCount(0);
  });

  test("validates, focuses the first problem, then creates", async ({ page }) => {
    const api = await mockApi(page, { operator: true });
    await page.goto("/");
    await page.getByRole("button", { name: "New shipment" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Create shipment" }).click();
    await expect(dialog.getByText("Enter a cost")).toBeVisible();
    await expect(dialog.getByLabel("Tracking number")).toBeFocused();
    expect(api.writes).toHaveLength(0);

    await dialog.getByLabel("Tracking number").fill("gpl-test-100");
    await dialog.getByLabel("Customer name").fill("Nordwind");
    await dialog.getByLabel("Origin").fill("Hamburg");
    await dialog.getByLabel("Destination").fill("Vienna");
    await dialog.getByLabel("Shipping cost").fill("19.90");
    await dialog.getByLabel("Estimated delivery").fill("2099-03-01");
    await dialog.getByRole("button", { name: "Create shipment" }).click();
    await expect(page.getByText("GPL-TEST-100 saved to Anythink.")).toBeVisible();
    await expect(rows(page).first()).toContainText("GPL-TEST-100");
    await expect(indicator(page, "Total shipments").locator("strong")).toHaveText("13");
  });

  test("keeps what was typed when saving fails", async ({ page }) => {
    const api = await mockApi(page, { operator: true });
    await page.goto("/");
    await page.getByRole("button", { name: "View GPL-TEST-012" }).click();
    await page.getByRole("button", { name: "Edit shipment" }).click();
    await page.getByLabel("Customer name").fill("Changed name");
    api.failure = "Anythink rejected the change.";
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toHaveText(api.failure);
    await expect(page.getByLabel("Customer name")).toHaveValue("Changed name");
  });

  test("changes only the status", async ({ page }) => {
    const api = await mockApi(page, { operator: true });
    await page.goto("/");
    await page.getByRole("button", { name: "View GPL-TEST-009" }).click();
    await page.getByLabel("Change status").selectOption("delivered");
    await page.getByRole("button", { name: "Update status" }).click();
    await expect(page.getByText("Status saved to Anythink.")).toBeVisible();
    await expect(page.getByRole("dialog").locator(".badge")).toHaveText("Delivered");
    expect(api.writes).toEqual([{ method: "PATCH", body: { status: "delivered" } }]);
  });
});

test("follows the system theme, then remembers the visitor's choice", async ({ page }) => {
  await mockApi(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
});

test("fits a phone without scrolling the page sideways", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await mockApi(page);
  await page.goto("/");
  await expect(rows(page)).toHaveCount(8);
  // Everything needed to act on a row is on screen without scrolling the table either.
  await page.getByText("1–8 of 12 shipments").scrollIntoViewIfNeeded();
  await expect(rows(page).last().getByText("Pending")).toBeInViewport();
  await expect(page.getByRole("button", { name: "View GPL-TEST-005" })).toBeInViewport({
    ratio: 1,
  });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  await page.getByRole("button", { name: "Toggle navigation" }).click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: /Shipments/ })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Shipments" })).toBeVisible();
  await expect(page.getByRole("navigation")).toBeHidden();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`has no detectable WCAG A/AA violations (${colorScheme})`, async ({ page }) => {
    const audit = async () => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(violations.map(({ id, nodes }) => ({ id, html: nodes.map((n) => n.html) }))).toEqual(
        [],
      );
    };
    await page.emulateMedia({ colorScheme });
    await mockApi(page, { operator: true });
    await page.goto("/");
    await expect(rows(page)).toHaveCount(8);
    await audit();
    await page.getByRole("button", { name: "View GPL-TEST-012" }).click();
    await expect(page.getByRole("button", { name: "Update status" })).toBeVisible();
    await audit();
    await page.getByRole("button", { name: "Edit shipment" }).click();
    await page.getByLabel("Customer name").fill("");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
    await audit();
  });
}
