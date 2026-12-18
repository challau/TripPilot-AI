# Testing strategy

The [Node tests](../backend/test) cover configuration, health, HTTP errors, estimates, travel prompts, activity edits, tool validation, fallback weather and public planning while MongoDB is down. Run `npm --prefix backend test`. The scenarios below also include acceptance criteria for future implementation. [Earlier verification](PRE_DEVELOPMENT_AUDIT.md)

For release checks, use an isolated MongoDB database. Compare a three-day Goa preview with a signed-in trip for two travellers on the same budget. Apply the day-two market suggestion, sign out, sign in and reopen the plan. With a second test account, confirm reads and changes to the first account's trip, itinerary and conversation fail. Check the model on a WebGPU browser by asking a general question and confirming an actual **On-device AI** answer. A device handoff alone does not verify generation.

## Environments and evidence

Use the Node test runner for pure JavaScript rules. Use Express's actual HTTP entry point and an isolated MongoDB instance for persistence, indexes, transactions and retries. Use a controllable model/provider transport with synthetic fixtures for all automatic tests. Use a JavaScript browser runner such as Playwright for desktop and mobile journeys. No production accounts, secrets, precise user locations or trip data belong in fixtures, screenshots or CI logs.

At release, record the commit, date, environment, commands, test counts, outcomes and any skipped cases. Run sandbox and production provider checks separately. A mocked success establishes the adapter contract. A live claim requires an authorized provider response from the intended market and environment. Production deployment and restore claims have their own gates.

## Acceptance matrix

| ID and journey | Level | Essential cases and pass condition |
| --- | --- | --- |
| T1 · J1 identity and draft | API, database, browser | Start from a public guide, sign in, switch form/chat, answer dates, “three travellers” and ₹25,000 across turns, reload and reauthenticate. Verify one private draft, linked conversation and saved trip. Another account cannot resume it. |
| T2 · J1 shared planning | Unit, API | Feed equivalent structured fields and messages to the same coordinator with fixed clock, guides and provider fixtures. Compare normalized inputs, dated activities, budget basis and ownership. Ignore generated IDs when comparing semantics. Test missing origin, ambiguous year/place, off-catalogue destination and changing an earlier answer. |
| T3 · J2 provider scope and comparison | Adapter, API, browser | Cover disabled, empty, partial, malformed, timeout, stale and available results. Verify source, observed time, currency and coverage. Rank like-for-like totals. Flag hotel room versus person basis, missing fees, incomparable currency and a rail timetable with unknown fare. Stale offers cannot be labelled live. |
| T4 · J3 Today and nearby | Unit, API, mobile | Freeze time across destination midnight, a different device zone, a DST boundary and overlapping trips. Choose the active trip explicitly. Deny location, then choose a stop. Verify request-only coordinates, correct day, partial weather coverage and selected map destination. |
| T5 · J4 remaining-plan edit | API, real MongoDB, browser | Save a manual edit and complete the morning activity. Propose an indoor afternoon alternative. Decline first, then apply a new proposal. Test concurrent edits, same-key replay, different payload with same key and an expired proposal. Only the targeted future slot changes. |
| T6 · J5 budget and expenses | Unit, API, browser | Create, correct and remove a category line. Test one-day/zero-night trips, 30-day trips, multiple travellers, JPY precision, INR fractions, invalid amount and budget overrun. Repeated confirmed creation adds one line. Verify group and category totals each time. |
| T7 · J6 history and consent | API, database, browser | Complete a trip, reopen history, correct an expense, favourite a place twice, remove it, approve a preference then revoke it. Check the next trip context and the other user's view. Verify delete/purge behavior on the agreed schedule. |
| T8 · Agent limits and evidence | Unit, integration | With an injected model, request an unknown tool, invalid arguments, malformed result, excess rounds/calls and timeouts. Confirm rejected operations have no side effects. Feed untrusted provider text as data and verify the output references only validated evidence. A disabled inventory provider produces no invented price or availability. |
| T9 · Authentication and privacy | HTTP, integration | Registration/duplicate policy, invalid login, logout, expired/revoked cookie, neutral recovery and one-time reset. Verify owner scoping for nested itinerary, expense, chat, proposal and future booking records. Test rejected origins, invalid IDs and unexpected object-valued fields, body limits, 429 behavior and sanitized logs. |
| T10 · Failure and release | Build, integration, staging | Database outage returns 503 readiness. Restart recovers. Confirm same-origin secure cookies and private deep links over HTTPS. Simulate provider outage, retry after partial save, monitor alert delivery, roll back a build and restore a synthetic trip/itinerary/chat/expense set in isolation. |

### Deterministic budget fixture

Assume one INR trip. Set group budget to ₹25,000 and inject a ₹22,000 estimate. Add two actual expenses of ₹450.50 and ₹799.50. Expect `budgetMinor=2500000`, `estimateMinor=2200000`, `actualMinor=125000`, `remainingPlannedMinor=300000` and `remainingActualMinor=2375000`. Use the same values in form, chat, dashboard and completed-trip review. These are synthetic arithmetic inputs. Test adverse cases by exceeding the limit, rejecting fractional JPY and preventing a repeated POST from increasing the total twice.

## Release rule

Run both linters, all Node tests, the Vite production build and browser checks from a clean checkout. Verify keyboard navigation, clear focus, small-screen layout, accessible status messages, stale-edit recovery and a slow/offline retry. Check every enabled external capability against its own acceptance record. Mark unverified gates explicitly. A launch requires the owner-approved MVP, working hosted HTTPS journeys and a demonstrated restore path. [Integration activation](EXTERNAL_INTEGRATIONS.md) · [Deployment evidence](DEPLOYMENT_PLAN.md)
