import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { REFS, TABLES } from "../lib/tables";
import { loadDistinct, loadOptions, pretty, show } from "../lib/fields";
import { applyFilters, blankFilter } from "../lib/filters";
import FilterPanel from "./FilterPanel";
import Modal from "./Modal";
import { Pager, TableBar } from "./Paging";

export default function DataExplorer() {
  const [name, setName] = useState("season");
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(100);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState([]);
  const [options, setOptions] = useState({});
  const [values, setValues] = useState({});
  const [detail, setDetail] = useState(null);
  const table = TABLES.find((t) => t.name === name);
  const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1);

  function choose(n) {
    setName(n);
    setPage(0);
    setFilters([]);
    setRows([]);
    setTotal(0);
    setError(null);
    setLoading(true);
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

  async function openRow(row) {
    const uses = [];

    if (REFS[name]) {
      const id = row[REFS[name].key];

      const checks = TABLES.flatMap((t) =>
        Object.entries(t.fields ?? {}).flatMap(([col, r]) =>
          r.ref === name ? [{ t, col }] : [],
        ),
      );

      const results = await Promise.all(
        checks.map(({ t, col }) =>
          supabase
            .from(t.name)
            .select("*", { count: "exact", head: true })
            .eq(col, id),
        ),
      );

      checks.forEach(({ t, col }, i) => {
        if (results[i].count)
          uses.push({
            table: t.name,
            col,
            value: id,
            text: `${results[i].count} ${t.label.toLowerCase()}`,
          });
      });
    }

    setDetail({ row, uses });
  }

  // Jump to another table, filtered to the linked rows
  function viewLinked(tableName, col, value) {
    const t = TABLES.find((t) => t.name === tableName);

    setDetail(null);
    choose(tableName);
    setFilters([{ ...blankFilter(t, col), op: "eq", value: String(value) }]);
  }

  useEffect(() => {
    loadOptions(name)
      .then(setOptions)
      .catch((e) => setError(e.message));
  }, [name]);

  useEffect(() => {
    loadDistinct(name)
      .then(setValues)
      .catch((e) => setError(e.message));
  }, [name]);

  useEffect(() => {
    let ignore = false;
    const t = TABLES.find((t) => t.name === name);
    let q = supabase.from(name).select("*", { count: "exact" });

    for (const k of t.key) q = q.order(k);

    q = applyFilters(q, filters);

    q.range(page * pageSize, page * pageSize + pageSize - 1).then(
      ({ data, error, count }) => {
        if (ignore) return;

        if (error) {
          setError(error.message);
          setRows([]);
        } else {
          setError(null);
          setRows(data);
          setTotal(count);
        }

        setLoading(false);
      },
    );

    return () => {
      ignore = true;
    };
  }, [name, page, pageSize, filters]);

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
            {" "}
            <thead>
              <tr>
                {table.columns.map((c) => (
                  <th key={c}>{pretty(c)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={table.key.map((k) => row[k]).join("|")}
                  onClick={() => openRow(row)}
                >
                  {table.columns.map((c) => (
                    <td key={c}>{show(row[c])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && <Pager page={page} lastPage={lastPage} onPage={turnPage} />}

      {detail && (
        <Modal
          title={`${table.label} row`}
          onClose={() => setDetail(null)}
          actions={<button onClick={() => setDetail(null)}>Close</button>}
        >
          <dl className="row-detail">
            {table.columns.map((c) => {
              const ref = table.fields?.[c]?.ref;
              const v = detail.row[c];

              const label = options[c]?.find(
                ([o]) => String(o) === String(v),
              )?.[1];

              return (
                <div key={c}>
                  <dt>{pretty(c)}</dt>
                  <dd>
                    {label ?? show(v)}
                    {ref && v != null && (
                      <button
                        type="button"
                        className="link"
                        onClick={() => viewLinked(ref, REFS[ref].key, v)}
                      >
                        View
                      </button>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
          {detail.uses.length > 0 && (
            <>
              <p>Linked from:</p>
              <ul>
                {detail.uses.map((u) => (
                  <li key={`${u.table}.${u.col}`}>
                    {u.text}{" "}
                    <button
                      type="button"
                      className="link"
                      onClick={() => viewLinked(u.table, u.col, u.value)}
                    >
                      View
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {REFS[name] && detail.uses.length === 0 && (
            <p className="muted">Nothing else links to this row.</p>
          )}
        </Modal>
      )}
    </section>
  );
}
