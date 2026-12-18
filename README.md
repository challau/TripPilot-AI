# TripPilot AI

TripPilot helps travellers plan a day-by-day itinerary, compare travel options and track what they spend. Start with a form or a chat, then open the saved trip to change activities, review the budget or continue the conversation.

[Run locally](#run-locally) · [Try a trip](#try-a-trip) · [AI options](#ai-options) · [Travel data](#travel-data) · [Tests](#tests) · [Architecture](docs/ARCHITECTURE.md)

![TripPilot homepage with the trip planner and tabs for flights, trains, buses, hotels and restaurants](docs/screenshots/home.jpg)

The screenshots show this branch running locally. The [hosted site](https://trippilot-ai-28cz.onrender.com/) may run an earlier version.

## Try a trip

1. **Explore.** Browse 44 destination guides, filter by travel style, or open **Maps & budget** to compare destinations within a group budget.
2. **Plan.** Ask the assistant “Plan a trip from Bengaluru to Goa for two people with ₹25,000. We have three days.” Select **Review trip draft**, choose future dates and select **Preview itinerary**.
3. **Save.** Choose **Sign up and save trip** or **Log in and save**. Leave the save box checked to import the latest preview and refresh its travel details. You can also uncheck it. With session storage available, the preview inputs remain available in that tab for one hour.
4. **Adjust.** In **My trips**, open the itinerary and select **Ask assistant**. Try “Replace day two afternoon with a market visit.” Review the proposed change before applying it.
5. **Track spending.** Add a ₹235.09 lunch under **Actual expenses**. With a ₹25,000 budget, the remaining balance becomes ₹24,764.91. The itinerary estimate stays separate. Edit or remove a payment if needed.

<details>
<summary>See the mobile experience</summary>

| Guest preview | Local assistant | Actual spending |
| --- | --- | --- |
| ![Guest trip with signup and login options](docs/screenshots/guest-preview.png) | ![Qwen3 answering a packing question about Goa](docs/screenshots/assistant.png) | ![Expense ledger separating estimated costs, spending and remaining budget](docs/screenshots/expenses.png) |

</details>

## Run locally

Use Node.js 22.13+ in the 22 series or Node.js 24+, npm and MongoDB. The core planner works without a paid API key. Accounts, saved trips, expense records and conversation history require a database.

For a fresh checkout of this version, run the following commands.

```bash
git clone --branch codex/trippilot-travel-tools https://github.com/challau/TripPilot-AI.git
cd TripPilot-AI
```

**Terminal 1 — API**

Start MongoDB locally or prepare a MongoDB Atlas connection string. From the repository root, install the backend dependencies and copy the example configuration.

```bash
cd backend
npm ci
cp -n .env.example .env
```

On Windows, copy `.env.example` to `.env` if the file does not already exist. The default database is `mongodb://127.0.0.1:27017/trippilot_ai`. For Atlas, set `MONGODB_URI` in `backend/.env` to your private connection string including the database name. Keep credentials out of Git and the frontend.

```bash
npm run dev
```

Wait for `MongoDB connected`. The server seeds the destination guides on connection. [API health](http://127.0.0.1:4000/api/health) reports whether the database is connected.

**Terminal 2 — website**

Start from the repository root in a second terminal.

```bash
cd frontend
npm ci
npm run dev
```

Open [TripPilot on localhost](http://localhost:5173). Vite forwards `/api` requests to Express on port 4000. The default setup needs no frontend environment file. Press Ctrl+C in each terminal to stop the servers. Restart the API after changing [backend settings](backend/.env.example).

## AI options

TripPilot routes requests for drafts, expenses, forecasts and itinerary changes through its travel tools. The assistant labels replies with their source. Open the floating assistant or **Travel assistant** to ask questions. You can move the floating assistant, hide it, and restore it with **Show AI helper** in the footer.

| Option | How to use it |
| --- | --- |
| Built-in planner | Available without a model. Handles supported travel requests and proposes edits for approval. |
| Qwen3 1.7B with Ollama | Runs on the machine hosting Express. Guests and signed-in users can ask open-ended questions without a cloud API key. |
| Qwen2.5 0.5B in the browser | Choose **Enable on-device AI** in a WebGPU browser. WebLLM downloads about 300 MB on first use. Questions still go to Express for routing. |
| Groq with Llama 3.3 70B | Add a [Groq API key](https://console.groq.com/keys) as `GROQ_API_KEY` in `backend/.env`. Restart the API, sign in and select **Use Groq for this chat**. [Free plan limits](https://console.groq.com/docs/rate-limits) apply. |
| Other hosted models | Configure `LLM_API_KEY`, `LLM_BASE_URL` and `LLM_MODEL` for a compatible Chat Completions service with native tool calling and JSON responses. |

### Enable the local model

Install [Ollama](https://ollama.com/) on the API machine. If the service is stopped, start it with `ollama serve`. In another terminal, download [Qwen3 1.7B](https://ollama.com/library/qwen3:1.7b) once, about 1.4 GB.

```bash
ollama pull qwen3:1.7b
```

Set `OLLAMA_ENABLED=true` in `backend/.env` and restart Express. Check [assistant availability](http://127.0.0.1:4000/api/travel/ai) for `"local": true`. Ask “What should I pack for a rainy day in Goa?” and look for **Qwen3 · Local AI** on the answer.

**Privacy.** Guest chat stays in browser memory. Signed-in conversations are saved in MongoDB. Groq receives the question, up to four recent messages, relevant trip details and tool results when selected. Starting a new chat resets that choice. Leave cloud model keys unset for local model inference only. Travel lookups can still contact external services.

## Travel data

| Feature | Source and limits |
| --- | --- |
| Itineraries and budgets | Editorial guides and planning allowances. Frankfurter supplies currency conversions when available. Actual expenses use the trip currency and are stored in integer minor units. |
| Weather | Open-Meteo forecasts with a [MET Norway](https://api.met.no/weatherapi/locationforecast/2.0/documentation) fallback under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Distant trips can fall outside the forecast window. |
| Places and maps | GeoNames via Open-Meteo, Wikipedia articles and Google Maps links. Optional Google Places searches use `GOOGLE_PLACES_KEY`. |
| Trains and buses | [Transitous](https://transitous.org/api/) provides schedules where operators publish data. Check local times and transfers. Coverage varies, and a timetable does not confirm prices or seat availability. Production use is disabled by default. |
| Flights and hotels | Duffel searches require sign-in, a backend `DUFFEL_ACCESS_TOKEN` and access to Flights or Stays. Test results are labelled. External searches are available through Google Flights and Booking.com. |

TripPilot does not issue tickets, make reservations or collect payments. Confirm current prices, availability and provider terms before booking. See [external integrations](docs/EXTERNAL_INTEGRATIONS.md) for coverage and setup.

## Tests

Run these commands from the repository root after installing dependencies. The browser test uses the built frontend and requires Google Chrome.

```bash
npm --prefix backend run lint
npm --prefix frontend run lint
npm --prefix backend test
npm --prefix backend run test:integration
npm --prefix frontend run build
npm --prefix backend run test:browser
```

The integration and browser checks use disposable MongoDB instances. The first run may download MongoDB. To reuse a local executable, set `MONGOMS_SYSTEM_BINARY` to its absolute path.

- Set `QA_LOCAL_AI=true` for the browser test to exercise a running Ollama instance with Qwen3.
- Set `QA_PUBLIC_SCHEDULES=true` for optional train and bus lookups. Public data can change.
- The test suite simulates Groq and Duffel responses. The separate `node backend/checks/duffel.local.js` command makes real provider requests if configured. Account quotas or charges may apply.

## How the project fits together

The React frontend uses Vite, Tailwind CSS, React Router and Axios. Express validates requests with Zod, authenticates users with JWT cookies and bcrypt, and accesses MongoDB through Mongoose. The agent validates tool calls and limits how many it can make per turn.

| Guide | What it covers |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | Frontend, backend, database and source directories |
| [API reference](docs/API_DOCUMENTATION.md) | Guest and signed-in endpoints, payloads and examples |
| [MongoDB schema](docs/DATABASE_SCHEMA.md) | Ownership, indexes, itineraries and expenses |
| [Agent flow](docs/AI_AGENT_FLOW.md) | Model selection, tool validation and fallbacks |
| [Product requirements](docs/PRODUCT_REQUIREMENTS.md) and [roadmap](docs/DEVELOPMENT_ROADMAP.md) | Design goals and proposed features beyond the current implementation |

Design review used [Unslop by Damir Sokolovsky](https://github.com/heydamir/unslop).
