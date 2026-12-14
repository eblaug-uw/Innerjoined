import { useEffect, useRef, useState } from "react";
import { getStatus, loadQueryDb, onStatus } from "../lib/queryDb";
import SchemaPanel from "./SchemaPanel";

const SHOW_MAX = 500;

function show(v) {
  if (v === null || v === undefined) return "NULL";

  if (v instanceof Date) return v.toISOString().slice(0, 10);

  if (v instanceof Object) return JSON.stringify(v);

  return String(v);
}

async function timed(fn) {
  const start = performance.now();
  const value = await fn();

  return [value, Math.round(performance.now() - start)];
}

export default function QueryEditor() {
  const editorRef = useRef(null);
  const [db, setDb] = useState(null);
  const [status, setStatus] = useState(getStatus);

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
  const [editorHeight, setEditorHeight] = useState(220);

  useEffect(() => {
    let ignore = false;
    const stop = onStatus(setStatus);

    loadQueryDb()
      .then((d) => {
        if (!ignore) setDb(d);
      })
      .catch(() => {});

    return () => {
      ignore = true;
      stop();
    };
  }, []);

  async function run() {
    if (!db) return;

    setError(null);

    try {
      const [results, took] = await timed(() => db.exec(sql));
      setResult(results[results.length - 1] ?? null);
      setMs(took);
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

  function insert(text) {
    const el = editorRef.current;
    const start = el.selectionStart;

    setSql(sql.slice(0, start) + text + sql.slice(el.selectionEnd));

    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = start + text.length;
    });
  }

  function resizeTo(h) {
    setEditorHeight(Math.min(Math.max(h, 80), window.innerHeight - 250));
  }

  function startDrag(e) {
    e.preventDefault();
    const startY = e.clientY;
    const startH = editorHeight;

    function move(ev) {
      resizeTo(startH + ev.clientY - startY);
    }

    function end() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
    }

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
  }

  function nudge(e) {
    if (e.key === "ArrowUp") resizeTo(editorHeight - 20);

    if (e.key === "ArrowDown") resizeTo(editorHeight + 20);
  }

  const columns = result?.fields?.map((f) => f.name) ?? [];
  const rows = result?.rows ?? [];

  return (
    <section className="query-page">
      <SchemaPanel db={db} onPick={insert} />

      <div className="query-editor">
        <textarea
          ref={editorRef}
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          onKeyDown={onKey}
          style={{ height: editorHeight }}
          spellCheck={false}
          aria-label="SQL query"
        />

        <div className="query-toolbar">
          <span
            className={status.startsWith("Load failed") ? "error" : "muted"}
          >
            {status}
          </span>
          <button onClick={() => run()} disabled={!db}>
            Run ↵
          </button>
        </div>
      </div>

      <div
        className="query-divider"
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize editor"
        tabIndex={0}
        onPointerDown={startDrag}
        onKeyDown={nudge}
      />
      <div className="query-results">
        {error ? (
          <p className="error">Error: {error}</p>
        ) : columns.length > 0 ? (
          <>
            <div className="query-results-bar">
              <span>
                {rows.length} row{rows.length === 1 ? "" : "s"} in {ms} ms
              </span>
              {rows.length > SHOW_MAX && <span>Showing first {SHOW_MAX}</span>}
            </div>

            <div className="table-wrap">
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
            </div>
          </>
        ) : (
          <p className="query-empty">
            {result
              ? `Done in ${ms} ms, no rows returned`
              : "Run a query to see results"}
          </p>
        )}
      </div>
      <div className="floor-trim" />
    </section>
  );
}
