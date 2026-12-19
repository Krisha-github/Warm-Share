export default function Button({
  children, variant = 'primary', size = 'md',
  loading, disabled, onClick, type = 'button', className = '', style,
}) {
  return (
    <button
      type={type}
      className={`btn btn--${variant} btn--${size} ${className}`}
      style={style}
      disabled={disabled || loading}
      onClick={onClick}
    >
      {loading ? <span className="btn__spinner" /> : children}
    </button>
  );
}
