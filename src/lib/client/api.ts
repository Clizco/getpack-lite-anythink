import { useEffect, useState } from "react";

const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

/** Calls this app's own API and turns every failure into a message fit for the interface. */
export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new Error("You appear to be offline. Check your connection and try again.");
  }
  const body = await response.json().catch(() => undefined);
  if (!response.ok || body === undefined)
    throw new Error(body?.error ?? "Request failed. Please try again.");
  return body as T;
}

export const sendJson = <T>(method: "POST" | "PUT" | "PATCH", url: string, body: unknown) =>
  request<T>(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

type Settled<T> = { key?: string; data?: T; error?: string };

/**
 * Loads `url`, and again whenever `revision` changes. While a newer request is in flight the last
 * good data stays available, so filtering and refreshing do not flash an empty table.
 */
export function useResource<T>(url: string, revision = 0) {
  const key = `${url}#${revision}`;
  const [settled, setSettled] = useState<Settled<T>>({});

  useEffect(() => {
    const controller = new AbortController();
    const settle = (next: Settled<T>) => {
      if (!controller.signal.aborted) setSettled(next);
    };
    request<T>(url, { signal: controller.signal })
      .then((data) => settle({ key, data }))
      .catch((error: Error) => settle({ key, error: error.message }));
    return () => controller.abort();
  }, [url, key]);

  const loading = settled.key !== key;
  return { data: settled.data, error: loading ? undefined : settled.error, loading };
}
