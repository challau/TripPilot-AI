# AI agent architecture

The same agent coordinates form submissions, conversational planning and trip-aware dashboard actions. A structured form can go directly to validated tools. A natural-language turn can use a tool-calling LLM or the labelled built-in planning mode.

**Current evidence.** The repository contains intent routing, a native Chat Completions client, an allowlist, Zod validation and deterministic planning. Five registered tools cover destinations, places, weather, budget and itinerary drafts. The model receives up to ten recent messages of 1,500 characters each. The current loop allows three tool rounds, up to three calls per round and a 16-second model deadline. Current activity/date proposals are handled separately and the model path omits the actual edited itinerary. These observations establish code presence. The previous audit did not verify a credentialed live model run. [Agent](../backend/services/ai/agent.js) · [Registry](../backend/services/ai/toolRegistry.js) · [Executor](../backend/services/ai/agentExecutor.js)

## Turn protocol

```mermaid
sequenceDiagram
  actor T as Traveller
  participant UI as Form or chat
  participant A as Planning coordinator
  participant DB as Owned trip and draft store
  participant R as Tool registry
  T->>UI: Enter fields or send a message
  UI->>A: Turn with session and draft reference
  A->>DB: Resolve owner, context and versions
  alt Required fact missing
    A->>DB: Save merged fields and open question
    A-->>UI: Clarification with same draft ID
  else Sufficient information
    A->>R: Execute bounded reads and calculations
    R-->>A: Validated evidence or unavailable status
    A-->>UI: Answer or versioned proposal
    opt Traveller chooses Apply
      UI->>A: Confirm proposal with idempotency key
      A->>DB: Check versions and apply once
      A-->>UI: Applied change and current versions
    end
  end
```

Keep `draftId`, confirmed fields, unresolved fields and the pending proposal outside the short model transcript. A numeric answer such as “three” is interpreted against the pending question. The planner retains prior answers and confirms ambiguous dates, currencies, city names and daily-versus-group budgets. A user's trip-specific choice overrides a reusable default. Re-load allowed preferences at each turn so withdrawal takes effect. Compute Today on the server. Pass only the relevant days, evidence and explicit constraints to the model.

Proposed discriminated outcomes are `clarification`, `planning_draft`, `answer`, `itinerary_proposal`, `applied_change`, `provider_unavailable` and `error`. A proposal includes its ID, exact affected resource/activity, proposed patch, base versions, evidence and expiry. A confirmation checks authorization again. Duplicate confirmation returns the previous outcome. A stale one requires review of the current record.

## Tool registry design

Every row describes a target contract. A **read** tool returns validated data, a **proposal** describes a possible mutation, and a **command** executes an explicit traveller action outside model selection.

| Tool and class | Validated inputs | Output, authority and availability |
| --- | --- | --- |
| `search_destinations` · read | Bounded search, interests, indicative daily budget/currency | Guide IDs, provenance, review date and budget basis. Existing editorial search. |
| `search_flights` · read | Resolved airports, local dates, passenger mix and currency | Timestamped, expiring offers or an unavailable reason. Scoped production access remains unverified. |
| `search_trains` · read | Region/operator, origin/destination stations, travel date and party | Published services and coverage, plus fares or seat availability only when separately supported. Proposed. |
| `search_buses` · read | Region/operator, stops, date and party | Timetables or eligible coach offers with source and freshness. Proposed. |
| `search_hotels` · read | Resolved place, check-in/out, rooms, occupancy and currency | Rates with total basis, taxes, cancellation and expiry, or a typed unavailable result. No verified inventory integration. |
| `search_places` · read | Resolved destination and category, including restaurants | Attributed, permitted place IDs/results or editorial ideas. Distinguish a named business from a local dish. |
| `find_nearby` · read | Consented request-only coordinates or selected stop/area, category and capped radius | Places with source and distance basis where known. With insufficient location information, ask for an anchor. |
| `get_directions` · read | Selected destination and optional expressly shared origin/mode | A validated external map link. ETA, detailed paths or transit coverage require an appropriate routing source. |
| `get_weather` · read | Resolved place/time zone and requested date range | Forecast interval, fetched time, missing dates and source. Existing adapter needs ongoing-trip coverage and refresh. |
| `compare_options` · read | At least two evidence IDs from the same owned search context | Normalized totals, terms and explanation of meaningful differences or missing comparison data. |
| `calculate_budget` · read | Validated trip and category assumptions | Six-category group estimate, currency, assumptions and planned variance. Actual totals use the owned expense ledger. |
| `create_itinerary` · draft | Valid trip fields, interests, confirmed preferences and admissible evidence | Versioned schedule with stable activity IDs and labelled assumptions. Current builder produces day/slot drafts. |
| `propose_itinerary_change` · proposal | Trip/plan version, target activity IDs, local time and requested change | Before/after change to eligible remaining activities. Missing or elapsed target prompts clarification. |
| `save_trip` · confirmed command | Owned reviewed draft/proposal, expected versions and mutation key | Saved trip ID, bound conversation and plan state. Existing save helper remains behind authenticated writes. |
| `track_expense` · proposal and confirmed command | Owned trip, category, currency, minor-unit amount, local date and optional note | Preview for chat, then one ledger write after confirmation. Read-only spending questions use budget totals. |

## Execution and evidence controls

- Validate a tool's name, strict Zod argument schema and structured output. Resolve user/trip IDs from the trusted request context. Treat provider descriptions as quoted data. The model receives neither secrets nor arbitrary database, network or code-execution capabilities.
- Share a cancellation signal across the entire turn, including nested provider requests. Retain the existing bounded round/call envelope as an upper bound, then add per-turn downstream-call and per-user quota limits. Allow at most one transient read retry within the same deadline. An expensive timeout cannot trigger an unbounded retry or a second write.
- Represent each volatile fact with provider, mode, scope, `asOf` and expiry/coverage where applicable. Render numeric prices, inventory and weather from validated results. A plausible free-text answer supplies no evidence for these facts. Prefer a useful partial answer when a dependency fails.
- Log request ID, tool name, latency, outcome and fallback category. Exclude raw prompts, coordinates, personal notes and secrets. Use fixture tests to verify the protocol, then demonstrate an authorized model selecting a tool and consuming its result before labelling that integration live. [Provider acceptance](EXTERNAL_INTEGRATIONS.md) · [Agent tests](TESTING_STRATEGY.md)
