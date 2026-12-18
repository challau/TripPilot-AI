import { providerJson } from './providerHttp.js';

// Route endpoints only. Never use a terminal as evidence of a service or seat.
const terminals = {
  bengaluru: ['KSR Bengaluru City Junction', 'Kempegowda Bus Station'],
  bangalore: ['KSR Bengaluru City Junction', 'Kempegowda Bus Station'],
  goa: ['Madgaon Junction', 'Panaji KTC Bus Stand'],
  mysuru: ['Mysuru Junction', 'Mysuru Suburban Bus Stand'],
  chennai: ['Chennai Central', 'Chennai Mofussil Bus Terminus'],
  hyderabad: ['Secunderabad Junction', 'Mahatma Gandhi Bus Station'],
  mumbai: ['Mumbai Central', 'Mumbai Central Bus Depot'],
  delhi: ['New Delhi Railway Station', 'Kashmere Gate ISBT'],
  kochi: ['Ernakulam Junction', 'Ernakulam KSRTC Bus Station'],
};

function terminal(place, mode) {
  return Object.hasOwn(terminals,place.toLowerCase()) ? terminals[place.toLowerCase()][mode === 'bus' ? 1 : 0] : place;
}

export async function indiaTransit(mode, from, to, start, date, local) {
  const origin = terminal(from.name, mode), destination = terminal(to.name, mode);
  const result = await providerJson('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST', redirect: 'error',
    headers: {
      'Content-Type': 'application/json', 'X-Goog-Api-Key': process.env.GOOGLE_ROUTES_KEY,
      'X-Goog-FieldMask': 'routes.legs.steps.transitDetails',
    },
    body: JSON.stringify({
      origin: { address: origin + ', India' }, destination: { address: destination + ', India' },
      travelMode: 'TRANSIT', departureTime: start, computeAlternativeRoutes: true,
      transitPreferences: { allowedTravelModes: [mode === 'train' ? 'RAIL' : 'BUS'] },
    }),
  }, 7000);
  const items = [];
  for (const route of result.routes ?? []) {
    const rides = route.legs.flatMap(leg => leg.steps ?? []).map(step => step.transitDetails).filter(Boolean);
    const matching = rides.some(r => mode === 'bus' ? /BUS/.test(r.transitLine.vehicle?.type) :
      /RAIL|TRAIN/.test(r.transitLine.vehicle?.type));
    if (!matching || !rides.every(r => r.stopDetails?.arrivalTime && r.stopDetails?.departureTime)) continue;
    const legs = rides.map(({ stopDetails: stops, transitLine: line }) => ({
      from: stops.departureStop.name, to: stops.arrivalStop.name, line: line.nameShort || line.name || line.vehicle.type,
      depart: local(stops.departureTime, 'Asia/Kolkata'), arrive: local(stops.arrivalTime, 'Asia/Kolkata'),
    }));
    if (legs[0].depart.slice(0,10) === date && Date.parse(rides[0].stopDetails.departureTime) >= Date.parse(start)) {
      const agencies = rides.flatMap(r => r.transitLine.agencies ?? []);
      const names = [...new Set(agencies.map(a => a.name).filter(Boolean))];
      const agencyUrls = [...new Set(agencies.map(a => a.uri).filter(url => url?.startsWith('https://')))];
      items.push({ name: names.join(' + ') || legs[0].line, legs, agencyUrls });
    }
  }
  return { status: 'available', source: 'Google Maps', area: origin + ' → ' + destination, items: items.slice(0,5) };
}
