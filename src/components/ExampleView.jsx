import { useEffect, useState } from "react";
import { loadQueryDb } from "../lib/queryDb";
import { REFS } from "../lib/tables";
import { pretty, show } from "../lib/fields";

function cell(v) {
  if (v === null || v === undefined) return "";

  if (v instanceof Date) return show(v.toISOString().slice(0, 10));

  return show(v);
}

export default function ExampleView({ example }) {
  const { param } = example;
  const [db, setDb] = useState(null);
  const [options, setOptions] = useState([]);
  const [value, setValue] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let ignore = false;

    loadQueryDb()
      .then(async (d) => {
        const res = await d.query(
          `SELECT * FROM ${param.table} ORDER BY ${param.order}`,
        );

        if (ignore) return;

        const ref = REFS[param.table];
        const opts = res.rows.map((r) => [r[ref.key], ref.label(r)]);

        setDb(d);
        setOptions(opts);
        setValue(opts[0]?.[0] ?? "");
      })
      .catch((e) => {
        if (!ignore) setError(e.message);
      });

    return () => {
      ignore = true;
    };
  }, [param]);

  useEffect(() => {
    if (!db || value === "") return;

    let ignore = false;

    db.query(
      example.sql.replace(/@\w+/g, () => "$1"),
      [value],
    )
      .then((res) => {
        if (ignore) return;

        setResult(res);
        setError(null);
      })
      .catch((e) => {
        if (!ignore) setError(e.message);
      });

    return () => {
      ignore = true;
    };
  }, [db, value, example.sql]);

  const columns = result?.fields.map((f) => f.name) ?? [];

  return (
    <div className="example">
      <p className="example-kind">{example.kind} query</p>
      <h2>{example.title}</h2>
      <p className="muted">{example.purpose}</p>

      <label className="example-param">
        {param.label}
        <select
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={!db}
        >
          {options.map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <pre className="example-sql">{example.sql}</pre>

      {error && <p className="error">Error: {error}</p>}

      {!db && !error && <p className="muted">Loading…</p>}

      {result &&
        (result.rows.length === 0 ? (
          <p className="muted">No rows.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c}>{pretty(c)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row, i) => (
                  <tr key={i}>
                    {columns.map((c) => (
                      <td key={c}>{cell(row[c])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
    </div>
  );
}
