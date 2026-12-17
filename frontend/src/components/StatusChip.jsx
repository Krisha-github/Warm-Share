const CHIP_STYLES = {
  pledged:        { bg: '#fff7ed', color: '#c2410c', border: '#fed7aa' },
  confirmed:      { bg: '#ecfdf5', color: '#065f46', border: '#a7f3d0' },
  received:       { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  allocated:      { bg: '#faf5ff', color: '#6d28d9', border: '#ddd6fe' },
  delivered:      { bg: '#f0fdf4', color: '#14532d', border: '#bbf7d0' },
  proposed:       { bg: '#fefce8', color: '#854d0e', border: '#fde68a' },
  open:           { bg: '#eff6ff', color: '#1e40af', border: '#bfdbfe' },
  high:           { bg: '#fef2f2', color: '#991b1b', border: '#fecaca' },
  medium:         { bg: '#fffbeb', color: '#92400e', border: '#fde68a' },
  low:            { bg: '#f0fdf4', color: '#166534', border: '#bbf7d0' },
  assigned:       { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  collected:      { bg: '#faf5ff', color: '#6d28d9', border: '#ddd6fe' },
  'in-transit':   { bg: '#fff7ed', color: '#c2410c', border: '#fed7aa' },
};

export default function StatusChip({ status }) {
  const s = CHIP_STYLES[status] || { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' };
  return (
    <span
      className="status-chip"
      style={{ background: s.bg, color: s.color, borderColor: s.border }}
    >
      {status.replace('-', ' ')}
    </span>
  );
}
