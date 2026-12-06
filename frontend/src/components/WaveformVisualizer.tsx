interface WaveformVisualizerProps {
  levels: number[];
  isActive: boolean;
  label?: string;
}

export function WaveformVisualizer({
  levels,
  isActive,
  label = 'Audio input waveform indicator',
}: WaveformVisualizerProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className="flex h-14 items-center justify-center gap-1.5 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-brand-50/80 via-white to-accent-50/80 px-4 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-accent-950/30 hc-surface"
    >
      {levels.map((level, index) => {
        const heightPercent = isActive
          ? Math.min(100, Math.max(16, Math.round(level * 100)))
          : 16;

        return (
          <span
            key={index}
            style={{ height: `${heightPercent}%` }}
            className={`w-1.5 rounded-full transition-all duration-150 ${
              isActive
                ? index % 3 === 0
                  ? 'bg-accent-500 dark:bg-accent-400'
                  : 'bg-brand-600 dark:bg-brand-400'
                : 'bg-slate-300 dark:bg-slate-700'
            }`}
          />
        );
      })}
    </div>
  );
}
