# Architecture

TripPilot AI has a React application in `frontend` and an Express API in `backend`. Vite proxies local requests under `/api` to port 4000. In production, Express serves both `frontend/dist` and the API. The browser uses the same origin for pages, API requests and the session cookie.

## Guest preview and signup

The planner sends validated trip inputs to `POST /api/travel/preview`. Express returns a temporary plan. The browser keeps the latest inputs and a random preview ID in session storage for reuse within an hour. If the traveller leaves the save option checked, signup or login triggers `POST /api/trips/import`. The API ties the new trip to the authenticated account and rebuilds its itinerary from the inputs. A unique index on owner and preview ID prevents duplicate trips when a request is retried.

## From a trip request to an itinerary

1. A traveller signs in and submits the planner. The React page sends trip details through the Axios client.
2. The Express route checks the session and validates the input with Zod. The controller stores a trip belonging to the signed-in user.
3. The frontend requests an itinerary for the new trip. The itinerary service reads the trip and gathers destination, budget and provider data.
4. The service saves a plan for the current trip revision. The details page shows the daily schedule, budget and available travel information.
5. The traveller can edit the itinerary directly or apply a change proposed in chat. Updating trip dates or preferences makes a new itinerary necessary.

## Spending and provider searches

The estimate belongs to the itinerary. Actual expenses belong to the trip, so regenerating the itinerary keeps the expense history intact. The expense service checks ownership and derives remaining funds from the group budget minus recorded payments.

The travel search form calls `POST /api/travel/search`. The backend checks each mode's required fields, contacts the selected provider and returns results or an explanation. Searching leaves the itinerary unchanged. The [integration guide](EXTERNAL_INTEGRATIONS.md) describes provider coverage and limitations.

## Single-origin build

Build the frontend with `npm --prefix frontend run build`. Express serves the output when `NODE_ENV=production`. Set `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters and `CORS_ORIGINS` for the site's HTTPS origin. Set `HOST` and `PORT` for the environment. Start with `npm --prefix backend start`. Production session cookies require HTTPS.

## Code locations

| Location | Responsibility |
| --- | --- |
| `frontend/src/pages` and `components` | Routes, planning forms, itineraries, destination guides and chat |
| `frontend/src/services`, `hooks` and `context` | HTTP requests, loading state, signed-in user and trip state |
| `backend/routes`, `controllers` and `middleware` | HTTP routing, sessions, validation, throttling and error responses |
| `backend/models` and `services/trip` | MongoDB documents, ownership checks, trip changes and itinerary persistence |
| `backend/services/ai`, `tools` and `travel` | Conversation context, agent decisions, planning tools and provider adapters |
| `backend/config` and `server.js` | Environment validation, database connection, catalogue seeding and server lifecycle |

See the [REST API](API_DOCUMENTATION.md) and [agent flow](AI_AGENT_FLOW.md) for the contracts at those boundaries.
