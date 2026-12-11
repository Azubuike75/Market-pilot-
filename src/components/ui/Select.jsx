export default function Select({ id, label, children, error, ...rest }) {
  return (
    <div className="field">
      <label htmlFor={id} className="field__label">{label}</label>
      <select
        id={id}
        name={id}
        className={`input input--select ${error ? 'input--error' : ''}`.trim()}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...rest}
      >
        {children}
      </select>
      {error && <p id={`${id}-error`} className="field__error">{error}</p>}
    </div>
  );
}
