import React from 'react';
import { LogOut, X } from 'lucide-react';

interface LogoutConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isLoading?: boolean;
}

export const LogoutConfirmDialog: React.FC<LogoutConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) onClose();
      }}
    >
      <div className="relative w-full max-w-sm rounded-2xl bg-surface-container-low border border-outline-variant/40 shadow-2xl p-6 text-center flex flex-col items-center gap-4">
        <button
          type="button"
          onClick={onClose}
          disabled={isLoading}
          aria-label="Close dialog"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer disabled:opacity-50"
        >
          <X size={18} />
        </button>

        <div className="w-14 h-14 rounded-full bg-error/15 border border-error/30 flex items-center justify-center text-error">
          <LogOut size={26} />
        </div>

        <div className="space-y-1.5">
          <h3
            id="logout-confirm-title"
            className="font-headline text-xl font-bold text-on-surface tracking-tight"
          >
            Sign Out?
          </h3>
          <p className="font-body-md text-sm text-on-surface-variant leading-relaxed">
            Are you sure you want to log out of your account?
          </p>
        </div>

        <div className="flex items-center gap-3 w-full pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="flex-1 h-11 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface border border-outline-variant/40 font-label-lg text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className="flex-1 h-11 rounded-xl bg-error hover:bg-error/90 text-on-error font-label-lg text-sm font-semibold shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <span>Signing out...</span>
            ) : (
              <>
                <LogOut size={16} />
                <span>Log Out</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default LogoutConfirmDialog;
