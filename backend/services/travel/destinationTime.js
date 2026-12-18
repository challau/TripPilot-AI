import { catalog } from './catalog.js';
import { searchLocations } from './locationSearch.js';

// Covers the cities in the curated catalogue. Other cities use their geocoded IANA zone.
export const guideZones = new Map(Object.entries({
  India: 'Asia/Kolkata', Japan: 'Asia/Tokyo', 'United Kingdom': 'Europe/London', Italy: 'Europe/Rome',
  France: 'Europe/Paris', Thailand: 'Asia/Bangkok', Singapore: 'Asia/Singapore', Switzerland: 'Europe/Zurich',
  'United Arab Emirates': 'Asia/Dubai', Maldives: 'Indian/Maldives', Portugal: 'Europe/Lisbon', Greece: 'Europe/Athens',
  Indonesia: 'Asia/Makassar', 'United States': 'America/New_York', Spain: 'Europe/Madrid',
  Türkiye: 'Europe/Istanbul', Australia: 'Australia/Sydney',
}));

export async function resolveStop(destination) {
  const [name, country] = destination.split(',').map(value => value.trim().toLowerCase());
  const matches = place => place.name.toLowerCase() === name && (!country || place.country.toLowerCase() === country);
  const guide = catalog.find(matches);
  if (guide) return { coordinates: guide.coordinates, timeZone: guideZones.get(guide.country) };
  if (name.length < 2) return {};
  const { items } = await searchLocations(name);
  const choices = items.filter(p => p.timezone && matches(p));
  const place = choices[0];
  if (!place || choices.some(p => p.timezone !== place.timezone)) return {};
  try {
    new Intl.DateTimeFormat('en', { timeZone: place.timezone });
    return { coordinates: [place.latitude, place.longitude], timeZone: place.timezone };
  } catch { return {}; }
}

export function localClock(timeZone, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: timeZone || 'UTC', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const { year, month, day, hour } = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return { date: year + '-' + month + '-' + day, hour: Number(hour), timeZone: timeZone || null };
}

export function remaining(date, activity, clock) {
  if (activity.done || date < clock.date) return false;
  return date > clock.date || clock.hour < ({ Morning: 12, Afternoon: 18, Evening: 24 })[activity.slot];
}
