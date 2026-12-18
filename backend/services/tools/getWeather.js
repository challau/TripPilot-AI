import { resolveStop } from '../travel/destinationTime.js';
import { forecast } from '../travel/weatherService.js';

export async function getWeather({ destination, startDate, endDate }) {
  const stop = await resolveStop(destination);
  return forecast({ destination, startDate, endDate, ...stop });
}
