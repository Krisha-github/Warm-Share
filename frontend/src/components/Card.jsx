export default function Card({ children, className = '', style, glass }) {
  return (
    <div className={`card${glass ? ' card--glass' : ''} ${className}`} style={style}>
      {children}
    </div>
  );
}
