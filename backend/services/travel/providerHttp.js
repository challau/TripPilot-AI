export async function providerJson(url, options = {}, timeout = 4200) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });
  if (!response.ok) {
    const error = new Error('Provider responded with HTTP ' + response.status + '.');
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export const unavailable = (reason) => ({ status: 'unavailable', reason });
