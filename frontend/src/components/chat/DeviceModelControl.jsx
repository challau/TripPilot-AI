import { useSyncExternalStore } from 'react';
import { enableDeviceModel, modelStatus, subscribeModel } from '../../services/deviceModel.js';

export default function DeviceModelControl() {
  const { phase, detail } = useSyncExternalStore(subscribeModel, modelStatus);
  if (phase === 'ready') return <p className="model-ready" role="status">{detail}</p>;
  return <div className="model-control">
    <div><strong>Free on-device AI</strong>
      <p>{phase === 'idle' ? 'Download about 300 MB for open-ended answers in a WebGPU browser. Questions go to TripPilot for routing.' : detail}</p>
    </div>
    {phase !== 'unavailable' && <button type="button" className="button secondary small" disabled={phase === 'loading'} onClick={enableDeviceModel}>
      {phase === 'loading' ? 'Loading model…' : phase === 'error' ? 'Retry download' : 'Enable on-device AI'}
    </button>}
  </div>;
}
