export default function Card({ title, onSubmit, actions, children }) {
  const Tag = onSubmit ? "form" : "div";
  return (
    <Tag className="card" onSubmit={onSubmit}>
      {title && <h3>{title}</h3>}
      {children}
      {actions && <div className="card-actions">{actions}</div>}
    </Tag>
  );
}
