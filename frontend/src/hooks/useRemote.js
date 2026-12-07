import { useEffect, useState } from 'react';

const initial = { data: null, error: '', loading: true };

export function useRemote(key, load) {
  const [result, setResult] = useState({ ...initial, key: null });

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ data, error: '', loading: false, key });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ data: null, error: error.message, loading: false, key });
      });
    return () => controller.abort();
  }, [key, load]);

  return result.key === key ? result : initial;
}
