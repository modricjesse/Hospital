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
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none">
      {toasts.map(toast => (
        <div
          key={toast.id}
          role="status"
          className={`pointer-events-auto rounded-xl p-4 border shadow-lg transition-all duration-150 bg-white dark:bg-slate-900 ${
            toast.type === 'success'
              ? 'border-emerald-200 dark:border-emerald-800/80'
              : toast.type === 'warning'
              ? 'border-amber-200 dark:border-amber-800/80'
              : toast.type === 'error'
              ? 'border-red-200 dark:border-red-800/80'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 shrink-0">
              {toast.type === 'success' && <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
              {toast.type === 'warning' && <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
              {toast.type === 'error' && <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />}
              {toast.type === 'info' && <Info className="h-4 w-4 text-teal-700 dark:text-teal-400" />}
            </div>

            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                {toast.title}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                {toast.message}
              </p>

              {toast.txHash && (
                <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-500 dark:text-slate-400">Ref: {formatTxHash(toast.txHash)}</span>
                  {onViewTx && (
                    <button
                      onClick={() => onViewTx(toast.txHash!)}
                      className="text-teal-700 dark:text-teal-400 hover:underline flex items-center gap-0.5 font-sans font-medium cursor-pointer"
                    >
                      <span>View Ledger</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
