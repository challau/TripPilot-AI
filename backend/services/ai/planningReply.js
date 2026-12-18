import { calculateBudget, estimateBudget } from '../tools/calculateBudget.js';
import { getGuide, searchDestinations } from '../tools/searchDestinations.js';
import { searchPlaces } from '../tools/searchPlaces.js';
import { getWeather } from '../tools/getWeather.js';
import { referenceAnswer } from './referenceAnswer.js';
import { tripDraft } from './tripDraft.js';
import { mapsLink } from '../travel/locationSearch.js';
import { affordableDestinations } from '../tools/affordableDestinations.js';

const money = (amount, currency) => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);

async function weatherReply(context) {
  const weather = await getWeather(context);
  if (weather.status !== 'available') return { content: weather.reason };
  const lines = weather.days.map(day => day.date + ' · ' + (day.low ?? '–') + ' to ' + (day.high ?? '–') +
    ' °C' + (day.rain === null ? '' : ' · ' + day.rain + '% chance of rain'));
  return {
    content: context.destination + ' · ' + weather.source + '\n' + lines.join('\n'),
    source: 'Weather lookup', sourceUrl: weather.license,
  };
}

export async function planningReply({ message, history, trip, itinerary, intent, usePrivateProviders = true }) {
  const guide = trip ? await getGuide(trip.destination) : null;
  if (intent === 'general') {
    if (/^\s*(?:hi+|hey|hello|hii+)[!.\s]*$/i.test(message)) return { content: 'Hello! Where are you thinking of going? You can also ask me a general question.' };
    const reference = await referenceAnswer(message);
    if (reference) return reference;
    return { content: 'Turn on free on-device AI above this conversation for an open-ended answer. I can also look up a public topic, find a place on the map or estimate a trip budget.' };
  }
  const fields = tripDraft(message, history).proposal?.fields ?? {};
  const destination = fields.destination || trip?.destination;
  if (intent === 'discovery' && fields.budget && !/per (?:person|day)|daily/i.test(message)) {
    const days = Number(fields.days) || (trip && Math.round((Date.parse(trip.endDate) - Date.parse(trip.startDate)) / 86400000) + 1);
    const travellers = Number(fields.travellers) || trip?.travellers;
    if (!days || !travellers) return { content: 'Is that the whole group budget? Include your trip length and number of travellers so I can compare destinations.' };
    const currency = fields.currency || trip?.currency || 'INR';
    const found = await affordableDestinations({ days, travellers, budget: Number(fields.budget), currency, travelStyle: fields.style || trip?.travelStyle || 'Relaxation' });
    return { content: found.items.length ? 'These editorial destinations fit the group budget on the planning estimate:\n' + found.items.map((row) => row.name + ' · ' + money(row.estimate.total, currency)).join('\n') : 'No comparable guide estimate fits that group budget for those dates and travellers.' };
  }
  if (intent === 'budget' && !trip) {
    if (!destination || !fields.days || !fields.travellers) return { content: 'Which destination, how many days and how many travellers should I estimate for? For example, “What would 4 days in Goa cost for 3 people in INR?”' };
    const estimate = await estimateBudget({ days: Number(fields.days), travellers: Number(fields.travellers),
      currency: fields.currency || message.match(/\b(INR|USD|EUR|GBP|JPY|AUD|SGD)\b/i)?.[0].toUpperCase() || 'INR',
      travelStyle: fields.style || 'Relaxation', budget: Number(fields.budget) || undefined }, await getGuide(destination));
    return { content: destination + ' for ' + estimate.travellers + ' travellers over ' + estimate.days + ' days comes to about ' + money(estimate.total, estimate.currency) + ' for the group (' + money(estimate.perPerson, estimate.currency) + ' each). ' + estimate.basis + '. The transport allowance is approximate. Open Maps & budget for the category breakdown.' };
  }
  if (!trip && ['places', 'transport', 'stays', 'weather'].includes(intent)) {
    if (!destination) return { content: 'Which city or destination do you mean? Include it in your question so I can look it up.' };
    if (intent === 'weather') {
      const dates = message.match(/\d{4}-\d{2}-\d{2}/g);
      const offset = /\btomorrow\b/i.test(message) ? 86_400_000 : 0;
      const startDate = dates?.[0] || new Date(Date.now() + offset).toISOString().slice(0, 10);
      return weatherReply({ destination, startDate, endDate: dates?.[1] || startDate });
    }
    const terms = intent === 'stays' ? 'hotels' : intent === 'transport' ? 'transport' : /restaurant|food/i.test(message) ? 'restaurants' : 'attractions';
    const places = intent === 'places' ? await searchPlaces({ destination, query: terms }, { usePrivateProviders }) : null;
    const names = places?.items?.map((item) => item.name).join(', ');
    return { content: names ? places.source + ' for ' + destination + ': ' + names : 'Open Google Maps to search for ' + terms + ' in ' + destination + '. Check current prices and hours with the operator.',
      source: names ? places.source : 'Google Maps search', sourceUrl: mapsLink(terms + ', ' + destination) };
  }

  if (intent === 'dates') {
    const dates = message.match(/\d{4}-\d{2}-\d{2}/g);
    if (dates?.length === 2 && dates.every((date) => {
      const time = Date.parse(date);
      return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date;
    }) && Date.parse(dates[1]) >= Date.parse(dates[0]) && Date.parse(dates[1]) - Date.parse(dates[0]) <= 29 * 86_400_000) {
      return { content: 'I can move the trip to ' + dates[0] + ' through ' + dates[1] + '. Apply these dates to update the trip, then generate a new itinerary.', proposal: { type: 'dates', startDate: dates[0], endDate: dates[1] } };
    }
    return { content: 'Give me two valid dates in YYYY-MM-DD format, with the return on or after departure and a trip of up to 30 days.' };
  }

  if (intent === 'activity') {
    if (!itinerary) return { content: 'Open a trip and generate its itinerary first. Then tell me which day and activity you want to swap.' };
    const token = message.match(/\bday\s*(\d+|[a-z]+)\b/i)?.[1]?.toLowerCase();
    const day = Number(token) || ['one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(token) + 1;
    if (!day || day > itinerary.days.length) return { content: 'Which day should I change? Choose a day from 1 to ' + itinerary.days.length + '.' };
    const slot = message.match(/morning|afternoon|evening/i)?.[0]?.toLowerCase() ?? 'afternoon';
    const activity = message.match(/\b(?:with|to)\s+(.+?)[?.!]?$/i)?.[1]?.trim().slice(0, 140);
    if (!activity) return { content: 'Tell me what to add, for example “Replace day 2 afternoon with a market visit.”' };
    return {
      content: 'I can put ' + activity + ' on day ' + day + ' in the ' + slot + '. Apply it to save the change.',
      proposal: { type: 'activity', day, slot, title: activity },
    };
  }

  if (intent === 'budget' && trip) {
    const { total, difference, currency, budget } = await calculateBudget(trip, guide);
    return { content: 'The planning estimate is ' + money(total, currency) + ' for the group, with a budget of ' + money(budget, currency) + '. It is ' + money(Math.abs(difference), currency) + (difference < 0 ? ' over budget.' : ' within the budget.') + ' To spend less, compare public transport, share rooms where practical, and leave room for free activities.' };
  }

  if (intent === 'weather' && trip) return weatherReply(trip);

  if (intent === 'places' && trip) {
    const places = await searchPlaces({ destination: trip.destination, query: /food|restaurant/i.test(message) ? 'food' : 'attractions' });
    return { content: places.items?.length ? places.source + ' for ' + trip.destination + ':\n' + places.items.map((place) => '• ' + place.name).join('\n') : places.reason ?? 'No results were available for the destination.' };
  }

  if (intent === 'stays' && trip) return { content: (guide?.accommodation ?? 'Compare accommodation near the places you plan to visit and check cancellation policies.') + ' For a cheaper stay, compare the full price including fees and travel to your main stops.' };
  if (intent === 'transport' && trip) return { content: guide?.transportation ?? 'Compare flights, trains, and buses for ' + trip.origin + ' to ' + trip.destination + '. Check total door-to-door time and transfer costs.' };

  const catalogue = await searchDestinations();
  const named = catalogue.filter((entry) => (message + ' ' + (history.at(-2)?.content ?? '')).toLowerCase().includes(entry.name.toLowerCase()));
  const rupees = Number(message.match(/(?:₹|inr\s*|daily budget\s*)([\d,]+)/i)?.[1]?.replaceAll(',', '') ?? 0);
  const dayBudget = rupees && trip ? rupees / trip.travellers / ((Date.parse(trip.endDate) - Date.parse(trip.startDate)) / 86_400_000 + 1) : rupees;
  const matches = (named.length ? named : catalogue).filter((entry) => !dayBudget || entry.estimatedBudget.min <= dayBudget).slice(0, 3);
  if (!matches.length) return { content: 'The editorial guides have no matches for that budget. Try a higher daily budget or explore more destinations.' };
  return {
    content: (named.length ? 'From the destination guides:' : 'Here are a few destinations to consider. Amounts are indicative daily costs per person, excluding the journey there:') + '\n' +
      matches.map(({ name, description, estimatedBudget }) => '• ' + name + ' — ' + description + ' From ' + money(estimatedBudget.min, 'INR') + ' per day.').join('\n') +
      '\nOpen Plan a trip to set dates and create a day-by-day itinerary.',
  };
}
