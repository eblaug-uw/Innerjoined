import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { TABLES } from '../lib/tables';

const PAGE_SIZE = 100;


function keyOf(table, row) {
  return Object.fromEntries(table.key.map((k) => [k, row[k]]));
}

export default function TableEditor() {
  const [name, setName] = useState('season');
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0); 
  const [draft, setDraft] = useState({});
  const [editing, setEditing] = useState(null); 
  const [edit, setEdit] = useState({});
  const [loading, setLoading] = useState(true);

  const table = TABLES.find((t) => t.name === name);

  // READ
  useEffect(() => {
    let ignore = false;
    const { key } = TABLES.find((t) => t.name === name);
    let q = supabase.from(name).select('*', { count: 'exact' });
    for (const k of key) q = q.order(k);
    q.range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1)
      .then(({ data, error, count }) => {
        if (ignore) return;
        if (error) { setError(error.message); setRows([]); }
        else { setRows(data); setTotal(count); }
        setLoading(false);
      });
    return () => { ignore = true; };
  }, [name, page, reload]);

  function choose(n) {
  setName(n); setPage(0); setError(null); setDraft({}); setEditing(null);
  setRows([]); setTotal(0); setLoading(true);
 }

  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);

  async function run(request) {
  setError(null);
  const { data, error } = await request.select();
  if (error) { setError(error.message); return false; }
  if (data.length === 0) { setError('No rows changed (check RLS policies)'); return false; }
  setReload((n) => n + 1);
  return true;
}

// DELETE
async function remove(row) {
  if (!confirm('Delete this row?')) return;
  await run(supabase.from(name).delete().match(keyOf(table, row)));
}


function clean(obj) {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, v === '' ? null : v]));
}

// CREATE
async function create(e) {
  e.preventDefault();
  if (await run(supabase.from(name).insert(clean(draft)))) setDraft({});
}
// UPDATE
async function save(row) {
  if (await run(supabase.from(name).update(clean(edit)).match(keyOf(table, row)))) setEditing(null);
}
  return (
    <section className="explorer">
      <nav className="tabs">
        {TABLES.map((t) => (
          <button key={t.name} className={t.name === name ? 'active' : ''} onClick={() => choose(t.name)}>
            {t.label}
          </button>
        ))}
      </nav>
      {error && <p className="error">Error: {error}</p>}
{loading && <p className="muted">Loading…</p>}
<form onSubmit={create} className="pager"></form>

      {error && <p className="error">Error: {error}</p>}
        <form onSubmit={create} className="pager">
  {table.columns.map((c) => (
    <input key={c} placeholder={c} value={draft[c] ?? ''}
      onChange={(e) => setDraft({ ...draft, [c]: e.target.value })} />
  ))}
  <button type="submit">Add</button>
</form>
      <div className="pager">
        <button disabled={page === 0} onClick={() => setPage(page - 1)}>Prev</button>
        <span className="muted">{total} rows · page {page + 1} of {lastPage + 1}</span>
        <button disabled={page === lastPage} onClick={() => setPage(page + 1)}>Next</button>
      </div>
      <table className="data-table">
  <thead>
    <tr>{table.columns.map((c) => <th key={c}>{c}</th>)}<th /></tr>
  </thead>
  <tbody>
{rows.map((row) => {
  const id = JSON.stringify(keyOf(table, row));
  const isEditing = id === editing;
  return (
    <tr key={id}>
      {table.columns.map((c) => (
        <td key={c}>
          {isEditing
            ? <input value={edit[c] ?? ''} onChange={(e) => setEdit({ ...edit, [c]: e.target.value })} />
            : String(row[c] ?? '')}
        </td>
      ))}
      <td>
        {isEditing ? (
          <>
            <button onClick={() => save(row)}>Save</button>
            <button onClick={() => setEditing(null)}>Cancel</button>
          </>
        ) : (
          <>
            <button onClick={() => { setEditing(id); setEdit(row); }}>Edit</button>
            <button onClick={() => remove(row)}>Delete</button>
          </>
        )}
      </td>
    </tr>
  );
})}     
</tbody>
</table>
</section>
);
}
