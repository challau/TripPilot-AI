import { getGuide } from './searchDestinations.js';
import { forecast } from '../travel/weatherService.js';

export async function getWeather({ destination, startDate, endDate }) {
  const guide = await getGuide(destination);
  return forecast({ destination, startDate, endDate, coordinates: guide?.coordinates });
}
