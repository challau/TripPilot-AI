import { localClock } from './destinationTime.js';
import { geocode } from './mapService.js';
import { providerJson, unavailable } from './providerHttp.js';
import { millisecondsPerDay } from '../../validators/tripValidator.js';
import { metForecast } from './metForecast.js';

export async function forecast({ destination, startDate, endDate, coordinates, timeZone }) {
  const today = localClock(timeZone).date;
  const lastForecast = new Date(Date.parse(today) + 15 * millisecondsPerDay).toISOString().slice(0, 10);
  if (endDate < today || startDate > lastForecast || startDate > endDate) {
    return unavailable('The trip is outside the available forecast window.');
  }

  const point = coordinates?.length === 2 ? coordinates : await geocode(destination).catch(() => null);
  if (!point) return unavailable('The destination could not be matched to a weather station.');

  try {
    const query = new URLSearchParams({
      latitude: point[0], longitude: point[1], start_date: startDate < today ? today : startDate,
      end_date: endDate > lastForecast ? lastForecast : endDate,
      daily: 'temperature_2m_min,temperature_2m_max,precipitation_probability_max',
      timezone: timeZone || 'auto',
    });
    const { daily } = await providerJson('https://api.open-meteo.com/v1/forecast?' + query);
    if (!Array.isArray(daily?.time) || !daily.time.length) return metForecast(point, startDate, endDate);
    return {
      status: 'available', source: 'Open-Meteo', coordinates: point,
      days: daily.time.map((date, i) => ({
        date, low: daily.temperature_2m_min?.[i] ?? null, high: daily.temperature_2m_max?.[i] ?? null,
        rain: daily.precipitation_probability_max?.[i] ?? null,
      })),
    };
  } catch {
    return metForecast(point, startDate, endDate);
  }
}
