import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const SOURCES = [
  { id: "season", label: "Seasons", key: ["year"] },
  { id: "circuit", label: "Circuits", key: ["circuit_id"] },
  { id: "team", label: "Teams", key: ["team_id"] },
  { id: "driver", label: "Drivers", key: ["driver_id"] },
  { id: "grand_prix", label: "Races", key: ["grand_prix_id"] },
  { id: "vehicle", label: "Vehicles", key: ["vehicle_id"] },
  {
    id: "employ",
    label: "Contracts",
    key: ["team_id", "driver_id", "start_date"],
  },
  { id: "engine_supplier", label: "Engines", key: ["team_id", "year"] },
  {
    id: "grand_prix_result",
    label: "Results",
    key: ["grand_prix_id", "driver_id"],
  },
];

const PAGE_SIZE = 1000;

export default function DataExplorer() {
  const [source, setSource] = useState("season");
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  function choose(id) {
    setSource(id);
    setPage(0);
    setLoading(true);
    setError(null);
  }

  function goTo(p) {
    setPage(p);
    setLoading(true);
  }

  useEffect(() => {
    let ignore = false;
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    let query = supabase.from(source).select("*", { count: "exact" });

    for (const col of SOURCES.find((s) => s.id === source).key) {
      query = query.order(col);
    }

    query.range(from, to).then(({ data, error, count }) => {
      if (ignore) return;

      if (error) setError(error.message);
      else {
        setRows(data);
        setTotal(count);
      }

      setLoading(false);
    });
    return () => {
      ignore = true;
    };
  }, [source, page]);

  const columns = rows.length ? Object.keys(rows[0]) : [];
  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);

  return (
    <section className="explorer">
      <nav className="tabs">
        {SOURCES.map((s) => (
          <button
            key={s.id}
            className={s.id === source ? "active" : ""}
            onClick={() => choose(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>

      {total > PAGE_SIZE && (
        <div className="pager">
          <button disabled={page === 0} onClick={() => goTo(page - 1)}>
            Prev
          </button>
          <span className="muted">
            {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of{" "}
            {total}
          </span>
          <button disabled={page === lastPage} onClick={() => goTo(page + 1)}>
            Next
          </button>
        </div>
      )}

      {error && <p className="error">Error: {error}</p>}
      {loading && <p className="muted">Loading…</p>}
      {!loading && !error && rows.length === 0 && (
        <p className="muted">No rows.</p>
      )}

      {!loading && !error && rows.length > 0 && (
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {columns.map((c) => (
                  <td key={c}>{row[c]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
