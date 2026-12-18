// Explicit opt-in only. Two provider searches, no bookings or payment endpoints.
import { fileURLToPath } from 'node:url';
import { searchTravel } from '../services/travel/search.js';
import { travelSearch } from '../validators/travelSearch.js';
import { duffelConfigured } from '../services/travel/duffel.js';

try { process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url))); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (!duffelConfigured()) {
  console.log('Skipped both searches. DUFFEL_ACCESS_TOKEN is missing from the backend environment.');
  process.exitCode = 2;
} else {
  const date = days => new Date(Date.now() + days * 86400000).toISOString().slice(0,10);
  const trip = { destination: 'London', startDate: date(38), endDate: date(41), travellers: 1 };
  for (const query of [{ ...trip, mode: 'flight', origin: 'JFK' }, { ...trip, mode: 'hotel', rooms: 1 }]) {
    const response = await searchTravel(travelSearch.parse(query), true);
    console.log(query.mode, response.status, response.source ?? response.reason, response.items?.length ?? 0, 'offers');
    if (!response.items?.length) process.exitCode = 1;
  }
}
