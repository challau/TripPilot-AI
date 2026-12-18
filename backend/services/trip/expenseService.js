import { AppError } from '../../utils/AppError.js';
import { Itinerary } from '../../models/Itinerary.js';
import { categories, scale } from '../../validators/expenseValidator.js';
import { getTrip } from './tripService.js';

export function totals(trip) {
  const byCategory = Object.fromEntries(categories.map(category => [category, 0]));
  let actualMinor = 0;
  for (const expense of trip.expenses ?? []) {
    actualMinor += expense.amountMinor;
    byCategory[expense.category] += expense.amountMinor;
  }
  const budgetMinor = Math.round(trip.budget * scale(trip.currency));
  return { currency: trip.currency, budgetMinor, actualMinor, remainingMinor: budgetMinor - actualMinor, byCategory };
}

export async function ledger(userId, tripId) {
  const trip = await getTrip(userId, tripId, true);
  const plan = await Itinerary.findOne({ tripId, tripRevision: trip.revision }).select('estimatedExpenses').lean();
  const estimate = plan?.estimatedExpenses;
  const estimatedMinor = estimate ? Math.round(estimate.total * scale(trip.currency)) : null;
  return { ...totals(trip), estimatedMinor, expenses: trip.expenses ?? [] };
}

export async function changeExpense(userId, tripId, operation, expenseId, input) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const trip = await getTrip(userId, tripId, true);
    trip.expenses ??= [];
    if (input && input.currency !== trip.currency) throw new AppError(409, 'CURRENCY_CHANGED', 'Use the trip currency ' + trip.currency + '.');
    if (operation === 'POST') {
      const prior = trip.expenses.find(item => item.requestId === input.requestId);
      if (prior) {
        if (Object.keys(input).some(key => prior[key] !== input[key])) throw new AppError(409, 'DUPLICATE_EXPENSE', 'This request was already used. Reload your expenses.');
        return;
      }
      if (trip.expenses.length >= 1000) throw new AppError(400, 'LEDGER_FULL', 'Each trip supports up to 1,000 expenses.');
      trip.expenses.push(input);
    } else {
      const row = trip.expenses.id(expenseId);
      if (!row) throw new AppError(404, 'EXPENSE_NOT_FOUND', 'Expense not found.');
      if (operation === 'DELETE') row.deleteOne();
      else row.set(input);
    }
    try {
      await trip.save();
      return;
    } catch (error) {
      if (error.name !== 'VersionError') throw error;
      if (operation !== 'POST') break;
    }
  }
  throw new AppError(409, 'TRIP_CHANGED', 'This trip changed. Reload it and try again.');
}
