# Development roadmap

The eight phases below describe future delivery following owner approval. Existing modules are starting points. Future filenames illustrate where work belongs. Each phase ends with runnable software, an updated contract and recorded evidence. Provider-dependent gates apply only to the affected integration.

## 1. Foundation

- **Tasks.** Agree the trip lifecycle, single-destination MVP, canonical draft/IDs, currency units, destination time zone, source labels, privacy and consent boundaries. Record which controls are present in the baseline.
- **Files.** Existing `README.md`, `backend/config/env.js`, `backend/app.js` and the product, system and deployment specifications.
- **Dependencies.** Owner approval of MVP defaults, sample trips, synthetic test accounts and separate environment definitions.
- **Testing.** Re-run the existing Node tests, lint and production build. Exercise readiness with a connected and disconnected isolated database.
- **Completion.** A fresh checkout has documented startup, an evidence baseline, approved data contracts and a working keyless path.

## 2. Frontend

- **Tasks.** Extend the existing dashboard with Upcoming, Today and Completed views. Design one form/chat draft handoff, accessible provider states, expense entry, comparison cards, favourites and consent controls. Preserve keyboard operation and the login return path.
- **Files.** `frontend/src/App.jsx`, `pages/{Dashboard,PlanTrip,TripDetails,AITravelAssistant}.jsx`, `components/{trip,travel,itinerary,budget,chat}`, `services/api.js` and `index.css`.
- **Dependencies.** Phase 1 contracts and J1–J6 journey definitions.
- **Testing.** Review narrow and desktop layouts, keyboard focus, zoom, long text, empty, unavailable, expired-session and conflict states. Use contract fixtures only in the test environment.
- **Completion.** Each journey has a coherent screen flow, clear source labels and one explicit save/confirm action. Integration with the production API is gated by later phases.

## 3. Backend and database

- **Tasks.** Add owned, versioned trip/draft/itinerary commands, stable activity IDs, pagination, idempotency and account recovery/revocation. Prepare additive schemas and authorization for expenses, preferences and favourites. Keep the bookings design dormant.
- **Files.** `backend/{models,routes,controllers,validators}`, `services/{auth,trip}`, `middleware`, `docs/DATABASE_SCHEMA.md` and `docs/API_DOCUMENTATION.md`.
- **Dependencies.** Phase 1 data rules, Phase 2 interaction contracts and an isolated MongoDB environment.
- **Testing.** Cross-owner and parent-child access, duplicates, stale browser versions, inclusive dates, index behavior, legacy reads and repeated recovery. Rehearse migration and rollback on synthetic data.
- **Completion.** Owners can safely persist and reopen records. Two concurrent clients cannot silently replace each other's changes. An incomplete cross-document save can be retried safely.

## 4. AI agent

- **Tasks.** Route form fields and chat messages through one coordinator. Persist missing facts, current context and proposals. Implement structured outcomes, allowlisted tools, validation, turn-wide cancellation and user quotas.
- **Files.** `backend/services/ai/{agent,agentPlanner,agentExecutor,agentMemory,toolRegistry,responseParser}.js`, `tripDraft.js`, `controllers/chatController.js` and the planning services.
- **Dependencies.** Phase 3 owned records, expected versions and idempotency.
- **Testing.** Run the multi-turn Goa case, ambiguous dates, context restoration, invalid model outputs, disabled tools, exhausted budgets and duplicate confirmation. Verify a genuine native tool call separately before enabling model-backed mode.
- **Completion.** Form and chat share one draft and produce equivalent results. A model has no direct database write capability. Saved changes require explicit confirmation.

## 5. Travel API integrations

- **Tasks.** Separate editorial guides from volatile data. Add independent weather refresh, nearby/manual-anchor search and directions handoff. Evaluate flight, rail, bus and hotel adapters per market. Publish provider capability and source labels.
- **Files.** `backend/services/travel`, `backend/services/tools`, `frontend/src/components/travel/TravelNotes.jsx` and `docs/EXTERNAL_INTEGRATIONS.md`.
- **Dependencies.** Phase 4 tool contracts, chosen operator coverage, usage rights, credentials where required and agreed cost limits.
- **Testing.** Exercise partial forecasts, ongoing trips, denied location, zero results, expired offers, scheduled transit and unsupported party composition. Use the per-provider production acceptance procedure.
- **Completion.** Every enabled result has verified provenance. The full itinerary remains usable while optional providers are unavailable.

## 6. Intelligent trip planning

- **Tasks.** Generate source-labelled, day-wise activities with confirmed constraints and budget assumptions. Rank comparable options and explain gaps. Suggest alternatives for remaining activities and preserve completed work.
- **Files.** `backend/services/tools/{calculateBudget,createItinerary,saveTrip}.js`, `services/trip/itineraryService.js`, the proposal service, `frontend/src/components/itinerary/ItineraryDays.jsx` and comparison views.
- **Dependencies.** Phases 3–5 and stable activity IDs. Editorial and unavailable paths suffice for the keyless milestone.
- **Testing.** Compare equivalent chat/form inputs, budget overrun, one-day trips, rain-related alternatives, stale proposals, no forecast and manual edits followed by refresh.
- **Completion.** The traveller can review and apply a single targeted change and verify precisely which parts of the saved trip changed.

## 7. Personal travel management

- **Tasks.** Integrate Today, activity progress, nearby search, manual/chat expenses, post-trip review, favourites and explicit preference memory. Add controls for forgetting preferences and deleting private history.
- **Files.** Trip and chat services, `TripExpense` and `Preference` models, user favourites, expense/preference routes, dashboard, trip details and account settings.
- **Dependencies.** Phases 2–6, the approved retention policy and money/zone contracts.
- **Testing.** Cross midnight in the destination, overlapping trips, same-day completion, denied GPS, repeated expense submission, post-trip corrections, favourite removal and consent withdrawal.
- **Completion.** J3–J6 work for a returning traveller on desktop and mobile. Completed trip records can be reopened without refreshing historic activities away.

## 8. Testing and deployment

- **Tasks.** Integrate the layers, run isolated unit/API/browser tests, verify secure configuration and establish same-origin HTTPS hosting, monitoring, backups and rollback.
- **Files.** `backend/test`, proposed browser tests and CI workflow, production hosting configuration, environment examples, README and `docs/DEPLOYMENT_PLAN.md`.
- **Dependencies.** Accepted MVP journeys, approved host/Atlas access, synthetic staging data, a responsible operator and explicit authorization for paid services.
- **Testing.** Run all J1–J6 journeys plus recovery, outage, authorization, cost-control and restore tests. Record the deployment SHA, URL, time, verifier and integration modes.
- **Completion.** A hosted HTTPS verification and isolated restore are recorded. Remaining provider and production limitations are visible in the release decision.

[Workflow definitions](USER_WORKFLOWS.md) · [Test matrix](TESTING_STRATEGY.md) · [Production gates](DEPLOYMENT_PLAN.md)
