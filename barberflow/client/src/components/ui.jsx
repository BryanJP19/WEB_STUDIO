import { STATUS } from '../utils/format.js';

export function StatusBadge({ status }) {
  const s = STATUS[status] ?? { label: status, tone: 'muted' };
  return <span className={`badge badge--${s.tone}`}>{s.label}</span>;
}

export function Field({ label, hint, error, children, htmlFor }) {
  return (
    <div className="field">
      {label && <label className="field__label" htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <span className="field__error">{error}</span> : hint && <span className="field__hint">{hint}</span>}
    </div>
  );
}

export const Loading = () => <div className="loading"><div className="spinner" aria-label="Cargando" /></div>;

export function ErrorAlert({ error }) {
  if (!error) return null;
  return (
    <div className="alert alert--error" role="alert">
      {error.message}
      {error.details?.length > 0 && (
        <ul className="small">{error.details.map((d) => <li key={d.field + d.message}>{d.field}: {d.message}</li>)}</ul>
      )}
    </div>
  );
}

export function PageHeader({ eyebrow, title, actions, children }) {
  return (
    <header className="page-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="page-header__title">{title}</h1>
        {children && <p className="muted small">{children}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </header>
  );
}
