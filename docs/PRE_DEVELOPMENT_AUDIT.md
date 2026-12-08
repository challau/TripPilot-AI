# TripPilot AI — pre-development audit

**7 December 2026 · Repository baseline `3b0a1d3` · Readiness 60/100**

TripPilot already has a working local travel planner. A traveller can create an account, save an itinerary and change an activity through chat. The most important requirement for the next iteration is still open. Submitting the form calls the itinerary generator directly. Sending a message calls a different agent, and opening a chat draft copies fields into a form. Sharing tools and trip records still leaves two places that decide how to plan. [Form submission](../frontend/src/pages/PlanTrip.jsx) · [Itinerary service](../backend/services/trip/itineraryService.js) · [Chat agent](../backend/services/ai/agent.js)

[Feature checklist](#b-complete-feature-checklist) · [Architecture](#d-final-architecture) · [API plan](#f-api-documentation-plan) · [Provider audit](#external-api-audit) · [Roadmap](#i-development-roadmap) · [Decisions](#j-risks-and-missing-decisions)

## A. Overall readiness

The score measures how much of the requested product has a credible, verifiable implementation path. Each row earns points for a clear contract, working evidence and known dependencies. A passing build establishes that the application compiles. It gives little evidence about the truth of an AI-generated price or the recovery of a lost itinerary.

| Area | Points | What determines the score |
| --- | ---: | --- |
| User journeys and interface | 15/20 | Planning and saved trips work locally. Preferences, comparisons and expense tracking lack complete journeys. |
| MERN architecture, API and data | 16/20 | Routes, ownership checks and models have clear boundaries. Client-visible edit versions and retry behavior need contracts. |
| Agent, context and memory | 9/20 | A bounded tool loop and deterministic planner exist. Shared entry, durable clarification and approved memory are missing. |
| Travel data and budgets | 8/15 | Seven guides, a working weather adapter and six budget categories. Inventory access, quote freshness and actual spend remain open. |
| Security and privacy | 6/10 | Session cookies, password hashing, validation and request limits exist. Recovery, retention and provider data handling need decisions. |
| Testing, deployment and operations | 6/15 | Local checks pass. Core automated journeys, hosted HTTPS verification, monitoring and recovery evidence are missing. |
| **Total** | **60/100** | **Local prototype demonstrated. Important product contracts still need approval.** |

**Evidence from this audit**

- All seven existing backend tests passed, frontend and backend lint passed, and Vite compiled the production bundle in memory. The tests exercise environment parsing, health, CORS, API 404s and malformed or oversized bodies. [Existing tests](../backend/test)
- The local landing page returned HTTP 200. The API reported a successful Atlas connection, returned seven public destination guides and returned 401 for a signed-out trip request. A read-only call through the actual weather adapter returned one dated Open-Meteo forecast for Goa.
- An in-memory check parsed the sample Bengaluru–Goa request into four days, three people and a ₹25,000 group budget. A follow-up of “Three travellers” after the draft selected destination discovery. “Suggest a cheaper hotel” on an attached trip selected the budget handler. Both are specific regression cases for the next phase. [Intent routing](../backend/services/ai/agentPlanner.js) · [Draft extraction](../backend/services/ai/tripDraft.js)
- The earlier local browser walkthrough covered registration, sign-in, trip creation, applying a day-two edit, reopening the saved trip and signing out. This audit used read-only application checks. The local configuration had no LLM, Google Places or flight/hotel credentials. Live model behavior, paid inventory, production hosting, accessibility conformance and backup restoration remain unverified.

## B. Complete feature checklist

**Required** means part of the requested experience or its public release criteria. **Optional** means the student pilot can run without it. **Future enhancement** means a later product decision. Conditional search is required whenever a supported provider is enabled. Buying production inventory access is optional for the pilot.

| Feature or workflow | Priority | Evidence and outstanding work |
| --- | --- | --- |
| Landing page, destination entry, popular guides, how it works, benefits and primary action | Required | Present, with a labelled hero illustration and destination links into the planner. |
| Explore and destination detail | Required | Search, interest filters, attractions, food, best season, daily budget bands and map links exist. Coverage is seven editorial guides. Add sources, review dates and a clear off-catalogue experience. |
| Registration, login, session restore, redirect and logout | Required | Present. Public release also needs password recovery, expired-session recovery and a documented session revocation policy. |
| Dashboard, upcoming/past trips, saved itineraries, recent conversations and recommended destinations | Required | Present. Recommendations currently show the first catalogue entries. Approved preferences should influence personalization. |
| Planning form | Required | Origin, destination, dates, party size, group budget, currency, style, interests, stay, transport and notes are collected. Confirm ambiguous places and sensitive requirements before use. |
| Conversational intake and follow-up | Required | A simple draft can populate the form. Make partial replies update the same server-side draft across turns, reloads and sign-in. |
| One agent and one trip context for both entry points | Required | Shared services exist. The form bypasses the agent and general chat can stay detached after a draft becomes a trip. |
| Day-by-day itinerary and manual editing | Required | Saved dates, three activity slots, travel notes, maps, stays and transport guidance exist. The generator prioritizes certain beach/nightlife interests and repeats templates. It copies free-text requirements into tips. A traveller needs to see which constraints actually affected the schedule. |
| Chat-based changes | Required | Explicit apply buttons exist for activity swaps and date changes. Handle unclear day/slot, stale proposals and repeat submissions. A request to add a stop needs defined behavior. |
| Destination research, nearby attractions, restaurants and map links | Required | Catalogue and optional Google text search exist. Local dishes are editorial suggestions. A live restaurant result needs a place identity and source. Nearby search needs an agreed location and radius. |
| Forecasts and partial coverage | Required | The keyless adapter works within its horizon. Support refresh when travel gets closer and show exactly which days have data. |
| Flight and hotel search when connected | Required | Legacy adapters exist. Their self-service provider retired. Keep capability status visible pending a replacement. |
| Compare travel options | Required | Current UI lists name/carrier and price if available. Introduce a side-by-side comparison with scope, dates, party, currency, fees, restrictions, source and expiry. |
| Group budget calculation and monitoring | Required | Category estimates and over/under budget exist. Proposed minimum for “monitor” is manual expense entry and a separate actual-spend total. Approval needed. |
| Save, reopen, edit and delete trips or chats | Required | Both support owner-scoped access. Decide how deleting a trip affects its itinerary, conversations, expenses and retention. |
| Remember approved preferences | Required | A string array exists on the user model. Consent, view/edit/forget, agent use and trip-level overrides are missing. |
| Validation, authorization, privacy, accessibility, failure states and production recovery | Required | Foundations exist. Release criteria are in D, I and J. |
| Commercial live feeds, an embedded interactive map, wider editorial coverage and email verification for a closed pilot | Optional | Enable individually when access, cost and terms are known. Decide email verification before public registration. |
| Multi-city routing, proactive fare alerts, shared trips, social sign-in or MFA | Future enhancement | The current trip has one destination. Distinguish an activity stop from a second overnight destination. |
| Bookings, payments, cancellations and refunds | Future enhancement | TripPilot has no ordering or payment integration. A trip marked `confirmed` is a traveller's own status. |

### UI and navigation

The primary audience is a traveller turning an idea into a saved plan. The homepage gives the destination field one clear action. Public routes lead to sign-in when saving is required. The dashboard, planner, trip details and assistant have distinct roles. Mobile CSS collapses the navigation and puts the chat history below the composer. Labels, a skip link, visible focus, reduced-motion support, loading announcements and error alerts are present. [Routes](../frontend/src/App.jsx) · [Layout](../frontend/src/components/layout/SiteLayout.jsx) · [Styles](../frontend/src/index.css)

Indicative source-review scores out of 100 are design **82**, content **76**, conversion **80**, accessibility **70**, mobile **77** and search presentation **65**, averaging **75**. These are reviewer estimates. The static title is 43 characters and the description is 104. Public guides share that title. The sample body-text contrast is 6.21:1 on the page background. Three changes merit priority.

1. Carry the reviewed chat draft into a named, recoverable trip. Show the attached trip, outstanding questions and what an **Apply** action will save. Offer **Reload changes** on a conflict.
2. Show the source and age beside each forecast or offer and label editorial food ideas separately from restaurant listings. Use an actionable empty state when a provider is unavailable.
3. Increase the default input border contrast against white from 2.62:1 to at least 3:1 and enlarge the 35 px destination shortcuts for touch. Test keyboard focus after route changes, screen-reader announcements, 200% zoom and small-screen comparison layouts. Add per-guide titles. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## C. Final technology stack

| Layer | Recommendation |
| --- | --- |
| Browser | JavaScript/JSX, React, Vite, Tailwind CSS, Lucide React, React Router, Context API and Axios. Keep route-level lazy loading and same-origin `/api` calls. |
| API | JavaScript ES modules on Node.js, Express, Zod, Mongoose and MongoDB Atlas. Use the Node version range declared in both manifests and pin one supported version in hosting and CI. |
| Identity | bcrypt for passwords, signed JWT in an HTTP-only cookie, browser-origin checks, Helmet and Express rate limiting. |
| Agent | A custom JavaScript coordinator, native LLM function calls, Zod input/output contracts, pure planning tools and the existing HTTP provider adapters. |
| Development and QA | npm lockfiles, ESLint, Nodemon and the Node test runner. Add JavaScript browser tests and an isolated MongoDB test database during implementation. |

One API service is sufficient for the pilot. The strict stack permits this design without an extra runtime, orchestration framework or database. [Frontend manifest](../frontend/package.json) · [Backend manifest](../backend/package.json)

## D. Final architecture

**Proposed shared request path.** Both input formats reach the same coordinator. A completed form supplies validated fields directly. An incomplete chat message can pause for clarification. An LLM call is useful where language interpretation or tool selection adds value.

```mermaid
flowchart TD
  F[React planning form] --> A[Axios and same-origin Express API]
  C[React travel chat] --> A
  A --> V[Session, ownership, validation and rate limits]
  V --> O[Shared planning coordinator]
  O <--> M[(Atlas trips, drafts, chats and approved preferences)]
  O <--> L[Configured LLM with native tools]
  O --> R[Allowlisted tool registry and executor]
  R --> B[Local budget and itinerary tools]
  R --> P[Travel data adapters]
  P --> X[Weather, places and enabled inventory partners]
  B --> E[Validated results with sources]
  P --> E
  E --> O
  O --> U[Return question, answer, draft or change proposal]
  U --> T[Traveller reviews and confirms]
  T --> W[Authorized version-checked write]
  W --> M
```

### API security and privacy

The server hashes passwords with bcrypt at cost 12 and issues a seven-day, HTTP-only, SameSite=Lax JWT cookie. Production sets Secure. Verification checks the signing algorithm, issuer and audience. Express applies Helmet, configured browser origins and a 32 KB JSON limit. Zod checks submitted trip and chat fields, while the services derive ownership from the session. The authentication code enforces the bcrypt 72-byte input limit. [Session handling](../backend/services/auth/session.js) · [Authentication service](../backend/services/auth/authService.js) · [Password validation](../backend/validators/authValidator.js)

Before public release, verify authorization on every nested object and cookie/origin behavior behind the real HTTPS proxy. Recovery and account deletion should revoke existing sessions server-side. Set a consistent policy for disclosing whether an email is registered. Publish a privacy notice covering provider sharing, sensitive trip notes, consent withdrawal, retention and deletion. Make a traveller's choice visible before sending their personal notes to an external model.

### Student deployment and growth

- **One web service.** Build the Vite frontend and serve its static output and the Express API from one Render Node web service. Use the repository root, install both lockfiles with `npm ci`, include frontend build dependencies, run `npm --prefix frontend run build`, then start `npm --prefix backend start`. Bind `HOST=0.0.0.0` and use the host's `PORT`. Managed TLS gives one HTTPS origin for secure cookies. Render Free sleeps after 15 idle minutes and suits a demonstration. Choose an always-on instance before promising availability. [Render Node deployment](https://render.com/docs/deploy-node-express-app) · [Ports](https://render.com/docs/web-services) · [Free service limits](https://render.com/docs/free) · [TLS](https://render.com/docs/tls)
- **Atlas and network access.** Use separate test and production databases and least-privilege credentials. The approved local Atlas access covers this Mac's IP. Hosting requires separately approved egress addresses. Render's regional ranges are shared, and a dedicated egress option exists if a narrower allowlist is needed. Keep the current local policy until a host is chosen. [Render outbound addresses](https://render.com/docs/outbound-ip-addresses) · [Atlas access lists](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
- **Environment.** Keep browser configuration to `VITE_API_BASE_URL=/api`. Put `MONGODB_URI`, a persistent random `JWT_SECRET` (at least 32 characters), `NODE_ENV=production`, `HOST`, `PORT` and the exact HTTPS `CORS_ORIGINS` in the host environment. Set `TRUST_PROXY_HOPS` from the actual proxy path. Validate the production HTTPS origin at startup. Today the parser accepts HTTP. For enabled providers, validate key pairs, HTTPS endpoints, model name and mode together. Current optional names are `LLM_API_KEY` or `OPENAI_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` and `GOOGLE_PLACES_KEY`. The `AMADEUS_*` settings describe legacy code. [Environment example](../backend/.env.example) · [Validator](../backend/config/env.js)
- **Operations and recovery.** Use `/api/health` for readiness, report database outages, and monitor a real HTTPS journey separately. Add redacted request IDs, route/status/latency, model/tool failures, quota and fallback counts, plus error alerts. Keep prompts, travel notes, raw provider bodies, cookies and keys out of logs. Select a backup policy, owner and restore target. On Atlas Free, a paid daily-snapshot option is in private preview and availability varies. An encrypted scheduled logical backup is an alternative. Demonstrate restoration to an isolated database and roll back a release before launch. Backup enablement and restoration on this project are unverified. [Atlas Free backup options](https://www.mongodb.com/docs/atlas/backup/cloud-backup/free-cluster-backup/)
- **Scale when measured.** The current per-process limits are 180 API requests/minute per IP, shared login/register 20 per 15 minutes, generation 18 and chat 30 per 15 minutes. Health precedes that limiter. Add per-account tool and spend limits. Before multiple instances, use a shared rate-limit store or gateway. Add cursor pagination to trips and chats, move catalogue filtering into indexed queries as it grows, and refresh short-lived provider data separately from saved plans. Measure p95 latency, dependency timeouts and cost per plan before adding a worker. [API middleware](../backend/app.js) · [Rate limits](../backend/middleware/rateLimitMiddleware.js)

## E. Final folder structure

This is the recommended repository layout. Braces group sibling files that share an extension. The plus sign identifies additions proposed for later phases. Existing pages can contain closely related views, as Explore already does. A separate provider-specific controller, model or route for every tool would duplicate the coordinator.

```text
TripPilot-AI/
├── .gitignore
├── README.md
├── .github/workflows/ci.yml                                  +
├── docs/
│   ├── PRE_DEVELOPMENT_AUDIT.md
│   ├── {ARCHITECTURE,API_DOCUMENTATION,DATABASE_SCHEMA,AI_AGENT_FLOW}.md
│   └── OPERATIONS.md                                        +
├── frontend/
│   ├── .env.example, package.json, package-lock.json
│   ├── index.html, vite.config.js, eslint.config.js
│   ├── public/images/
│   └── src/
│       ├── App.jsx, main.jsx, index.css, assets/
│       ├── pages/{Home,Explore,Register,Login,Dashboard,PlanTrip,TripDetails,AITravelAssistant,NotFound}.jsx
│       ├── pages/{Settings,AccountRecovery,Privacy}.jsx       +
│       ├── components/
│       │   ├── common/{AuthForm,Feedback}.jsx
│       │   ├── layout/{SiteLayout,RequireAuth}.jsx
│       │   ├── trip/TripCard.jsx
│       │   ├── destination/DestinationCard.jsx
│       │   ├── itinerary/ItineraryDays.jsx
│       │   ├── budget/BudgetSummary.jsx, ExpenseList.jsx (+)
│       │   ├── chat/ProposalReview.jsx                       +
│       │   └── travel/TravelNotes.jsx, OptionComparison.jsx (+)
│       ├── services/{api,authService,tripService,chatService,destinationService}.js
│       ├── context/{AuthContext,TripContext}.jsx, {authState,tripState}.js
│       ├── hooks/{useChat,useRemote,useTrips}.js
│       └── utils/{editablePlan,formatCurrency,formatDate}.js
├── backend/
│   ├── .env.example, package.json, package-lock.json, eslint.config.js
│   ├── app.js, server.js
│   ├── config/{db,env}.js
│   ├── controllers/{auth,trip,itinerary,chat,destination,health}Controller.js
│   ├── controllers/{preferences,expense,option}Controller.js  +
│   ├── routes/{auth,trip,itinerary,agent,destination,health}Routes.js
│   ├── routes/{preferences,expense,option}Routes.js           +
│   ├── models/{User,Trip,Itinerary,Chat,Destination}.js
│   ├── models/{TripExpense,AccountToken}.js                   +
│   ├── middleware/{validateMiddleware,rateLimitMiddleware,errorMiddleware}.js
│   ├── validators/{authValidator,tripValidator,chatValidator}.js
│   ├── validators/{planningValidator,preferenceValidator,expenseValidator}.js  +
│   ├── services/
│   │   ├── auth/{authService,session}.js, recoveryService.js (+)
│   │   ├── ai/{agent,agentPlanner,agentExecutor,agentMemory,toolRegistry,llmService}.js
│   │   ├── ai/{prompts,responseParser,planningReply,tripDraft}.js
│   │   ├── ai/planningContext.js                            +
│   │   ├── trip/{tripService,itineraryService}.js, proposalService.js (+)
│   │   ├── tools/{searchDestinations,searchPlaces,getWeather,calculateBudget,createItinerary,saveTrip}.js
│   │   ├── tools/{searchFlights,searchHotels,compareOptions}.js              +
│   │   ├── travel/{catalog,providerHttp,mapService,weatherService,flightService,hotelService}.js
│   │   └── travel/amadeus.js (legacy), approved inventory adapter(s) (+)
│   ├── utils/AppError.js, logger.js (+)
│   └── test/
│       ├── {env,health}.test.js
│       └── {account,planning,agent,budget,providers}.test.js, fixtures/       +
└── e2e/planning.spec.js                                     +
```

Keep sessions in the existing auth service and chat HTTP routes in `agentRoutes.js`. Use settings for consent, the trip detail page for spending and comparison, and one recovery page for the request and reset steps.

## F. API documentation plan

Every path below is relative to `/api`. **Owner** means a valid session plus an ownership check on the resource and its parent. Each write contract should document request and response examples, optional fields, size limits, success codes, provider modes, concurrency semantics and meaningful errors. Preserve existing clients while extending these routes. [Current API reference](API_DOCUMENTATION.md) · [Route definitions](../backend/routes)

| Current endpoint | Access | Responsibility and proposed adjustment |
| --- | --- | --- |
| `GET /health` | Public | Return 200 for successful database readiness or 503 for degraded service. Document its special `data.status` response. |
| `POST /auth/register`, `POST /auth/login`, `POST /auth/logout` | Public/session cookie | Register (201), sign in (200) or clear the cookie (200). Document cookie lifetime and throttling. |
| `GET /auth/me` | Signed in | Return the public user profile and approved preferences. |
| `GET /destinations`, `GET /destinations/search`, `GET /destinations/:slug` | Public | List/filter by `q`, `interest`, `maxDailyInr`, or read one guide. Both list routes already use the same handler. Add source and review date. |
| `POST /trips`, `GET /trips` | Signed in | Create a trip (201) or list owned trips with itinerary status. Add a client request ID for retries and a cursor for listing. |
| `GET /trips/:id`, `PUT /trips/:id`, `DELETE /trips/:id` | Owner | Read, validate a partial change against the full trip, or soft-delete (204). Add expected revision to changes and publish the deletion policy. |
| `POST /itinerary/generate`, `GET /itinerary/:tripId` | Owner of trip | Generate or reuse the plan for `tripId`, or read its current revision. Route generation through the common agent. |
| `PUT /itinerary/:id` | Owner via itinerary | Update overview, dated activities and tips using the **itinerary ID**. Require the version last seen by the editor. |
| `POST /agent/chat` | Owner of any attached trip/chat | Accept `message` and optional `tripId`/`conversationId`. Return the clarification, draft, answer or proposed change with its conversation. |
| `GET /agent/conversations`, `GET /agent/conversations/:id`, `DELETE /agent/conversations/:id` | Owner | List summaries, read messages, or delete (204). Document history bounds and add cursor pagination. |

| Proposed endpoint | Access | Contract to approve |
| --- | --- | --- |
| `GET /me/preferences`, `PUT /me/preferences` | Signed in | Show, explicitly approve, replace or forget persistent preferences. Replacing with an empty list clears them. |
| `POST /agent/conversations/:id/proposals/:proposalId/apply` | Owner | Apply a reviewed draft or targeted edit with an idempotency key and expected versions. For a reviewed new draft, create the trip and attach the originating conversation. Duplicate confirmation returns the original result. |
| `GET /trips/:id/budget`, `GET/POST /trips/:id/expenses`, `PATCH/DELETE /trips/:id/expenses/:expenseId` | Owner of trip and expense | Read planned/actual totals, list expenses, or record/correct/remove a manual transaction. New if actual-spend monitoring is approved. |
| `GET /trips/:id/options?kind=…`, `POST /trips/:id/options/refresh` | Owner | Return source-labelled alternatives, or request a bounded refresh for places, flights or hotels. Compare a small selection using the same backend normalizer as chat. Provider capability and terms govern each kind. |
| `GET /trips/:id/weather` | Owner | Return forecast coverage and retrieval time. If the cached forecast is stale or the trip has entered forecast range, refresh within the provider budget. Preserve manually edited activities. |
| `POST /auth/password/forgot`, `POST /auth/password/reset` | Public, throttled | Return a neutral accepted response to the first request. Consume a short-lived, single-use token, change the password and revoke earlier sessions on reset. |
| `DELETE /me` | Signed in with recent reauthentication | Confirm account deletion, revoke access and apply the published retention/purge policy. |

Today the common success body contains `success` and `data`. Errors contain `error.code` and `error.message`. Deletions can return 204 with an empty body. Document 400 validation, 401 expired session, 403 rejected origin, 404 absent/inaccessible resource, 409 stale version, 413 oversized body, 429 throttling and 503 database unavailability. A missing optional provider should return a typed partial result with a reason. It should leave an otherwise usable itinerary available.

## G. Database design

MongoDB holds authoritative user and trip state. The server derives the owner from the session. Trip dates are inclusive calendar dates. Store provider times separately with an explicit time zone or UTC timestamp. [Current Mongoose schemas](../backend/models) · [Trip validation](../backend/validators/tripValidator.js)

| Collection | Current fields and relationships | Recommended fields and indexes |
| --- | --- | --- |
| `users` | Name, unique normalized email, hidden bcrypt hash, string preferences, timestamps. One user owns many trips and chats. | Typed preferences with value, scope, approval time and source, plus a session/token version and deletion state. Preserve the unique email index. Existing strings without consent history should require reconfirmation before reuse. |
| `trips` | `userId`, origin/destination text, dates, party size, group budget, currency, style, interests, stay/transport, notes, status, revision and `deletedAt`. Existing index on `userId, deletedAt, startDate`. | Add resolved place/country, destination time zone and an owner-scoped unique creation-request ID when present. Include a stable cursor tie-breaker. A single destination is the proposed MVP contract. |
| `itineraries` | Unique `tripId`, `tripRevision`, overview, days/activities, costs, tips, attractions, food, weather, offers and source. | Add `version`, stable activity IDs, typed expense lines and data-source references. Track `fetchedAt`, expiry and covered dates on volatile data. Keep one editable current plan per trip. |
| `chats` | `userId`, optional `tripId`, title, messages and timestamps. Index on `userId, updatedAt`. | Store a structured draft outside the capped message array, missing fields, and proposal ID/status/base versions. Associate the general chat with the newly approved trip. Use an expiry for abandoned drafts and a bounded record of applied mutations. |
| `destinations` | Unique slug, name, country, guide, images, attractions, food, interests, indicative daily INR range, coordinates and airport. | Add source URL, licence, last editorial review, time zone and stable place references. Index normalized names/tags when the catalogue grows. Current arrays are latitude/longitude. Convert to longitude/latitude GeoJSON if geospatial search is introduced. |
| `tripexpenses` **proposed** | Each transaction belongs to one owned trip. | Category, trip-currency amount in integer minor units, local date, optional note and client request ID. Index `tripId, date` and make `tripId, clientRequestId` unique for repeatable creation. |
| `accounttokens` **proposed for recovery** | Each record belongs to one user. | Store purpose, a hashed token, expiry and consumption time. Use a unique token-hash index and a TTL index on expiry. Validate expiry at consumption even when background cleanup is pending. |

**Consistency and privacy.** The server currently compares a plan to its trip revision. An editor can still send an older full itinerary later because the request carries no version from the browser. Compare the client's expected version in the database update and surface a 409 with a reload action. Keep draft confirmation, trip creation and chat attachment atomic or durably resumable using the same request ID. Current trip deletion marks the trip and omits it from the dashboard. Linked documents still exist. Define their purge schedule and verify restore/deletion behavior before accepting public user data. [Trip service](../backend/services/trip/tripService.js) · [Itinerary updates](../backend/services/trip/itineraryService.js)

## H. AI agent design and travel data

### What the agent can do today

| Capability | Audit finding |
| --- | --- |
| Understand natural language and ask questions | English pattern matching extracts common routes, currencies, ISO dates, party size and interests. It can request more information. A reply that supplies one missing value may start a different intent. “Next Friday” and an ambiguous city need an explicit date/place confirmation. |
| Select, execute and combine tools | A configured model can select registered functions and consume multiple results. Zod validates inputs and outputs, with a name allowlist and size bounds. Three tool rounds of up to three calls each are allowed, followed by a final answer. This path has source evidence only. |
| Handle failure | Local planning can answer when the model is missing or fails. HTTP adapters have timeouts and can return an unavailable state. An empty inventory result, a provider outage and unsupported dates need separate user-facing reasons. |
| Generate structured plans | The generator produces typed-looking day records and a six-category estimate. The model response validator accepts only a JSON object containing reply text. The model-facing itinerary tool returns day dates/titles, omitting the underlying activities. |
| Modify a plan using context | Deterministic handlers can propose dates or an activity swap. The deterministic path can access the edited itinerary. The LLM receives trip fields and recent text, so it cannot reliably describe a manually revised day. A proposal lacks the plan version on which it was based. |
| Remember traveller choices | The database retains up to 80 chat messages. The model sees up to ten recent messages, each truncated to 1,500 characters. The user preferences array has no approval workflow and the agent does not load it. |
| Ground current facts | Prompts ask for tool evidence. A syntactically valid reply can still contain an unsupported price or weather claim. Saved provider results lack per-result freshness. Enforce evidence in the response contract and renderer. |

The 16-second abort signal covers model calls. Tool HTTP requests have independent timeouts, and one itinerary tool can call several providers. Propagate one deadline and cancellation signal through the entire turn and count underlying provider calls. [Agent loop](../backend/services/ai/agent.js) · [Tool registry](../backend/services/ai/toolRegistry.js) · [Executor](../backend/services/ai/agentExecutor.js) · [Chat persistence](../backend/controllers/chatController.js)

### Recommended execution flow

1. **Load owned context.** Resolve the authenticated user, trip, current itinerary/version, approved profile preferences and server-side draft. Trip-specific instructions override profile defaults. Pass the minimum relevant context to the model. Ask before retaining a sensitive note across trips.
2. **Normalize the request.** Accept structured fields or a chat message. Merge only fields the traveller supplied. Keep required missing/ambiguous fields in the draft and ask one focused question. Carry the opaque draft ID across the form/chat handoff. Today the review link puts details such as route, dates and budget into a URL.
3. **Choose and run tools.** The coordinator chooses mandatory calculations for a complete form. The configured model can request native functions for language-driven work. Validate schemas, cap calls/time/cost, and treat returned provider text as data. Propagate dependency failure without losing the draft. [Native function calling](https://developers.openai.com/api/docs/guides/function-calling)
4. **Assemble evidence.** Each external item carries provider, mode (live, test, editorial or estimate), retrieval time, validity/coverage and a source reference where permitted. Render prices and forecasts from validated items. Reject or omit unsupported factual claims. When comparison inputs differ, identify the missing information.
5. **Return a structured outcome.** Use a validated result type for a clarification, answer, trip draft or targeted proposal. A proposal identifies the trip, stable activity ID where applicable, expected versions, exact change and evidence. The traveller can review, apply or discard it.
6. **Persist an approved write.** A server command checks ownership, versions and request ID, then returns the new version. Reopening the conversation shows whether an earlier proposal was applied. Profile changes require their own explicit approval. Show the active response mode and the timestamp of travel data.

| Tool or action | Implementation decision |
| --- | --- |
| `search_destinations`, `search_places` | Keep the allowed read tools. Pass region, filters and optional radius. Distinguish a restaurant/business from a dish or a generic activity suggestion. |
| `get_weather` | Keep it. Return covered and uncovered dates, local time zone and retrieval time. Refresh when an upcoming trip enters the forecast window. |
| `calculate_budget`, `create_itinerary` | Keep deterministic arithmetic and drafting available to both entry points. Validate full activities, assumptions and source references. Treat a tool-generated itinerary as a draft. |
| `search_flights`, `search_hotels`, `compare_options` | Proposed read tools. Expose each search only when its provider is eligible. Compare normalized result IDs for the same party/dates, and flag taxes, baggage, room basis, refundability and unknown terms. |
| `save_trip`, apply proposal, save preference | `saveTrip.js` already exists behind the authenticated itinerary flow. Keep database writes out of the model's registry. The model can propose a change, and the server executes it after user confirmation. |

### External API audit

Access and terms below were checked on 7 December 2026. Only the Open-Meteo forecast was exercised against a live travel provider during this audit.

| Source and use | Free access and credentials | Freshness and limitations | Booking capability |
| --- | --- | --- | --- |
| **Google Maps URLs** for opening a map | Standard map links require no API key or separate paid integration. | Opens current Google Maps for a place/query. A link supplies no in-app place results, route calculation or reservation inventory. | None in this integration. [Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) |
| **Google Places API (New)** for attractions, restaurants and place details | Production web service uses billing and an API key or OAuth. Eligible SKUs have monthly free usage caps. The requested fields and billing region determine cost. | Returns current directory records on request. Hours and business data have varying freshness. Google restricts storage and requires attribution. Current code copies returned names into persisted itinerary days/attractions. Review permitted use before enabling the key, retain allowed identifiers and fetch restricted details for display. | Search and details only. [Billing](https://developers.google.com/maps/documentation/places/web-service/usage-and-billing) · [Pricing](https://developers.google.com/maps/billing-and-pricing/pricing) · [Places policies](https://developers.google.com/maps/documentation/places/web-service/policies) |
| **Open-Meteo forecast and geocoding** | Free non-commercial endpoint requires no key, with a published 10,000 calls/day limit. Commercial access uses a paid customer endpoint and key. | Updated model forecasts can cover up to 16 days. Geocoding returns place candidates. The current adapter chooses the first match and can omit usable remaining days on an already-started trip. Show geographic disambiguation, coverage, attribution and a refresh time. | None. [Forecast](https://open-meteo.com/en/docs) · [Geocoding](https://open-meteo.com/en/docs/geocoding-api) · [Use and pricing](https://open-meteo.com/en/pricing) |
| **Amadeus Self-Service**, targeted by existing flight and hotel adapters | The self-service portal closed on **17 July 2026**. Its old key-based sandbox/free quota is unavailable for new development. Enterprise access is a separate agreement. | The adapters implement the former self-service contract. A new key is insufficient to activate them. Mark both capabilities unavailable until a supported integration is tested. | TripPilot implements no order endpoint. [Amadeus developer archive](https://github.com/amadeus4dev) · [Closure and enterprise scope](https://www.phocuswire.com/amadeus-shut-down-self-service-apis-portal-developers) |
| **Duffel Flights**, candidate replacement | A test account/token supports a sandbox. Live access requires activation and a live token. Commercial pricing includes an excess-search charge tied to orders, which matters for a search-only site. | Production offers are time-limited and airline-dependent. Test schedules and prices can be simulated. Recheck offers and confirm search-only economics before promising live comparison. | Duffel supports orders for eligible live accounts. TripPilot would integrate search only. [Test mode](https://duffel.com/docs/api/overview/test-mode) · [Offers](https://duffel.com/docs/api/offers) · [Pricing](https://duffel.com/pricing) |
| **Booking.com Demand API**, candidate for hotel inventory | Managed affiliate access, a token and affiliate ID are prerequisites even for the sandbox. Sandbox testing has no real charges. Public production free-tier access is unestablished. | Approved production search/availability can return prices for dates and occupancy. Sandbox inventory is synthetic. Tax treatment, meal plans, occupancy and cancellation terms affect comparability. | The provider supports orders for eligible partners. TripPilot has no Booking.com integration. [Access requirements](https://developers.booking.com/demand/docs/getting-started/try-out-the-api) · [Sandbox](https://developers.booking.com/demand/docs/getting-started/sandbox) · [Supported flows](https://developers.booking.com/demand/docs/getting-started/overview) |
| **Editorial catalogue**, optionally supplemented by **Wikivoyage via MediaWiki** | Bundled guides require no key or service fee. Public wiki reads can use the Action API without a paid key, subject to usage policies. | Editorial research, with revisions of varying age. Track source, review date, attribution and applicable share-alike terms. Use a provider separately for current hours, inventory or forecasts. | None. [MediaWiki queries](https://www.mediawiki.org/wiki/API:Query) · [Wikivoyage licence](https://en.wikivoyage.org/wiki/Wikivoyage:Copyleft) · [API usage policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_API_Usage_Guidelines) |

### Budget and itinerary acceptance example

For Bengaluru to Goa, 15–18 January 2027, three travellers, Adventure style and a ₹25,000 group budget, the existing calculator returns **₹34,808 estimated**, or **₹9,808 over budget**. Accommodation is zero for a same-day trip. Changing the Goa example to USD produces the same USD estimate with or without the Goa guide because the guide is priced in INR and the calculator uses a fixed currency baseline. These figures demonstrate the algorithm and do not establish a market price. [Budget formula](../backend/services/tools/calculateBudget.js)

Approve the unit of each estimate (group, person, room, day or night), room-sharing assumptions, price date and rounding rule. Budget six categories separately. Keep **planned total**, **spent so far**, **budget less planned** and **budget less spent** distinct. Changing the budget currently changes the displayed variance. It does not find a cheaper itinerary. Offer an explicitly costed alternative or explain that the budget cannot be met with known data. For the pilot, use one currency per trip, require same-currency comparisons and label estimates built from a generic baseline. Live FX conversion needs a separate dated source if introduced.

## I. Development roadmap

These phases build on the existing repository. New files below are proposals for the approved implementation phase. Strictly optional providers can be deferred while the rest of the pilot proceeds.

### Phase 0 — Approve the product contracts

- **Objective and features.** Define the single-destination MVP, group budget and actual-spend behavior, consent boundary, supported provider modes, and one form/chat context.
- **Files.** Update the existing architecture, API, schema and agent documents. This phase updates documentation only.
- **Dependencies.** Owner decisions in J on user scope, currency, memory and baseline inventory availability.
- **Tests.** Write acceptance scenarios for the Goa example, missing dates, ambiguous location, room occupancy, a stale edit and an unavailable provider. Agree the expected answers before implementation.
- **Completion.** Each requirement has an owner, a workflow, an API outcome and an observable acceptance condition. The contract explains what a traveller sees with all optional keys absent.

### Phase 1 — Unify the form, chat and trip lifecycle

- **Objective and features.** Introduce a canonical planning context, durable missing fields, shared agent entry, stable draft IDs and versioned confirmations. Preserve the form's ability to save the trip if generation fails.
- **Files.** Add `planningContext.js`, `planningValidator.js`, `proposalService.js`, `ProposalReview.jsx`, `planning.test.js` and `agent.test.js`. Update `agent.js`, both planning controllers, chat/trip models and the existing React planner and assistant.
- **Dependencies.** Approved context and version contracts, the existing ownership services, sample conversations and a mock native-tool model. Start with empty cross-trip preferences until consent is implemented. A real model account is needed only to validate the model-backed release mode.
- **Tests.** Submit equivalent form and chat inputs and compare normalized trip, dates, daily slots and budget basis. Split the request across turns, reopen it, revise after manual editing, double-apply a proposal and reload a stale edit. Exercise malformed tool results, unavailable providers and deadline exhaustion.
- **Completion.** Both paths create the same owned plan through one coordinator. Ambiguous requests ask for clarification. A confirmed draft binds its chat to the trip, and a repeated confirmation applies once. A live-model claim requires a credentialed staging trace showing a validated call and response.

### Phase 2 — Identity, privacy and the data boundary

- **Objective and features.** Keep account ownership consistent across resources. Add opt-in profile preferences, review/forget, password recovery, session revocation and account deletion for a public release.
- **Files.** Add `Settings.jsx`, `Privacy.jsx`, `AccountRecovery.jsx`, `preferenceValidator.js`, preference routes/controller, `AccountToken.js`, `recoveryService.js` and `account.test.js`. Update the existing auth, session and user modules.
- **Dependencies.** The Phase 1 context contract, an isolated test database, retention rules and an approved email delivery method for recovery. Private development can proceed using a test mail sink.
- **Tests.** Cover two independent accounts and owner-only access, consent/revocation, cookie expiry, repeated recovery and deletion. Confirm the model input omits unapproved profile data.
- **Completion.** A user can approve and forget a preference, recover an account, and see the deletion outcome. Existing user records migrate with consent unset.

### Phase 3 — Make the itinerary and budget useful during travel

- **Objective and features.** Persist expense entries, separate actuals from estimates, improve coverage of interests and approved constraints, and support targeted edits without overwriting other work.
- **Files.** Add `TripExpense.js`, `expenseValidator.js`, expense routes/controller, `ExpenseList.jsx` and `budget.test.js`. Update `calculateBudget.js`, `createItinerary.js`, `Itinerary.js` and the trip details page.
- **Dependencies.** The versioned trip model, accepted currency/rounding rules and definitions for categories and room sharing.
- **Tests.** Verify one-day and 30-day trips, date boundaries, integer/decimal currency handling, multiple travellers, overspend, edit/delete expense rollups and deduplication. Check a long trip and an uncatalogued destination for misleading or repetitive suggestions.
- **Completion.** Totals reconcile to their category lines. The traveller can see both balances, correct an expense and preserve itinerary edits after a refresh.

### Phase 4 — Enable providers one at a time

- **Objective and features.** Give weather and places source/coverage/expiry semantics. Normalize flight/hotel options for comparison if the owner secures eligible access. Remove outdated Amadeus setup guidance when the adapter changes.
- **Files.** Add `searchFlights.js`, `searchHotels.js`, `compareOptions.js`, option routes/controller, `OptionComparison.jsx`, `providers.test.js` and provider fixtures. Update existing travel adapters. Add a named partner adapter only for an approved provider.
- **Dependencies.** Verified account eligibility, permitted storage/display, attributed test data, quota and spend limits, and approved separation of sandbox and live.
- **Tests.** Use fixtures for unavailable, timeout, empty, expired, different currency, fees, occupancy and partial forecast. Verify an authorized sandbox search and separately validate one production search before enabling a live badge.
- **Completion.** Every displayed amount and forecast has a source and scope. Known-incomparable offers show an explanation. The app remains useful when both inventory providers are disabled.

### Phase 5 — Pilot verification and deployment

- **Objective and features.** Exercise the complete journey on mobile and desktop over HTTPS, automate regressions and make the service observable and recoverable.
- **Files.** Add `e2e/planning.spec.js`, `.github/workflows/ci.yml`, `backend/utils/logger.js` and `docs/OPERATIONS.md`. Update the environment examples, server configuration, privacy copy, README and API reference.
- **Dependencies.** Stable contracts, isolated staging data, approved host egress, production secrets, monitoring destination and a backup/restore owner.
- **Tests.** CI runs both linters, the production build, unit/integration tests and a browser journey from signup to saving, changing and reopening a trip. Test keyboard-only use, mobile menu and form, failed sign-in, session expiry, offline retry, provider downtime, 409 conflicts, 429 responses, restart and rollback. Restore an encrypted/snapshot backup into a separate database and verify a synthetic trip and chat.
- **Completion.** A hosted HTTPS smoke test proves deep links, cookie behavior, Atlas access, owned data separation and graceful provider failure. Record latency, estimated cost per plan, recovery time and alert delivery. Release the provider modes that passed their own checks.

## J. Risks and missing decisions

| Decision and timing | Recommended starting point | Why it matters |
| --- | --- | --- |
| **Scope before planning work.** One city, region or multi-city? What is “add another destination”? | Start with one base destination and user-confirmed extra stops. Treat overnight changes of base as a separate scope decision. Support an off-catalogue trip with visibly generic guidance. | A single destination string cannot express a multi-city itinerary with independent dates and budgets. |
| **Dates and travellers before schema changes.** Which requests need clarification? | Use destination-local dates, explicit start/end, a whole-group budget and adults-only live inventory until child ages and room occupancy are modeled. Ask which city/country or absolute date when ambiguous. | The form accepts 1–24 people and up to 30 days. Legacy search had narrower limits. Past/ongoing trips need explicit behavior. |
| **Budget and comparison before building their UI.** Does monitoring mean actual spending? | Approve manual actuals, one trip currency and a common total for the same dates/party. Show fees, baggage or room basis as unknown when absent. | A set of estimates or a list of prices cannot answer “what have I spent?” or establish the cheaper comparable option. |
| **Agent access and cost before model-backed release.** Which model, deadline and spending ceiling? | Choose a tool-capable model and approved data policy, set per-account call/spend limits, then run a credentialed staging evaluation. Keep labelled planning mode usable. | Native-tool code is present. A live provider and successful multi-tool behavior remain unverified. |
| **Preferences and external sharing before long-term memory.** What may be remembered, for how long and by whom? | Require per-preference opt-in and revocation. Distinguish trip-only notes from reusable defaults. Explain when trip text is sent to a model. Prefer redacted event metadata for support. | Travel dates, companions, dietary and accessibility notes can reveal personal information. The current message-count cap leaves the retention period undefined. |
| **Changes and deletion before persisting new data.** Who wins concurrent edits and how long is data recoverable? | Use expected versions and retry keys. Confirm stale changes again. Approve a purge interval for trips, chats, expenses and backup expiry. | An old editor or reopened proposal can otherwise overwrite a later change. A soft-deleted trip still has associated data. |
| **Inventory and licensing before provider activation.** Can the account access production and what may it store? | Pilot with guides plus weather. Obtain written/contractual eligibility, attribution rules and a monthly cap before enabling places or live inventory. Stage each provider independently. | Amadeus Self-Service is retired, Booking.com access is gated, and a high search-to-book ratio affects Duffel economics. |
| **Authentication before public signup.** What proves mailbox ownership and how is access recovered? | Decide verification and mail delivery, use expiring one-time recovery tokens, rate-limit recovery, and invalidate sessions after a reset. | The current seven-day JWT remains valid until expiry. Clearing the browser cookie signs that browser out. Recovery and server-side revocation need their own flows. |
| **Deployment before inviting users.** Who owns hosting, alerts, secrets, data region and restores? | Agree a warm-availability requirement and a recovery target. A starting proposal is at most one day of data loss and restoration within four hours, verified in staging. Approve host egress separately. | A reachable database on a developer machine does not establish public HTTPS access or a restorable service. |
| **Quality and documentation before release.** Which claims and examples can be published? | Assign an owner to provider status, guide/photo permissions and last review dates. Publish versioned API examples for failures and approvals, an environment matrix, a retention notice and a tested rollback/restore runbook. | The current docs describe the local prototype. The README's Amadeus key instructions are obsolete, and a passing health test covers only a small part of the product. |

**Validation and failure cases to close.** Align UI and API rules for past dates, valid room/party combinations, cost precision and unique day slots. Clarify a missing day or slot instead of silently selecting a different activity. Define what happens when a trip changes after an offer expires or while an itinerary is generating. Return the saved trip ID after partial success so a retry can resume. The current generator reuses an itinerary for the same trip revision, including its weather and inventory snapshots. Refresh volatile facts independently so a saved itinerary can acquire a forecast when its dates enter range. [Activity proposals](../backend/services/ai/planningReply.js) · [Generation and reuse](../backend/services/trip/itineraryService.js)

## K. Final development decision

**NOT READY – IMPORTANT REQUIREMENTS MISSING**

The repository is a viable base for the student MVP. The missing shared-agent contract can give the same traveller two different outcomes, depending on where they start. The product also lacks an agreed meaning for budget monitoring, a consent mechanism for lasting preferences, and a viable default source of live flight and hotel inventory. Those choices affect what the interface promises, what the API writes and which data can be kept.

**Decisions for approval.** Start with one destination and search-only travel planning. Use one server-owned draft for the form and chat, with versioned confirmation. Track manual spending and explicitly approved preferences. Offer editorial guides and in-range weather while flight and hotel inventory remains conditional. Once the owner approves these contracts, Phase 1 can proceed. Public launch and individual live-provider modes have the separate acceptance checks in Phase 5.
