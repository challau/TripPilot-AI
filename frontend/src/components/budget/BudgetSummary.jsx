import { Wallet } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency.js';

const categories = [
  ['transportation', 'Transportation'],
  ['accommodation', 'Accommodation'],
  ['food', 'Food'],
  ['activities', 'Activities'],
  ['localTransport', 'Local transport'],
  ['miscellaneous', 'Miscellaneous'],
];

export default function BudgetSummary({ expenses }) {
  const money = (value) => formatCurrency(value, expenses.currency);
  return <article className="panel budget-panel">
    <h2><Wallet size={21} aria-hidden="true" />Trip budget</h2>
    <p className="budget-total">{money(expenses.total)}<span> estimated total</span></p>
    <progress value={Math.min(expenses.total, expenses.budget)} max={expenses.budget} aria-label="Estimated costs as a share of trip budget" />
    <p className={'budget-difference' + (expenses.difference < 0 ? ' over' : '')}>
      {money(Math.abs(expenses.difference))} {expenses.difference < 0 ? 'over your' : 'left in your'} {money(expenses.budget)} budget
    </p>
    <dl>{categories.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{money(expenses[key])}</dd></div>)}</dl>
    <p className="source-note">{expenses.source} for the whole group.</p>
  </article>;
}
