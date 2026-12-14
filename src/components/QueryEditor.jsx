import { useEffect, useRef, useState } from "react";
import { PGlite } from "@electric-sql/pglite";
import { supabase } from "../lib/supabase";
import SCHEMA from "../../db/schema/innerjoined_schema.sql?raw";

const TABLES = [
  { name: "season", key: ["year"] },
  { name: "circuit", key: ["circuit_id"] },
  { name: "team", key: ["team_id"] },
  { name: "driver", key: ["driver_id"] },
  { name: "grand_prix", key: ["grand_prix_id"] },
  { name: "vehicle", key: ["vehicle_id"] },
  { name: "employ", key: ["team_id", "driver_id", "start_date"] },
  { name: "engine_supplier", key: ["team_id", "year"] },
  { name: "grand_prix_result", key: ["driver_id", "grand_prix_id"] },
];

const PAGE_SIZE = 1000;
const SHOW_MAX = 500;

async function fetchAll({ name, key }) {
  let all = [];
  let from = 0;

  while (true) {
    let q = supabase.from(name).select("*");

    for (const col of key) q = q.order(col);

    const { data, error } = await q.range(from, from + PAGE_SIZE - 1);

    if (error) throw new Error(`${name}: ${error.message}`);

    all = all.concat(data);

    if (data.length < PAGE_SIZE) return all;

    from += PAGE_SIZE;
  }
}

function show(v) {
  if (v === null || v === undefined) return "NULL";

  if (v instanceof Date) return v.toISOString().slice(0, 10);

  if (v instanceof Object) return JSON.stringify(v);

  return String(v);
}

export default function QueryEditor() {
  const dbRef = useRef(null);
  const [status, setStatus] = useState("Loading…");
  const [ready, setReady] = useState(false);

  const [sql, setSql] = useState(
    "SELECT d.first_name, d.last_name, SUM(r.points) AS points\n" +
      "FROM driver d\n" +
      "JOIN grand_prix_result r ON r.driver_id = d.driver_id\n" +
      "GROUP BY d.driver_id, d.first_name, d.last_name\n" +
      "ORDER BY points DESC\n" +
      "LIMIT 10;",
  );

  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [ms, setMs] = useState(null);

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const db = new PGlite();
        await db.exec(SCHEMA);
        await db.exec("SET session_replication_role = replica;");

        for (const table of TABLES) {
          if (ignore) return;

          setStatus(`Loading ${table.name}…`);
          const rows = await fetchAll(table);
          await db.query(
            `INSERT INTO ${table.name} SELECT * FROM json_populate_recordset(null::${table.name}, $1)`,
            [JSON.stringify(rows)],
          );
        }

        await db.exec("SET session_replication_role = DEFAULT;");

        if (ignore) return;

        dbRef.current = db;
        setStatus("Ready");
        setReady(true);
      } catch (e) {
        if (!ignore) setStatus(`Load failed: ${e.message}`);
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, []);

  async function run() {
    if (!dbRef.current) return;

    setError(null);
    const start = performance.now();

    try {
      const results = await dbRef.current.exec(sql);
      setResult(results[results.length - 1] ?? null);
      setMs(Math.round(performance.now() - start));
    } catch (e) {
      setResult(null);
      setError(e.message);
    }
  }

  function onKey(e) {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      run();
    }
  }

  const columns = result?.fields?.map((f) => f.name) ?? [];
  const rows = result?.rows ?? [];

  return (
    <section className="explorer">
      <p className="muted">{status}</p>

      <textarea
        value={sql}
        onChange={(e) => setSql(e.target.value)}
        onKeyDown={onKey}
        rows={8}
        spellCheck={false}
        style={{ width: "100%", fontFamily: "monospace", fontSize: "14px" }}
      />

      <div className="pager">
        <button onClick={run} disabled={!ready}>
          Run (⌘↵)
        </button>
        {result && (
          <span className="muted">
            {rows.length} row{rows.length === 1 ? "" : "s"} in {ms} ms
            {rows.length > SHOW_MAX && ` (showing first ${SHOW_MAX})`}
          </span>
        )}
      </div>

      {error && <p className="error">Error: {error}</p>}

      {result && columns.length > 0 && (
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, SHOW_MAX).map((row, i) => (
              <tr key={i}>
                {columns.map((c) => (
                  <td key={c}>{show(row[c])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
