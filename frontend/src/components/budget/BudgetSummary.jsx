import { AlertTriangle, CheckCircle2, Wallet } from 'lucide-react';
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
  const over = expenses.difference < 0;
  return <article className="panel budget-panel">
    <h2><Wallet size={21} aria-hidden="true" />Trip budget</h2>
    <p className="budget-total">{money(expenses.total)}<span> estimated total</span></p>
    {expenses.perPerson != null && <p>{money(expenses.perPerson)} per traveller</p>}
    {expenses.budget != null && <>
    <progress className={over ? 'is-over' : ''} value={Math.min(expenses.total, expenses.budget)} max={expenses.budget} aria-label="Estimated costs as a share of trip budget" />
    <p className={'budget-difference' + (over ? ' over' : '')}>
      {over ? <AlertTriangle size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}
      {money(Math.abs(expenses.difference))} {over ? 'over your' : 'left in your'} {money(expenses.budget)} budget
    </p></>}
    <dl>{categories.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{money(expenses[key])}</dd></div>)}</dl>
    <p className="source-note">{expenses.basis || expenses.source}. Transport is an allowance. Check fares and room prices before booking.</p>
    {expenses.exchange && <p className="source-note">Converted from INR with {expenses.exchange.source} rates dated {expenses.exchange.date}.</p>}
  </article>;
}
