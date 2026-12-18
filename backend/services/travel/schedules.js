import { providerJson, unavailable } from './providerHttp.js';
import { searchLocations } from './locationSearch.js';
import { catalog } from './catalog.js';

import { indiaTransit } from './indiaTransit.js';
import { guideZones } from './destinationTime.js';

function local(instant, timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(instant));
  const { year, month, day, hour, minute } = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return year + '-' + month + '-' + day + 'T' + hour + ':' + minute;
}

function departure(date, time, zone) {
  const wall = date + 'T' + time;
  const target = Date.parse(wall + 'Z');
  let instant = target;
  for (let i = 0; i < 3; i++) instant += target - Date.parse(local(instant, zone) + 'Z');
  if (local(instant, zone) !== wall) return null;
  return new Date(Math.max(instant, Date.now())).toISOString().slice(0, 16) + ':00Z';
}

async function locations(value) {
  const [name, country] = value.toLowerCase().split(',').map(part => part.trim());
  const guide = catalog.find(g => g.name.toLowerCase() === name && (!country || g.country.toLowerCase() === country));
  if (guide && guideZones.has(guide.country)) {
    return [{ name: guide.name, country: guide.country, latitude: guide.coordinates[0], longitude: guide.coordinates[1],
      timezone: guideZones.get(guide.country) }];
  }
  let result = await searchLocations(name);
  if (result.status === 'unavailable') result = await searchLocations(name);
  if (result.status === 'unavailable') throw new Error('Location provider unavailable.');
  const { items } = result;
  const exact = items.filter(p => p.name.toLowerCase() === name && (!country || p.country.toLowerCase() === country));
  if (guide) {
    return exact.filter(p => p.country === guide.country && p.timezone);
  }
  return exact;
}

function journey(row, mode, date, zone) {
  const rides = row.legs.filter(l => l.mode !== 'WALK');
  if (rides.some(l => l.cancelled) || !rides.some(l => mode === 'train' ? /RAIL$/.test(l.mode) : l.mode === 'BUS')) return;
  if (local(rides[0].startTime, zone).slice(0, 10) !== date) return;
  const legs = rides.map(l => ({
    from: l.from.name, to: l.to.name, line: [l.mode.toLowerCase().replaceAll('_', ' '), l.routeShortName || l.displayName].filter(Boolean).join(' '),
    depart: local(l.startTime, l.from.tz || zone), arrive: local(l.endTime, l.to.tz || zone),
    realTime: l.realTime === true,
  }));
  const operators = [...new Set(rides.map(l => l.agencyName).filter(Boolean))];
  return { name: operators.join(' + ') || legs[0].line || 'Public transport', legs };
}

export async function schedules({ mode, origin, destination, startDate, time }, signedIn = false) {
  const transitous = process.env.TRANSITOUS_ENABLED === 'true' ||
    (process.env.NODE_ENV !== 'production' && process.env.TRANSITOUS_ENABLED !== 'false');
  const routes = signedIn && process.env.GOOGLE_ROUTES_KEY?.trim();
  if (!transitous && !routes) return unavailable('Schedule search is disabled on this server.');
  const [origins, destinations] = await Promise.all([locations(origin), locations(destination)]);
  const from = origins[0];
  const to = destinations.find(p => p.country === from?.country) ?? destinations[0];
  if (!from?.timezone || !to) return unavailable('Could not locate both cities. Try city names such as Berlin and Hamburg.');
  const start = departure(startDate, time, from.timezone);
  if (!start || local(start, from.timezone).slice(0,10) !== startDate) return unavailable('Choose a valid date and local departure time.');
  if (routes && from.country === 'India' && to.country === 'India') {
    try {
      const result = await indiaTransit(mode, from, to, start, startDate, local);
      if (result.items.length || !transitous) return result;
    } catch {
      if (!transitous) return unavailable('India schedule lookup is unavailable. Check with the operator.');
    }
  }
  if (!transitous) return unavailable('No timetable provider is enabled for this route.');
  const params = new URLSearchParams({
    fromPlace: [from.latitude, from.longitude].join(','), toPlace: [to.latitude, to.longitude].join(','),
    time: start, transitModes: mode === 'bus' ? 'BUS' : 'RAIL', numItineraries: '4',
    maxPreTransitTime: '3600', maxPostTransitTime: '3600',
  });
  const data = await providerJson('https://api.transitous.org/api/v1/plan?' + params, {
    headers: { 'User-Agent': 'TripPilotAI/1.0 (https://github.com/challau/TripPilot-AI)' },
  }, 10000);
  const items = data.itineraries.map(row => journey(row, mode, startDate, from.timezone)).filter(Boolean)
    .sort((a,b) => a.legs[0].depart.localeCompare(b.legs[0].depart)).slice(0, 5);
  const area = [from, to].map(p => [p.name, p.country].filter(Boolean).join(', ')).join(' → ');
  return { status: 'available', source: 'Transitous', area, items };
}
