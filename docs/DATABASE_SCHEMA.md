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

Guest imports use a partial unique index on `trips(userId, previewId)` for string preview identifiers. The guest browser holds the latest preview inputs for up to an hour of reuse. No guest document is created before import. A retry can finish generating a missing itinerary without duplicating the parent trip.

The current implementation embeds up to 1,000 actual expenses in each trip. Each payment has a subdocument ID, UUID request ID, description, local date, category, currency, positive integer amount in minor units and timestamps. The usual trip projection excludes expenses. The expense service checks the owner and deletion state, uses optimistic concurrency, rejects conflicting retries, and derives the balance from the stored payments. Trip deletion hides the ledger with the parent. A separate collection below remains a possible future migration.

## Target data model for the personal travel agent

The five models above describe repository baseline `3b0a1d3`. The tables below specify proposed additions. Existing `chats` is the conversations collection. Keep one authoritative itinerary per trip for the MVP. Dates of travel are local calendar dates in `YYYY-MM-DD` form. Write/fetch/expiry timestamps are BSON Dates in UTC. References use ObjectId unless specified.

```mermaid
erDiagram
  USERS ||--o{ TRIPS : owns
  USERS ||--o{ CHATS : owns
  USERS ||--o| PREFERENCES : approves
  USERS }o--o{ DESTINATIONS : favourites
  TRIPS ||--o| ITINERARIES : has
  TRIPS |o--o{ CHATS : contextualizes
  TRIPS ||--o{ TRIPEXPENSES : records
  TRIPS ||--o{ BOOKINGS : may_reference
```

| Collection and status | Important fields and relationships | Validation and indexes |
| --- | --- | --- |
| `users` · extend | `name:String`, `email:String`, `passwordHash:String`, `sessionVersion:Int`, bounded `favourites[]` with place key, display label and added time, timestamps. A favourite may reference a public guide or a place the owner saved on a trip. | Unique normalized email. Omit hashes and session internals from API output. Favourites are set-like per owner/key. Keep the small bounded list in the user document and add/remove atomically. |
| `trips` · extend | `userId`, origin/destination text and resolved place keys, `destinationTimeZone:String`, local start/end, `travellers:Int`, `budgetMinor:Int64`, `currency:String`, style, interests, trip-only notes, status, `revision:Int` for planning inputs, `version:Int` for user edits, creation-request key, `deletedAt` and timestamps. | Validate IANA zone, inclusive 1–30 days, 1–24 travellers and currency precision. Owner/date/deletion compound index with `_id` tie-breaker. Partial unique index on owner and creation key when present. A personally confirmed trip is independent of a booking. |
| `itineraries` · extend | `tripId`, `tripRevision:Int`, `version:Int`, overview, dated days, activities with stable IDs, slot or local start/end, progress, optional place refs and assumptions. Store planned expense breakdown, tips and permitted sources. | Unique `tripId`. Exactly one day per date in the trip interval, unique activity IDs, valid slots/progress and currency-consistent totals. Use expected versions on edits. Keep volatile facts independently refreshable. |
| `chats` · extend for conversations | `userId`, optional `tripId`, title, dated messages, `draft` with stable UUID, fields, unresolved questions and version, versioned proposals with status and mutation receipt, timestamps. | Existing owner/update index. Add owner/trip/update lookup and partial unique owner/draft ID. Keep pending state outside the rolling model window. Close a full thread visibly and offer a linked continuation so earlier trips remain readable. Code currently caps stored messages at 80. |
| `tripexpenses` · proposed MVP | `tripId`, `amountMinor:Int64`, currency, category, incurred local date, optional short note, mutation key, `version:Int` and timestamps. Every record belongs to exactly one trip. | Require a positive, safe-range integer, currency equal to trip currency and known category. Index `tripId, incurredDate, _id` and unique `tripId, mutationKey`. Replays with conflicting content return 409. |
| `preferences` · proposed MVP | One document per `userId` with `version:Int` and bounded entries. Each entry identifies a supported key, typed value, explicitly approved scope, approval time and source. | Unique `userId`. Validate each key/value against an allowlist. Replacing with an empty set forgets reusable preferences. User-stated trip notes alone grant no cross-trip consent. |
| `destinations` · extend | Unique slug, name, country/region, editorial description, images, attractions, dishes, interests, price range/basis/currency, source URL, licence, review date, time zone, place key and coordinates. | Unique slug. Check bounded reviewable text, min ≤ max and coordinate ranges. Current coordinate arrays are latitude/longitude. If geo queries are introduced, convert explicitly to GeoJSON longitude/latitude and index the GeoJSON field. |
| `bookings` · designed for later | `tripId`, kind, provenance (`user_entered` or approved partner), provider, optional protected external reference, service dates, party, user-reported/provider-verified state and timestamps. | Authorize via the parent trip. Index `tripId, serviceStart`. Partial unique partner and external-reference fingerprint per owner/provider on import. Only a verified partner event can mark a record provider-verified. Keep raw payment credentials and identity documents outside this system. |

**Supporting recovery data.** A public password-recovery flow also needs `accounttokens` with owner, purpose, token hash, expiry and consumption timestamp. Use a unique hash and TTL on expiry. Enforce expiry on read and consume once. Increment `sessionVersion` on successful reset. This collection has a distinct purpose from travel preferences or reservations.

### Ownership, history and retention

- Derive the user from the verified session. Scope trips and conversations directly to that user. Reach an itinerary, expense or booking through its visible parent trip. Resolve favourites from public guides or places the owner may access. Check authorization again when confirming a proposal or refreshing external results.
- Keep active and completed trips and their chosen history until the owner deletes them or closes their account, subject to the approved policy. **Proposed defaults for approval** are 30 days of inactivity for abandoned drafts, immediate loss of UI access on deletion and purge of linked primary records within 30 days. A time-based cleanup must preserve attached conversations, and backup copies age out on the documented backup schedule.
- Exact device coordinates and provider-restricted payloads are request-only by default. Persist at most permitted provider identifiers, plus first-party/user-authored itinerary text. A favourite saves a place identity without retaining the traveller's device location. Forgetting a preference immediately removes it from future contexts. Explain separately how to delete historic trip text.
- Check versions in the update predicate. Distinguish retry keys from versions. A retry replays one logical command, while a version protects a user's view from a later change. Confirming a draft must create exactly one trip, link its chat and preserve the outcome across a retry.

### Compatibility and examples

Introduce new fields additively. Read legacy `budget` in major units using its stored currency and convert once to `budgetMinor`. Validate precision and report ambiguous historical records for review. Assign stable IDs to legacy activities once when upgrading a plan. Preserve manually edited titles. Migrate reusable preferences only after explicit reconfirmation of legacy strings. Keep the old field readable during transition. Rehearse index creation and schema changes against synthetic or authorized backup data before any production migration.

| Illustrative record | Expected meaning |
| --- | --- |
| Trip with `currency=INR`, `budgetMinor=2500000`, `destinationTimeZone=Asia/Kolkata` | ₹25,000.00 group budget. Today uses the destination's calendar. |
| Meal expense with `amountMinor=45050` and `currency=INR` | ₹450.50 actually spent. It contributes to the actual ledger total. |
| Itinerary version 7 with a completed morning activity and a planned afternoon activity | An accepted change against version 7 may replace the targeted afternoon activity. A request based on version 6 must refresh. |

[API contracts](API_DOCUMENTATION.md) · [Privacy and restore plan](DEPLOYMENT_PLAN.md)
