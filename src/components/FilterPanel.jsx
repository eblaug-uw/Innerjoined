import { useState } from "react";
import { pretty, show } from "../lib/fields";
import { OPS, blankFilter, describe, hasValue, kindOf } from "../lib/filters";
import Card from "./Card";

function Combo({ value, values, onChange, ...props }) {
  const [open, setOpen] = useState(false);
  const text = String(value).toLowerCase();

  const shown = values
    .flatMap((v) => {
      const s = show(v);

      return s.toLowerCase().includes(text) ? [s] : [];
    })
    .slice(0, 100);

  return (
    <div className="combo">
      <input
        {...props}
        value={value}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
      />
      {open && shown.length > 0 && (
        <ul className="combo-list">
          {shown.map((s) => (
            <li
              key={s}
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.preventDefault();
                onChange(s);
                setOpen(false);
              }}
            >
              {s}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FilterRow({ table, filter, options, values, onChange }) {
  const rule = table.fields?.[filter.col];
  const kind = kindOf(rule);

  let listOpts = null;

  if (kind === "list")
    listOpts = rule.options
      ? rule.options.map((o) => [o, o])
      : (options[filter.col] ?? []);

  let placeholder = "Value";

  if (rule?.type === "date") placeholder = "dd/mm/yyyy";

  if (rule?.interval) placeholder = "hh:mm:ss";

  return (
    <div className="filter-row">
      <select
        value={filter.col}
        onChange={(e) =>
          onChange({ ...blankFilter(table, e.target.value), id: filter.id })
        }
      >
        {table.columns.map((c) => (
          <option key={c} value={c}>
            {pretty(c)}
          </option>
        ))}
      </select>
      <select
        value={filter.op}
        onChange={(e) => onChange({ ...filter, op: e.target.value })}
      >
        {OPS[kind].map(([o, label]) => (
          <option key={o} value={o}>
            {label}
          </option>
        ))}
      </select>
      {listOpts ? (
        <select
          value={filter.value}
          onChange={(e) => onChange({ ...filter, value: e.target.value })}
        >
          <option value="">Pick…</option>
          {listOpts.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      ) : (
        <Combo
          placeholder={placeholder}
          value={filter.value}
          values={values[filter.col] ?? []}
          onChange={(v) => onChange({ ...filter, value: v })}
        />
      )}
    </div>
  );
}

export default function FilterPanel({
  table,
  options,
  values,
  filters,
  onChange,
}) {
  const [draft, setDraft] = useState(() => blankFilter(table));

  function add(e) {
    e.preventDefault();

    if (!hasValue(draft.value)) return;

    onChange([...filters, draft]);
    setDraft(blankFilter(table, draft.col));
  }

  function clearAll() {
    setDraft(blankFilter(table));
    onChange([]);
  }

  return (
    <>
      <Card         title={`Filter ${table.label}`}
                collapsible
        startOpen={false}
        onSubmit={add}
        actions={
          <>
            <button type="button" className="filter-add" onClick={clearAll}>
              Clear all
            </button>
            <button type="submit">Add filter</button>
          </>
        }
      >
        <FilterRow
          table={table}
          filter={draft}
          options={options}
          values={values}
          onChange={setDraft}
        />
      </Card>

      {filters.length > 0 && (
        <div className="active-filters">
          {filters.map((f) => (
            <div key={f.id} className="filter-bar">
              {describe(f, options)}
              <button
                type="button"
                title="Remove filter"
                onClick={() => onChange(filters.filter((x) => x.id !== f.id))}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}