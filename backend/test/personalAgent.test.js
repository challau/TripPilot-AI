import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runAgent } from '../services/ai/agent.js';
import { localClock, remaining, resolveStop } from '../services/travel/destinationTime.js';
import { nearbyVenues } from '../services/travel/nearby.js';
import { searchTravel } from '../services/travel/search.js';
import { duffelConfigured } from '../services/travel/duffel.js';
import { createItinerary } from '../services/tools/createItinerary.js';
import { fitsVisit, chooseSight } from '../services/tools/sightPlanner.js';
import { parseEnvironment } from '../config/env.js';

const ask = (message, options) => runAgent({ message, history: [], usePrivateProviders: false, ...options });
const trip = { origin:'Bengaluru',destination:'Goa',currency:'INR',startDate:'2020-01-01',endDate:'2020-01-03',
  budget: 500, travelStyle:'Family', interests:['Culture'], travellers:3, notes:'Vegetarian, step-free access' };

test('chat collects a route, travellers, budget and dates one field at a time', async () => {
  const history = [];
  for (const message of ['Plan a trip', 'Goa', 'Bengaluru', 'three', 'INR 25000', '2028-04-10', '2028-04-12']) {
    const result = await ask(message,{ history });
    assert.equal(result.proposal?.type, 'tripDraft', message);
    history.push({ role: 'user',content: message },{ role:'assistant', ...result });
  }
  assert.deepEqual(history.at(-1).proposal.fields, { destination:'Goa', origin:'Bengaluru', travellers:'3', budget:'25000',
    currency:'INR',startDate:'2028-04-10',endDate:'2028-04-12' });
});

test('suggest expenses with explicit review, reject ambiguous amounts and wrong currencies', async () => {
  const { proposal } = await ask('I spent ₹500.25 on lunch on 2026-12-17',{ trip });
  assert.equal(proposal.entry.amountMinor,50025);
  assert.equal(proposal.entry.category,'food');
  assert.equal(proposal.entry.date,'2026-12-17');
  for (const text of ['I spent $42 on lunch','I spent ₹10.009 on lunch','I spent 20 and 30 on food','I spent -20 on lunch']) {
    assert.equal((await ask(text,{ trip })).proposal,undefined);
  }
});

test('destination clock crosses midnight and skips completed and elapsed slots', async () => {
  const zone = (await resolveStop('Goa')).timeZone;
  const clock = localClock(zone, new Date('2027-01-31T19:40:00Z'));
  assert.equal(clock.date, '2027-02-01');
  assert.equal(remaining(clock.date,{ slot:'Morning',done:true },clock),false);
  assert.equal(remaining(clock.date,{ slot:'Morning' },{...clock,hour:15}),false);
  assert.equal(remaining('2027-01-31',{slot:'Evening'},clock),false);
  assert.equal(remaining('2027-02-01',{slot:'Afternoon'},clock),true);
});

test('rain proposal protects finished activities and does not write a change', async () => {
  const itinerary = { timeZone:'Asia/Kolkata', days:[{ date:'2099-01-01', activities:[
    {slot:'Morning',title:'First stop',done:true},{slot:'Afternoon',title:'Walk'}]}] };
  const result = await ask('Replan for rain',{ trip, itinerary });
  assert.equal(result.proposal.slot,'afternoon');
  assert.equal(itinerary.days[0].activities[1].title,'Walk');
  assert.equal((await ask('Replan day 1 morning for rain',{ trip, itinerary })).proposal,undefined);
});

test('plans use budget, dietary and access needs', async () => {
  const plan = await createItinerary(trip,{usePrivateProviders:false});
  assert.match(plan.days[0].activities[1].detail,/step-free/);
  assert.match(plan.days[1].activities[2].detail,/vegetarian/);
  assert.match(plan.days[1].activities[1].title,/free sights/);
});

test('planner checks regular opening hours, overnight visits, distance and rain', () => {
  const date = '2027-02-01';
  const late = { periods:[{ open:{day:0,hour:23}, close:{day:1,hour:3} }] };
  assert.equal(fitsVisit(late,date,1),true);
  assert.equal(fitsVisit(late,date,3),false);
  const choose = chooseSight(['Park','Market','Gallery','Palace'],[
    { name:'Park',location:{latitude:13,longitude:77} },
    { name:'Market',location:{latitude:12,longitude:77} },
    { name:'Gallery',status:'CLOSED_TEMPORARILY' },
  ],[12,77]);
  assert.equal(choose(date,10,false),'Market');
  assert.equal(choose(date,14,true),'Palace');
});

test('nearby search rounds coordinates and filters unrelated and distant places', async t => {
  t.mock.method(globalThis,'fetch', async url => {
    const parsed = new URL(url);
    assert.equal(parsed.hostname,'photon.komoot.io');
    assert.equal(parsed.searchParams.get('lat'),'12.972');
    const venue = (name,lat,osm_value) => ({properties:{name,osm_key:'amenity',osm_value},geometry:{coordinates:[77.595,lat]}});
    return Response.json({features:[venue('A',12.973,'restaurant'),venue('B',12.98,'bank'),venue('C',13.8,'cafe')]});
  });
  const data = await nearbyVenues({ lat:12.97162,lon:77.5946,kind:'food' });
  assert.deepEqual(data.items.map(x=>x.name),['A']);
});

test('Indian Google transit requires a signed-in session and labels real modes and times', async t => {
  process.env.TRANSITOUS_ENABLED='false';
  process.env.GOOGLE_ROUTES_KEY='fixture';
  const startDate = new Date(Date.now()+3*86400000).toISOString().slice(0,10);
  const query = { origin:'Bengaluru',destination:'Goa', time:'08:00',startDate };
  const mock = t.mock.method(globalThis,'fetch',async (url, options) => {
    const data=JSON.parse(options.body);
    assert.equal(new URL(url).hostname,'routes.googleapis.com');
    const rail = data.transitPreferences.allowedTravelModes[0] === 'RAIL';
    assert.match(data.destination.address,rail ? /Madgaon/ : /Panaji/);
    return Response.json({routes:[{legs:[{steps:[{transitDetails:{
      transitLine:{name:'Example line',vehicle:{type:rail?'HEAVY_RAIL':'BUS'}},
      stopDetails:{departureStop:{name:'A'},arrivalStop:{name:'B'},departureTime:startDate+'T03:00:00Z',arrivalTime:startDate+'T13:00:00Z'},
    }}]}]}]});
  });
  for(const mode of ['train','bus']){
    assert.equal((await searchTravel({...query,mode},false)).status,'unavailable');
    const result=await searchTravel({...query,mode},true);
    assert.equal(result.source,'Google Maps');
    assert.equal(result.items[0].legs[0].depart,startDate+'T08:30');
  }
  assert.equal(mock.mock.callCount(),2);
});

test('production rejects insecure origins and test airfare credentials', () => {
  assert.throws(()=>parseEnvironment({ NODE_ENV:'production',JWT_SECRET:'x'.repeat(32) }),/CORS_ORIGINS/);
  process.env.NODE_ENV='production';
  process.env.DUFFEL_ACCESS_TOKEN='duffel_test_fixture';
  assert.equal(duffelConfigured(),false);
});
