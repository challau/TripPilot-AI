# REST API

The local base URL is `http://127.0.0.1:4000/api`. Send JSON bodies with `Content-Type: application/json`. Registration and login set an HTTP-only session cookie. Include that cookie on subsequent requests.

Successful requests return `{ "success": true, "data": ... }`. A successful deletion returns HTTP 204 with an empty body. Errors include a machine-readable `error.code` and an `error.message`.

## Public routes

| Method | Path | Request or result |
| --- | --- | --- |
| GET | `/health` | Returns 200 after a successful MongoDB ping, or 503 with a degraded status. |
| POST | `/auth/register` | Accepts `name`, `email`, `password`. Creates an account and starts a session. |
| POST | `/auth/login` | Accepts `email`, `password`. Starts a session. |
| POST | `/auth/logout` | Clears the session cookie. |
| GET | `/destinations` or `/destinations/search` | Returns guides. Optional query parameters are `q`, `interest` and `maxDailyInr`. |
| GET | `/destinations/:slug` | Returns one guide by slug or exact name. |

## Signed-in routes

| Method | Path | Request or result |
| --- | --- | --- |
| GET | `/auth/me` | Current user's public profile |
| POST / GET | `/trips` | Create a trip or list the user's trips |
| GET / PUT / DELETE | `/trips/:id` | Read, update selected fields or remove a trip |
| POST | `/itinerary/generate` | Send `{ "tripId": "..." }` to build and save the itinerary for a trip |
| GET | `/itinerary/:tripId` | Retrieve the current itinerary by **trip ID** |
| PUT | `/itinerary/:id` | Update a plan by **itinerary ID** with `overview`, `days` and `travelTips` |
| POST | `/agent/chat` | Send `message`. Supply `tripId` for trip context or `conversationId` to continue a conversation |
| GET | `/agent/conversations` | List conversation summaries, most recent first |
| GET / DELETE | `/agent/conversations/:id` | Read a conversation with its messages or delete it |

## Example trip

Submit this body to `POST /trips` after signing in. Use the returned `data._id` as `tripId` for generation and trip-specific chat.

```json
{
  "origin": "Bengaluru",
  "destination": "Goa",
  "startDate": "2027-01-15",
  "endDate": "2027-01-18",
  "travellers": 3,
  "budget": 25000,
  "currency": "INR",
  "travelStyle": "Adventure",
  "interests": ["Beaches", "Food"]
}
```

The planner accepts one to 24 travellers and trips of up to 30 calendar days. Optional fields include `accommodation`, `transportation` and `notes`. The schemas in [tripValidator.js](../backend/validators/tripValidator.js) define the supported currencies, styles and limits.
