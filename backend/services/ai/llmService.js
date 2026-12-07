export function llmConfigured() {
  return Boolean(process.env.LLM_API_KEY || process.env.OPENAI_API_KEY);
}

export async function complete(messages, tools, signal) {
  const base = process.env.LLM_BASE_URL || 'https://api.openai.com/v1';
  const response = await fetch(base.replace(/\/$/, '') + '/chat/completions', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + (process.env.LLM_API_KEY || process.env.OPENAI_API_KEY),
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL || 'gpt-4.1-mini',
      response_format: { type: 'json_object' },
      messages, tools,
      parallel_tool_calls: false,
    }),
  });
  if (!response.ok) throw new Error('The language model service was unavailable.');
  const { choices } = await response.json();
  const result = choices?.[0]?.message;
  if (!result) throw new Error('The language model response was missing.');
  return result;
}
