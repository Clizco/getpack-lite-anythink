import { vi } from "vitest";

export type UpstreamCall = { url: URL; method: string; headers: Headers; body: unknown };

/**
 * Replaces global fetch with a scripted Anythink response queue and records each call.
 * These tests cover our side of the contract; `npm run test:live` covers the real service.
 */
export function stubUpstream(...responses: Array<() => Response | Promise<Response>>) {
  const calls: UpstreamCall[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    calls.push({
      url: new URL(url),
      method: init.method ?? "GET",
      headers: new Headers(init.headers),
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    });
    const next = responses.shift();
    if (!next) throw new Error(`Unexpected upstream call: ${init.method ?? "GET"} ${url}`);
    return next();
  });
  return calls;
}

export const json =
  (body: unknown, status = 200) =>
  () =>
    Response.json(body, { status });
export const status = (code: number, headers?: HeadersInit) => () =>
  new Response(null, { status: code, headers });
export const networkError = () => () => Promise.reject(new TypeError("fetch failed"));

export function stubEnv(overrides: Record<string, string> = {}) {
  const env = {
    ANYTHINK_PROJECT_ID: "1234",
    ANYTHINK_API_KEY: "ak_test_0000000000000000",
    ANYTHINK_API_ORIGIN: "https://api.uk01-lon.anythink.cloud",
    APP_ORIGIN: "http://localhost:3000",
    APP_READ_ONLY: "false",
    OPERATOR_PASSWORD: "test-operator-password-0000",
    SESSION_SECRET: "test-session-secret-000000000000000",
    ...overrides,
  };
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
}
