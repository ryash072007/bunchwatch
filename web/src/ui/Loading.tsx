import { useEffect, useState } from "react";

const STEPS: { after: number; text: string }[] = [
  { after: 0, text: "Loading" },
  { after: 2, text: "Asking LTA's live feed for the buses" },
  { after: 6, text: "Still connecting. The first load can take up to a minute, then it's quick." },
  { after: 30, text: "Almost there. Thanks for waiting." },
];

/** Skeleton cards with a moving bar and a line that says what's happening, so a slow
 * first load never looks stuck. */
export function Loading({ what = "board", error }: { what?: "board" | "route" | "city"; error?: string | null }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setT((Date.now() - start) / 1000), 250);
    return () => clearInterval(id);
  }, []);
  const step = [...STEPS].reverse().find((s) => t >= s.after)!;
  const cards = what === "route" ? 1 : 6;

  return (
    <div data-testid={`${what}-loading`} aria-busy="true" aria-live="polite">
      <div className="mb-3 flex items-center gap-3">
        <span className="relative h-1.5 w-40 overflow-hidden rounded-full bg-[var(--card-border)]">
          <span className="hp-loading-bar absolute inset-y-0 w-1/3 rounded-full bg-[var(--accent)]" />
        </span>
        <span className="text-sm text-muted" data-testid="loading-text">
          {error ?? step.text}
          {t >= 6 && <span className="ml-2 font-mono text-xs">{Math.floor(t)} s</span>}
        </span>
      </div>
      {what === "route" ? (
        <div className="hp-card hp-skeleton h-[420px]" />
      ) : (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(290px,1fr))]">
          {Array.from({ length: cards }, (_, i) => (
            <div key={i} className="hp-card flex flex-col gap-3 p-4" style={{ animationDelay: `${i * 90}ms` }}>
              <div className="hp-skeleton h-8 w-16 rounded" />
              <div className="hp-skeleton h-5 w-full rounded" />
              <div className="hp-skeleton h-5 w-4/5 rounded" />
              <div className="hp-skeleton h-5 w-3/5 rounded" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
