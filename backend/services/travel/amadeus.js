import { providerJson } from './providerHttp.js';

let cached;
let pending;
export const isAmadeusConfigured = () => Boolean(process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET);

const base = () => process.env.AMADEUS_ENV === 'production' ? 'https://api.amadeus.com' : 'https://test.api.amadeus.com';
export const amadeusSource = () => process.env.AMADEUS_ENV === 'production' ? 'Amadeus' : 'Amadeus test environment';

async function accessToken() {
  if (cached?.expires > Date.now()) return cached.value;
  if (!pending) {
    pending = (async () => {
      const result = await providerJson(base() + '/v1/security/oauth2/token', {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: 'client_credentials', client_id: process.env.AMADEUS_CLIENT_ID,
          client_secret: process.env.AMADEUS_CLIENT_SECRET,
        }),
      });
      if (typeof result.access_token !== 'string') throw new Error('Provider token was missing.');
      cached = { value: result.access_token, expires: Date.now() + Math.max(0, result.expires_in - 45) * 1000 };
      return cached.value;
    })().finally(() => { pending = undefined; });
  }
  return pending;
}

export async function amadeusGet(path, query) {
  const token = await accessToken();
  return providerJson(base() + path + '?' + new URLSearchParams(query), {
    headers: { Authorization: 'Bearer ' + token },
  });
}
