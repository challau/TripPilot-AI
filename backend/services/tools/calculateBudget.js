import { millisecondsPerDay } from '../../validators/tripValidator.js';

const base = { INR: 2200, USD: 70, EUR: 65, GBP: 55, JPY: 9000, AUD: 100, SGD: 90 };

export function calculateBudget(trip, guide) {
  const days = (Date.parse(trip.endDate) - Date.parse(trip.startDate)) / millisecondsPerDay + 1;
  const nights = days - 1;
  const price = guide?.estimatedBudget?.currency === trip.currency ? guide.estimatedBudget.min : base[trip.currency];
  const multiplier = { 'Backpacking': 0.8, 'Luxury': 2, 'Family': 1.2 }[trip.travelStyle] ?? 1;
  const unit = price * multiplier;
  const people = trip.travellers;
  const expenses = {
    transportation: Math.round(unit * 0.85 * people),
    accommodation: Math.round(unit * 0.52 * nights * Math.ceil(people / 2) * 1.6),
    food: Math.round(unit * 0.23 * days * people),
    activities: Math.round(unit * 0.19 * days * people),
    localTransport: Math.round(unit * 0.14 * days * people),
    miscellaneous: Math.round(unit * 0.13 * days * people),
  };
  const total = Object.values(expenses).reduce((sum, amount) => sum + amount, 0);
  return { ...expenses, total, currency: trip.currency, budget: trip.budget, difference: trip.budget - total, source: 'Planning estimate' };
}
