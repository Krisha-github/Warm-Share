export default function StatTile({ label, value, icon, accent }) {
  return (
    <div className="stat-tile" style={accent ? { borderTopColor: accent } : {}}>
      <div className="stat-tile__icon">{icon}</div>
      <div className="stat-tile__value">{value}</div>
      <div className="stat-tile__label">{label}</div>
    </div>
  );
}
