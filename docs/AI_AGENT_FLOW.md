# AI travel assistant

The chat API loads the signed-in user's conversation and, when attached, their trip and current itinerary. The planner identifies the request. A natural-language trip request can become a draft in the planning form. A request to edit dates or an activity can produce a proposal the traveller reviews and applies.

## Model selection

Trip creation, activity and date proposals, spending, estimates, weather and searches for a saved trip use the dedicated handlers. The assistant labels each response with its source. The browser may request a device answer for general questions.

With `OLLAMA_ENABLED=true`, open-ended questions can use Qwen3 1.7B through the [Ollama chat API](https://docs.ollama.com/api/chat) at the fixed loopback endpoint. Both guest and signed-in sessions can use this path. The assistant includes up to four recent turns capped at 600 characters each, plus basic context for an attached trip. Ollama has no write tools. Its answer must be a nonempty assistant message. The local model cannot verify availability or perform a booking.

Groq requires a backend key and an explicit signed-in chat selection. The UI resets that choice on a new chat. If Groq fails, the assistant can use local inference for general questions and existing planning handlers for travel queries. Credentials stay on the server. Test this path with `npm --prefix backend test` using simulated responses. To exercise the actual local model in Chrome after building the frontend, run `QA_LOCAL_AI=true npm --prefix backend run test:browser`.

## Hosted model tool calls

1. `agent.js` assembles selected trip fields and up to four recent messages. `llmService.js` sends those to the selected Chat Completions provider. The Groq path uses a fixed endpoint and the [GPT-OSS 20B model](https://console.groq.com/docs/model/openai/gpt-oss-20b).
2. The provider can select registered functions for destination search, places, weather, budget calculation or an itinerary draft.
3. `agentExecutor.js` validates arguments against the tool's Zod schema, executes the named tool and validates its result.
4. The agent allows up to three tool rounds with at most three calls per round. Model requests share a 16-second deadline. A final model call requests the answer if the tool rounds are exhausted.
5. Groq uses a dedicated `send_reply` function during tool rounds because its JSON mode cannot run alongside tools. This function only returns text. The final call after the tool limit uses JSON mode. The same response parser validates both paths.
6. The chat service stores the user message and reply together. Each conversation retains its latest 80 messages.

The built-in planning service also works when a model is unavailable. Chat labels these replies **Planning mode**. Travel adapters label editorial suggestions, budget estimates and provider availability.

Trip and itinerary writes use authenticated HTTP actions. The model can draft an itinerary, and the itinerary service uses `saveTrip` when the traveller generates a plan. Applying a proposed edit is a separate user action.
