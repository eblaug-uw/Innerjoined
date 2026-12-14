import { useState } from "react";
import { pretty, show } from "../lib/fields";

export default function Field({ col, rule = {}, value, onChange, options }) {
  col = pretty(col);
  const [typing, setTyping] = useState(false);

  const common = {
    value: value ?? "",
    onChange: (e) => onChange(e.target.value),
    required: rule.required,
    title: col,
  };

  if (rule.auto)
    return (
      <input
        {...common}
        value={show(value)}
        readOnly
        placeholder={`${col} (auto)`}
      />
    );

  if (rule.distinct) {
    const known = (options ?? []).some(([v]) => v === value);

    if (typing || (value && !known))
      return (
        <input
          {...common}
          placeholder={`${col} (new)`}
          maxLength={rule.maxLength}
          autoFocus
          onBlur={() => {
            if (!value) setTyping(false);
          }}
        />
      );

    return (
      <select
        {...common}
        onChange={(e) => {
          if (e.target.value === "__new") {
            setTyping(true);
            onChange("");
          } else onChange(e.target.value);
        }}
      >
        <option value="">{col}</option>
        {(options ?? []).map(([v]) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
        <option value="__new">+ New name…</option>
      </select>
    );
  }

  if (rule.options || rule.ref) {
    const opts = rule.options
      ? rule.options.map((o) => [o, o])
      : (options ?? []);

    return (
      <select {...common}>
        <option value="">{rule.required ? col : `${col} (optional)`}</option>
        {opts.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    );
  }

  if (rule.type === "date")
    return (
      <input
        {...common}
        value={show(value)}
        placeholder={`${col} dd/mm/yyyy`}
        pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}"
      />
    );

  if (rule.interval)
    return (
      <input
        {...common}
        placeholder={`${col} hh:mm:ss.sss`}
        pattern="[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?"
      />
    );

  return (
    <input
      {...common}
      placeholder={col}
      type={rule.type ?? "text"}
      min={rule.min}
      max={rule.max}
      step={rule.step}
      maxLength={rule.maxLength}
    />
  );
}
