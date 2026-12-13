import { afterEach, describe, expect, it, vi } from "vitest";
import { request } from "@/lib/client/api";

const respond = (reply: () => Promise<Response>) => vi.stubGlobal("fetch", reply);
afterEach(() => vi.unstubAllGlobals());

describe("request", () => {
  it("returns the parsed body", async () => {
    respond(async () => Response.json({ total: 3 }));
    await expect(request("/api/summary")).resolves.toEqual({ total: 3 });
  });

  it("surfaces the API's own message", async () => {
    respond(async () => Response.json({ error: "Anythink is busy." }, { status: 503 }));
    await expect(request("/api/summary")).rejects.toThrow("Anythink is busy.");
  });

  it("explains a lost connection in plain language", async () => {
    respond(async () => Promise.reject(new TypeError("Failed to fetch")));
    await expect(request("/api/summary")).rejects.toThrow(
      "You appear to be offline. Check your connection and try again.",
    );
  });

  it("does not expose a parser error when a proxy answers with HTML", async () => {
    respond(async () => new Response("<html>Bad gateway</html>", { status: 502 }));
    await expect(request("/api/summary")).rejects.toThrow("Request failed. Please try again.");
  });
});
