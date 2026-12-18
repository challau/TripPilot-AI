# TripPilot AI

[Open TripPilot AI](https://trippilot-ai-28cz.onrender.com/) · [Maps and budget](https://trippilot-ai-28cz.onrender.com/research) · [Travel assistant](https://trippilot-ai-28cz.onrender.com/assistant)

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

Open [TripPilot AI locally](http://localhost:5173). Try the guest planner without signing in. Guest previews and chat disappear when you leave the page. To save a trip, sign in before creating it. Open **Ask assistant** on a saved trip to request changes. Use Ctrl+C in each terminal to stop the servers.

## Travel data and AI

| Feature | Configuration and behavior |
| --- | --- |
| Destinations and estimated expenses | The catalogue supplies editorial guides and indicative travel costs. The planner calculates a breakdown for your dates, party and travel style. |
| Weather | Open-Meteo supplies forecasts. The fallback shows temperature samples grouped by UTC day from [MET Norway](https://api.met.no/weatherapi/locationforecast/2.0/documentation) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). |
| Maps and budget | GeoNames via Open-Meteo finds locations. Google Maps links open searches and directions. Wikipedia provides nearby articles. Frankfurter converts guide estimates when rates are available. Unknown destinations get a general allowance. |
| Free on-device AI | Open **Travel assistant** and choose **Enable on-device AI** in a browser with WebGPU. The first download is about 300 MB. Qwen2.5 0.5B runs in a browser worker. Questions still go to Express for routing. Signed-in conversations include saved device answers. Check important details independently. |
| Optional hosted AI | Set `LLM_API_KEY`, `LLM_BASE_URL` and `LLM_MODEL` for a Chat Completions provider with native function calling and JSON responses. Guest requests cannot invoke a hosted model. |
| Places | Set `GOOGLE_PLACES_KEY` for Google Places searches. The planner can also use editorial attractions and food ideas. |
| Flights and hotels | Legacy adapters are unverified. No live booking or fare guarantee. Compare transport and accommodation prices directly with operators. |

Keep provider credentials in the backend environment. See [the environment example](backend/.env.example). Live transport inventory, bookings, actual expense tracking and long-term preference memory remain roadmap items.

## Checks and production build

```bash
npm --prefix backend test
npm --prefix backend run test:integration
npm --prefix backend run lint
npm --prefix frontend run lint
npm --prefix frontend run build
curl -i http://127.0.0.1:4000/api/health
curl -i http://127.0.0.1:4000/api/live
```

The integration test starts a disposable MongoDB instance on loopback. It may download a MongoDB binary on the first run. Set `MONGOMS_SYSTEM_BINARY` to the path of an existing `mongod` executable to use it instead.

To serve the website and API from one origin, build the frontend, set `NODE_ENV=production`, configure `MONGODB_URI`, set a random `JWT_SECRET` of at least 32 characters and set `CORS_ORIGINS` to the website's HTTPS origin. Configure `HOST` and `PORT` for your host and run `npm --prefix backend start`. Production sessions use secure cookies and require HTTPS in the browser.

## Project guide

The maintained endpoints are listed in the first half of the API documentation. The specification and roadmap also describe future features. UI polish followed [Unslop by Damir Sokolovsky](https://github.com/heydamir/unslop).

- [Architecture](docs/ARCHITECTURE.md)
- [REST API](docs/API_DOCUMENTATION.md)
- [MongoDB collections](docs/DATABASE_SCHEMA.md)
- [AI agent and tools](docs/AI_AGENT_FLOW.md)
