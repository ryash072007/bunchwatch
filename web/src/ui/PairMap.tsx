import type { Bus, Service, Stop } from "@/lib/api";
import { etaNow, LOAD_LABEL, mmss } from "@/lib/arrivals";

/** A small flat map around the stop in metres: SVG, so the demo never waits on map tiles. */
const W = 520;
const H = 300;
const R_PX = 115; // the outer ring, in px

function project(stop: Stop, lat: number, lon: number) {
  const x = (lon - stop.lon) * 111_320 * Math.cos((stop.lat * Math.PI) / 180);
  const y = (lat - stop.lat) * 110_540;
  return { x, y }; // metres east, metres north
}

function niceScale(m: number) {
  for (const s of [50, 100, 200, 500, 1000, 2000, 5000]) if (s >= m / 2) return s;
  return 5000;
}

const TONE: Record<string, string> = {
  SEA: "var(--safe)",
  SDA: "var(--elevated)",
  LSD: "var(--critical)",
};

export function PairMap({ stop, service, fetchedAt, now }: { stop: Stop; service: Service; fetchedAt: number; now: number }) {
  const b = service.bunch!;
  const pair: [Bus | undefined, Bus | undefined] = [service.buses[0], service.buses[1]];
  const ratio = (bus: Bus) => Math.max(0, etaNow(bus.eta_s, fetchedAt, now) / Math.max(bus.eta_s, 1));

  // Where each bus is, in metres from the stop. It slides toward the stop as its ETA runs down.
  const pts = pair.map((bus) => {
    if (!bus || bus.lat == null || bus.lon == null) return null;
    const p = project(stop, bus.lat, bus.lon);
    const k = Math.min(1, ratio(bus));
    return { ...p, x: p.x * k, y: p.y * k, m0: Math.hypot(p.x, p.y) };
  });
  const far = Math.max(150, ...pts.map((p) => (p ? p.m0 : 0)));
  const radiusM = far * 1.25;
  const pxPerM = R_PX / radiusM;
  const cx = W / 2;
  const cy = H / 2;
  const scaleM = niceScale(radiusM);

  const e1 = etaNow(b.eta1, fetchedAt, now);
  const e2 = etaNow(b.eta2, fetchedAt, now);
  const gap = Math.max(0, e2 - Math.max(0, e1));
  const loads = [b.load1, b.load2];

  return (
    <div data-testid="pair-map" className="grid gap-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full rounded-card" role="img" aria-label={`Service ${service.svc}: two buses closing on ${stop.name}`}>
        <rect width={W} height={H} rx="12" fill="color-mix(in oklab, var(--sky-top) 70%, transparent)" />
        {[0.34, 0.67, 1].map((f) => (
          <circle key={f} cx={cx} cy={cy} r={R_PX * f} fill="none" stroke="var(--card-border)" strokeDasharray="3 5" />
        ))}
        <line x1={cx} x2={cx} y1={cy - R_PX - 10} y2={cy + R_PX + 10} stroke="var(--card-border)" />
        <line x1={cx - R_PX - 10} x2={cx + R_PX + 10} y1={cy} y2={cy} stroke="var(--card-border)" />
        <text x={W - 24} y="28" textAnchor="middle" className="fill-muted font-mono text-[14px] font-semibold">N</text>
        <path d={`M${W - 24} 36 l-5 12 h10Z`} fill="var(--text-muted)" />

        {pts.map((p, i) =>
          p ? (
            <line key={`l${i}`} x1={cx + p.x * pxPerM} y1={cy - p.y * pxPerM} x2={cx} y2={cy} stroke={TONE[loads[i] ?? ""] ?? "var(--abstain)"} strokeOpacity=".55" strokeWidth="2" strokeDasharray="2 5" />
          ) : null,
        )}

        <g>
          <circle cx={cx} cy={cy} r="9" fill="var(--accent)" />
          <circle cx={cx} cy={cy} r="15" fill="none" stroke="var(--accent)" strokeOpacity=".5" />
          <text x={cx} y={cy + 34} textAnchor="middle" className="fill-ink text-[15px] font-bold">{stop.name}</text>
          <text x={cx} y={cy + 51} textAnchor="middle" className="fill-muted font-mono text-[12px]">{stop.code}</text>
        </g>

        {pts.map((p, i) => {
          if (!p) return null;
          const x = cx + p.x * pxPerM;
          const y = cy - p.y * pxPerM;
          const tone = TONE[loads[i] ?? ""] ?? "var(--abstain)";
          return (
            <g key={i} data-testid={`pair-bus-${i + 1}`}>
              <circle cx={x} cy={y} r="13" fill={tone} stroke="var(--text)" strokeWidth="2" />
              <text x={x} y={y + 5} textAnchor="middle" className="font-mono text-[14px] font-bold" fill="#fff">{i + 1}</text>
              <text x={x + 19} y={y + (i === 0 ? -9 : 20)} className="fill-ink text-[14px] font-semibold">
                {i === 0 ? "First" : "Second"} · {mmss(i === 0 ? e1 : e2)}
              </text>
            </g>
          );
        })}

        <g transform={`translate(24 ${H - 24})`}>
          <line x1="0" x2={scaleM * pxPerM} y1="0" y2="0" stroke="var(--text)" strokeWidth="2" />
          <line x1="0" x2="0" y1="-4" y2="4" stroke="var(--text)" strokeWidth="2" />
          <line x1={scaleM * pxPerM} x2={scaleM * pxPerM} y1="-4" y2="4" stroke="var(--text)" strokeWidth="2" />
          <text x={(scaleM * pxPerM) / 2} y="-8" textAnchor="middle" className="fill-ink font-mono text-[12px]">
            {scaleM >= 1000 ? `${scaleM / 1000} km` : `${scaleM} m`}
          </text>
        </g>
      </svg>

      {pts.some((p) => !p) && (
        <p className="text-sm text-muted" data-testid="pair-unmapped">
          {pts.every((p) => !p)
            ? "Neither bus is reporting a position, so the map shows the stop only."
            : `The ${!pts[0] ? "first" : "second"} bus is on the timetable and has no position yet.`}
        </p>
      )}

      <div className="grid grid-cols-3 gap-3 text-center">
        <Stat label="First bus" value={mmss(e1)} sub={loads[0] ? LOAD_LABEL[loads[0]] : "No data"} />
        <Stat label={e1 > 0 ? "Gap" : "Second bus in"} value={`${Math.round(gap)} s`} sub="between them" testid="pair-gap" />
        <Stat label="Second bus" value={mmss(e2)} sub={loads[1] ? LOAD_LABEL[loads[1]] : "No data"} />
      </div>
    </div>
  );
}

function Stat({ label, value, sub, testid }: { label: string; value: string; sub: string; testid?: string }) {
  return (
    <div className="hp-card px-2 py-3">
      <p className="hp-label">{label}</p>
      <p className="hp-stat mt-1 font-mono !text-[28px]" data-testid={testid}>{value}</p>
      <p className="text-xs text-muted">{sub}</p>
    </div>
  );
}
