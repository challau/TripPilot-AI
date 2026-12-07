# MongoDB collections

| Collection | Contents and relationships |
| --- | --- |
| `users` | Name, unique lowercase email, bcrypt password hash, preferences and timestamps. The default projection omits the hash. |
| `trips` | Owner, origin, destination, dates, travellers, budget, currency, preferences, status, revision and deletion timestamp. A compound index supports each user's list by departure date. |
| `itineraries` | One plan per trip, enforced by a unique `tripId` index. A plan stores the trip revision, dated activities, expense breakdown, travel notes, weather and provider results. |
| `chats` | Owner, optional trip, title and messages with assistant source labels or proposed changes. Conversations are indexed by owner and latest update. |
| `destinations` | Unique slug, country, description, images, attractions, food, travel season, daily budget range and location. The server upserts the editorial catalogue after connecting. |

Trip, itinerary and conversation routes check the authenticated user. Removing a trip marks it deleted and removes it from the dashboard. Editing planning inputs increments the trip revision, and retrieval uses that revision to find the current itinerary.

Collection definitions and indexes are in [the Mongoose models](../backend/models).
