/** Label + input + inline error, wired up for screen readers. */
export default function FormField({ label, name, error, as = 'input', children, ...props }) {
  const Tag = as;
  const errorId = error ? `${name}-error` : undefined;
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <Tag
        id={name}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={errorId}
        {...props}
      >
        {children}
      </Tag>
      {error && <p className="field-error" id={errorId}>{error}</p>}
    </div>
  );
}
