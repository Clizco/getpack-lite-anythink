# Notes on building with Anythink

Observations from building Getpack Lite on 13 December 2026, on the free plan, with a project in the `uk01-lon` region. Each one says how it was observed. They come from one small project, so some may be intended behaviour that I did not find documented.

## What worked well

- **From nothing to a usable API quickly.** The `shipments` entity was created at 18:35 and 16 sample records existed a minute later, through the dashboard's AI assistant. List, filter, sort and paging endpoints needed no code.
- **The REST reference is precise.** Filters, operators, paging and error codes behaved as described in everything I used. It also warns about surprises, such as filters on unknown fields being ignored.
- **Partial `PUT`.** Sending only `status` left every other field untouched, which made a status-only update trivial. The live test suite checks this.
- **Unique fields are enforced by the API.** A duplicate tracking number is refused with a `400`.
- **Scoped, expiring API keys.** Per-entity permissions and a 30-day default make the safe choice the easy one.

## Friction, and what might help

### 1. The documented base URL fails for a regional project, with a misleading error

The REST reference and the API keys guide give `https://api.my.anythink.cloud/org/{project_id}` as the base URL. My project is served from `https://api.uk01-lon.anythink.cloud`. The same unauthenticated request to each:

| Origin                                | Response                                                   |
| ------------------------------------- | ---------------------------------------------------------- |
| `https://api.my.anythink.cloud`       | `403` `"Organisation not active … Please contact support"` |
| `https://api.uk01-lon.anythink.cloud` | `401 Unauthorized`, as expected without a key              |

The project was active the whole time. Someone following the docs would think their account has a problem.

_Suggestion:_ show the project's API base URL in the dashboard next to API Keys, mention regional origins in the reference, and have the global origin answer with the project's region.

### 2. An API key can end up with no permissions, and nothing says so

One of my keys was created with an empty permission list. The form marks Permissions as required, but the key was issued and shown as Active. Every request then returned `403` with an empty body. I found the cause only by opening View Permissions. I cannot say whether the selection was empty or was lost on submit.

_Suggestion:_ refuse to create a key without permissions, show the permission count in the key list (the CLI's `api-keys list` already does), and name the missing permission in the `403` body.

### 3. "Select All" is the first option in the permission picker

It also selects every platform permission, not just those of my entity. The next key I made came out with all of them, and it took a test to notice.

_Suggestion:_ a "Select all" per entity, and a confirmation when a key receives platform permissions.

### 4. The Windows CLI binary is not signed

The downloaded `anythink.exe` matched its published checksum, but Windows 11 refused to run it: "An Application Control policy has blocked this file". `Get-AuthenticodeSignature` reports `NotSigned`. I used the dashboard and the REST API instead.

_Suggestion:_ sign the Windows build, or mention this in the install guide.

### 5. Aggregates are hard to find from the REST reference

My dashboard needs counts by status and a sum. The REST reference describes only record endpoints, so the app reads every record and adds them up. The CLI's README shows `anythink charts preview` with grouping and sums, so the platform can do it.

_Suggestion:_ document the aggregate endpoint in the REST reference, or link to it from "List records".

### 6. Smaller things

- A `date` field is returned as `2026-12-20T00:00:00`, and the record grid shows it that way. Parsed in the browser's time zone, that format can shift the day. Returning `2026-12-20` would be safer. The reference does show this format in its example.
- Errors arrive as plain text, problem-details JSON, another JSON shape or an empty body. The reference says so, but a single shape would simplify clients.

## What I would like to try next

Anythink's user sign-in and roles in place of my operator password, and a workflow that reacts when a shipment becomes overdue.
