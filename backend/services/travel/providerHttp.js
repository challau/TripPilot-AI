export async function providerJson(url, options = {}, timeout = 4200) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error('Provider responded with HTTP ' + response.status + '.');
  return response.json();
}

export const unavailable = (reason) => ({ status: 'unavailable', reason });
