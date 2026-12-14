import type { RouteStop } from "@/lib/api";
import { gapWords, type TrackedBus } from "@/lib/radar";

const W = 1000;
const H = 190;
const PAD = 28;
const Y = 104;

const TONE: Record<string, string> = { SEA: "var(--safe)", SDA: "var(--elevated)", LSD: "var(--critical)" };

/** The route as one line, every bus on it, the gaps between them and the pairs that bunched. */
export function RouteLine({
  stops,
  buses,
  onStop,
  focus,
}: {
  stops: RouteStop[];
  buses: TrackedBus[];
  onStop?: (s: RouteStop) => void;
  focus?: number | null;
}) {
  if (stops.length < 2) return null;
  const total = stops[stops.length - 1].km || 1;
  const x = (km: number) => PAD + (Math.min(Math.max(km, 0), total) / total) * (W - 2 * PAD);
  // Name the stops that fit: two rows of labels that never overlap, the two ends first.
  const label = new Map<number, { row: number; x: number; anchor: "start" | "middle" | "end" }>();
  const taken: { row: number; l: number; r: number }[] = [];
  const order = [0, stops.length - 1, ...stops.map((_, i) => i).slice(1, -1)];
  for (const i of order) {
    const xi = x(stops[i].km);
    const w = stops[i].name.length * 7.4;
    const anchor = xi - w / 2 < 4 ? "start" : xi + w / 2 > W - 4 ? "end" : "middle";
    const l = anchor === "start" ? xi : anchor === "end" ? xi - w : xi - w / 2;
    const r = l + w;
    const row = [0, 1].find((rw) => taken.every((t) => t.row !== rw || r + 14 < t.l || l - 14 > t.r));
    if (row == null) continue;
    taken.push({ row, l, r });
    label.set(i, { row, x: xi, anchor });
  }
  const named = new Set([...label.keys()].map((i) => stops[i].code));
  // Gap labels for bunched pairs that sit close together step up a row, so they never overlap.
  const labelY = new Map<number, number>();
  let lastBunchX = -1e9;
  let row = 0;
  buses.forEach((b, i) => {
    const a = buses[i + 1];
    if (!a || !b.bunched) return;
    const mid = (x(b.km) + x(a.km)) / 2;
    row = mid - lastBunchX < 48 ? row + 1 : 0;
    lastBunchX = mid;
    labelY.set(b.id, Y - 34 - row * 16);
  });
  // A bus right on the tail of the one ahead is drawn a little higher, so both show.
  const lift = new Map<number, number>();
  buses.forEach((b, i) => {
    const a = buses[i + 1];
    if (a && x(a.km) - x(b.km) < 22) lift.set(b.id, -18);
  });

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full min-w-[720px]"
      role="img"
      aria-label={`${buses.length} buses along the route`}
      data-testid="route-line"
    >
      <line x1={x(0)} x2={x(total)} y1={Y} y2={Y} stroke="var(--card-border)" strokeWidth="6" strokeLinecap="round" />
      {stops.map((s, i) => (
        <g key={s.code + i}>
          <circle
            cx={x(s.km)}
            cy={Y}
            r={named.has(s.code) ? 5 : 3}
            fill="var(--sky-top)"
            stroke="var(--text-muted)"
            strokeWidth="1.5"
            className={onStop ? "cursor-pointer" : undefined}
            onClick={() => onStop?.(s)}
          >
            <title>{s.name}</title>
          </circle>
          {label.has(i) && (
            <text
              x={x(s.km)}
              y={Y + 30 + label.get(i)!.row * 18}
              textAnchor={label.get(i)!.anchor}
              className="fill-muted text-[13px]"
            >
              {s.name}
            </text>
          )}
        </g>
      ))}
      {/* Gaps and bunches between consecutive buses. */}
      {buses.map((b, i) => {
        const a = buses[i + 1];
        if (!a || b.gap_ahead_s == null) return null;
        const x1 = x(b.km);
        const x2 = x(a.km);
        if (b.bunched) {
          return (
            <g key={`g${b.id}`} data-testid="route-bunch">
              <line x1={x1} x2={x2} y1={Y} y2={Y} stroke="var(--elevated)" strokeWidth="10" strokeLinecap="round" opacity=".9">
                <animate attributeName="opacity" values=".45;1;.45" dur="1.6s" repeatCount="indefinite" />
              </line>
              <text x={(x1 + x2) / 2} y={labelY.get(b.id) ?? Y - 34} textAnchor="middle" className="fill-[var(--elevated)] font-mono text-[14px] font-bold">
                {gapWords(b.gap_ahead_s)}
              </text>
            </g>
          );
        }
        if (x2 - x1 < 46) return null;
        return (
          <text key={`g${b.id}`} x={(x1 + x2) / 2} y={Y - 16} textAnchor="middle" className="fill-muted font-mono text-[12px]">
            {b.gap_est ? "~" : ""}
            {gapWords(b.gap_ahead_s)}
          </text>
        );
      })}
      {buses.map((b) => (
        <g
          key={b.id}
          style={{ transform: `translate(${x(b.km)}px, ${Y + (lift.get(b.id) ?? 0)}px)`, transition: "transform 2s linear" }}
          data-testid="route-bus"
        >
          {focus === b.id && <circle r="17" fill="none" stroke="var(--accent)" strokeWidth="2" />}
          {/* Shape as well as colour, so how full a bus is never rests on colour alone:
              seats a circle, standing a square, packed a diamond. */}
          {b.load === "SDA" ? (
            <rect x="-10" y="-10" width="20" height="20" rx="4" fill={TONE.SDA} stroke="var(--sky-top)" strokeWidth="2.5" />
          ) : b.load === "LSD" ? (
            <path d="M0 -13 L13 0 L0 13 L-13 0Z" fill={TONE.LSD} stroke="var(--sky-top)" strokeWidth="2.5" />
          ) : (
            <circle r="11" fill={b.load ? TONE[b.load] : "var(--text-muted)"} stroke="var(--sky-top)" strokeWidth="2.5" />
          )}
          <path d="M-3.5 -4 L3.5 0 L-3.5 4Z" fill="var(--sky-top)" />
        </g>
      ))}
    </svg>
  );
}
