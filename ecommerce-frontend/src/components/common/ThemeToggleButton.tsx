import React from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { useTheme, type ThemeMode } from '../../context/ThemeContext';

interface ThemeToggleButtonProps {
  variant?: 'icon' | 'segmented';
  className?: string;
  size?: 'sm' | 'md';
}

export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({
  variant = 'icon',
  className = '',
  size = 'md',
}) => {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();

  if (variant === 'segmented') {
    const options: Array<{ value: ThemeMode; label: string; icon: React.ReactNode }> = [
      { value: 'light', label: 'Light', icon: <Sun size={15} /> },
      { value: 'dark', label: 'Dark', icon: <Moon size={15} /> },
      { value: 'system', label: 'System', icon: <Monitor size={15} /> },
    ];

    return (
      <div
        role="radiogroup"
        aria-label="Theme preference"
        className={`inline-flex items-center p-1 rounded-xl bg-surface-container border border-outline-variant/50 gap-1 ${className}`}
      >
        {options.map((opt) => {
          const active = theme === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTheme(opt.value)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/60'
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const isDark = resolvedTheme === 'dark';
  const dimClass = size === 'sm' ? 'w-9 h-9 rounded-full' : 'w-[38px] h-[38px] sm:w-[42px] sm:h-[42px] rounded-xl';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`flex items-center justify-center ${dimClass} bg-surface-container border border-outline-variant/40 hover:border-primary/50 text-on-surface transition-all cursor-pointer active:scale-95 ${className}`}
    >
      {isDark ? (
        <Sun size={size === 'sm' ? 18 : 19} className="text-amber-400" />
      ) : (
        <Moon size={size === 'sm' ? 18 : 19} className="text-indigo-600" />
      )}
    </button>
  );
};

export default ThemeToggleButton;
