import { pretty } from "./fields";

export const OPS = {
  text: [
    ["ilike", "like"],
    ["eq", "="],
    ["neq", "≠"],
  ],
  range: [
    ["eq", "="],
    ["neq", "≠"],
    ["gt", ">"],
    ["gte", "≥"],
    ["lt", "<"],
    ["lte", "≤"],
  ],
  list: [
    ["eq", "="],
    ["neq", "≠"],
  ],
};

let nextId = 0;

export function kindOf(rule = {}) {
  if (rule.options || rule.ref || rule.distinct) return "list";

  if (rule.type || rule.interval || rule.auto) return "range";

  return "text";
}

export function blankFilter(table, col = table.columns[0]) {
  return {
    id: nextId++,
    col,
    op: OPS[kindOf(table.fields?.[col])][0][0],
    value: "",
  };
}

export function hasValue(v) {
  return v !== "" && v != null;
}

function toIso(v) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);

  return m ? `${m[3]}-${m[2]}-${m[1]}` : v;
}

export function applyFilters(query, filters) {
  for (const { col, op, value } of filters) {
    if (!hasValue(value)) continue;

    if (op === "ilike") {
      query = query.ilike(col, value.includes("%") ? value : `%${value}%`);
      continue;
    }

    query = query[op](col, toIso(value));
  }

  return query;
}

export function describe(f, options) {
  const op = Object.values(OPS)
    .flat()
    .find(([o]) => o === f.op)[1];

  const label = options[f.col]?.find(
    ([v]) => String(v) === String(f.value),
  )?.[1];

  return `${pretty(f.col)} ${op} ${label ?? f.value}`;
}
