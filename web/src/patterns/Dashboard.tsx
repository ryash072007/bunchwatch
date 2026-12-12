/** Pattern 1: dashboard. A title row, four stats, one chart, one ranked list. Sample: wildfire watch. */
import { SERIES, STATS, ZONES } from "@/data/seed";
import { AppShell, Card, StatusPill } from "@/ui/AppShell";
import { config } from "@/config";

function RiskChart() {
  const w = 640;
  const h = 200;
  const pad = { l: 34, r: 8, t: 10, b: 24 };
  const x = (i: number) => pad.l + (i / (SERIES.length - 1)) * (w - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v) * (h - pad.t - pad.b);
  const line = SERIES.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(SERIES.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z`;
  const peak = SERIES.indexOf(Math.max(...SERIES));

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label="Risk index over the last 24 hours, peaking at 0.82">
      <defs>
        <linearGradient id="risk-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--accent)" stopOpacity=".35" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="var(--card-border)" />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="fill-muted font-mono text-[10px]">
            {t.toFixed(1)}
          </text>
        </g>
      ))}
      {["-24h", "-12h", "now"].map((label, i) => (
        <text
          key={label}
          x={x((i * (SERIES.length - 1)) / 2)}
          y={h - 6}
          textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"}
          className="fill-muted font-mono text-[10px]"
        >
          {label}
        </text>
      ))}
      <path d={area} fill="url(#risk-fill)" />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx={x(peak)} cy={y(SERIES[peak])} r="4" fill="var(--accent)" />
      <text x={x(peak)} y={y(SERIES[peak]) - 10} textAnchor="middle" className="fill-ink font-mono text-[11px] font-semibold">
        0.82
      </text>
    </svg>
  );
}

export function Dashboard() {
  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4 pt-6 pb-6">
        <div>
          <p className="hp-subtitle">{config.subtitle}</p>
          <h1 data-testid="page-title" className="hp-heading mt-2 text-[clamp(36px,5vw,56px)]">Overview</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="hp-chip" data-on="true">24h</span>
          <span className="hp-chip">7d</span>
          <span className="hp-chip">30d</span>
          <button data-testid="primary-action" className="hp-btn hp-btn-primary ml-2">Open Zone 14</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATS.map((s, i) => (
          <Card key={s.k} testid={`stat-card-${i}`}>
            <div className="hp-label">{s.k}</div>
            <div data-testid={`stat-value-${i}`} className="hp-stat mt-1 flex items-center gap-2">
              {s.v}
              {s.pill && <StatusPill status="critical">critical</StatusPill>}
            </div>
            <div className="mt-1 font-mono text-xs text-muted">{s.d}</div>
          </Card>
        ))}
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1.6fr_1fr]">
        <Card className="p-5" testid="chart-card">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-bold tracking-[.02em]">Risk index</h2>
            <span className="font-mono text-xs text-muted">all zones · hourly</span>
          </div>
          <div className="mt-3">
            <RiskChart />
          </div>
        </Card>

        <Card className="p-5" testid="zones-card">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-bold tracking-[.02em]">Zones by risk</h2>
            <a href="#" className="text-sm font-semibold text-muted hover:text-ink">All 24</a>
          </div>
          <ol className="mt-3 divide-y divide-line">
            {ZONES.map((z) => (
              <li key={z.id} data-testid={`zone-row-${z.id}`} className="flex items-center gap-3 py-2.5">
                <span className="w-9 font-mono text-xs text-muted">{z.id}</span>
                <span className="flex-1 font-semibold">{z.name}</span>
                <span className="w-10 text-right font-mono text-sm">{z.status === "abstain" ? "-" : z.risk.toFixed(2)}</span>
                <span className="w-[84px] text-right">
                  <StatusPill status={z.status}>{z.status === "abstain" ? "unknown" : z.status}</StatusPill>
                </span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </AppShell>
  );
}
