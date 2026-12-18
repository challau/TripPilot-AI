import { randomUUID } from 'node:crypto';
import { expenseInput, scale } from '../../validators/expenseValidator.js';
import { localClock, remaining, resolveStop } from '../travel/destinationTime.js';
import { getGuide } from '../tools/searchDestinations.js';

const categories = [
  ['food', /lunch|breakfast|dinner|meal|restaurant|coffee|café|snack|food/i],
  ['localTransport', /rickshaw|cab|taxi|metro|uber|auto\b/i],
  ['transportation', /flight|airfare|bus|train|ferry|fuel/i],
  ['accommodation', /hotel|hostel|room|stay|lodging/i],
  ['activities', /museum|tour|activity|entry|park/i],
];
const symbols = { '₹': 'INR', '$': 'USD', '£': 'GBP', '€': 'EUR', '¥': 'JPY' };

function expense(message, trip, clock) {
  const currency = trip.currency;
  const code = message.match(/[₹$£€¥]|\b(?:INR|USD|JPY|GBP|EUR|AUD|SGD|CAD|AED|THB|rupees?|dollars?|euros?)\b/i)?.[0];
  const stated = symbols[code] ?? (/rupee/i.test(code) ? 'INR' : /dollar/i.test(code) ? 'USD' : /euro/i.test(code) ? 'EUR' : code?.toUpperCase());
  if (stated && stated !== currency) return { content: 'This trip uses ' + currency + '. Enter the amount in that currency before saving.' };
  const explicit = message.match(/\b\d{4}-\d\d-\d\d\b/)?.[0];
  const date = explicit || (/\byesterday\b/i.test(message) ? new Date(Date.parse(clock.date) - 86400000).toISOString().slice(0,10) : clock.date);
  const clean = message.replace(/\bon\s+\d{4}-\d{2}-\d{2}\b/i, '').replace(explicit || '', '').replace(code || '', '').trim();
  const numbers = clean.match(/-?\d[\d,]*(?:\.\d+)?/g) ?? [];
  const amount = numbers[0]?.replaceAll(',', '');
  const description = clean.replace(numbers[0] || '', '').replace(/^(?:i |we )?(?:just )?(?:spent|paid|record|add|log)\s*(?:an? )?(?:expense)?\s*(?:of|for|on)?\s*/i, '')
    .replace(/\b(?:yesterday|today)\b[.!]?$/i, '').replace(/^[\s:,-]+|[.,\s]+$/g, '').trim();
  const factor = scale(currency);
  const entry = expenseInput.safeParse({
    currency, date, description, requestId: randomUUID(), amountMinor: Math.round(Number(amount) * factor),
    category: categories.find(([, pattern]) => pattern.test(description))?.[0] || 'miscellaneous',
  });
  if (!entry.success || numbers.length !== 1 || Number(amount) !== entry.data.amountMinor / factor) {
    return { content: 'Give one amount in ' + currency + ' and a description, such as “I spent 500 on lunch”. You can also include a YYYY-MM-DD date.' };
  }
  const row = entry.data;
  return {
    content: 'Record ' + currency + ' ' + amount + ' for ' + description + ' on ' + date + ' (' + row.category + ')? Check the amount and date before confirming.',
    proposal: { type: 'expense', entry: row },
  };
}

export async function tripAction(intent, message, trip, plan) {
  const source = intent === 'expense' ? 'Expense preview' : 'Trip planner';
  if (!trip) return { source, content: 'Open a saved trip and choose Ask assistant first.' };
  const clock = localClock(plan?.timeZone || (await resolveStop(trip.destination)).timeZone);
  if (intent === 'expense') return { source, ...expense(message, trip, clock) };
  if (!plan) return { source, content: 'Generate the itinerary for your trip first.' };
  if (!clock.timeZone) return { source, content: 'I could not verify the destination time zone. Check the destination or edit the day manually.' };
  const today = plan.days.find(day => day.date === clock.date);
  if (intent === 'today') {
    return { source, content: today ? [today.date + ' · ' + clock.timeZone, ...today.activities.map(a =>
      a.slot + ' · ' + a.title + (a.done ? ' (done)' : ''))].join('\n') : 'Today is ' + clock.date + ' in ' + trip.destination + ', outside your itinerary dates.' };
  }

  const dayNumber = Number(message.match(/\bday\s+(\d+)/i)?.[1]);
  const slot = message.match(/\b(morning|afternoon|evening)\b/i)?.[1]?.toLowerCase();
  if (/\b(?:remaining|rest of|all activities|whole trip)\b/i.test(message) && !dayNumber && !slot && trip.status !== 'completed') {
    const rain = /rain|storm|indoor/i.test(message);
    const delay = /late|delay|cancel/i.test(message);
    const guide = await getGuide(trip.destination);
    const options = rain ? [
      ...(guide?.attractions.filter(name => /museum|gallery|palace|church|mall/i.test(name)) ?? []),
      'Try a covered market', 'Take a local cooking class indoors', 'Visit a nearby gallery', 'Have tea at a sheltered café',
    ] : delay ? ['Allow extra time for your transfer', 'Rest and eat close to your stay', 'Keep this slot open for a later arrival'] :
      [...(guide?.attractions ?? []), 'Explore a nearby neighbourhood', 'Visit a local market'];
    const changes = [];
    for (const day of plan.days) {
      if (/\btoday\b/i.test(message) && day.date !== clock.date) continue;
      const used = new Set(day.activities.map(item => item.title));
      for (const original of day.activities) {
        if (!remaining(day.date, original, clock) || original.custom ||
            /from |check out|return travel|transfer|flexible/i.test(original.title)) continue;
        if (rain && /indoor|sheltered|covered|gallery|museum/i.test(original.title)) continue;
        const title = [...options.slice(changes.length % options.length), ...options].find(name => !used.has(name));
        if (!title) continue;
        used.add(title);
        changes.push({ date: day.date, slot: original.slot, previous: original.title, title });
        if (delay) break;
      }
      if (delay && changes.length) break;
    }
    if (!changes.length) return { source, content: 'No unfinished activities need a swap. You can still ask about a specific day and slot.' };
    return { source, content: 'Review ' + changes.length + ' suggested changes. Completed activities, past slots and your custom edits stay in place. Confirm access and any extra costs before heading out.',
      proposal: { type: 'replan', changes, expectedVersion: plan.editVersion ?? 0 } };
  }
  const day = dayNumber ? plan.days[dayNumber - 1] : /\btoday\b/i.test(message) ? today :
    plan.days.find(d => d.activities.some(a => remaining(d.date,a,clock) && (!slot || a.slot.toLowerCase() === slot)));
  const original = day?.activities.find(a => remaining(day.date, a, clock) && (!slot || a.slot.toLowerCase() === slot));
  if (!original || trip.status === 'completed') return { source, content: 'No unfinished slot matches that request. Choose a remaining day and time of day.' };
  const guide = await getGuide(trip.destination);
  const rain = /rain|storm|indoor/i.test(message);
  const delayed = /late|delay|cancel/i.test(message);
  const indoor = guide?.attractions.find(name => /museum|gallery|palace|church|mall/i.test(name) && name !== original.title);
  const title = rain ? indoor || 'Find a sheltered café or covered market' : delayed ? 'Allow extra transfer time and rest near your stay' :
    guide?.attractions.find(name => !day.activities.some(a => a.title === name)) || 'Take a short walk around your neighbourhood';
  if (title === original.title) return { source, content: 'That alternative is already in the plan. Tell me a specific activity to replace it with.' };
  return { source, content: 'On ' + day.date + ' in the ' + original.slot.toLowerCase() + ', replace “' + original.title + '” with “' + title +
    '”? Other slots stay as planned. Check hours, access and any change in cost before you go.',
    proposal: { type: 'activity', day: plan.days.indexOf(day) + 1, slot: original.slot.toLowerCase(), title, replan: true } };
}
