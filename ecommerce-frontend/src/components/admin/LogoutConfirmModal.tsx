import React from 'react';
import { createPortal } from 'react-dom';
import { LogOut, AlertTriangle, X } from 'lucide-react';

interface LogoutConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isLoading?: boolean;
}

export const LogoutConfirmModal: React.FC<LogoutConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
}) => {
  if (!isOpen) return null;

  const modalContent = (
    <div 
      className="logout-modal-overlay" 
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-dialog-title"
    >
      <div 
        className="logout-modal-content" 
        onClick={(e) => e.stopPropagation()}
      >
        <button 
          className="logout-modal-close-btn" 
          onClick={onClose} 
          disabled={isLoading}
          aria-label="Close dialog"
        >
          <X size={18} />
        </button>

        <div className="logout-modal-header">
          <div className="logout-modal-icon-wrapper">
            <AlertTriangle size={24} className="text-amber-400" />
          </div>
          <h3 id="logout-dialog-title" className="logout-modal-title">
            Sign out of Admin?
          </h3>
          <p className="logout-modal-description">
            Are you sure you want to log out of the administration panel? Any unsaved edits will be discarded.
          </p>
        </div>

        <div className="logout-modal-actions">
          <button 
            type="button" 
            className="logout-modal-cancel-btn"
            onClick={onClose}
            disabled={isLoading}
          >
            Stay logged in
          </button>
          <button 
            type="button" 
            className="logout-modal-confirm-btn"
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                Logging out...
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <LogOut size={16} />
                Yes, Sign out
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
