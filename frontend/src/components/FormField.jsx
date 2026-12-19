export default function FormField({ label, error, children, required, hint }) {
  return (
    <div className={`form-field ${error ? 'form-field--error' : ''}`}>
      <label className="form-field__label">
        {label}
        {required && <span className="form-field__required" aria-hidden="true">*</span>}
      </label>
      {children}
      {hint  && !error && <span className="text-sm text-muted">{hint}</span>}
      {error && <span className="form-field__error" role="alert">{error}</span>}
    </div>
  );
}
