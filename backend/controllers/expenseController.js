import { validated } from '../middleware/validateMiddleware.js';
import { id } from '../validators/tripValidator.js';
import { ledger, changeExpense } from '../services/trip/expenseService.js';

export async function list(req, res) {
  const data = await ledger(req.userId, req.params.id);
  res.json({ success: true, data });
}

export async function modify(req, res) {
  const expenseId = req.params.expenseId && validated(id, req.params.expenseId);
  await changeExpense(req.userId, req.params.id, req.method, expenseId, req.validated);
  if (req.method === 'DELETE') return res.status(204).end();
  if (req.method === 'POST') res.status(201);
  return list(req, res);
}
