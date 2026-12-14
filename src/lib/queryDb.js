import { PGlite } from "@electric-sql/pglite";
import { supabase } from "./supabase";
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

let status = "Loading…";
const listeners = new Set();
let loading = null;

function setStatus(s) {
  status = s;

  for (const fn of listeners) fn(s);
}

export function getStatus() {
  return status;
}

export function onStatus(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

async function build() {
  const db = new PGlite();
  await db.exec(SCHEMA);
  await db.exec("SET session_replication_role = replica;");

  for (const table of TABLES) {
    setStatus(`Loading ${table.name}…`);
    const rows = await fetchAll(table);
    await db.query(
      `INSERT INTO ${table.name} SELECT * FROM json_populate_recordset(null::${table.name}, $1)`,
      [JSON.stringify(rows)],
    );
  }

  await db.exec("SET session_replication_role = DEFAULT;");
  setStatus("Ready");
  return db;
}

export function loadQueryDb() {
  if (!loading) {
    loading = build().catch((e) => {
      loading = null;
      setStatus(`Load failed: ${e.message}`);
      throw e;
    });
  }

  return loading;
}
