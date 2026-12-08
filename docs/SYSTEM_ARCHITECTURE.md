# System architecture

One responsive React application and one Express service serve the full trip lifecycle. MongoDB owns durable state. External services supply attributed observations or inventory. Only the API authenticates the traveller, assembles context, coordinates tools and commits mutations.

## Current repository and target

Today Vite proxies `/api` to Express in development. In production mode Express can serve `frontend/dist` and the API from the same origin. The form currently calls trip creation and itinerary generation. Chat reaches a separate agent, then applies some proposals in browser code. Retain the modules and bring those paths together at a server-side planning coordinator. [Express application](../backend/app.js) · [Itinerary service](../backend/services/trip/itineraryService.js) · [Current chat controller](../backend/controllers/chatController.js)

```mermaid
flowchart TD
  Form[Trip planning form] --> Client[React Context, Router and Axios]
  Chat[Travel chat] --> Client
  Dash[Unified dashboard and Today] --> Client
  Client --> API[Express routes and controllers]
  API --> Auth[Session, Zod validation, ownership and limits]
  Auth --> Core[Shared planning coordinator and trip context]
  Auth --> Read[Dashboard, history and expense queries]
  Core <--> LLM[Optional native tool-calling LLM]
  Core --> Tools[Allowlisted read and proposal tools]
  Tools --> Local[Budget, editorial guides and itinerary builder]
  Tools --> Adapters[Weather, places, transport and hotels]
  Adapters --> Providers[Permitted external providers]
  Core --> Review[Return clarification, answer or proposed change]
  Review --> Client
  Auth --> Write[Confirmed versioned commands]
  Write --> DB[(MongoDB Atlas)]
  DB --> Read
  DB --> Core
  Read --> Client
```

## Shared planning boundary

1. The form supplies structured field changes. Chat supplies text. Each request carries an owned conversation/draft reference when one exists. Express extracts identity solely from the verified session.
2. The coordinator loads the draft, current trip, itinerary revision, relevant history and explicitly approved preferences. It normalizes dates, place identity, travellers, currency and required fields through the same Zod rules. Form and chat use the same resolver, budget calculation and itinerary builder.
3. The coordinator returns a focused clarification, a sourced answer or a structured proposal. The current form save, manual expense entry and itinerary editor are explicit user actions. A conversational write requires a separate confirmation.
4. The command service checks the target, owner, expected versions and idempotency key. A confirmed new plan binds its conversation, draft and trip exactly once. A generation failure preserves the saved trip and offers a resumable generation step.
5. The dashboard reads these records. A weather or offer refresh updates volatile observations independently. Reopening a plan never discards manual edits to refresh current facts.

| Boundary | Owns | Key contract |
| --- | --- | --- |
| React/Vite/Tailwind | Landing, auth, planner, chat, dashboard, Today, history, expenses, favourite and preference controls | Axios sends same-origin cookies. Restore owned drafts after sign-in. Prevent double-submit and expose retry/reload choices. |
| Express/Node.js ES modules | Middleware, routes, controllers, safe errors, request IDs | JWT in HTTP-only cookies, bcrypt, strict browser origins, size and rate limits. A nested record must belong to the authenticated parent trip. |
| Planner and agent services | Context, clarifications, proposed changes, deterministic tools and provider calls | One coordinator accepts either input format. Providers receive minimal inputs. The LLM can request only registered functions. |
| Mongoose/MongoDB | Trips, itineraries, conversations, ledger, consent, favourites and policy-limited history | Expected versions, indexes, idempotent mutations and resumable or transactional cross-document writes. |
| Provider adapters | Per-provider auth, validation, scope, cost limits and freshness | Return a typed success, partial, empty, stale or unavailable result. Booking authority and coverage are provider-specific. |

## Lifecycle semantics

Store the confirmed IANA destination time zone and date-only start/end values. Compute upcoming, in progress and past at read time using an injected clock and the selected trip's zone. Keep the separate traveller-managed trip status. An early **Mark completed** closes the active view. If the destination is unresolved, ask for its time zone before declaring which day is Today.

Activities keep stable IDs, local schedule, progress and itinerary version. Protect elapsed days and completed or started activities during remaining-plan changes. For a slot without a precise time, require the traveller to select it before replacing it today. Monetary values carry one currency and an integer minor-unit amount. Time stamps for provider fetches, writes and expiry use UTC.

## Privacy, reliability and growth

Redact credentials, messages, precise coordinates, confirmation references and personal notes from logs. Keep browser location ephemeral and require an explicit action before a map handoff sends an origin. Treat model and external content as untrusted. Limit turn duration, downstream calls and per-user cost. When degraded, retain the last saved itinerary and show why a particular lookup is unavailable.

Use one MongoDB connection pool, targeted indexes and cursor-based lists. Keep the API synchronous with a deadline for the pilot. Introduce a queue, shared cache or separate service only when measured latency, replica count or provider limits justify it. The target requires only JavaScript, MERN and the libraries specified in the product brief. [Data ownership](DATABASE_SCHEMA.md) · [API contracts](API_DOCUMENTATION.md) · [Hosting and rollback](DEPLOYMENT_PLAN.md)
