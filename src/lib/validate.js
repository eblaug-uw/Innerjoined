function toIsoDate(v) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);

  return m ? `${m[3]}-${m[2]}-${m[1]}` : String(v);
}

function toSeconds(v) {
  const m = /^(\d+):(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(v);

  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
}

export function checkField(rule = {}, value) {
  if (rule.auto) return null;

  if (value === "" || value == null) return rule.required ? "Required" : null;

  if (rule.options && !rule.options.includes(value))
    return `Must be one of: ${rule.options.join(", ")}`;

  if (rule.maxLength && String(value).length > rule.maxLength)
    return `At most ${rule.maxLength} characters`;

  if (rule.type === "number") {
    const n = Number(value);

    if (Number.isNaN(n)) return "Must be a number";

    if (rule.min != null && n < rule.min) return `At least ${rule.min}`;

    if (rule.max != null && n > rule.max) return `At most ${rule.max}`;
  }

  if (rule.type === "date") {
    const d = toIsoDate(value);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return "Use dd/mm/yyyy";

    if (rule.min && d < rule.min) return `On or after ${rule.min}`;

    if (rule.max && d > rule.max) return `On or before ${rule.max}`;
  }

  if (rule.interval) {
    const s = toSeconds(value);

    if (s === null) return "Use hh:mm:ss";

    if (s <= 0) return "Must be more than 0";

    if (rule.max && s > toSeconds(rule.max)) return `At most ${rule.max}`;
  }

  return null;
}

export function checkRow(tableName, row) {
  const errors = {};
  const start = row.start_date && toIsoDate(row.start_date);
  const end = row.end_date && toIsoDate(row.end_date);

  if (start && end && end < start)
    errors.end_date = "Must be on or after the start date";

  if (tableName === "season") {
    const year = String(row.year);

    if (start && !start.startsWith(year))
      errors.start_date = `Must be in ${year}`;

    if (end && !end.startsWith(year)) errors.end_date = `Must be in ${year}`;
  }

  return errors;
}
