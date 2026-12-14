import { supabase } from "./supabase";
import { REFS, TABLES } from "./tables";

export function pretty(col) {
  return col
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .replace(/\bId\b/, "ID");
}

export function show(v) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split("-");

    return `${d}/${m}/${y}`;
  }

  return String(v ?? "");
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

export async function loadOptions(name) {
  const t = TABLES.find((t) => t.name === name);

  const refs = Object.entries(t.fields ?? {}).filter(
    ([, r]) => r.ref || r.distinct,
  );

  const pairs = await Promise.all(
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
  );

  return Object.fromEntries(pairs);
}

export async function loadDistinct(name) {
  const t = TABLES.find((t) => t.name === name);
  const rows = await fetchAll(name, t.key[0]);

  return Object.fromEntries(
    t.columns.map((c) => {
      const vals = [...new Set(rows.map((r) => r[c]))].filter((v) => v != null);

      return [c, vals.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))];
    }),
  );
}
