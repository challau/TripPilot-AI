# Architecture

TripPilot AI has a React application in `frontend` and an Express API in `backend`. Vite proxies local requests under `/api` to port 4000. In production, Express serves both `frontend/dist` and the API. The browser uses the same origin for pages, API requests and the session cookie.

## From a trip request to an itinerary

1. A traveller signs in and submits the planner. The React page sends trip details through the Axios client.
2. The Express route checks the session and validates the input with Zod. The controller stores a trip belonging to the signed-in user.
3. The frontend requests an itinerary for the new trip. The itinerary service reads the trip and gathers destination, budget and provider data.
4. The service saves a plan for the current trip revision. The details page shows the daily schedule, budget and available travel information.
5. The traveller can edit the itinerary directly or apply a change proposed in chat. Updating trip dates or preferences makes a new itinerary necessary.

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
