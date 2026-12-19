import { motion, useReducedMotion } from 'framer-motion';

export default function FloatingField({
  id,
  label,
  error,
  className = '',
  ...inputProps
}) {
  const reducedMotion = useReducedMotion();
  return (
    <motion.div
      className={`ws-field ${error ? 'ws-field--error' : ''} ${className}`}
      animate={error && !reducedMotion ? { x: [0, -6, 6, -3, 0] } : { x: 0 }}
      transition={{ duration: 0.28 }}
    >
      <input
        id={id}
        placeholder=" "
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...inputProps}
      />
      <label htmlFor={id}>{label}</label>
      {error && <span id={`${id}-error`} className="ws-field__error" role="alert">{error}</span>}
    </motion.div>
  );
}
