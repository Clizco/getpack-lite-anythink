# Getpack Lite

A small logistics dashboard that uses [Anythink](https://anythink.cloud) as its real backend. It lists, creates and edits shipments, tracks their status, and shows what is overdue.

**[Open the live demo](https://getpack-lite-anythink.vercel.app)** (read-only)

I built it to learn Anythink by making something close to my own experience: I worked on Getpack, a parcel logistics product. This is an independent portfolio project, not an official Getpack or Anythink product, and every shipment in it is fictional.

![Overview in light mode](docs/screenshots/overview-light.png)

| Dark mode                                        | Shipment details                                          |
| ------------------------------------------------ | --------------------------------------------------------- |
| ![Dark mode](docs/screenshots/overview-dark.png) | ![Shipment details](docs/screenshots/shipment-detail.png) |

<p>
  <img src="docs/screenshots/overview-mobile.png" width="260" alt="Overview on a phone" />
  <img src="docs/screenshots/shipments-mobile.png" width="260" alt="Shipments on a phone" />
</p>

The screenshots show the running app with records read from Anythink.

## What it does

- Indicators, a status chart and the next deliveries, with overdue shipments called out
- Search by tracking number, filter by status, and server-side pagination
- Create and edit shipments, or change only the status
- Validation shared by the form and the API, with focus moved to the first problem
- Loading, empty, no-match, error and offline states, with retry
- Light and dark mode, following the system until the visitor chooses
- Read-only for visitors; writes need an operator session

## Stack

Next.js 16 (App Router), React 19, TypeScript (strict), Zod, Recharts, plain CSS with custom properties on top of Tailwind's reset. Vitest, Playwright and axe for tests.

## Architecture

```
Browser ── /api/* ──> Next.js route handlers ── x-api-key ──> Anythink REST API
           session       validate, authorise                   entity: shipments
           cookie        map errors, retry reads
```

The browser never talks to Anythink and never sees the API key. `server-only` makes the build fail if a client component imports the modules that read it.

| Path                         | Responsibility                                              |
| ---------------------------- | ----------------------------------------------------------- |
| `src/lib/shipments.ts`       | Domain model: Zod schemas, types, summary and formatting    |
| `src/lib/server/anythink.ts` | Anythink client: requests, timeouts, retries, error mapping |
| `src/lib/server/auth.ts`     | Operator session (signed cookie) and origin check           |
| `src/lib/client/api.ts`      | `request` and `useResource`, the data-loading hook          |
| `src/app/api/`               | Route handlers                                              |
| `src/components/`            | Interface, one component per file                           |

## Anythink integration

One entity, `shipments`, with these fields:

| Field                                              | Type      | Notes                        |
| -------------------------------------------------- | --------- | ---------------------------- |
| `tracking_number`                                  | `varchar` | Required, unique, name field |
| `customer_name`, `origin`, `destination`, `status` | `varchar` | Required                     |
| `shipping_cost`                                    | `decimal` | Required                     |
| `estimated_delivery`                               | `date`    | Required                     |
| `notes`                                            | `text`    | Optional                     |

| App action    | Anythink request                                                                              |
| ------------- | --------------------------------------------------------------------------------------------- |
| List          | `GET /entities/shipments/items?page&pageSize&sortBy&sortDirection&status&tracking_number=C:…` |
| Read one      | `GET /entities/shipments/items/{id}`                                                          |
| Create        | `POST /entities/shipments/items`                                                              |
| Edit          | `PUT /entities/shipments/items/{id}`, then read back                                          |
| Change status | The same `PUT` with only `status`, because Anythink's `PUT` is partial                        |

My notes on working with the platform are in [docs/ANYTHINK_FEEDBACK.md](docs/ANYTHINK_FEEDBACK.md).

## Run it locally

You need Node.js (developed on 24), Google Chrome for the browser tests, and an Anythink project with the entity above.

```bash
npm install
```

Create an API key in Anythink under **My Account → API Keys**, limited to `shipments:read`, `shipments:create` and `shipments:update`. Then create `.env.local`, either from `.env.example` or, on Windows, with the script, which hides the key while you paste it and generates the other secrets:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\configure.ps1
```

```bash
npm run dev
```

### Environment variables

All of them are server-side. None uses the `NEXT_PUBLIC_` prefix.

| Variable              | Required   | Purpose                                                                       |
| --------------------- | ---------- | ----------------------------------------------------------------------------- |
| `ANYTHINK_PROJECT_ID` | Yes        | The number after `/org/` in the dashboard address                             |
| `ANYTHINK_API_ORIGIN` | Yes        | The project's regional API origin, e.g. `https://api.uk01-lon.anythink.cloud` |
| `ANYTHINK_API_KEY`    | Yes        | Secret                                                                        |
| `APP_ORIGIN`          | For writes | This app's own origin, checked on every write                                 |
| `APP_READ_ONLY`       | No         | `true` unless set to `false`                                                  |
| `OPERATOR_PASSWORD`   | For writes | Secret, 24 characters or more                                                 |
| `SESSION_SECRET`      | For writes | Secret, 32 characters or more; signs the session cookie                       |

## Tests

| Command             | Covers                                                                                                           | Last result (13 Dec 2026)  |
| ------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `npm run typecheck` | Types                                                                                                            | Pass                       |
| `npm run lint`      | ESLint                                                                                                           | Pass                       |
| `npm test`          | Unit tests, and route handlers against a scripted Anythink                                                       | 50 passed                  |
| `npm run build`     | Production build                                                                                                 | Pass                       |
| `npm run test:e2e`  | The built app in Chrome with this app's API mocked: flows, states, phone layout, WCAG A/AA checks in both themes | 16 passed                  |
| `npm run test:live` | The built app against the real Anythink project                                                                  | 5 passed, 1 failed (below) |

Run `npm run build` before the two browser suites.

The live suite checks each write twice: after a page reload, and by reading the record from Anythink without going through the app. It reuses one reserved record, `GPL-E2E-001`. Its last test checks that the API key cannot delete records. It currently fails because my local development key has more permissions than the app needs, and it will pass once that key is replaced.

Automated accessibility checks find only some problems. I have not tested with a screen reader.

## Technical decisions

- **A server layer instead of calling Anythink from React.** An API key acts with its creator's permissions, so it must stay on the server. The layer also gives one place to validate, map errors and enforce read-only mode.
- **Every Anythink response is parsed with Zod.** If the data model changes in the dashboard, the app reports a clear error instead of rendering `undefined`.
- **Reads are retried, writes never are.** A timed-out `POST` may have succeeded, and repeating it could apply the change twice.
- **No data-fetching library.** Three read endpoints and one invalidation rule fit in a 30-line hook. With more screens I would use TanStack Query.
- **Native `<dialog>`.** The browser provides the focus trap, Escape and focus return.

## Limitations

- The summary reads every shipment, up to 1,000 per request, and adds them up on the server. That is fine for a demo and wrong for a large workspace, where it should be an aggregate query.
- There is a single shared operator password and no attempt limit beyond a delay. A real product should use Anythink's own user sign-in and roles.
- Two operators editing the same shipment overwrite each other: the last save wins.
- Search covers the tracking number only.
- The view and filters are not in the URL, so a reload resets them.

## Deploying to Vercel

The public demo should be read-only. Set `ANYTHINK_PROJECT_ID`, `ANYTHINK_API_ORIGIN`, `ANYTHINK_API_KEY` and `APP_READ_ONLY=true`, and leave the operator variables out. Use a separate key with only `shipments:read`, so that even a bug in this app could not change data. `vercel.json` runs the functions in London, next to the Anythink project.

## Authorship

Designed, directed and owned by **Abraham Gonzalez** ([@Clizco](https://github.com/Clizco)).

I used two AI coding assistants:

- **OpenAI Codex** wrote the first version: the Anythink project and data model setup, the server integration, the operator session and the original interface.
- **Claude Code** continued from there: the component structure, the accessibility and mobile work, the status-only update, the test suites, several fixes and this documentation.
