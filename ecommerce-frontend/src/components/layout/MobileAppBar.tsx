import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ThemeToggleButton } from '../common/ThemeToggleButton';

export interface MobileAppBarProps {
  title?: string | React.ReactNode;
  showBackButton?: boolean;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  leftAction?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  showThemeToggle?: boolean;
}

export const MobileAppBar: React.FC<MobileAppBarProps> = ({
  title,
  showBackButton,
  onBack,
  rightAction,
  leftAction,
  children,
  className = '',
  showThemeToggle = true,
}) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigate(-1);
    }
  };

  return (
    <header className={`fixed top-0 inset-x-0 w-full z-50 bg-surface/85 backdrop-blur-xl border-b border-outline-variant/30 dark:shadow-[0_4px_20px_-2px_rgba(0,0,0,0.5)] light:shadow-sm pt-safe transition-colors ${className}`}>
      <div className="h-16 px-5 sm:px-6 flex items-center justify-between">
        {children ? (
          children
        ) : (
          <>
            <div className="flex items-center gap-2 flex-1 min-w-0">
              {leftAction ? (
                leftAction
              ) : showBackButton ? (
                <button 
                  onClick={handleBack} 
                  className="w-10 h-10 flex items-center justify-center text-on-surface-variant hover:text-on-surface active:scale-95 transition-all rounded-full shrink-0"
                >
                  <span className="material-symbols-outlined">arrow_back</span>
                </button>
              ) : null}
              {title && (
                <span className="font-headline-sm text-headline-sm tracking-tight text-on-surface truncate">
                  {title}
                </span>
              )}
            </div>
            {(showThemeToggle || rightAction) && (
              <div className="flex items-center gap-2 shrink-0">
                {showThemeToggle && <ThemeToggleButton variant="icon" size="sm" />}
                {rightAction}
              </div>
            )}
          </>
        )}
      </div>
    </header>
  );
};
