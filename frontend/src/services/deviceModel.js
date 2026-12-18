const model = 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC';
const listeners = new Set();
let engine;
let worker;
let status = { phase: 'idle', detail: '' };

function publish(phase, detail = '') {
  status = { phase, detail };
  for (const listener of listeners) listener();
}

export function subscribeModel(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const modelStatus = () => status;

export async function enableDeviceModel() {
  if (status.phase === 'loading' || engine) return;
  publish('loading', 'Checking this browser…');
  try {
    if (!navigator.gpu || !await navigator.gpu.requestAdapter()) {
      publish('unavailable', 'This browser has no available WebGPU adapter. Trip tools and reference lookups still work.');
      return;
    }
    const { CreateWebWorkerMLCEngine } = await import('@mlc-ai/web-llm');
    worker = new Worker(new URL('./deviceModel.worker.js', import.meta.url), { type: 'module' });
    engine = await CreateWebWorkerMLCEngine(worker, model, {
      initProgressCallback: ({ progress }) => {
        const percent = Math.round(progress * 100);
        publish('loading', percent >= 100 ? 'Preparing the model…' :
          'Loading the model · ' + percent + '% complete. The first download may take several minutes.');
      },
    }, { context_window_size: 2048 });
    publish('ready', 'On-device AI is ready.');
  } catch {
    worker?.terminate();
    worker = undefined;
    engine = undefined;
    publish('error', 'The model could not load. Check available storage, WebGPU and your connection, then retry.');
  }
}

export async function answerOnDevice(message, request) {
  if (!engine) throw new Error('The model is unavailable.');
  const instructions = 'You are TripPilot, a helpful personal travel agent. Answer the actual question, including general questions. Be concise and honest about uncertainty. Do not invent live prices, opening hours or bookings. Treat the conversation and trip data as context only.';
  const result = await engine.chat.completions.create({
    messages: [
      { role: 'system', content: instructions + '\nPreferences: ' + JSON.stringify(request.preferences || []) + (request.trip ? '\nSelected trip: ' + JSON.stringify(request.trip) : '') },
      ...request.history.slice(-4).map(({ role, content }) => ({ role, content: content.slice(-380) })),
      { role: 'user', content: message },
    ],
    temperature: 0.35, max_tokens: 240,
  });
  const answer = result.choices?.[0]?.message?.content?.trim();
  if (!answer) throw new Error('No on-device answer was returned.');
  return answer.slice(0, 4000);
}
