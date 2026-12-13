# Technical walkthrough

How the project works and why, in the order I would explain it.

## The one-minute version

Getpack Lite is a Next.js app with three layers. React components render state and call the app's own `/api` routes. Route handlers decide who may do what and validate input. A small server-only client talks to Anythink's REST API. One file of Zod schemas, `src/lib/shipments.ts`, defines the model that all three share.

## Follow one request: changing a status

1. The operator opens a shipment. `ShipmentDetail` loads `/api/shipments/7` through `useResource`.
2. They pick "Delivered" and press **Update status**. There is a button because a `<select>` fires a change for every arrow key press.
3. `StatusForm` sends `PATCH /api/shipments/7` with `{ "status": "delivered" }`.
4. The handler calls `requireOperator`: the `Origin` header must match `APP_ORIGIN`, the deployment must not be read-only, and the session cookie must be valid.
5. `statusInput` is a strict schema, so an extra field such as `shipping_cost` is a `400`.
6. `updateShipment` sends Anythink a `PUT` with only `status`. Anythink keeps the fields that are left out and answers `204` with no body, so the record is read back.
7. The stored record returns to the browser. The dialog updates, and `revision` increases, which reloads the list and the summary.

The interface never shows a value that Anythink has not confirmed.

## Main ideas

### One schema, three uses

`shipmentInput` validates the form, validates the API body, and provides the `ShipmentInput` type. `shipmentSchema` is separate because a stored record is a different shape: it has an id and timestamps, its date carries a time and its notes can be null. It is also more lenient, so an old record that breaks a newer input rule can still be displayed.

### `useResource`

The hook stores each result with the key (`url` and `revision`) that produced it. "Loading" is derived: the stored key is not the current key. That has three effects.

- No `setLoading(true)` inside an effect, so there is no extra render and no flag to forget.
- Old data stays visible while new data loads, so typing in the search box does not flash an empty table.
- A slow response to an old query cannot overwrite a newer one, because the effect's cleanup aborts it.

### Operator session

The cookie holds `expiry.nonce.signature`, where the signature is an HMAC of the first two parts. Nothing is stored on the server. It is `HttpOnly`, `SameSite=Strict` and, over HTTPS, `Secure`. Signatures and passwords are compared in constant time. The cost is that one session cannot be revoked early without changing `SESSION_SECRET`.

### Errors

`AppError` carries a status, a code and a message that is safe to show. Everything else becomes a generic `500` and is logged on the server. An Anythink `401` or `403` becomes a `502`: the visitor did nothing wrong, the server's credentials did.

### Theme

An inline script sets `data-theme` on `<html>` before first paint, so there is no flash. CSS custom properties do the rest. `useSyncExternalStore` reads the attribute, so the DOM is the only source of truth.

## Bugs the tests found

- **A comma in the search box changed the query.** Anythink reads `C:GPL,NC:001` as two conditions on one field, so user input could add filters. The client now removes commas.
- **Malformed JSON returned `500`.** It is the caller's mistake, so it is now a `400`.
- **The page scrolled sideways on a phone.** Visually hidden labels in the table are absolutely positioned and escaped their scroll container. `position: relative` on the container fixed it.

## Questions to expect

**Why not call Anythink directly from React?**
An API key acts as its creator and cannot be hidden in a browser. With Anythink's user sign-in, the browser could call it directly and row-level security would apply per person. That is the better design for a real multi-user product.

**Why Next.js and not Vite?**
The key needs a server. Next.js puts that server in the same project and deployment.

**Why no Server Components for the data?**
The page is interactive everywhere: search, filters, dialogs. The static shell is prerendered and the data loads on the client. Rendering the first page of results on the server would make the first view faster, and it is the next performance step I would take.

**Why no TanStack Query?**
Three read endpoints and one rule, "reload after a write". I would add it for caching across screens, background refresh or optimistic updates.

**What breaks at 100,000 shipments?**
The summary. It reads pages of 1,000 and stops with a clear error after 100 pages, and it would be slow long before that. The list is fine, because Anythink does the filtering and paging.

**Why not retry writes?**
A timeout does not say whether the write happened. The unique tracking number would stop a duplicate creation, but a repeated edit could undo someone else's change.

**How do you know data is really stored?**
`npm run test:live` writes through the interface, then reads the record from Anythink directly, without this app.

**How much did AI write?**
Most of the code, with Codex and then Claude Code. I chose the product and the constraints, and I am responsible for the result. The Git history shows which assistant did what.

## Before an interview

Read `src/lib/shipments.ts`, `src/lib/server/anythink.ts` and `src/lib/client/api.ts` until you can explain each line. They hold most of the decisions. Then make a small change yourself, such as adding a `carrier` field from the Anythink model through to the form.
