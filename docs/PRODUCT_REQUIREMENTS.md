# TripPilot AI · Product requirements

**8 December 2026 · Specification for approval · Implementation baseline `3b0a1d3`**

**TripPilot AI is a full personal travel agent.** A traveller should be able to start a trip in a form, refine it in conversation, use it while away and return home with an accurate spending record. The form, chat and dashboard open the same private trip. An edit made in one must be visible in the other two.

## Read the specification

| Product and experience | Engineering contracts | Delivery |
| --- | --- | --- |
| [Traveller workflows](USER_WORKFLOWS.md) | [System architecture](SYSTEM_ARCHITECTURE.md) | [Eight-phase roadmap](DEVELOPMENT_ROADMAP.md) |
| [Provider coverage and labels](EXTERNAL_INTEGRATIONS.md) | [Agent and tool design](AI_AGENT_ARCHITECTURE.md) | [Testing strategy](TESTING_STRATEGY.md) |
| [Final audit and decisions](#final-audit-and-approval) | [Database design](DATABASE_SCHEMA.md) · [REST API](API_DOCUMENTATION.md) | [Deployment plan](DEPLOYMENT_PLAN.md) |

## What exists

The repository contains accounts, a landing page, seven editorial guides, trip CRUD, a day planner, an estimated budget breakdown and stored conversations. The earlier local walkthrough covered sign-in, generating an itinerary, applying a chat change and reopening it. The form saves through the trip/itinerary services while chat uses the agent. The dashboard groups active trips with upcoming trips according to the device date. A weather lookup previously returned one dated forecast. None of this establishes live rail, bus, flight, hotel or bookable inventory. [Current form](../frontend/src/pages/PlanTrip.jsx) · [Dashboard](../frontend/src/pages/Dashboard.jsx) · [Prior verification](PRE_DEVELOPMENT_AUDIT.md)

## MVP acceptance

**MVP** designates a first-release requirement. **Conditional** capabilities return verified data for the specific region and provider, or an explicit unavailable result. A traveller can build a plan using first-party editorial data alone.

| Stage | Requirement | What the traveller must be able to verify |
| --- | --- | --- |
| Across the trip | **MVP.** One signed-in owner, one trip context, one assistant and one dashboard on desktop and mobile. | Enter equivalent fields by form or chat. Both entry points produce the same trip dates, party, budget and itinerary assumptions. Reloading restores the draft or last confirmed edit. |
| Before | **MVP.** Collect origin, destination, local dates, travellers, group budget/currency, interests, style, accommodation, transport and trip-only requirements. Ask about missing or ambiguous facts. | “Three travellers” updates the current draft. A yearless date or a city with multiple matches is shown for confirmation. A traveller can explicitly say they are already at the destination. |
| Before | **MVP.** Research destinations, attractions, food and weather. **Conditional.** Search flights, trains, buses, hotels and restaurant listings. | The traveller sees whether a result is editorial, scheduled, a current forecast, a test result or a live offer. They can finish an off-catalogue plan using generic suggestions. |
| Before | **MVP.** Compare options and calculate a group estimate. | Alternatives show dates, party, cost basis, fees and restrictions. Missing price or differing occupancy is visible. The app promises a cheapest option only inside a comparable set with complete totals. |
| Before | **MVP.** Generate, review, save, reopen and modify day-wise itineraries. | A traveller can decline a proposed change, or confirm it once. A second device with an outdated plan receives a reload-and-review choice. |
| During | **MVP.** Show Today, the remaining activities and available weather using destination-local dates. | Cross midnight in the destination while the phone is in a different time zone. The dashboard selects the destination's correct day and shows forecast coverage. |
| During | **MVP.** Find nearby attractions/restaurants from a selected stop or area. **Conditional.** Use a consented device location or a verified nearby provider, and open supported directions. | Declining location still allows manual search. A map handoff states what location will be shared. Distance, opening hours and travel time appear only with suitable evidence. |
| During | **MVP.** Track actual expenses, suggest alternatives and replan the remaining trip. | A retry records one expense. A rain-related swap shows the affected activity and cost impact if known. Completed and elapsed activities survive confirmation. |
| After | **MVP.** Review completed trips, itinerary, conversations and actual versus planned spending. Save favourite destinations and explicitly approved preferences. | A completed trip opens its saved schedule and spending totals. Removing a favourite or forgetting a preference can be verified on the next visit. Quietly inferring a reusable personal preference is prohibited. |

## Initial scope and quality

Support one base destination, local stops, one trip currency, 1–24 travellers and 1–30 inclusive calendar days. Transport operators may have narrower party/age coverage. Ask for ages or room occupancy only when a supported search needs them. Support an international destination by resolving its country and IANA time zone. Surface ambiguities for the traveller. Maintain planned budget, estimated spend and actual spend independently.

Use the existing JavaScript MERN stack and native LLM tool calls. The built-in planner must handle core planning and gracefully report unavailable data. Keep the travel experience usable with a keyboard, at phone widths, on slow connections and after a recoverable failure. Opening a private trip, recording an expense or viewing history requires an authenticated owner. [System architecture](SYSTEM_ARCHITECTURE.md) · [Acceptance tests](TESTING_STRATEGY.md)

**Later enhancements.** Multi-base itineraries, automatic FX conversion, collaborative trips, offline packs, alerts and opt-in background assistance require separate product decisions. The bookings collection is designed for future personal reservation records and approved partner imports. Ticket purchase, financial settlement, cancellation and refunds would require a separate authorized checkout product.

## Final audit and approval

**Decision — ready for owner approval of the MVP design.** The repository is a viable foundation. Production release remains gated on a shared coordinator, verified during-trip and post-trip workflows, licensed data, owner-isolation tests and an exercised deployment/restore path. The earlier 60/100 score describes the prior implementation audit. This specification adds no implementation evidence.

| Open decision | Proposed default | When a decision is needed |
| --- | --- | --- |
| Initial market, languages and provider budget | Start with English, a single base and explicitly listed operator coverage. Provide map handoff or unavailable status elsewhere. | Before enabling regional rail, bus or paid search. A Goa example establishes no operator coverage. |
| What may persist or leave the device? | Precise location is single-request only. Cross-trip memory requires per-preference opt-in. Approve data region, model-sharing notice and retention periods in the schema. | Before collecting new location or profile data. |
| What counts as a booking? | Treat user-entered references as private records in a later release. A quote, calendar entry or personally confirmed trip does not prove a reservation. | Before creating booking records or adding a partner integration. |
| Money and group rules | One group total and one currency per trip. Use integer minor units. Surface unsupported party/room compositions and leave unknown fees explicit. | Approve before implementing the expense ledger or ranking prices. |
| Replanning policy | Use destination-local dates and saved activity progress. Ask which remaining slot to change when no time is known. Preserve past activities. | Approve before implementing Today and in-trip changes. |
| Operating commitments | Pick the model and usage ceiling, recovery email sender, host/egress, budget, alert recipient and restore objectives. | Before a public release or an expense-incurring activation. |

### Findings from the specification review

| Finding | Resolution and acceptance evidence |
| --- | --- |
| Missing behavior during and after a trip | The existing dashboard has no destination-local Today view, recorded actuals or favourite controls. J3–J6 define the traveller's actions and expected outcomes. “Past itineraries” means the saved final schedule for each completed trip in the MVP. Full per-edit history is a later enhancement. |
| Inconsistent technical contracts | The form and chat choose different planning paths, and provider facts can become stale inside a saved itinerary. Require the same draft/versions, a shared coordinator and independent refresh. Verify equivalence and preservation of manual edits. |
| Unnecessary complexity | Extend the dashboard and existing conversations collection. One modular Express service can support this workload. Defer background tracking, microservices and a transactional booking engine. A saved quote or reservation reference never becomes an expense automatically. |
| Security and privacy gaps | Protect nested objects by parent ownership, require versioned confirmation for mutations and explicit consent for location and memory. Redact sensitive text and enforce provider storage terms. Verify account isolation, retries, revocation and retention before launch. |

Approval of the product defaults authorizes planning for implementation. Live capability activation and public launch each require their own evidence.
