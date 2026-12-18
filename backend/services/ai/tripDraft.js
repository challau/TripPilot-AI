import { catalog } from '../travel/catalog.js';

const numbers = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const numberPattern = '(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)';
const quantity = (token) => numbers[token?.toLowerCase()] ?? Number(token);
const interestList = ['Beaches', 'Nature', 'Culture', 'Food', 'Nightlife', 'Shopping', 'Architecture', 'Wildlife', 'Hiking', 'Museums'];

function locationPart(value) {
  if (/^(?:a|an|my|our|new|the)$/i.test(value?.trim())) return;
  return value?.replace(/\s+(?:for|with|on|in a group|between|from|and|under|next)\b.*$/i, '').trim().slice(0, 100);
}

export function tripDraft(message, history = []) {
  const text = message;
  const route = text.match(/\bfrom\s+([\p{L}\p{M}\s'-]+?)\s+to\s+([\p{L}\p{M}\s'-]+?)(?=\s+(?:with|for|on|from|under|next|and|between)\b|[\n.,!?]|$)/iu);
  const reverse = text.match(/\b(?:trip|travel|travelling|going|head)\s+to\s+([\p{L}\p{M}\s'-]+?)\s+from\s+([\p{L}\p{M}\s'-]+?)(?=\s+(?:with|for|on|under|next|and|between)\b|[\n.,!?]|$)/iu);
  const matchedGuide = catalog.find((entry) => new RegExp('\\b' + entry.name + '\\b', 'i').test(text));
  const origin = locationPart(route?.[1] ?? reverse?.[2] ?? text.match(/\bfrom\s+([\p{L}\p{M} '-]+?)(?=\s+(?:for|with|on|under|and|next)\b|[\n.,!?]|$)/iu)?.[1]);
  let destination = locationPart(route?.[2] ?? reverse?.[1] ??
    text.match(/\b(?:trip to|visit|days? in|cost in|weather in|near|restaurants? in|directions to|attractions? in|see in|hotels? in|map of|things to do in|flights? to)\s+([\p{L}\p{M} '-]+?)(?=\s+(?:with|for|on|from|under|and|next|today|tomorrow|cost|in (?:INR|USD|EUR|GBP|JPY|AUD|SGD))\b|[\n.,!?]|$)/iu)?.[1] ??
    text.match(/\bplan (?:a |my )?([\p{L}\p{M} '-]+?) trip\b/iu)?.[1] ?? matchedGuide?.name);
  if (origin && destination?.toLowerCase() === origin.toLowerCase() && !route && !reverse) destination = undefined;
  const dates = text.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
  const passengers = quantity(text.match(new RegExp(numberPattern + '\\s+(?:travell?ers|people|adults|guests|of us)\\b', 'i'))?.[1]);
  const companions = quantity(text.match(new RegExp('\\bwith\\s+' + numberPattern + '\\s+(?:friends?|companions?|family members?)\\b', 'i'))?.[1]);
  const duration = quantity(text.match(new RegExp(numberPattern + '\\s+days?\\b', 'i'))?.[1]);
  const price = text.match(/(₹|\$|€|£|\bINR\s*|\bUSD\s*|\bEUR\s*|\bGBP\s*|\bJPY\s*|\bAUD\s*|\bSGD\s*)\s*([\d,]+(?:\.\d{1,2})?)/i);
  const budget = price && Number(price[2].replaceAll(',', ''));
  const currency = price && ({ '₹': 'INR', '$': 'USD', '€': 'EUR', '£': 'GBP' }[price[1]] ?? price[1].trim().toUpperCase());
  const interests = interestList.filter((value) => text.toLowerCase().includes(value.toLowerCase()));
  const travelStyle = /\badventure\b/i.test(text) ? 'Adventure' : /\bbackpack\w*\b/i.test(text) ? 'Backpacking' : /\bluxury\b/i.test(text) ? 'Luxury' : undefined;
  const travellers = passengers || (companions ? companions + 1 : 0);

  const previous = history.at(-1)?.proposal;
  const fields = previous?.type === 'tripDraft' && !/\b(?:plan|create|new trip)\b/i.test(text) ? { ...previous.fields } : {};
  if (previous?.type === 'tripDraft' && /^[\p{L} -]{2,70}$/u.test(text.trim()) && !origin && !destination && !travellers && !duration && !interests.length) {
    if (!fields.destination) fields.destination = text.trim();
    else if (!fields.origin) fields.origin = text.trim();
  }
  if (previous?.type === 'tripDraft' && fields.origin && fields.destination && !fields.travellers &&
      quantity(text.trim()) > 0 && quantity(text.trim()) <= 24) fields.travellers = String(quantity(text.trim()));
  if (origin) fields.origin = origin;
  if (destination && previous?.type === 'tripDraft' && fields.destination && !fields.origin && matchedGuide?.name.toLowerCase() === text.trim().toLowerCase()) fields.origin = destination;
  else if (destination) fields.destination = destination;
  const valid = date => Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date;
  if (dates.length === 1 && valid(dates[0]) && fields.startDate && !fields.endDate) fields.endDate = dates[0];
  else if (dates[0] && valid(dates[0])) {
    fields.startDate = dates[0];
    if (dates[1] && valid(dates[1])) fields.endDate = dates[1];
  }
  if (fields.endDate < fields.startDate || Date.parse(fields.endDate) - Date.parse(fields.startDate) > 29 * 86400000) delete fields.endDate;
  if (duration >= 1 && duration <= 30) fields.days = String(duration);
  if (travellers >= 1 && travellers <= 24) fields.travellers = String(travellers);
  if (budget >= 1 && budget <= 100_000_000) { fields.budget = String(budget); fields.currency = currency; }
  if (interests.length) fields.interests = interests.join(',');
  if (travelStyle) fields.style = travelStyle;

  const missing = [
    !fields.destination && 'Where would you like to go?',
    !fields.origin && 'Where are you leaving from?',
    !fields.travellers && 'How many people are travelling?',
    !fields.budget && 'What is your total budget, including the currency?',
    (!fields.startDate || !fields.endDate) && 'What dates work for you? Use YYYY-MM-DD for the start and end.',
  ].find(Boolean);
  const routeText = [fields.origin && 'from ' + fields.origin, fields.destination && 'to ' + fields.destination].filter(Boolean).join(' ');
  const summary = [
    routeText,
    fields.travellers && fields.travellers + ' travellers',
    fields.days && fields.days + ' days',
    fields.budget && new Intl.NumberFormat('en-IN', { style: 'currency', currency: fields.currency }).format(fields.budget) + ' group budget',
  ].filter(Boolean).join(' · ');
  return {
    content: (summary ? 'I drafted a trip ' + summary + '. ' : 'I’ve added the details you provided to a trip draft. ') + (missing || 'Review the draft, then create your itinerary.'),
    proposal: { type: 'tripDraft', fields },
  };
}
