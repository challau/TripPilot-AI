# TripPilot AI

Your Journey. Intelligently Planned.

TripPilot AI is a personal travel agent built with React, Express and MongoDB. Describe a trip in chat or enter the dates, budget and preferences in the planner. Save the day-by-day itinerary, check estimated expenses, and return to the same trip and conversation to make changes.

## Run locally

Use Node.js 22.13 or later in the 22 series, or Node.js 24 or later. Start MongoDB locally or use a MongoDB Atlas database. Run the following commands from the project root in two terminals.

**API**

```bash
cd backend
npm ci
cp -n .env.example .env
npm run dev
```

The example uses `mongodb://127.0.0.1:27017/trippilot_ai`. To use Atlas, set `MONGODB_URI` in `backend/.env` to your application connection string with a database name, then restart the API. The server seeds the destination guides after connecting.

**Website**

```bash
cd frontend
npm ci
npm run dev
```

Open [TripPilot AI locally](http://localhost:5173). Create an account, open **Plan my trip**, and generate an itinerary. Open **Ask assistant** on a saved trip to request changes. The planner works with MongoDB alone.

## Travel data and AI

| Feature | Configuration and behavior |
| --- | --- |
| Destinations and estimated expenses | The catalogue supplies editorial guides and indicative travel costs. The planner calculates a breakdown for your dates, party and travel style. |
| Weather | Open-Meteo supplies forecasts for supported dates and locations. |
| Conversational AI | Set `LLM_API_KEY`, `LLM_BASE_URL` and `LLM_MODEL` for a Chat Completions provider with native function calling and JSON responses. The assistant labels its built-in fallback as **Planning mode**. |
| Places | Set `GOOGLE_PLACES_KEY` for Google Places searches. The planner can also use editorial attractions and food ideas. |
| Flights and hotels | Set `AMADEUS_CLIENT_ID` and `AMADEUS_CLIENT_SECRET` for offer searches. The app labels test inventory, production results and unavailable searches. |

Set provider credentials in the backend environment. See [the environment example](backend/.env.example).

## Checks and production build

```bash
npm --prefix backend test
npm --prefix backend run lint
npm --prefix frontend run lint
npm --prefix frontend run build
curl -i http://127.0.0.1:4000/api/health
```

To serve the website and API from one origin, build the frontend, set `NODE_ENV=production`, configure `MONGODB_URI`, set a random `JWT_SECRET` of at least 32 characters and set `CORS_ORIGINS` to the website's HTTPS origin. Configure `HOST` and `PORT` for your host and run `npm --prefix backend start`. Production sessions use secure cookies and require HTTPS in the browser.

## Project guide

- [Architecture](docs/ARCHITECTURE.md)
- [REST API](docs/API_DOCUMENTATION.md)
- [MongoDB collections](docs/DATABASE_SCHEMA.md)
- [AI agent and tools](docs/AI_AGENT_FLOW.md)
