# REST API

The local base URL is `http://127.0.0.1:4000/api`. Send JSON bodies with `Content-Type: application/json`. Registration and login set an HTTP-only session cookie. Include that cookie on subsequent requests.

Successful requests return `{ "success": true, "data": ... }`. A successful deletion returns HTTP 204 with an empty body. Errors include a machine-readable `error.code` and an `error.message`.

## Public routes

| Method | Path | Request or result |
| --- | --- | --- |
| GET | `/health` | Returns 200 after a successful MongoDB ping, or 503 with a degraded status. |
| GET | `/live` | Express liveness, independent of database readiness. |
| GET | `/auth/session` | Returns a public user profile or null without a cookie. A database outage returns 503. |
| GET | `/travel/locations?q=Goa` | Up to eight location matches with coordinates and map links. An exact editorial guide comes first. |
| GET | `/travel/nearby?lat=35.01&lon=135.76` | Up to six geotagged Wikipedia articles within 5 km of a selected location. |
| GET | `/travel/places?destination=Kyoto&query=attractions` | Editorial attraction or food ideas when available. |
| POST | `/travel/estimate` | Send destination, days (1–30), travellers (1–24), currency, optional group budget and travelStyle. Returns allowances, source, conversion basis and estimated total. |
| POST | `/travel/affordable` | Same as estimate without destination and with a required budget. Compares guides with available currency conversions. |
| POST | `/travel/preview` | Accepts the trip body below. Returns a temporary itinerary without a database write or authenticated provider calls. |
| GET | `/travel/ai` | Returns `local` when the configured Ollama server lists Qwen3 1.7B and `groq` when a key is configured. This does not validate a remote account or send a prompt. |
| POST | `/travel/search` | Send `mode`, `destination`, `startDate` and the mode fields below. Flight and hotel offers require sign-in. Limited to 12 searches per minute per IP. |
| POST | `/travel/ask` | Send message, optional preferDevice and up to six history entries containing role and content. No private trip or conversation IDs. |
| POST | `/auth/register` | Accepts `name`, `email`, `password`. Creates an account and starts a session. |
| POST | `/auth/login` | Accepts `email`, `password`. Starts a session. |
| POST | `/auth/logout` | Clears the session cookie. |
| GET | `/destinations` or `/destinations/search` | Returns guides. Optional query parameters are `q`, `interest` and `maxDailyInr`. |
| GET | `/destinations/:slug` | Returns one guide by slug or exact name. |

## Signed-in routes

| Method | Path | Request or result |
| --- | --- | --- |
| GET | `/auth/me` | Current user's public profile |
| POST / GET | `/trips` | Create a trip or list the user's trips |
| POST | `/trips/import` | Provide a UUID `previewId` and validated trip `fields`. Repeating the import returns the same `tripId` for this account. The server rebuilds the itinerary. |
| GET | `/trips/:id/budget` or `/trips/:id/expenses` | Owner’s ledger with `budgetMinor`, `estimatedMinor`, `actualMinor`, `remainingMinor`, `currency`, `byCategory` and `expenses`. Missing estimates are null. |
| POST | `/trips/:id/expenses` | Send `requestId` (UUID), `description`, `date`, `currency`, `category` and positive integer `amountMinor`. A conflicting replay returns 409. |
| PATCH / DELETE | `/trips/:id/expenses/:expenseId` | Patch with currency and changed fields except requestId. Delete returns 204. |
| GET / PUT / DELETE | `/trips/:id` | Read, update selected fields or remove a trip |
| POST | `/itinerary/generate` | Send `{ "tripId": "..." }` to build and save the itinerary for a trip |
| GET | `/itinerary/:tripId` | Retrieve the current itinerary by **trip ID** |
| PUT | `/itinerary/:id` | Update a plan by **itinerary ID** with `overview`, `days` and `travelTips` |
| POST | `/agent/chat` | Send `message`. Supply `tripId` for trip context or `conversationId` to continue a conversation. Optional `useGroq: true` requests Groq for this turn. Guests cannot set this flag. |
| GET | `/agent/conversations` | List conversation summaries, most recent first |
| GET / DELETE | `/agent/conversations/:id` | Read a conversation with its messages or delete it |

## Travel searches and spending

Dates use YYYY-MM-DD. For `train` and `bus` add `origin` and optional `time` in HH:mm at origin. Include the country after a comma to distinguish locations. For `flight` add `origin`, adult `travellers` (1–9) and optional later `endDate`. Airport codes are supported. For `hotel` add `travellers`, `rooms` and a later `endDate`. An available response has a source and zero or more items. An unavailable response gives a reason. No reservations are made.

Use whole yen for JPY and hundredths for the other supported trip currencies. Expense categories are `transportation`, `accommodation`, `localTransport`, `food`, `activities` and `miscellaneous`. The trip currency stays locked while expenses exist. A negative remaining balance indicates overspending.

## Device answers

When `preferDevice` is true for a general question, the server returns `kind: "device-request"` and bounded context. This step writes nothing. Guest answers stay in browser memory. For a signed-in chat, the browser resubmits the question with `deviceAnswer` and the returned `revision` as `expectedRevision` if continuing a conversation. The answer is user-supplied text and cannot trigger tool actions. A stale revision returns HTTP 409. If generation fails, the browser requests the ordinary planning response.

## Example trip

Submit this body to `POST /trips` after signing in. Use the returned `data._id` as `tripId` for generation and trip-specific chat.

```json
{
  "origin": "Bengaluru",
  "destination": "Goa",
  "startDate": "2027-01-15",
  "endDate": "2027-01-18",
  "travellers": 3,
  "budget": 25000,
  "currency": "INR",
  "travelStyle": "Adventure",
  "interests": ["Beaches", "Food"]
}
```

The planner accepts one to 24 travellers and trips of up to 30 calendar days. Optional fields include `accommodation`, `transportation` and `notes`. The schemas in [tripValidator.js](../backend/validators/tripValidator.js) define the supported currencies, styles and limits.

## Proposed contracts for the full personal travel agent

The routes above describe the current server. The contracts below are roadmap targets. A provider-backed route is usable only within the advertised capability and geographic scope.

### Shared draft and confirmations

Extend `POST /agent/chat` to accept exactly one of `message` or structured `fields`, plus an optional owned `conversationId` or `tripId`. Both entry points call the same planning coordinator. The server creates the draft ID and returns the canonical fields, missing information, current versions and an outcome. Resume with `GET /agent/conversations/:id`. The form never needs to reconstruct a draft from personal details in a query string.

A proposed first-turn response would look like this. Identifiers are shortened for readability.

```json
{
  "success": true,
  "data": {
    "outcome": "clarification",
    "conversationId": "<conversation-id>",
    "draftId": "<draft-id>",
    "draftVersion": 1,
    "fields": { "destination": "Goa" },
    "missing": ["startDate", "endDate", "travellers", "budget", "origin"],
    "question": "Which dates would you like to travel?"
  }
}
```

Use `POST /agent/conversations/:id/proposals/:proposalId/apply` for an explicit confirmation. Provide `Idempotency-Key` and applicable `expectedDraftVersion`, `expectedTripVersion` and `expectedPlanVersion`. Success returns the owned trip/plan IDs, current versions and `applied_change`. Reusing the key and payload replays the result. Reusing a key for different content or applying an old proposal returns 409. A declined suggestion performs no trip write. Direct `POST /trips` and `POST /itinerary/generate` remain compatible entry points into the same business services.

### Proposed owner-only API groups

| Method and path | Inputs | Outcome and failure behavior |
| --- | --- | --- |
| `GET /trips/:id/today` | Owned trip ID | Destination-local date, zone, applicable day, completed/remaining activity IDs and trip state. Before departure or after completion, return a typed state with the next relevant view. |
| `GET /trips/:id/weather` | Owned trip and its dates | Return covered dates, source, retrieval and missing dates. Refresh stale observations within a quota independently of the plan. |
| `POST /trips/:id/nearby` | Exactly one of stop ID, chosen area, or an explicitly consented coordinate pair. Bounded radius and category. | Scoped attractions/restaurants with attribution, or a manual-anchor fallback. Keep exact coordinates out of URLs, logs and stored chat. Directions use a validated external link for a selected result. |
| `GET /trips/:id/options`, `POST /trips/:id/options/refresh` | Kind `flight`, `train`, `bus` or `hotel`. Search dates, party and occupancy must agree with the trip. | Normalized permitted results, coverage, mode, source and freshness. Include fee/baggage/room/cancellation basis as applicable. Disable unverified providers and offer an explanation. |
| `POST /trips/:id/options/compare` | Two or more bounded option IDs belonging to the same owned search | Return comparable totals or specific reasons for partial comparison. Expired offers require refresh before ranking. Chat uses the same service. |
| `GET /trips/:id/budget` | Owned trip | Group limit, estimated and actual totals, remaining planned and remaining actual amounts, currency and category breakdown. |
| `GET /trips/:id/expenses`, `POST /trips/:id/expenses` | Cursor for list. Create accepts category, positive `amountMinor`, trip currency, local date and optional note. | Return owned ledger page (200) or one saved expense (201). Idempotency key deduplicates retries. |
| `PATCH /trips/:id/expenses/:expenseId`, `DELETE /trips/:id/expenses/:expenseId` | Matching trip/expense and expected expense version | Update (200) or delete (204) and reconcile budget totals. Parent and expense must match the session. |
| `GET /me/preferences`, `PUT /me/preferences` | Replacement includes expected version, typed entries and explicit approval for retained values. | Read or replace approved defaults. An empty set clears them. |
| `GET /me/favourites`, `PUT /me/favourites/:placeKey`, `DELETE /me/favourites/:placeKey` | A public guide or a resolved place already saved by the owner | List, add once or remove. A saved destination never confers consent for personal profiling. |
| `POST /auth/password/forgot`, `POST /auth/password/reset` | Email or single-use token and new password | Uniform accepted response for recovery initiation. Consume token once and revoke prior sessions on reset. |
| `DELETE /me` | Recent reauthentication and explicit confirmation | Revoke access and acknowledge the documented deletion/purge process. |
| `GET/POST /trips/:id/bookings`, `DELETE /trips/:id/bookings/:bookingId` · later | Owner-reported reference or approved authenticated import | Personal reservation records only. An actual order/change/cancellation would require a separate partner and confirmation contract. |

Extend `PUT /itinerary/:id` with stable activity IDs, progress and expected itinerary version. Apply the remaining-plan policy to in-trip proposals. Extend trip updates with client-visible expected version and creates with an idempotency key. Add cursor/limit to trip and conversation lists. For compatibility, keep the `data` array and add `meta.nextCursor` to the envelope, and update the Axios parsing path to expose pagination when requested.

### Errors, modes and money

- Keep success envelopes and documented empty 204 responses. Return 400 for invalid data, 401 for a missing/expired session, 403 for a rejected browser origin, 404 for inaccessible records, 409 for conflicts, 413 for an oversized request, 429 for throttling and 503 for unavailable required storage. A safe error includes a code, a useful message and a request ID where available.
- A successful optional lookup may return `status=unavailable` or `partial` with a reason and coverage, even if the trip is usable. Distinguish zero results, disabled provider and expired prior results. The canonical evidence labels and provider conditions are in the integration specification.
- Proposed expense amounts are integers in the currency's minor unit. For INR, `45050` means ₹450.50. Existing trip creation uses major-unit `budget`. Version or document its transition to `budgetMinor`, reject inconsistent amounts, and preserve older records during migration.

[Data definitions](DATABASE_SCHEMA.md) · [Provider results](EXTERNAL_INTEGRATIONS.md) · [Contract verification](TESTING_STRATEGY.md)
