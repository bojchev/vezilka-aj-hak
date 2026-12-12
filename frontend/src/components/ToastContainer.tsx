import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-24 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 lg:bottom-6"
      aria-live="assertive"
    >
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="h-5 w-5 shrink-0" style={{ color: 'var(--brand-red)' }} />
          ) : toast.type === 'warning' ? (
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
          ) : (
            <Info className="h-5 w-5 shrink-0 text-sky-600" />
          );

        return (
          <div
            key={toast.id}
            className="glas-card flex items-start gap-3 p-4 shadow-lg animate-page-enter"
            role="alert"
          >
            {icon}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                {toast.title}
              </p>
              {toast.message && (
                <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {toast.message}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Затвори известување"
              className="rounded-lg p-1 hover:bg-black/5"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
