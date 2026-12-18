import { millisecondsPerDay } from '../../validators/tripValidator.js';
import { providerJson } from '../travel/providerHttp.js';

const baseline = { INR: 2200, USD: 70, EUR: 65, GBP: 55, JPY: 9000, AUD: 100, SGD: 90 };
const multipliers = { Backpacking: 0.8, Luxury: 2, Family: 1.2 };
let ratesRequest;
let rates;
let expires = 0;

async function readRates() {
  if (Date.now() < expires) return rates;
  if (!ratesRequest) {
    ratesRequest = providerJson('https://api.frankfurter.dev/v1/latest?base=INR')
      .then((data) => {
        if (data.base !== 'INR' || !data.rates || !/^\d{4}-\d{2}-\d{2}$/.test(data.date)) throw new Error('Invalid exchange rates');
        rates = data;
        expires = Date.now() + 6 * 60 * 60_000;
        return rates;
      })
      .catch(() => { rates = null; expires = Date.now() + 60_000; return null; })
      .finally(() => { ratesRequest = undefined; });
  }
  return ratesRequest;
}

export function tripDays(trip) {
  return (Date.parse(trip.endDate) - Date.parse(trip.startDate)) / millisecondsPerDay + 1;
}

export async function estimateBudget({ days, travellers, currency, budget, travelStyle }, guide) {
  const band = guide?.estimatedBudget;
  let unit = baseline[currency];
  let basis = 'General planning allowance in ' + currency;
  let exchange = null;
  if (band?.currency === currency) {
    unit = band.min;
    basis = guide.name + ' editorial daily allowance';
  } else if (band?.currency === 'INR') {
    const table = await readRates();
    const rate = table?.rates?.[currency];
    if (Number.isFinite(rate) && rate > 0) {
      unit = band.min * rate;
      exchange = { base: 'INR', currency, rate, date: table.date, source: 'Frankfurter' };
      basis = guide.name + ' editorial daily allowance';
    }
  }
  unit *= multipliers[travelStyle] ?? 1;
  const expenses = {
    transportation: Math.round(unit * 0.85 * travellers),
    accommodation: Math.round(unit * 0.52 * (days - 1) * Math.ceil(travellers / 2) * 1.6),
    food: Math.round(unit * 0.23 * days * travellers),
    activities: Math.round(unit * 0.19 * days * travellers),
    localTransport: Math.round(unit * 0.14 * days * travellers),
    miscellaneous: Math.round(unit * 0.13 * days * travellers),
  };
  const total = Object.values(expenses).reduce((sum, amount) => sum + amount, 0);
  return { ...expenses, total, currency, days, travellers, perPerson: Math.round(total / travellers),
    budget: budget ?? null, difference: budget == null ? null : budget - total,
    source: 'Planning estimate', basis, exchange, destinationSpecific: Boolean(band && (band.currency === currency || exchange)) };
}

export function calculateBudget(trip, guide) {
  return estimateBudget({ ...trip, days: tripDays(trip) }, guide);
}
