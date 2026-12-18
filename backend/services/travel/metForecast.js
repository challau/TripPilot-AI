import { unavailable } from './providerHttp.js';

const forecasts = new Map();
const requests = new Map();
const license = 'https://creativecommons.org/licenses/by/4.0/';

async function fetchSeries(key, last) {
  const headers = { 'User-Agent': 'TripPilotAI/1.0 https://github.com/challau/TripPilot-AI' };
  if (last?.modified) headers['If-Modified-Since'] = last.modified;
  const response = await fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?' + key, {
    headers, signal: AbortSignal.timeout(4500),
  });
  if (!response.ok && response.status !== 304) throw new Error('Weather lookup unavailable.');
  const series = response.status === 304 ? last?.series : (await response.json()).properties?.timeseries;
  if (!Array.isArray(series) || !series.length) throw new Error('No forecast data.');
  const expires = Date.parse(response.headers.get('expires')) || Date.now() + 30 * 60_000;
  const modified = response.headers.get('last-modified') || last?.modified;
  if (forecasts.size >= 100) forecasts.delete(forecasts.keys().next().value);
  forecasts.set(key, { series, expires, modified });
  return series;
}

function loadSeries(point) {
  const key = new URLSearchParams({ lat: point[0].toFixed(4), lon: point[1].toFixed(4) }).toString();
  const previous = forecasts.get(key);
  if (previous?.expires > Date.now()) return previous.series;
  if (!requests.has(key)) requests.set(key, fetchSeries(key, previous).finally(() => requests.delete(key)));
  return requests.get(key);
}

// The compact feed contains individual readings, not a daily low/high forecast.
export function summarizeReadings(series, startDate, endDate) {
  const days = new Map();
  for (const item of series) {
    const date = item.time?.slice(0, 10);
    const value = item.data?.instant?.details?.air_temperature;
    if (!date || date < startDate || date > endDate || !Number.isFinite(value)) continue;
    const day = days.get(date) ?? { date, low: value, high: value, rain: null };
    day.low = Math.min(day.low, value);
    day.high = Math.max(day.high, value);
    days.set(date, day);
  }
  return [...days.values()];
}

export async function metForecast(point, startDate, endDate) {
  try {
    const days = summarizeReadings(await loadSeries(point), startDate, endDate);
    if (days.length) return {
      status: 'available', coordinates: point, days,
      source: 'MET Norway · sampled temperature range by UTC day', license,
    };
    return unavailable('No forecast covers these dates yet.');
  } catch {
    return unavailable('Forecasts are temporarily unavailable. Try again later.');
  }
}
