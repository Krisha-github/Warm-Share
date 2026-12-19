export default function Skeleton({ width, height = '1rem', borderRadius, style }) {
  return (
    <div
      className="skeleton"
      style={{ width, height, borderRadius, ...style }}
    />
  );
}

export function SkeletonCard() {
  return (
    <div className="card" style={{ display:'flex', flexDirection:'column', gap:'0.75rem' }}>
      <Skeleton width="40%" height="1.25rem" />
      <Skeleton width="100%" height="0.875rem" />
      <Skeleton width="75%" height="0.875rem" />
    </div>
  );
}
