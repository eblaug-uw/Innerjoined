export default function Modal({ title, onClose, actions, children }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {title && <h3>{title}</h3>}
        {children}
        {actions && <div className="card-actions">{actions}</div>}
      </div>
    </div>
  );
}
