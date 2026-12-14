import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { TABLES, REFS } from "../lib/tables";
import { loadDistinct, loadOptions, pretty, show } from "../lib/fields";
import { applyFilters, blankFilter } from "../lib/filters";
import Card from "./Card";
import Modal from "./Modal";
import Field from "./Field";
import FilterPanel from "./FilterPanel";
import { Pager, TableBar } from "./Paging";

function keyOf(table, row) {
  return Object.fromEntries(table.key.map((k) => [k, row[k]]));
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
  const [pageSize, setPageSize] = useState(100);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);
  const [draft, setDraft] = useState(() => defaultsFor("season"));
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState([]);
  const [options, setOptions] = useState({});
  const [values, setValues] = useState({});
  const [pending, setPending] = useState(null);
  const table = TABLES.find((t) => t.name === name);
  const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1);

  // READ
  useEffect(() => {
    let ignore = false;
    const { key } = TABLES.find((t) => t.name === name);
    let q = supabase.from(name).select("*", { count: "exact" });

    for (const k of key) q = q.order(k, { ascending: false });

    q = applyFilters(q, filters);

    q.range(page * pageSize, page * pageSize + pageSize - 1).then(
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
  }, [name, page, pageSize, reload, filters]);

  useEffect(() => {
    loadOptions(name)
      .then(setOptions)
      .catch((e) => setError(e.message));
  }, [name]);

  useEffect(() => {
    loadDistinct(name)
      .then(setValues)
      .catch((e) => setError(e.message));
  }, [name, reload]);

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
    setFilters([]);
    setRows([]);
    setTotal(0);
    setLoading(true);
  }

  function goTo(u) {
    const t = TABLES.find((t) => t.name === u.table);

    setPending(null);
    choose(u.table);
    setFilters([{ ...blankFilter(t, u.col), op: "eq", value: u.value }]);
  }

  function changeFilters(f) {
    setFilters(f);
    setPage(0);
    setLoading(true);
  }

  function turnPage(p) {
    setPage(p);
    setLoading(true);
  }

  function changeSize(n) {
    setPageSize(n);
    setPage(0);
    setLoading(true);
  }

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
        return [k, m ? `${m[3]}-${m[2]}-${m[1]}` : v];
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
            disabled={t.name === name}
            onClick={() => choose(t.name)}
          >
            {t.label}
          </button>
        ))}
      </nav>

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

      <FilterPanel
        key={name}
        table={table}
        options={options}
        values={values}
        filters={filters}
        onChange={changeFilters}
      />

      {error && <p className="error">Error: {error}</p>}

      <TableBar
        total={total}
        active={filters.length}
        pageSize={pageSize}
        onPageSize={changeSize}
      />

      {loading ? (
        <div className="loading-screen">
          <div className="spinner" />
          <p>Loading {table.label}…</p>
        </div>
      ) : rows.length === 0 ? (
        <p className="muted">No matching rows.</p>
      ) : (
        <div className="table-wrap">
          <table className="data-table clickable">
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
      )}

      {!loading && <Pager page={page} lastPage={lastPage} onPage={turnPage} />}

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
