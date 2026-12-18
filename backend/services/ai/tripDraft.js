import { catalog } from '../travel/catalog.js';

const numbers = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const numberPattern = '(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)';
const quantity = (token) => numbers[token?.toLowerCase()] ?? Number(token);
const interestList = ['Beaches', 'Nature', 'Culture', 'Food', 'Nightlife', 'Shopping', 'Architecture', 'Wildlife', 'Hiking', 'Museums'];

function locationPart(value) {
  return value?.replace(/\s+(?:for|with|on|in a group|between|from|and|under|next)\b.*$/i, '').trim().slice(0, 100);
}

export function tripDraft(message, history = []) {
  const text = message;
  const route = text.match(/\bfrom\s+([\p{L}\p{M}\s'-]+?)\s+to\s+([\p{L}\p{M}\s'-]+?)(?=\s+(?:with|for|on|from|under|next|and|between)\b|[\n.,!?]|$)/iu);
  const reverse = text.match(/\b(?:trip|travel|travelling|going|head)\s+to\s+([\p{L}\p{M}\s'-]+?)\s+from\s+([\p{L}\p{M}\s'-]+?)(?=\s+(?:with|for|on|under|next|and|between)\b|[\n.,!?]|$)/iu);
  const matchedGuide = catalog.find((entry) => new RegExp('\\b' + entry.name + '\\b', 'i').test(text));
  const origin = locationPart(route?.[1] ?? reverse?.[2] ?? text.match(/\bfrom\s+([\p{L}\p{M} '-]+?)(?=\s+(?:for|with|on|under|and|next)\b|[\n.,!?]|$)/iu)?.[1]);
  const destination = locationPart(route?.[2] ?? reverse?.[1] ??
    text.match(/\b(?:trip to|visit|days? in|cost in|weather in|near|restaurants? in|directions to|attractions? in|see in|hotels? in|map of|things to do in|flights? to)\s+([\p{L}\p{M} '-]+?)(?=\s+(?:with|for|on|from|under|and|next|today|tomorrow|cost|in (?:INR|USD|EUR|GBP|JPY|AUD|SGD))\b|[\n.,!?]|$)/iu)?.[1] ??
    text.match(/\bplan (?:a |my )?([\p{L}\p{M} '-]+?) trip\b/iu)?.[1] ?? matchedGuide?.name);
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
  if (origin) fields.origin = origin;
  if (destination) fields.destination = destination;
  if (dates[0]) fields.startDate = dates[0];
  if (dates[1]) fields.endDate = dates[1];
  if (duration >= 1 && duration <= 30) fields.days = String(duration);
  if (travellers >= 1 && travellers <= 24) fields.travellers = String(travellers);
  if (budget >= 1 && budget <= 100_000_000) { fields.budget = String(budget); fields.currency = currency; }
  if (interests.length) fields.interests = interests.join(',');
  if (travelStyle) fields.style = travelStyle;

  if (!Object.keys(fields).length) return { content: 'Tell me where you are leaving from, where you want to go, how many travellers, and your group budget. Include dates if you have them.' };

  const routeText = [fields.origin && 'from ' + fields.origin, fields.destination && 'to ' + fields.destination].filter(Boolean).join(' ');
  const summary = [
    routeText,
    fields.travellers && fields.travellers + ' travellers',
    fields.days && fields.days + ' days',
    fields.budget && new Intl.NumberFormat('en-IN', { style: 'currency', currency: fields.currency }).format(fields.budget) + ' group budget',
  ].filter(Boolean).join(' · ');
  return {
    content: (summary ? 'I drafted a trip ' + summary + '. ' : 'I’ve added the details you provided to a trip draft. ') + 'Review the draft and fill in any remaining dates or preferences to create your itinerary.',
    proposal: { type: 'tripDraft', fields },
  };
}
