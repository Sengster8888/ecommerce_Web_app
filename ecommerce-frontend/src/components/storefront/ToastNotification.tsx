import React from 'react';

interface ToastNotificationProps {
  message: string | null;
  isVisible: boolean;
  type?: 'success' | 'error';
}

export const ToastNotification: React.FC<ToastNotificationProps> = ({
  message,
  isVisible,
  type = 'success',
}) => {
  if (!isVisible || !message) return null;

  const isError = type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 inset-x-4 z-[999] flex justify-center pointer-events-none md:top-auto md:bottom-6 md:left-auto md:right-6 md:inset-x-auto md:justify-end"
    >
      <div
        className={`flex items-center gap-2.5 max-w-sm w-full md:w-auto px-4 py-3 rounded-2xl bg-surface-container-low/95 backdrop-blur-xl text-on-surface border transition-all duration-200 dark:shadow-[0_12px_32px_rgba(0,0,0,0.55)] light:shadow-[0_10px_28px_rgba(15,23,42,0.14)] ${
          isError ? 'border-error/40' : 'border-tertiary/40'
        }`}
      >
        <span
          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
            isError ? 'bg-error/15 text-error' : 'bg-tertiary/15 text-tertiary'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">
            {isError ? 'error' : 'check_circle'}
          </span>
        </span>
        <span className="font-label-md text-[13px] font-medium leading-snug text-on-surface">
          {message}
        </span>
      </div>
    </div>
  );
};
