import { useEffect, useState } from "react";
import SCHEMA from "../../db/schema/innerjoined_schema.sql?raw";

const COLUMNS_SQL = `
SELECT c.relname AS table_name,
       a.attname AS column_name,
       format_type(a.atttypid, a.atttypmod) AS type,
       a.attnotnull AS not_null,
       COALESCE(a.attnum = ANY (i.indkey), false) AS pk
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
LEFT JOIN pg_index i ON i.indrelid = c.oid AND i.indisprimary
WHERE c.relkind = 'r'
ORDER BY c.oid, a.attnum;
`;

const FKS_SQL = `
SELECT c.conrelid::regclass::text AS table_name,
       a.attname AS column_name,
       c.confrelid::regclass::text AS ref_table,
       r.attname AS ref_column
FROM pg_constraint c
CROSS JOIN LATERAL unnest(c.conkey, c.confkey) AS k(col, ref)
JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.col
JOIN pg_attribute r ON r.attrelid = c.confrelid AND r.attnum = k.ref
WHERE c.contype = 'f';
`;

const CONSTRAINTS_SQL = `
SELECT c.conrelid::regclass::text AS table_name,
       c.conname AS name,
       c.contype::text AS type,
       pg_get_constraintdef(c.oid) AS def
FROM pg_constraint c
JOIN pg_namespace n ON n.oid = c.connamespace AND n.nspname = 'public'
WHERE c.contype IN ('p', 'f', 'u', 'c')
ORDER BY c.conrelid, position(c.contype::text IN 'pfuc'), c.conname;
`;

const TRIGGERS_SQL = `
SELECT t.tgrelid::regclass::text AS table_name,
       t.tgname AS name,
       p.proname AS func
FROM pg_trigger t
JOIN pg_proc p ON p.oid = t.tgfoid
WHERE NOT t.tgisinternal
ORDER BY t.tgrelid, t.tgname;
`;

function shortType(t) {
  return t.replace("character varying", "varchar");
}

const KINDS = { p: "PK", f: "FK", u: "UNIQUE", c: "CHECK" };

const SOURCE = new Map(
  [...SCHEMA.matchAll(/ADD CONSTRAINT\s+(\w+)\s+([\s\S]*?);/g)].map(
    ([, name, body]) => [name, body.replace(/\s+/g, " ").trim()],
  ),
);

function ruleText(k) {
  const text = (SOURCE.get(k.name) ?? k.def).replace(
    /^(PRIMARY KEY|FOREIGN KEY|UNIQUE|CHECK)\s*/,
    "",
  );

  if (k.type === "f")
    return text.replace(
      /^\((.*?)\)\s*REFERENCES\s+(\S+?\(.*?\)).*$/,
      "$1 → $2",
    );

  return text.replace(/^\((.*)\)$/, "$1");
}

export default function SchemaPanel({ db, onPick }) {
  const [tables, setTables] = useState([]);
  const [open, setOpen] = useState({});

  useEffect(() => {
    if (!db) return;

    Promise.all([
      db.query(COLUMNS_SQL),
      db.query(FKS_SQL),
      db.query(CONSTRAINTS_SQL),
      db.query(TRIGGERS_SQL),
    ]).then(([cols, fks, cons, trigs]) => {
      const byName = new Map();

      for (const r of cols.rows) {
        if (!byName.has(r.table_name))
          byName.set(r.table_name, {
            name: r.table_name,
            columns: [],
            constraints: [],
            triggers: [],
          });

        byName.get(r.table_name).columns.push(r);
      }

      for (const r of fks.rows) {
        const col = byName
          .get(r.table_name)
          ?.columns.find((c) => c.column_name === r.column_name);

        if (col) col.fk = `${r.ref_table}.${r.ref_column}`;
      }

      for (const r of cons.rows) byName.get(r.table_name)?.constraints.push(r);

      for (const r of trigs.rows) byName.get(r.table_name)?.triggers.push(r);

      setTables([...byName.values()]);
    });
  }, [db]);

  function toggle(name) {
    setOpen({ ...open, [name]: !open[name] });
  }

  return (
    <aside className="schema-panel">
      <h3>Tables</h3>

      {!db && <p className="muted">Loading…</p>}

      {tables.map((t) => (
        <div key={t.name}>
          <button
            type="button"
            className="schema-name"
            aria-expanded={!!open[t.name]}
            onClick={() => toggle(t.name)}
          >
            <span>{open[t.name] ? "▾" : "▸"}</span>
            {t.name}
          </button>

          {open[t.name] && (
            <>
              <ul>
                {t.columns.map((c) => (
                  <li key={c.column_name}>
                    <button
                      type="button"
                      className="schema-col"
                      title={c.not_null ? "NOT NULL" : "Nullable"}
                      onClick={() => onPick(c.column_name)}
                    >
                      {c.pk && <span className="pk">PK</span>}
                      {c.fk && (
                        <span className="fk" title={`References ${c.fk}`}>
                          FK
                        </span>
                      )}
                      {c.column_name}
                    </button>
                    <span className="schema-type">{shortType(c.type)}</span>
                  </li>
                ))}
              </ul>

              {t.constraints.length > 0 && (
                <>
                  <h4>Constraints</h4>
                  <ul className="schema-rules">
                    {t.constraints.map((k) => (
                      <li key={k.name} title={k.name}>
                        <span className={`kind kind-${k.type}`}>
                          {KINDS[k.type]}
                        </span>
                        <code>{ruleText(k)}</code>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {t.triggers.length > 0 && (
                <>
                  <h4>Triggers</h4>
                  <ul className="schema-rules">
                    {t.triggers.map((g) => (
                      <li key={g.name} title={g.func}>
                        <code>{g.name}</code>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </div>
      ))}
    </aside>
  );
}
