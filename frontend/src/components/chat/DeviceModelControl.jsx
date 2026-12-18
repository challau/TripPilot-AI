import { useSyncExternalStore } from 'react';
import { enableDeviceModel, modelStatus, subscribeModel } from '../../services/deviceModel.js';
import { useRemote } from '../../hooks/useRemote.js';
import { chatService } from '../../services/chatService.js';
import { ChevronDown } from 'lucide-react';

function BrowserModel({ optional = false }) {
  const { phase, detail } = useSyncExternalStore(subscribeModel, modelStatus);
  if (phase === 'ready') return <p className="model-ready" role="status">{detail}</p>;
  return <div className="model-control">
    <div><strong>{optional ? 'Optional browser model' : 'Free on-device AI'}</strong>
      <p>{phase === 'idle' ? 'To run a model in your browser, download about 300 MB. Requires WebGPU. Questions still go to TripPilot for routing.' : detail}</p>
    </div>
    {phase !== 'unavailable' && <button type="button" className="button secondary small" disabled={phase === 'loading'} onClick={enableDeviceModel}>
      {phase === 'loading' ? 'Loading model…' : phase === 'error' ? 'Retry download' : 'Enable on-device AI'}
    </button>}
  </div>;
}

export default function DeviceModelControl({ chat, guest, compact = false }) {
  const { phase } = useSyncExternalStore(subscribeModel, modelStatus);
  const { data } = useRemote('ai', chatService.capabilities);
  const device = phase === 'ready';
  const local = data?.local;
  const cloud = !guest && (data?.groq || chat.useGroq);
  const label = chat.useGroq ? 'Groq · GPT-OSS 20B' : device ? 'On-device AI is ready'
    : phase === 'loading' ? 'Loading on-device AI…' : local ? 'Qwen3 · Local AI'
      : cloud ? 'AI options · Groq available' : 'Enable free on-device AI';
  if (!compact && !local && !cloud) return <BrowserModel />;
  return <details className={compact ? 'pilot-model' : 'chat-model'}>
    <summary>{label}<ChevronDown size={16} aria-hidden="true" /></summary>
    {local && !device && !chat.useGroq && <p className="model-ready">General answers run on the TripPilot server using Ollama. No browser download is needed.</p>}
    {cloud && <div className="model-control">
      <label><input type="checkbox" checked={chat.useGroq} disabled={chat.busy} onChange={e => chat.setUseGroq(e.target.checked)} /> Use Groq for this chat
        <span>Shares your question, recent messages, saved preferences, relevant trip details and tool results with Groq. Account limits apply.</span></label>
    </div>}
    {!chat.useGroq && <BrowserModel optional={local || cloud} />}
  </details>;
}
