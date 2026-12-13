import { useEffect, useRef, useState } from "react";
import { PGlite } from "@electric-sql/pglite";
import { supabase } from "../lib/supabase";


const SCHEMA = `
CREATE TABLE season (
  year INTEGER, start_date DATE, end_date DATE, points_system VARCHAR(256)
);
CREATE TABLE circuit (
  circuit_id INTEGER, name VARCHAR(64), type VARCHAR(9), length_per_lap NUMERIC(6,3),
  number_of_turns INTEGER, country VARCHAR(64), city VARCHAR(64), lap_record INTERVAL
);
CREATE TABLE team (
  team_id INTEGER, name VARCHAR(64), principal_first_name VARCHAR(32),
  principal_last_name VARCHAR(32), founded_year INTEGER, country VARCHAR(64), city VARCHAR(64)
);
CREATE TABLE driver (
  driver_id INTEGER, first_name VARCHAR(32), last_name VARCHAR(32),
  nationality VARCHAR(32), date_of_birth DATE, car_number INTEGER
);
CREATE TABLE grand_prix (
  grand_prix_id INTEGER, year INTEGER, circuit_id INTEGER, name VARCHAR(64),
  date DATE, weather VARCHAR(5), laps INTEGER, round INTEGER
);
CREATE TABLE vehicle (
  vehicle_id INTEGER, team_id INTEGER, model_year INTEGER, chassis_name VARCHAR(32),
  chassis_number VARCHAR(16), engine_model VARCHAR(64), weight NUMERIC(6,2)
);
CREATE TABLE employ (
  team_id INTEGER, driver_id INTEGER, start_date DATE, end_date DATE
);
CREATE TABLE engine_supplier (
  team_id INTEGER, year INTEGER, name VARCHAR(64)
);
CREATE TABLE grand_prix_result (
  driver_id INTEGER, grand_prix_id INTEGER, vehicle_id INTEGER,
  fastest_lap INTERVAL, total_time INTERVAL, laps_completed INTEGER,
  grid_position INTEGER, finish_position INTEGER, status VARCHAR(8), points NUMERIC(5,2)
);

ALTER TABLE season ADD CONSTRAINT season_pk PRIMARY KEY (year);
ALTER TABLE season ALTER COLUMN start_date    SET NOT NULL;
ALTER TABLE season ALTER COLUMN end_date      SET NOT NULL;
ALTER TABLE season ALTER COLUMN points_system SET NOT NULL;
ALTER TABLE season ADD CONSTRAINT season_year_chk  CHECK (year >= 1950);
ALTER TABLE season ADD CONSTRAINT season_dates_chk CHECK (end_date > start_date);

ALTER TABLE circuit ADD CONSTRAINT circuit_pk PRIMARY KEY (circuit_id);
ALTER TABLE circuit ALTER COLUMN name            SET NOT NULL;
ALTER TABLE circuit ALTER COLUMN type            SET NOT NULL;
ALTER TABLE circuit ALTER COLUMN length_per_lap  SET NOT NULL;
ALTER TABLE circuit ALTER COLUMN number_of_turns SET NOT NULL;
ALTER TABLE circuit ALTER COLUMN country         SET NOT NULL;
ALTER TABLE circuit ALTER COLUMN city            SET NOT NULL;
ALTER TABLE circuit ADD CONSTRAINT circuit_name_uq        UNIQUE (name);
ALTER TABLE circuit ADD CONSTRAINT circuit_type_chk       CHECK (type IN ('Permanent', 'Street', 'Hybrid'));
ALTER TABLE circuit ADD CONSTRAINT circuit_length_chk     CHECK (length_per_lap > 0);
ALTER TABLE circuit ADD CONSTRAINT circuit_turns_chk      CHECK (number_of_turns > 0);
ALTER TABLE circuit ADD CONSTRAINT circuit_lap_record_chk CHECK (lap_record > INTERVAL '0');

ALTER TABLE team ADD CONSTRAINT team_pk PRIMARY KEY (team_id);
ALTER TABLE team ALTER COLUMN name         SET NOT NULL;
ALTER TABLE team ALTER COLUMN founded_year SET NOT NULL;
ALTER TABLE team ALTER COLUMN country      SET NOT NULL;
ALTER TABLE team ALTER COLUMN city         SET NOT NULL;
ALTER TABLE team ADD CONSTRAINT team_founded_chk CHECK (founded_year >= 1900);

ALTER TABLE driver ADD CONSTRAINT driver_pk PRIMARY KEY (driver_id);
ALTER TABLE driver ALTER COLUMN first_name    SET NOT NULL;
ALTER TABLE driver ALTER COLUMN last_name     SET NOT NULL;
ALTER TABLE driver ALTER COLUMN nationality   SET NOT NULL;
ALTER TABLE driver ALTER COLUMN date_of_birth SET NOT NULL;
ALTER TABLE driver ADD CONSTRAINT driver_car_number_chk CHECK (car_number BETWEEN 0 AND 99);

ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_pk PRIMARY KEY (grand_prix_id);
ALTER TABLE grand_prix ALTER COLUMN year       SET NOT NULL;
ALTER TABLE grand_prix ALTER COLUMN circuit_id SET NOT NULL;
ALTER TABLE grand_prix ALTER COLUMN name       SET NOT NULL;
ALTER TABLE grand_prix ALTER COLUMN date       SET NOT NULL;
ALTER TABLE grand_prix ALTER COLUMN laps       SET NOT NULL;
ALTER TABLE grand_prix ALTER COLUMN round      SET NOT NULL;
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_year_round_uq UNIQUE (year, round);
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_round_chk   CHECK (round > 0);
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_laps_chk    CHECK (laps > 0);
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_weather_chk CHECK (weather IN ('Dry', 'Wet', 'Mixed'));
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_year_fk
  FOREIGN KEY (year) REFERENCES season(year) ON DELETE RESTRICT;
ALTER TABLE grand_prix ADD CONSTRAINT grand_prix_circuit_fk
  FOREIGN KEY (circuit_id) REFERENCES circuit(circuit_id) ON DELETE RESTRICT;

ALTER TABLE vehicle ADD CONSTRAINT vehicle_pk PRIMARY KEY (vehicle_id);
ALTER TABLE vehicle ALTER COLUMN team_id      SET NOT NULL;
ALTER TABLE vehicle ALTER COLUMN model_year   SET NOT NULL;
ALTER TABLE vehicle ALTER COLUMN chassis_name SET NOT NULL;
ALTER TABLE vehicle ADD CONSTRAINT vehicle_chassis_number_uq UNIQUE (chassis_number);
ALTER TABLE vehicle ADD CONSTRAINT vehicle_model_year_chk    CHECK (model_year >= 1950);
ALTER TABLE vehicle ADD CONSTRAINT vehicle_weight_chk        CHECK (weight > 0);
ALTER TABLE vehicle ADD CONSTRAINT vehicle_team_fk
  FOREIGN KEY (team_id) REFERENCES team(team_id) ON DELETE RESTRICT;

ALTER TABLE employ ADD CONSTRAINT employ_pk PRIMARY KEY (team_id, driver_id, start_date);
ALTER TABLE employ ADD CONSTRAINT employ_dates_chk CHECK (end_date IS NULL OR end_date >= start_date);
ALTER TABLE employ ADD CONSTRAINT employ_team_fk
  FOREIGN KEY (team_id) REFERENCES team(team_id) ON DELETE RESTRICT;
ALTER TABLE employ ADD CONSTRAINT employ_driver_fk
  FOREIGN KEY (driver_id) REFERENCES driver(driver_id) ON DELETE RESTRICT;

ALTER TABLE engine_supplier ADD CONSTRAINT engine_supplier_pk PRIMARY KEY (team_id, year);
ALTER TABLE engine_supplier ALTER COLUMN name SET NOT NULL;
ALTER TABLE engine_supplier ADD CONSTRAINT engine_supplier_team_fk
  FOREIGN KEY (team_id) REFERENCES team(team_id) ON DELETE RESTRICT;
ALTER TABLE engine_supplier ADD CONSTRAINT engine_supplier_year_fk
  FOREIGN KEY (year) REFERENCES season(year) ON DELETE RESTRICT;

ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_pk PRIMARY KEY (driver_id, grand_prix_id);
ALTER TABLE grand_prix_result ALTER COLUMN vehicle_id     SET NOT NULL;
ALTER TABLE grand_prix_result ALTER COLUMN status         SET NOT NULL;
ALTER TABLE grand_prix_result ALTER COLUMN points         SET NOT NULL;
ALTER TABLE grand_prix_result ALTER COLUMN laps_completed SET NOT NULL;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_finish_uq UNIQUE (grand_prix_id, finish_position);
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_status_chk
  CHECK (status IN ('Finished', 'DNF', 'DNS', 'DSQ', 'NC', 'Shared'));
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_finished_pos_chk
  CHECK (status <> 'Finished' OR finish_position IS NOT NULL);
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_points_chk   CHECK (points >= 0);
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_laps_chk     CHECK (laps_completed >= 0);
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_grid_chk     CHECK (grid_position >= 0);
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_finish_chk   CHECK (finish_position > 0);
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_fastest_chk  CHECK (fastest_lap > INTERVAL '0');
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_total_chk    CHECK (total_time  > INTERVAL '0');
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_driver_fk
  FOREIGN KEY (driver_id) REFERENCES driver(driver_id) ON DELETE RESTRICT;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_grand_prix_fk
  FOREIGN KEY (grand_prix_id) REFERENCES grand_prix(grand_prix_id) ON DELETE RESTRICT;
ALTER TABLE grand_prix_result ADD CONSTRAINT grand_prix_result_vehicle_fk
  FOREIGN KEY (vehicle_id) REFERENCES vehicle(vehicle_id) ON DELETE RESTRICT;
`;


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

        for (const table of TABLES) {
          if (ignore) return;

          setStatus(`Loading ${table.name}…`);
          const rows = await fetchAll(table);
          await db.query(
            `INSERT INTO ${table.name} SELECT * FROM json_populate_recordset(null::${table.name}, $1)`,
            [JSON.stringify(rows)],
          );
        }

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
