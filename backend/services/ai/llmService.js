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
  const response = await fetch(base.replace(/\/$/, '') + '/chat/completions', {
    method: 'POST',
    redirect: 'error',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + token,
    },
    body: JSON.stringify({
      model: groq ? 'llama-3.3-70b-versatile' : process.env.LLM_MODEL || 'gpt-4.1-mini',
      messages,
      ...(tools && { tools, parallel_tool_calls: false }),
      ...(!groq || !tools ? { response_format: { type: 'json_object' } } : {}),
      ...(groq && { max_completion_tokens: 640, temperature: 0.25 }),
    }),
  });
  if (!response.ok) throw new Error('The language model service was unavailable.');
  const { choices } = await response.json();
  const result = choices?.[0]?.message;
  if (result?.role !== 'assistant') throw new Error('The language model response was missing.');
  return result;
}
