import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE as signOut, GET as getSession, POST as signIn } from "@/app/api/session/route";
import { GET as list, POST as create } from "@/app/api/shipments/route";
import { GET as getOne, PATCH as patch, PUT as put } from "@/app/api/shipments/[id]/route";
import { shipmentInputFixture, upstreamPage, upstreamRecord } from "../support/fixtures";
import { json, status, stubEnv, stubUpstream } from "../support/upstream";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
}));

const ORIGIN = "http://localhost:3000";
const request = (method: string, body?: unknown, origin: string | null = ORIGIN) =>
  new Request(`${ORIGIN}/api/test`, {
    method,
    headers: origin ? { origin } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const context = (id: string) => ({ params: Promise.resolve({ id }) });
const asOperator = () => signIn(request("POST", { password: "test-operator-password-0000" }));

beforeEach(() => {
  jar.clear();
  stubEnv();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("session", () => {
  it("signs an operator in and out", async () => {
    expect((await asOperator()).status).toBe(200);
    expect(await (await getSession()).json()).toEqual({ operator: true, readOnly: false });
    await signOut(request("DELETE"));
    expect(await (await getSession()).json()).toMatchObject({ operator: false });
  });

  it("rejects a wrong password", async () => {
    expect((await signIn(request("POST", { password: "nope" }))).status).toBe(401);
    expect(jar.size).toBe(0);
  });

  it("rejects a tampered or expired session", async () => {
    await asOperator();
    const [name, token] = [...jar][0];
    const [expires, nonce, signature] = token.split(".");
    jar.set(name, `${Number(expires) + 1}.${nonce}.${signature}`);
    expect(await (await getSession()).json()).toMatchObject({ operator: false });

    jar.set(name, token);
    vi.useFakeTimers({ now: Number(expires) + 1 });
    expect(await (await getSession()).json()).toMatchObject({ operator: false });
  });

  it("cannot be opened on a read-only deployment", async () => {
    stubEnv({ APP_READ_ONLY: "true" });
    expect((await asOperator()).status).toBe(403);
  });
});

describe("write protection", () => {
  const writes = [
    ["POST", () => create(request("POST", shipmentInputFixture))],
    ["PUT", () => put(request("PUT", shipmentInputFixture), context("1"))],
    ["PATCH", () => patch(request("PATCH", { status: "delivered" }), context("1"))],
  ] as const;

  it.each(writes)("refuses %s without a session and never calls Anythink", async (_, send) => {
    const calls = stubUpstream();
    expect((await send()).status).toBe(403);
    expect(calls).toHaveLength(0);
  });

  it("refuses a signed session once the deployment is read-only", async () => {
    await asOperator();
    stubEnv({ APP_READ_ONLY: "true" });
    const calls = stubUpstream();
    expect((await create(request("POST", shipmentInputFixture))).status).toBe(403);
    expect(calls).toHaveLength(0);
  });

  it.each(["https://evil.example", null])("refuses a write from origin %s", async (origin) => {
    await asOperator();
    const calls = stubUpstream();
    expect((await create(request("POST", shipmentInputFixture, origin))).status).toBe(403);
    expect(calls).toHaveLength(0);
  });
});

describe("shipments", () => {
  it("lists shipments for anonymous visitors", async () => {
    stubUpstream(json(upstreamPage([upstreamRecord()])));
    const response = await list(new Request(`${ORIGIN}/api/shipments?page=1&status=pending`));
    expect(response.status).toBe(200);
    expect((await response.json()).items).toHaveLength(1);
  });

  it("creates a shipment", async () => {
    await asOperator();
    const calls = stubUpstream(json(upstreamRecord({ id: 17 }), 201));
    const response = await create(request("POST", shipmentInputFixture));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ id: 17 });
    expect(calls[0]).toMatchObject({ method: "POST", body: shipmentInputFixture });
  });

  it("returns field errors for an invalid shipment", async () => {
    await asOperator();
    const calls = stubUpstream();
    const response = await create(request("POST", { ...shipmentInputFixture, origin: "" }));
    expect(response.status).toBe(400);
    expect((await response.json()).fields).toHaveProperty("origin");
    expect(calls).toHaveLength(0);
  });

  it("answers 400, not 500, when the body is not JSON", async () => {
    await asOperator();
    const malformed = new Request(ORIGIN, {
      method: "POST",
      headers: { origin: ORIGIN },
      body: "{",
    });
    expect((await create(malformed)).status).toBe(400);
  });

  it("changes only the status and reads the stored record back", async () => {
    await asOperator();
    const calls = stubUpstream(status(204), json(upstreamRecord({ status: "delivered" })));
    const response = await patch(request("PATCH", { status: "delivered" }), context("1"));
    expect(await response.json()).toMatchObject({ status: "delivered" });
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET"]);
    expect(calls[0].body).toEqual({ status: "delivered" });
  });

  it("accepts nothing but a status in a status change", async () => {
    await asOperator();
    const calls = stubUpstream();
    const body = { status: "delivered", shipping_cost: 0 };
    expect((await patch(request("PATCH", body), context("1"))).status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it("rejects a malformed id without calling Anythink", async () => {
    const calls = stubUpstream();
    expect((await getOne(request("GET"), context("../users"))).status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it("reports missing configuration without leaking details", async () => {
    stubEnv({ ANYTHINK_API_KEY: "" });
    const response = await getOne(request("GET"), context("1"));
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toContain("ANYTHINK_API_KEY");
  });
});
