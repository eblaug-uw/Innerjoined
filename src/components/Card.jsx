import { useState } from "react";

export default function Card({
  title,
  onSubmit,
  actions,
  children,
  collapsible = false,
  startOpen = true,
}) {
  const [open, setOpen] = useState(startOpen);
  const Tag = onSubmit ? "form" : "div";

  return (
    <Tag className={open ? "card" : "card closed"} onSubmit={onSubmit}>
      {title &&
        (collapsible ? (
          <h3>
            <button
              type="button"
              className="card-toggle"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {title}
              <span>{open ? "▴" : "▾"}</span>
            </button>
          </h3>
        ) : (
          <h3>{title}</h3>
        ))}
      {open && children}
      {open && actions && <div className="card-actions">{actions}</div>}
    </Tag>
  );
}
