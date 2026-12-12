interface WaveformVisualizerProps {
  levels: number[];
  isRecording: boolean;
  label?: string;
}

export function WaveformVisualizer({
  levels,
  isRecording,
  label,
}: WaveformVisualizerProps) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-2 rounded-2xl px-4 py-4 transition-colors"
      style={{
        backgroundColor: isRecording ? 'var(--bg-accent-soft)' : 'var(--bg-surface-muted)',
        border: `1px solid ${isRecording ? 'var(--brand-red)' : 'var(--border-subtle)'}`,
      }}
      role="status"
      aria-live="polite"
    >
      <div className="flex h-14 w-full items-center justify-center gap-1 sm:gap-1.5">
        {levels.map((level, idx) => {
          const heightPct = isRecording ? Math.round(Math.max(12, Math.min(100, level * 100))) : 16;
          return (
            <span
              key={idx}
              className="w-1.5 rounded-full transition-[height,background-color] duration-75"
              style={{
                height: `${heightPct}%`,
                backgroundColor: isRecording ? 'var(--brand-red)' : 'var(--border-strong)',
              }}
            />
          );
        })}
      </div>
      {label && (
        <span
          className="text-xs font-semibold tracking-wide"
          style={{ color: isRecording ? 'var(--brand-red)' : 'var(--text-secondary)' }}
        >
          {label}
        </span>
      )}
    </div>
  );
}
