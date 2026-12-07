import { geocode } from './mapService.js';
import { providerJson, unavailable } from './providerHttp.js';
import { millisecondsPerDay } from '../../validators/tripValidator.js';

export async function forecast({ destination, startDate, endDate, coordinates }) {
  const today = new Date().toISOString().slice(0, 10);
  const lastForecast = new Date(Date.parse(today) + 15 * millisecondsPerDay).toISOString().slice(0, 10);
  if (startDate < today || startDate > lastForecast) {
    return unavailable('The trip is outside the available forecast window.');
  }

  try {
    const point = coordinates?.length === 2 ? coordinates : await geocode(destination);
    if (!point) return unavailable('The destination could not be matched to a weather station.');

    const query = new URLSearchParams({
      latitude: point[0], longitude: point[1], start_date: startDate,
      end_date: endDate > lastForecast ? lastForecast : endDate,
      daily: 'temperature_2m_min,temperature_2m_max,precipitation_probability_max',
      timezone: 'auto',
    });
    const { daily } = await providerJson('https://api.open-meteo.com/v1/forecast?' + query);
    if (!Array.isArray(daily?.time)) return unavailable('A forecast could not be retrieved.');
    return {
      status: 'available', source: 'Open-Meteo', coordinates: point,
      days: daily.time.map((date, i) => ({
        date, low: daily.temperature_2m_min?.[i] ?? null, high: daily.temperature_2m_max?.[i] ?? null,
        rain: daily.precipitation_probability_max?.[i] ?? null,
      })),
    };
  } catch {
    return unavailable('The weather provider did not respond. Check again closer to travel.');
  }
}
