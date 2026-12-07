# AI travel assistant

The chat API loads the signed-in user's conversation and, when attached, their trip and current itinerary. The planner identifies the request. A natural-language trip request can become a draft in the planning form. A request to edit dates or an activity can produce a proposal the traveller reviews and applies.

## Model-assisted answers

1. `agent.js` assembles the current trip and up to ten recent messages. `llmService.js` sends those to the configured Chat Completions provider.
2. The provider can select registered functions for destination search, places, weather, budget calculation or an itinerary draft.
3. `agentExecutor.js` validates arguments against the tool's Zod schema, executes the named tool and validates its result.
4. The agent allows up to three tool rounds with at most three calls per round. Model requests share a 16-second deadline. A final model call requests the answer if the tool rounds are exhausted.
5. The response parser checks the answer. The chat service stores the user message and reply together. Each conversation retains its latest 80 messages.

The built-in planning service also works when a model is unavailable. Chat labels these replies **Planning mode**. Travel adapters label editorial suggestions, budget estimates and provider availability.

Trip and itinerary writes use authenticated HTTP actions. The model can draft an itinerary, and the itinerary service uses `saveTrip` when the traveller generates a plan. Applying a proposed edit is a separate user action.
