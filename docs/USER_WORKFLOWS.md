# Traveller workflows

These are target workflows for the full personal travel agent. Today the app has separate form and chat planning paths. The intended shared context is the same named trip, draft, conversation and itinerary revision on every screen. [Current routes](../frontend/src/App.jsx) · [Agent contract](AI_AGENT_ARCHITECTURE.md)

```mermaid
flowchart LR
  A[Explore destinations] --> B[Sign in and resume]
  B --> C[Enter requirements in form or chat]
  C --> D{Required facts complete?}
  D -->|No| E[Answer the next question]
  E --> C
  D -->|Yes| F[Review and save the trip]
  F --> G[Dashboard and itinerary]
  G --> H[Today, nearby places and expenses]
  H --> I[Review a change to remaining activities]
  I --> G
  G --> J[Completed trip and spending summary]
  J --> K[Favourites and approved preferences]
```

## Before travelling

**J1 · Start in one place and finish in another.** A guest explores Goa, selects **Plan my trip** and signs in. Preserve the public destination choice and safe return route. The signed-in form or chat opens the private server draft. An expired session returns its owner to that draft after sign-in. Another account receives no access. The URL carries an opaque conversation reference. The dashboard offers **Continue draft**.

| Traveller says or does | Expected response and saved state |
| --- | --- |
| “Plan a Goa trip.” | Resolve or confirm Goa and ask for dates. A draft ID is assigned. |
| “January 15 to January 18.” | Show the proposed year explicitly and request confirmation if ambiguous. Store both local dates on the same draft. |
| “Three travellers.” Then “₹25,000.” | Merge party size and group budget. Ask for the starting location if still missing. |
| Supplies Bengaluru, reviews interests and switches to the form | The form shows the accumulated values and the same draft ID. Per-trip requirements are editable. |
| Selects **Save trip** | Confirm once, return one trip ID and attach the originating conversation. If day generation fails, show **Retry itinerary** on the saved trip. |

**J2 · Research and compare.** Search a destination or enter one outside the guide catalogue. Label editorial suggestions, attributable place listings and available forecasts separately. Choose dates, travellers and transport mode. For hotels, also choose room occupancy. Compare two or more like-for-like results on total price, duration, baggage, fees and cancellation terms where applicable. An official timetable can be shown as scheduled. If fares or availability are unknown, show that directly. An empty, expired or disabled search leaves the traveller's itinerary intact.

## During travelling

**J3 · Open Today and get directions.** The dashboard asks which trip to open if dates overlap. Show the active trip's local date, time zone, activity status, remaining slots and forecast for the covered hours/days. An out-of-range date opens the next upcoming day or the completed-trip summary, as applicable. Refreshing the forecast preserves the itinerary.

The traveller chooses **Near this stop** or enters an area. **Use my location once** requests permission at that moment. A rejected or inaccurate location opens the area/stop selector. Display the source, search radius and retrieval time for verified nearby listings. With editorial data alone, offer suggestions labelled for the area. **Open directions** opens the selected destination in the external map app. Leave the origin to the map app unless the traveller explicitly agrees to share it.

**J4 · Replan the remainder.** “It's raining. Replace this afternoon's walk with something indoors.” Confirm which trip, date and activity the traveller means. Show an indoor alternative and its source, the specific slot to be replaced and any supported cost difference. User-reported rain can trigger a suggestion even if a forecast is unavailable. **Apply change** saves it. **Keep my plan** leaves it as a suggestion. On a version conflict, show the newer itinerary and request fresh confirmation. A completed morning activity stays in history.

**J5 · Record an expense.** Enter a meal total, category and local date, or say “Add ₹450.50 for lunch.” Chat shows the amount, currency, category, date and trip for confirmation. A form's **Save expense** is itself confirmation. Show the new actual total and remaining budget. A network retry uses the same request key. Edit or remove the line with a clear effect on the total. An expense in a different currency asks for an agreed trip-currency amount.

## After travelling

**J6 · Review and remember.** Open **Completed trips**. The saved schedule, conversation history and expense review are available to the owner. The traveller may correct a past expense. An itinerary amendment during an active trip cannot rewrite the historical day. **Save destination** adds a favourite once. **Remember for future trips** shows the specific preference and scope. **Forget** removes it from subsequent planning contexts. A favourite action alone grants no permission to infer a personal preference.

| Recovery situation | User-visible outcome |
| --- | --- |
| Connectivity fails during a write | Preserve the editable state, show a retry and check the existing mutation result before creating another. |
| Provider unavailable or forecast only covers part of a trip | Show the affected feature or dates and offer a first-party guide, user-selected map link or retry. |
| Permission denied, session expired or trip removed | Offer manual place selection, sign-in return or a dashboard link, respectively. Never reveal another owner's resource. |
| Trip deletion or preference withdrawal | Explain which history or saved defaults the action affects, and show a confirmation before destructive changes. |

The acceptance scenarios in the testing strategy use J1–J6 as the common journeys across frontend, API and persistence. [Testing strategy](TESTING_STRATEGY.md)
