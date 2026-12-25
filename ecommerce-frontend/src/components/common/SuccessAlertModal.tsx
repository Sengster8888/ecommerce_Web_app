import React, { useEffect } from 'react';
import { CheckCircle2, X } from 'lucide-react';

export interface SuccessAlertModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  buttonLabel?: string;
  autoCloseMs?: number;
  onClose: () => void;
}

export const SuccessAlertModal: React.FC<SuccessAlertModalProps> = ({
  isOpen,
  title,
  message,
  buttonLabel = 'Continue',
  autoCloseMs = 2400,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen || !autoCloseMs) return;
    const timer = window.setTimeout(() => {
      onClose();
    }, autoCloseMs);
    return () => window.clearTimeout(timer);
  }, [isOpen, autoCloseMs, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="success-alert-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-sm rounded-2xl bg-surface-container-low border border-outline-variant/40 shadow-2xl p-6 sm:p-7 text-center flex flex-col items-center gap-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close alert"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
        >
          <X size={18} />
        </button>

        <div className="w-16 h-16 rounded-full bg-tertiary/15 border border-tertiary/30 flex items-center justify-center text-tertiary shadow-[0_0_24px_rgba(16,185,129,0.25)]">
          <CheckCircle2 size={36} strokeWidth={2.2} />
        </div>

        <div className="space-y-1.5">
          <h3
            id="success-alert-title"
            className="font-headline text-xl font-bold text-on-surface tracking-tight"
          >
            {title}
          </h3>
          <p className="font-body-md text-sm text-on-surface-variant leading-relaxed">
            {message}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full h-11 mt-1 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-label-lg text-sm font-semibold shadow-md transition-all active:scale-[0.98] cursor-pointer"
        >
          {buttonLabel}
        </button>
      </div>
    </div>
  );
};

export default SuccessAlertModal;
