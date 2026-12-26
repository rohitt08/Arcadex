import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  X,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Toast Notification System
// ---------------------------------------------------------------------------
interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastContextValue {
  pushToast: (type: ToastItem['type'], message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[90] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="adm-card flex items-start gap-2.5 p-3.5 text-xs font-medium shadow-lg"
            style={{
              borderColor:
                t.type === 'error'
                  ? 'var(--adm-danger)'
                  : t.type === 'success'
                    ? 'var(--adm-success)'
                    : 'var(--adm-border-strong)',
            }}
          >
            {t.type === 'success' && (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--adm-success)' }} />
            )}
            {t.type === 'error' && (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--adm-danger)' }} />
            )}
            {t.type === 'info' && (
              <Info className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--adm-accent)' }} />
            )}
            <span className="flex-1 leading-relaxed">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="opacity-60 hover:opacity-100 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

// ---------------------------------------------------------------------------
// Reusable SaaS UI Primitives
// ---------------------------------------------------------------------------
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
        {description && (
          <p className="mt-1 text-xs sm:text-sm" style={{ color: 'var(--adm-text-muted)' }}>
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'success' | 'warn' | 'danger' | 'accent';
}) {
  const styles = {
    neutral: { bg: 'var(--adm-surface-muted)', color: 'var(--adm-text-muted)', border: 'var(--adm-border)' },
    success: { bg: 'var(--adm-success-soft)', color: 'var(--adm-success)', border: 'transparent' },
    warn: { bg: 'var(--adm-warn-soft)', color: 'var(--adm-warn)', border: 'transparent' },
    danger: { bg: 'var(--adm-danger-soft)', color: 'var(--adm-danger)', border: 'transparent' },
    accent: { bg: 'var(--adm-accent-soft)', color: 'var(--adm-accent)', border: 'transparent' },
  }[tone];

  return (
    <span
      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize"
      style={{
        backgroundColor: styles.bg,
        color: styles.color,
        border: `1px solid ${styles.border}`,
      }}
    >
      {label}
    </span>
  );
}

export function AdminButton({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  loading?: boolean;
}) {
  const sizeCls = size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs sm:text-sm';
  const styleMap = {
    primary: {
      backgroundColor: 'var(--adm-accent)',
      color: '#FFFFFF',
      border: '1px solid transparent',
    },
    secondary: {
      backgroundColor: 'var(--adm-surface)',
      color: 'var(--adm-text)',
      border: '1px solid var(--adm-border)',
    },
    danger: {
      backgroundColor: 'var(--adm-danger)',
      color: '#FFFFFF',
      border: '1px solid transparent',
    },
    ghost: {
      backgroundColor: 'transparent',
      color: 'var(--adm-text-muted)',
      border: '1px solid transparent',
    },
  }[variant];

  return (
    <button
      disabled={disabled || loading}
      style={styleMap}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${sizeCls} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

export function LoadingPanel({ label = 'Loading data...' }: { label?: string }) {
  return (
    <div className="adm-card flex min-h-[220px] flex-col items-center justify-center gap-2 p-8">
      <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'var(--adm-accent)' }} />
      <p className="text-xs font-medium" style={{ color: 'var(--adm-text-muted)' }}>
        {label}
      </p>
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg p-3.5 text-xs"
      style={{
        backgroundColor: 'var(--adm-danger-soft)',
        border: '1px solid var(--adm-danger)',
        color: 'var(--adm-danger)',
      }}
    >
      <div className="flex items-center gap-2 font-medium">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md px-2.5 py-1 text-xs font-semibold underline cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyPanel({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="adm-card flex flex-col items-center justify-center px-6 py-12 text-center">
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-1 max-w-md text-xs" style={{ color: 'var(--adm-text-muted)' }}>
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = true,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4">
      <div className="adm-card w-full max-w-md p-5">
        <div className="flex items-start gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: destructive ? 'var(--adm-danger-soft)' : 'var(--adm-warn-soft)',
              color: destructive ? 'var(--adm-danger)' : 'var(--adm-warn)',
            }}
          >
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold">{title}</h3>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--adm-text-muted)' }}>
              {description}
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <AdminButton variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </AdminButton>
          <AdminButton
            variant={destructive ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </AdminButton>
        </div>
      </div>
    </div>
  );
}
