import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { TABLES, REFS } from "../lib/tables";
import Card from "./Card";
import Modal from "./Modal";

const PAGE_SIZE = 100;

function keyOf(table, row) {
  return Object.fromEntries(table.key.map((k) => [k, row[k]]));
}

function pretty(col) {
  return col
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .replace(/\bId\b/, "ID");
}

function show(v) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split("-");
    return `${d}/${m}/${y}`;
  }

  return String(v ?? "");
}

function Field({ col, rule = {}, value, onChange, options }) {
  col = pretty(col);
  const [typing, setTyping] = useState(false);

  const common = {
    value: value ?? "",
    onChange: (e) => onChange(e.target.value),
    required: rule.required,
    title: col,
  };

  if (rule.auto)
    return (
      <input
        {...common}
        value={show(value)}
        readOnly
        placeholder={`${col} (auto)`}
      />
    );

  if (rule.distinct) {
    const known = (options ?? []).some(([v]) => v === value);

    if (typing || (value && !known))
      return (
        <input
          {...common}
          placeholder={`${col} (new)`}
          maxLength={rule.maxLength}
          autoFocus
          onBlur={() => {
            if (!value) setTyping(false);
          }}
        />
      );

    return (
      <select
        {...common}
        onChange={(e) => {
          if (e.target.value === "__new") {
            setTyping(true);
            onChange("");
          } else onChange(e.target.value);
        }}
      >
        <option value="">{col}</option>
        {(options ?? []).map(([v]) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
        <option value="__new">+ New name…</option>
      </select>
    );
  }

  if (rule.options || rule.ref) {
    const opts = rule.options
      ? rule.options.map((o) => [o, o])
      : (options ?? []);

    return (
      <select {...common}>
        <option value="">{rule.required ? col : `${col} (optional)`}</option>
        {opts.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    );
  }

  if (rule.type === "date")
    return (
      <input
        {...common}
        value={show(value)}
        placeholder={`${col} dd/mm/yyyy`}
        pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}"
      />
    );

  `e`;

  if (rule.interval)
    return (
      <input
        {...common}
        placeholder={`${col} hh:mm:ss.sss`}
        pattern="[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?"
      />
    );

  return (
    <input
      {...common}
      placeholder={col}
      type={rule.type ?? "text"}
      min={rule.min}
      max={rule.max}
      step={rule.step}
      maxLength={rule.maxLength}
    />
  );
}

async function fetchAll(table, order) {
  let all = [];

  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order(order)
      .range(from, from + 999);

    if (error) throw error;

    all = all.concat(data);

    if (data.length < 1000) return all;
  }
}

function defaultsFor(name) {
  const fields = TABLES.find((t) => t.name === name).fields ?? {};
  return Object.fromEntries(
    Object.entries(fields).flatMap(([c, r]) =>
      "default" in r ? [[c, r.default]] : [],
    ),
  );
}

export default function TableEditor() {
  const [name, setName] = useState("season");
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);
  const [draft, setDraft] = useState(() => defaultsFor("season"));
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(null);
  const table = TABLES.find((t) => t.name === name);

  // READ
  useEffect(() => {
    let ignore = false;
    const { key } = TABLES.find((t) => t.name === name);
    let q = supabase.from(name).select("*", { count: "exact" });

    for (const k of key) q = q.order(k, { ascending: false });

    if (filter) q = q.eq(filter.col, filter.value);

    q.range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1).then(
      ({ data, error, count }) => {
        if (ignore) return;

        if (error) {
          setError(error.message);
          setRows([]);
        } else {
          setRows(data);
          setTotal(count);
        }

        setLoading(false);
      },
    );
    return () => {
      ignore = true;
    };
  }, [name, page, reload, filter]);

  const [options, setOptions] = useState({});
  const [pending, setPending] = useState(null);
  useEffect(() => {
    const t = TABLES.find((t) => t.name === name);

    const refs = Object.entries(t.fields ?? {}).filter(
      ([, r]) => r.ref || r.distinct,
    );

    Promise.all(
      refs.map(async ([col, r]) => {
        if (r.distinct) {
          const rows = await fetchAll(name, col);
          const names = [...new Set(rows.map((row) => row[col]))];
          return [col, names.map((n) => [n, n])];
        }

        const { key, label } = REFS[r.ref];
        const rows = await fetchAll(r.ref, key);
        return [
          col,
          rows.map((row) => {
            const text = String(label(row));
            return [
              row[key],
              text === String(row[key]) ? text : `${row[key]}-${text}`,
            ];
          }),
        ];
      }),
    )
      .then((pairs) => setOptions(Object.fromEntries(pairs)))
      .catch((e) => setError(e.message));
  }, [name]);

  useEffect(() => {
    const t = TABLES.find((t) => t.name === name);
    const auto = t.columns.find((c) => t.fields?.[c]?.auto);

    if (!auto) return;

    supabase
      .from(name)
      .select(auto)
      .order(auto, { ascending: false })
      .limit(1)
      .then(({ data }) =>
        setDraft((d) =>
          d[auto] != null ? d : { ...d, [auto]: (data?.[0]?.[auto] ?? 0) + 1 },
        ),
      );
  }, [name, reload]);

  function choose(n) {
    setName(n);
    setPage(0);
    setError(null);
    setDraft(defaultsFor(n));
    setEditing(null);
    setFilter(null);
    setRows([]);
    setTotal(0);
    setLoading(true);
  }

  function goTo(u) {
    setPending(null);
    choose(u.table);
    setFilter({ col: u.col, value: u.value });
  }

  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);

  async function run(request) {
    setError(null);
    const { data, error } = await request.select();

    if (error) {
      setError(error.message);
      return false;
    }

    if (data.length === 0) {
      setError("No rows changed (check RLS policies)");
      return false;
    }

    setReload((n) => n + 1);
    return true;
  }

  // DELETE
  async function remove(row) {
    setError(null);
    const uses = [];

    for (const t of TABLES) {
      for (const [col, r] of Object.entries(t.fields ?? {})) {
        if (r.ref !== name) continue;

        const { count, error } = await supabase
          .from(t.name)
          .select("*", { count: "exact", head: true })
          .eq(col, row[REFS[name].key]);

        if (error) {
          setError(error.message);
          return;
        }

        if (count)
          uses.push({
            table: t.name,
            col,
            value: row[REFS[name].key],
            text: `${count} ${t.label.toLowerCase()}`,
          });
      }
    }

    setPending({ row, uses });
  }

  async function confirmDelete() {
    const { row } = pending;
    setPending(null);

    if (await run(supabase.from(name).delete().match(keyOf(table, row))))
      reset();
  }

  function clean(obj) {
    return Object.fromEntries(
      Object.entries(obj).map(([k, v]) => {
        if (v === "") return [k, null];

        const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
        return [k, m ? `${m[3]}-${m[2]}-${m[1]}` : v]; // dd/mm/yyyy -> yyyy-mm-dd
      }),
    );
  }

  // CREATE
  async function create(e) {
    e.preventDefault();

    if (await run(supabase.from(name).insert(clean(draft))))
      setDraft(defaultsFor(name));
  }

  // UPDATE
  async function save(e) {
    e.preventDefault();

    if (
      await run(
        supabase.from(name).update(clean(draft)).match(keyOf(table, editing)),
      )
    )
      reset();
  }

  function startEdit(row) {
    setEditing(row);
    setDraft(row);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function reset() {
    setEditing(null);
    setDraft(defaultsFor(name));
    setReload((n) => n + 1);
  }

  return (
    <section className="explorer">
      <nav className="tabs">
        {TABLES.map((t) => (
          <button
            key={t.name}
            className={t.name === name ? "active" : ""}
            onClick={() => choose(t.name)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      {error && <p className="error">Error: {error}</p>}
      {loading && (
        <div className="loading-screen">
          <div className="spinner" />
          <p>Loading {table.label}…</p>
        </div>
      )}
      {!loading && (
        <>
          <Card
            title={editing ? "Edit row" : `Add to ${table.label}`}
            onSubmit={editing ? save : create}
            actions={
              editing ? (
                <>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => remove(editing)}
                  >
                    Delete
                  </button>
                  <button type="button" onClick={reset}>
                    Close
                  </button>
                  <button type="submit">Update</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={reset}>
                    Clear
                  </button>
                  <button type="submit">Add</button>
                </>
              )
            }
          >
            <div className="card-grid">
              {table.columns.map((c) => {
                const rule = table.fields?.[c];
                const locked = editing && table.key.includes(c);
                return (
                  <label key={c}>
                    <span>{pretty(c)}</span>
                    <Field
                      col={c}
                      rule={locked ? { ...rule, auto: true } : rule}
                      value={draft[c]}
                      options={options[c]}
                      onChange={(v) => setDraft({ ...draft, [c]: v })}
                    />
                  </label>
                );
              })}
            </div>
          </Card>
          {filter && (
            <div className="filter-bar">
              Showing {pretty(filter.col)} = {filter.value}
              <button
                type="button"
                onClick={() => {
                  setFilter(null);
                  setPage(0);
                }}
              >
                ✕
              </button>
            </div>
          )}
          <div className="pager">
            <button disabled={page === 0} onClick={() => setPage(page - 1)}>
              Prev
            </button>
            <span className="muted">
              {total} rows · page {page + 1} of {lastPage + 1}
            </span>
            <button
              disabled={page === lastPage}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  {table.columns.map((c) => (
                    <th key={c}>{pretty(c)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const id = JSON.stringify(keyOf(table, row));

                  const isEditing =
                    editing && id === JSON.stringify(keyOf(table, editing));

                  return (
                    <tr
                      key={id}
                      className={isEditing ? "editing" : ""}
                      onClick={() => startEdit(row)}
                    >
                      {table.columns.map((c) => (
                        <td key={c}>{show(row[c])}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {pending && (
        <Modal
          title="Delete this row?"
          onClose={() => setPending(null)}
          actions={
            <>
              <button onClick={() => setPending(null)}>Cancel</button>
              {pending.uses.length === 0 && (
                <button className="danger" onClick={confirmDelete}>
                  Delete
                </button>
              )}
            </>
          }
        >
          <p className="muted">
            {table.columns.map((c) => show(pending.row[c])).join(" · ")}
          </p>
          {pending.uses.length > 0 ? (
            <>
              <p>This row can't be deleted. These rows still point to it:</p>
              <ul>
                {pending.uses.map((u) => (
                  <li key={u.text}>
                    {u.text}{" "}
                    <button
                      type="button"
                      className="link"
                      onClick={() => goTo(u)}
                    >
                      View
                    </button>
                  </li>
                ))}
              </ul>
              <p className="muted">Delete or change those first.</p>
            </>
          ) : (
            <p>Nothing else uses this row. This can't be undone.</p>
          )}
        </Modal>
      )}
    </section>
  );
}
