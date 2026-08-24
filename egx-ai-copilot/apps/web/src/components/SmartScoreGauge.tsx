const RADIUS = 60;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function SmartScoreGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const offset = CIRCUMFERENCE * (1 - clamped / 100);

  return (
    <div className="relative h-[132px] w-[132px] flex-shrink-0">
      <svg viewBox="0 0 140 140" className="h-full w-full">
        <circle cx="70" cy="70" r={RADIUS} fill="none" strokeWidth="10" className="stroke-bg-panel-raised" />
        <circle
          cx="70"
          cy="70"
          r={RADIUS}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          transform="rotate(-90 70 70)"
          className="stroke-brass"
          style={{ filter: "drop-shadow(0 0 6px rgba(201,161,101,0.5))" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="font-mono text-[32px] font-bold leading-none text-brass">
          {Math.round(clamped)}
        </div>
        <div className="mt-1 text-[10px] text-ink-muted">Smart Score</div>
      </div>
    </div>
  );
}
