import assert from 'node:assert/strict';
import { test } from 'node:test';
import { travelSearch } from '../validators/travelSearch.js';
import { searchTravel, searchForTrip } from '../services/travel/search.js';

const date = offset => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const base = { destination: 'Goa', startDate: date(3), endDate: date(6), travellers: 2 };
const flight = { ...base, origin: 'Bengaluru', mode: 'flight' };
const hotel = { ...base, mode: 'hotel', rooms: 1 };
const segment = {
  origin: { iata_code: 'BLR' }, destination: { iata_code: 'GOI' },
  departing_at: date(3) + 'T09:00:00', arriving_at: date(3) + 'T10:10:00',
};
const offer = {
  owner: { name: 'Sample airline' }, total_amount: '7001.25', total_currency: 'INR',
  slices: [{ segments: [segment] }, { segments: [{ ...segment, origin: segment.destination, destination: segment.origin,
    departing_at: date(6) + 'T11:00:00', arriving_at: date(6) + 'T12:00:00' }] }],
  expires_at: date(1) + 'T12:00:00Z',
};
const reply = data => Response.json({ data });

test('travel form rejects invalid trips and unrelated provider parameters', () => {
  for (const invalid of [{ ...hotel, rooms: 3 }, { ...flight, travellers: 0 }, { ...hotel, endDate: date(2) },
    { ...flight, url: 'https://example.org' }, { mode: 'train', origin: 'A', destination: 'B' },
    { ...flight, origin: 'Goa' }, { ...hotel, mode: 'taxi' }]) {
    assert.equal(travelSearch.safeParse(invalid).success, false);
  }
});

test('Duffel flight and stay fixtures exercise requests, prices, account guard and failures', async t => {
  delete process.env.DUFFEL_ACCESS_TOKEN;
  const calls = [];
  let respond = () => reply({ live_mode: false, offers: [offer, { ...offer, expires_at: '2020-01-01T00:00:00Z' }] });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body).data, auth: options.headers.Authorization });
    return respond();
  });
  assert.equal((await searchTravel(hotel, true)).status,'unavailable');
  process.env.DUFFEL_ACCESS_TOKEN = 'duffel_test_fixture';
  t.after(() => { delete process.env.DUFFEL_ACCESS_TOKEN; });
  assert.equal((await searchTravel(flight, false)).status, 'unavailable');
  assert.equal(calls.length, 0);
  const result = await searchTravel(flight, true);
  assert.equal(result.live, false);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].amount, 7001.25);
  assert.equal(result.items[0].legs.length, 2);
  assert.equal(calls[0].body.slices[0].origin,'BLR');
  assert.equal(calls[0].body.slices[1].origin,'GOI');
  assert.equal(calls[0].body.passengers.length,2);
  assert.equal(calls[0].auth,'Bearer duffel_test_fixture');
  assert.match((await searchForTrip('flight',flight,true)).content,/Test offers only/);
  respond = () => reply({ results: [{ accommodation: { name: 'Sample hotel' },
    cheapest_rate_total_amount: '100.05', cheapest_rate_currency: 'USD' }] });
  const stay = await searchTravel(hotel,true);
  assert.deepEqual(stay.items,[{ name: 'Sample hotel', amount: 100.05, currency: 'USD' }]);
  assert.equal(calls.at(-1).body.guests.length,2);
  assert.equal(calls.at(-1).body.rooms,1);
  assert.equal(calls.at(-1).body.check_out_date,base.endDate);
  assert.equal(calls.at(-1).url,'https://api.duffel.com/stays/search');
  respond = () => reply({ results: [] });
  assert.deepEqual((await searchTravel(hotel,true)).items,[]);
  respond = () => new Response('private provider details', { status: 403 });
  const blocked = await searchTravel(hotel,true);
  assert.equal(blocked.status, 'unavailable');
  assert.match(blocked.reason, /Duffel Stays/);
  assert.doesNotMatch(blocked.reason, /private provider details/);
  for (const failure of [() => reply({ results: [{}] }), () => new Response('',{ status: 429 }), () => { throw Error('timeout'); }]) {
    respond = failure;
    const error = await searchTravel(hotel,true);
    assert.equal(error.status,'unavailable');
    assert.doesNotMatch(error.reason,/fixture/);
  }
});

test('rail timetable uses local date, excludes cancelled, wrong-mode and next-day services', async t => {
  process.env.TRANSITOUS_ENABLED = 'true';
  const ride = { mode: 'REGIONAL_RAIL', from: { name: 'Berlin Hbf' }, to: { name: 'Hamburg Hbf' }, routeShortName: 'RE',
    startTime: date(3) + 'T09:00:00Z', endTime: date(3) + 'T11:00:00Z' };
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.includes('open-meteo')) {
      const name = new URL(url).searchParams.get('name');
      return Response.json({ results: [{ id: 1, name, country: 'Germany', latitude: 52, longitude: 13, timezone: 'Europe/Berlin' }] });
    }
    assert.equal(new URL(url).searchParams.get('transitModes'),'RAIL');
    return Response.json({ itineraries: [ride, { ...ride, cancelled: true }, { ...ride, mode: 'BUS' },
      { ...ride, startTime: date(4) + 'T09:00:00Z' }].map(leg => ({ legs: [leg] })) });
  });
  const result = await searchTravel({ origin:'Berlin',destination:'Hamburg',mode:'train',startDate:date(3),time:'08:00' });
  assert.equal(result.items.length,1);
  assert.match(result.items[0].legs[0].depart, /T1[01]:00$/);
  assert.equal(result.items[0].amount, undefined);
});
