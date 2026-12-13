// Captures the README images from the running app (npm run start) and its real Anythink data.
import { chromium } from "@playwright/test";

const browser = await chromium.launch({ channel: "chrome" });
const desktop = { width: 1440, height: 900 };

async function capture(name, { viewport = desktop, colorScheme = "light", act } = {}) {
  const page = await browser.newPage({ viewport, colorScheme, deviceScaleFactor: 1.5 });
  await page.goto("http://localhost:3000");
  await page.getByText("Connected to Anythink.").waitFor();
  await page.getByRole("table").waitFor();
  await act?.(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `docs/screenshots/${name}.png` });
  await page.close();
}

await capture("overview-light");
await capture("overview-dark", { colorScheme: "dark" });
await capture("shipment-detail", {
  act: async (page) => {
    await page.getByRole("button", { name: "Shipments" }).first().click();
    await page.getByLabel("Search by tracking number").fill("GPL-2026");
    await page.getByText("of 16 shipments").waitFor();
    await page.getByRole("button", { name: "View GPL-2026-014" }).click();
    await page.getByRole("dialog").getByText("Last updated").waitFor();
  },
});
await capture("overview-mobile", { viewport: { width: 390, height: 844 } });
await capture("shipments-mobile", {
  viewport: { width: 390, height: 844 },
  act: async (page) => {
    await page.getByRole("button", { name: "Toggle navigation" }).click();
    await page
      .getByRole("navigation")
      .getByRole("button", { name: /Shipments/ })
      .click();
  },
});
await browser.close();
