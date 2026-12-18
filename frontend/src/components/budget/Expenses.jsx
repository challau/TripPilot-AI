import { useCallback, useState } from 'react';
import { Plus, ReceiptText } from 'lucide-react';
import { useRemote } from '../../hooks/useRemote.js';
import { api } from '../../services/api.js';
import { formatDate, todayIso } from '../../utils/formatDate.js';
import { ErrorNotice, Loading } from '../common/Feedback.jsx';

const categories = {
  food: 'Food', accommodation: 'Accommodation', transportation: 'Transportation',
  localTransport: 'Local transport', activities: 'Activities', miscellaneous: 'Miscellaneous',
};

function Ledger({ initial, path }) {
  const [data, setData] = useState(initial);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { currency, budgetMinor, remainingMinor, actualMinor, estimatedMinor } = data;
  const scale = currency === 'JPY' ? 1 : 100;
  const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency });
  const money = value => formatter.format(value / scale);
  const entries = [...data.expenses].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  function edit(row) {
    setRemoving(null);
    setError('');
    setEditing(row);
  }

  async function submit(event) {
    event.preventDefault();
    const { amount, description, date, category } = Object.fromEntries(new FormData(event.currentTarget));
    const fields = { currency, amountMinor: Math.round(Number(amount) * scale), description, date, category };
    setBusy(true);
    setError('');
    try {
      const saved = editing._id ? await api.patch(path + '/' + editing._id, fields)
        : await api.post(path, { ...fields, requestId: editing.requestId });
      setData(saved);
      edit(null);
    } catch (issue) { setError(issue.message); }
    finally { setBusy(false); }
  }

  async function remove() {
    setBusy(true);
    setError('');
    try {
      await api.delete(path + '/' + removing);
      setRemoving(null);
      setData(await api.get(path));
    } catch (issue) { setError(issue.message + ' Reload to check your expenses.'); }
    finally { setBusy(false); }
  }

  return <>
    <div className="section-title">
      <h2><ReceiptText size={21} aria-hidden="true" />Actual expenses</h2>
      {!editing && <button className="button" disabled={busy} onClick={() => edit({ requestId: crypto.randomUUID() })}><Plus size={17} />Add expense</button>}
    </div>
    <dl className="ledger-summary" aria-live="polite">
      <div><dt>Group budget</dt><dd>{money(budgetMinor)}</dd></div>
      <div><dt>Estimated cost</dt><dd>{estimatedMinor == null ? '—' : money(estimatedMinor)}</dd></div>
      <div><dt>Spent so far</dt><dd>{money(actualMinor)}</dd></div>
      <div className={remainingMinor < 0 ? 'over' : ''}><dt>{remainingMinor < 0 ? 'Over budget' : 'Remaining'}</dt><dd>{money(Math.abs(remainingMinor))}</dd></div>
    </dl>
    {actualMinor > 0 && <ul className="button-row">{Object.entries(data.byCategory).filter(([,value]) => value > 0).map(([key,value]) =>
      <li key={key} className="pill">{categories[key]} · {money(value)}</li>)}</ul>}
    {editing && <form className="stack expense-form" onSubmit={submit}>
      <h3>{editing._id ? 'Edit expense' : 'New expense'}</h3>
      <div className="form-grid">
        <label>Description<input required name="description" placeholder="Lunch, taxi, entry tickets…" maxLength={120} defaultValue={editing.description} /></label>
        <label>Amount ({currency})<input required name="amount" type="number" inputMode="decimal" min={1 / scale} step={1 / scale} max={10000000000 / scale} defaultValue={editing._id ? editing.amountMinor / scale : ''} /></label>
        <label>Category<select name="category" defaultValue={editing.category ?? 'food'}>{Object.entries(categories).map(([key, name]) => <option value={key} key={key}>{name}</option>)}</select></label>
        <label>Date paid<input required name="date" type="date" defaultValue={editing.date ?? todayIso()} /></label>
      </div>
      <div className="button-row"><button className="button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save expense'}</button>
        <button type="button" className="button secondary" disabled={busy} onClick={() => edit(null)}>Cancel</button></div>
    </form>}
    <ErrorNotice message={error} />
    {!entries.length && !editing && <p>Record what you paid in {currency}. Estimates stay separate from your spending.</p>}
    {entries.map(row => <div key={row._id} className="expense-row">
      <div><strong>{row.description}</strong><p className="source-note">{formatDate(row.date)} · {categories[row.category]}</p></div>
      <strong>{money(row.amountMinor)}</strong>
      {!editing && <div className="button-row">{removing === row._id
        ? <><button disabled={busy} className="text-link" onClick={remove}>Confirm removal</button><button disabled={busy} onClick={() => setRemoving(null)}>Keep</button></>
        : <><button disabled={busy} className="text-link" onClick={() => edit(row)}>Edit</button><button disabled={busy} className="text-link" onClick={() => setRemoving(row._id)}>Remove</button></>}</div>}
    </div>)}
  </>;
}

export default function Expenses({ tripId }) {
  const path = '/trips/' + tripId + '/expenses';
  const load = useCallback(signal => api.get(path, { signal }), [path]);
  const { data, loading, error } = useRemote(path, load);
  return <section id="expenses" className="panel ledger">
    {loading && <Loading>Loading expenses…</Loading>}
    <ErrorNotice message={error} />
    {data && <Ledger initial={data} path={path} />}
  </section>;
}
