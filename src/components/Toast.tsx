import React from 'react';
import { CheckCircle2, AlertTriangle, Info, X, ArrowUpRight } from 'lucide-react';
import { formatTxHash } from '../utils/crypto';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'info' | 'error';
  title: string;
  message: string;
  txHash?: string;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
  onViewTx?: (txHash: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss, onViewTx }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-label="Notifications"
      className="fixed bottom-20 lg:bottom-5 right-4 sm:right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
          className={`pointer-events-auto rounded-2xl p-4 border shadow-lg transition-all duration-150 bg-white dark:bg-slate-900 ${
            toast.type === 'success'
              ? 'border-emerald-300 dark:border-emerald-800'
              : toast.type === 'warning'
              ? 'border-amber-300 dark:border-amber-800'
              : toast.type === 'error'
              ? 'border-red-300 dark:border-red-800'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 shrink-0" aria-hidden="true">
              {toast.type === 'success' && <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
              {toast.type === 'warning' && <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400" />}
              {toast.type === 'error' && <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />}
              {toast.type === 'info' && <Info className="h-5 w-5 text-teal-700 dark:text-teal-400" />}
            </div>

            <div className="flex-1 min-w-0">
              <div className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
                {toast.title}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-0.5 leading-snug">
                {toast.message}
              </p>

              {toast.txHash && (
                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-500 dark:text-slate-400">Ref: {formatTxHash(toast.txHash)}</span>
                  {onViewTx && (
                    <button
                      type="button"
                      onClick={() => onViewTx(toast.txHash!)}
                      className="text-teal-700 dark:text-teal-400 hover:underline flex items-center gap-0.5 font-sans font-bold cursor-pointer min-h-[36px] px-1"
                    >
                      <span>View Ledger</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 rounded-xl inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
