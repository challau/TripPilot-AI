import { providerJson } from './providerHttp.js';

export function duffelConfigured() {
  const token = process.env.DUFFEL_ACCESS_TOKEN?.trim();
  return Boolean(token) && (process.env.NODE_ENV !== 'production' || token.startsWith('duffel_live_'));
}

export async function duffelSearch(path, data) {
  const token = process.env.DUFFEL_ACCESS_TOKEN.trim();
  if (!duffelConfigured()) throw new Error('Provider mode unavailable.');
  const response = await providerJson('https://api.duffel.com/' + path, {
    method: 'POST', redirect: 'error',
    headers: {
      Authorization: 'Bearer ' + token, 'Duffel-Version': 'v2',
      Accept: 'application/json', 'Content-Type': 'application/json',
    },
    body: JSON.stringify({ data }),
  }, 16000);
  if (!response?.data) throw new Error('Missing provider data.');
  const live = token.startsWith('duffel_live_') && response.data.live_mode !== false;
  return { data: response.data, source: live ? 'Duffel' : 'Duffel test environment', live };
}

export function price(amount, currency) {
  if (typeof amount !== 'string' || typeof currency !== 'string' || !/^\d+(?:\.\d+)?$/.test(amount) || !Number.isFinite(Number(amount)) ||
      Number(amount) <= 0 || !/^[A-Z]{3}$/.test(currency)) throw new Error('Invalid offer price.');
  return { amount: Number(amount), currency };
}

export function offers(rows, normalize, source, live) {
  if (!Array.isArray(rows)) throw new Error('Missing results.');
  const items = [];
  for (const row of rows) {
    try {
      const result = normalize(row);
      if (result) items.push(result);
    } catch { /* Skip incomplete offers. */ }
  }
  if (rows.length && !items.length) throw new Error('No valid offers.');
  items.sort((a,b) => a.currency.localeCompare(b.currency) || a.amount - b.amount);
  return { status: 'available', source, live, items: items.slice(0, 8) };
}
