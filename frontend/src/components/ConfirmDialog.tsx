import React, { useEffect, useRef } from 'react';
import { AlertTriangle, Trash2, ShieldAlert, Info, AlertCircle, X } from 'lucide-react';

export type ConfirmVariant = 'danger' | 'warning' | 'info';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
  onConfirm: () => void;
  onCancel: () => void;
}

const VARIANT_CONFIG: Record<
  ConfirmVariant,
  {
    icon: React.ReactNode;
    iconBg: string;
    confirmBg: string;
    confirmHover: string;
    confirmBorder: string;
    confirmText: string;
    glow: string;
  }
> = {
  danger: {
    icon: <Trash2 size={20} />,
    iconBg: 'bg-red-500/10 text-red-400',
    confirmBg: 'bg-red-500/10',
    confirmHover: 'hover:bg-red-500/20',
    confirmBorder: 'border-red-500/30 hover:border-red-500/50',
    confirmText: 'text-red-400',
    glow: 'shadow-[0_0_30px_rgba(239,68,68,0.06)]',
  },
  warning: {
    icon: <AlertTriangle size={20} />,
    iconBg: 'bg-amber-500/10 text-amber-400',
    confirmBg: 'bg-amber-500/10',
    confirmHover: 'hover:bg-amber-500/20',
    confirmBorder: 'border-amber-500/30 hover:border-amber-500/50',
    confirmText: 'text-amber-400',
    glow: 'shadow-[0_0_30px_rgba(245,158,11,0.06)]',
  },
  info: {
    icon: <Info size={20} />,
    iconBg: 'bg-accentTeal/10 text-accentTeal',
    confirmBg: 'bg-accentTeal/10',
    confirmHover: 'hover:bg-accentTeal/20',
    confirmBorder: 'border-accentTeal/30 hover:border-accentTeal/50',
    confirmText: 'text-accentTeal',
    glow: 'shadow-[0_0_30px_rgba(0,245,200,0.06)]',
  },
};

const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
}) => {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const cfg = VARIANT_CONFIG[variant];

  // Auto-focus cancel button (safer default)
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => cancelBtnRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    if (isOpen) document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{ background: 'var(--overlay-bg)', backdropFilter: 'var(--overlay-backdrop)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      {/* Dialog Card */}
      <div
        className={`relative w-full max-w-sm rounded-2xl overflow-hidden ${cfg.glow}`}
        style={{
          background: 'var(--modal-bg)',
          border: '1px solid var(--modal-border)',
          boxShadow: '0 40px 100px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.04)',
          animation: 'confirmSlideIn 0.22s cubic-bezier(0.16,1,0.3,1)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close X */}
        <button
          onClick={onCancel}
          className="absolute top-3.5 right-3.5 w-7 h-7 flex items-center justify-center text-gray-500 hover:text-white hover:bg-white/[0.06] rounded-lg transition-all"
        >
          <X size={14} />
        </button>

        {/* Body */}
        <div className="p-6">
          {/* Icon */}
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 ${cfg.iconBg}`}>
            {cfg.icon}
          </div>

          {/* Title */}
          <h3 className="text-[15px] font-bold text-white mb-1.5 leading-snug pr-6">
            {title}
          </h3>

          {/* Message */}
          <p className="text-[12.5px] text-gray-400 leading-relaxed">
            {message}
          </p>
        </div>

        {/* Footer */}
        <div className="px-6 pb-5 flex items-center justify-end gap-2.5">
          <button
            ref={cancelBtnRef}
            onClick={onCancel}
            className="px-4 py-2 text-sm font-semibold text-gray-400 hover:text-white hover:bg-white/[0.05] rounded-xl border border-transparent hover:border-white/10 transition-all"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className={`flex items-center gap-1.5 px-4 py-2 text-sm font-bold rounded-xl border transition-all ${cfg.confirmBg} ${cfg.confirmHover} ${cfg.confirmBorder} ${cfg.confirmText}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes confirmSlideIn {
          from { opacity: 0; transform: translateY(16px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
    </div>
  );
};

export default ConfirmDialog;

/**
 * useConfirm — lightweight hook to imperatively show ConfirmDialog.
 *
 * Usage:
 *   const { confirmState, askConfirm } = useConfirm();
 *   // in JSX: <ConfirmDialog {...confirmState} />
 *   // to trigger: askConfirm({ title, message, onConfirm, variant? })
 */
export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
  onConfirm: () => void;
}

export function useConfirm() {
  const [confirmState, setConfirmState] = React.useState<ConfirmDialogProps>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
    onCancel: () => {},
  });

  const askConfirm = React.useCallback((opts: ConfirmOptions) => {
    setConfirmState({
      isOpen: true,
      title: opts.title,
      message: opts.message,
      confirmLabel: opts.confirmLabel,
      cancelLabel: opts.cancelLabel,
      variant: opts.variant ?? 'danger',
      onConfirm: () => {
        setConfirmState((s) => ({ ...s, isOpen: false }));
        opts.onConfirm();
      },
      onCancel: () => setConfirmState((s) => ({ ...s, isOpen: false })),
    });
  }, []);

  return { confirmState, askConfirm };
}
