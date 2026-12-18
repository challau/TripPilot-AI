import { metres } from '../travel/nearby.js';

const minute = stop => stop.day * 1440 + (stop.hour ?? 0) * 60 + (stop.minute ?? 0);

// Compare weekday hours in the venue's own wall clock, including overnight periods.
export function fitsVisit(place, date, hour) {
  if (place?.status?.startsWith('CLOSED')) return false;
  if (!Array.isArray(place?.periods)) return true;
  const visit = new Date(date).getUTCDay() * 1440 + hour * 60;
  const week = 7 * 1440;
  return place.periods.some(({open, close}) => {
    if (!open) return false;
    if (!close) return open.day === 0 && minute(open) === 0;
    const elapsed = (visit - minute(open) + week) % week;
    const duration = (minute(close) - minute(open) + week) % week;
    return elapsed + 60 <= duration;
  });
}

export function chooseSight(sights, places, center) {
  const used = new Set();
  const details = new Map(places.map(p => [p.name.toLowerCase(), p]));
  const point = center && { lat: center[0], lon: center[1] };
  return (date, hour, wet) => {
    const ranked = sights.flatMap((name, rank) => {
      const data = details.get(name.toLowerCase());
      if (!fitsVisit(data,date,hour)) return [];
      const location = data?.location;
      const distance = point && Number.isFinite(location?.latitude) && Number.isFinite(location?.longitude)
        ? metres(point, { lat: location.latitude, lon: location.longitude }) : 0;
      const exposed = wet && !/museum|gallery|palace|church|temple|mall|indoor|covered/i.test(name);
      return [{ name, score: rank + Math.min(distance / 5000, 6) + (used.has(name) ? 40 : 0) + (exposed ? 100 : 0) }];
    }).sort((a,b) => a.score - b.score);
    const chosen = ranked[0]?.name ?? 'Check local visitor information';
    used.add(chosen);
    return chosen;
  };
}
