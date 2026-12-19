const CHIP = {
  pledged:              { bg:'#fefce8', color:'#713f12', border:'#fde68a' },
  confirmed:            { bg:'#ecfdf5', color:'#065f46', border:'#a7f3d0' },
  received:             { bg:'#eff6ff', color:'#1d4ed8', border:'#bfdbfe' },
  allocated:            { bg:'#f5f3ff', color:'#4c1d95', border:'#ddd6fe' },
  delivered:            { bg:'#f0fdf4', color:'#14532d', border:'#bbf7d0' },
  proposed:             { bg:'#fefce8', color:'#713f12', border:'#fde68a' },
  'pending-admin-approval': { bg:'#fff7ed', color:'#9a3412', border:'#fed7aa' },
  approved:             { bg:'#ecfdf5', color:'#065f46', border:'#a7f3d0' },
  open:                 { bg:'#eff6ff', color:'#1e40af', border:'#bfdbfe' },
  'partially-allocated':{ bg:'#f5f3ff', color:'#4c1d95', border:'#ddd6fe' },
  high:                 { bg:'#fef2f2', color:'#991b1b', border:'#fecaca' },
  medium:               { bg:'#fffbeb', color:'#78350f', border:'#fde68a' },
  low:                  { bg:'#f0fdf4', color:'#166534', border:'#bbf7d0' },
  assigned:             { bg:'#eff6ff', color:'#1d4ed8', border:'#bfdbfe' },
  collected:            { bg:'#f5f3ff', color:'#4c1d95', border:'#ddd6fe' },
  'in-transit':         { bg:'#fff7ed', color:'#9a3412', border:'#fed7aa' },
};

export default function StatusChip({ status }) {
  const key = (status ?? '').toLowerCase().replace(/_/g, '-');
  const s   = CHIP[key] ?? { bg:'#f8fafc', color:'#475569', border:'#cbd5e1' };
  return (
    <span
      className="status-chip"
      style={{ background: s.bg, color: s.color, borderColor: s.border }}
    >
      {key.replace(/-/g, ' ')}
    </span>
  );
}
