import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, Search, X } from 'lucide-react';

/* ── Primitives shared by every admin screen ───────────────────────────── */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="admin-page-header">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="admin-page-actions">{actions}</div>}
    </header>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="admin-loading" role="status" aria-live="polite">
      <Loader2 size={20} className="spin" /> <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="admin-empty" role="status">
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="admin-empty admin-error" role="alert">
      <AlertTriangle size={24} />
      <h2>That did not work</h2>
      <p>{message}</p>
      {onRetry && (
        <button className="primary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  // One vocabulary of colours across users, services, content and news.
  const tone =
    status === 'active' || status === 'enabled' || status === 'published' || status === 'success'
      ? 'good'
      : status === 'draft' || status === 'inactive' || status === 'scheduled'
        ? 'warn'
        : status === 'suspended' || status === 'disabled' || status === 'archived' || status === 'failure'
          ? 'bad'
          : 'neutral';
  return <span className={`pill pill-${tone}`}>{status}</span>;
}

export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <label className="searchbox">
      <Search size={16} />
      <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={label} />
      {value && (
        <button type="button" className="ghost-button" aria-label="Clear search" onClick={() => onChange('')}>
          <X size={14} />
        </button>
      )}
    </label>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  onChange,
  busy,
}: {
  page: number;
  totalPages: number;
  total: number;
  onChange: (page: number) => void;
  busy?: boolean;
}) {
  if (total === 0) return null;
  return (
    <div className="admin-pagination">
      <span>
        {total} result{total === 1 ? '' : 's'}
      </span>
      <div className="pagination">
        <button aria-label="Previous page" disabled={page <= 1 || busy} onClick={() => onChange(page - 1)}>
          <ChevronLeft size={16} />
        </button>
        <span>
          Page {page} / {Math.max(1, totalPages)}
        </span>
        <button aria-label="Next page" disabled={page >= totalPages || busy} onClick={() => onChange(page + 1)}>
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

/* ── Dialogs ───────────────────────────────────────────────────────────── */

const FOCUSABLE = 'button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])';

/** Modal used for every admin create/edit form. Traps focus, closes on Escape. */
export function Dialog({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const initial =
      ref.current?.querySelector<HTMLElement>('input,textarea,select') ??
      ref.current?.querySelector<HTMLElement>(FOCUSABLE);
    initial?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !ref.current) return;
      const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((i) => !i.hasAttribute('disabled'));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, []);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={wide ? 'modal modal-wide' : 'modal'}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={ref}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h3>{title}</h3>
          <button aria-label="Close dialog" onClick={onClose}>
            <X size={22} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

/** Confirmation for destructive actions; the caller does the work. */
export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
  busy,
}: {
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  return (
    <Dialog
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button className="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button className="danger" onClick={onConfirm} disabled={busy}>
            {busy ? <Loader2 size={15} className="spin" /> : null} {confirmLabel}
          </button>
        </>
      }
    >
      <div className="confirm-body">
        <AlertTriangle size={22} />
        <div>{message}</div>
      </div>
    </Dialog>
  );
}

/* ── Form fields ───────────────────────────────────────────────────────── */

export function Field({
  label,
  hint,
  error,
  children,
  required,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  required?: boolean;
  htmlFor?: string;
}) {
  const title = (
    <>
      {label}
      {required && <em aria-hidden="true"> *</em>}
    </>
  );

  if (htmlFor) {
    return (
      <div className="field">
        <label htmlFor={htmlFor}>{title}</label>
        {children}
        {hint && !error && <small>{hint}</small>}
        {error && <small className="field-error">{error}</small>}
      </div>
    );
  }

  return (
    <label className="field">
      <span>{title}</span>
      {children}
      {hint && !error && <small>{hint}</small>}
      {error && <small className="field-error">{error}</small>}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={checked ? 'toggle on' : 'toggle'}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-knob" />
    </button>
  );
}

/** Debounced value, so a search box does not fire a request per keystroke. */
export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
