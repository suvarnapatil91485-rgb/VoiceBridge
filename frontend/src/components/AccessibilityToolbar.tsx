import { Contrast, Moon, Sun, Type } from 'lucide-react';
import type { FontSizeLevel, ThemeMode } from '../types/voicebridge';

interface AccessibilityToolbarProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
  fontSize: FontSizeLevel;
  onChangeFontSize: (size: FontSizeLevel) => void;
}

const FONT_OPTIONS: { value: FontSizeLevel; label: string }[] = [
  { value: 'normal', label: 'A' },
  { value: 'large', label: 'A+' },
  { value: 'xlarge', label: 'A++' },
];

export function AccessibilityToolbar({
  theme,
  onToggleTheme,
  highContrast,
  onToggleHighContrast,
  fontSize,
  onChangeFontSize,
}: AccessibilityToolbarProps) {
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="region"
      aria-label="Accessibility display controls"
    >
      {/* Font size segmented control */}
      <div
        className="hc-surface flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900"
        role="group"
        aria-label="Text size"
      >
        <span className="hidden items-center gap-1 px-2 text-xs font-medium text-slate-500 dark:text-slate-400 sm:inline-flex hc-muted">
          <Type className="h-3.5 w-3.5" aria-hidden="true" />
          Size
        </span>
        {FONT_OPTIONS.map((option) => {
          const active = fontSize === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChangeFontSize(option.value)}
              aria-pressed={active}
              aria-label={`Set font size to ${option.value}`}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                active
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {/* High contrast toggle */}
      <button
        type="button"
        onClick={onToggleHighContrast}
        aria-pressed={highContrast}
        className={`hc-surface inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
          highContrast
            ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-950'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
        }`}
      >
        <Contrast className="h-4 w-4" aria-hidden="true" />
        <span>High Contrast</span>
      </button>

      {/* Theme toggle */}
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        className="hc-surface inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        {theme === 'dark' ? (
          <>
            <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span>Light</span>
          </>
        ) : (
          <>
            <Moon className="h-4 w-4 text-brand-600" aria-hidden="true" />
            <span>Dark</span>
          </>
        )}
      </button>
    </div>
  );
}
