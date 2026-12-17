export default function EmptyState({ icon, title, message }) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon">{icon || '📭'}</div>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
    </div>
  );
}
