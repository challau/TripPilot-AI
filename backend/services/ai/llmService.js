import { policy } from './prompts.js';

// Groq cannot combine JSON mode and tool calling. Capture the final answer
// as structured arguments and pass them through the same response parser.
const replyTool = {
  type: 'function',
  function: {
    name: 'send_reply',
    description: 'Send the final answer to the traveller after any necessary lookups.',
    parameters: {
      type: 'object', properties: { reply: { type: 'string' } },
      required: ['reply'], additionalProperties: false,
    },
  },
};

export function llmConfigured() {
  return Boolean(process.env.LLM_API_KEY || process.env.OPENAI_API_KEY);
}

export function groqConfigured() {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

export async function complete(messages, tools, signal, groq = false) {
  const base = groq ? 'https://api.groq.com/openai/v1' : process.env.LLM_BASE_URL || 'https://api.openai.com/v1';
  const token = groq ? process.env.GROQ_API_KEY?.trim() : process.env.LLM_API_KEY || process.env.OPENAI_API_KEY;
  if (!token) throw new Error('No provider key configured.');
  const useReplyTool = groq && Boolean(tools);
  const response = await fetch(base.replace(/\/$/, '') + '/chat/completions', {
    method: 'POST',
    redirect: 'error',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token,
    },
    body: JSON.stringify({
      model: groq ? 'openai/gpt-oss-20b' : process.env.LLM_MODEL || 'gpt-4.1-mini',
      messages: [{ role: 'system', content: policy(useReplyTool) }, ...messages],
      ...(tools && { tools: useReplyTool ? [...tools, replyTool] : tools, parallel_tool_calls: false }),
      ...(useReplyTool ? { tool_choice: 'required' } : { response_format: { type: 'json_object' } }),
      ...(groq && { reasoning_effort: 'low', include_reasoning: false, max_completion_tokens: 1024, temperature: 0.25 }),
    }),
  });
  if (!response.ok) throw new Error('The language model service was unavailable.');
  const { choices } = await response.json();
  const result = choices?.[0]?.message;
  if (result?.role !== 'assistant') throw new Error('The language model response was missing.');
  if (useReplyTool && result.tool_calls?.some(call => call.function?.name === replyTool.function.name)) {
    if (result.tool_calls.length !== 1) throw new Error('Unexpected tool call alongside the final reply.');
    return { role: 'assistant', content: result.tool_calls[0].function.arguments };
  }
  return result;
}
