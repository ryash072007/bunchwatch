import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getPatterns, type Patterns as Data } from "@/lib/api";
import { AppShell } from "@/ui/AppShell";
import { Loading } from "@/ui/Loading";
import { PageIntro } from "@/ui/SourceBar";

const AMBER = "#f0a23a";

/** 10 → "10 am", 20 → "8 pm". */
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;

/** One hue, light to dark: the cell's share of the busiest cell sets how much amber shows. */
const fill = (v: number, max: number) =>
  v <= 0 ? "color-mix(in oklab, var(--text-muted) 10%, transparent)" : `color-mix(in oklab, ${AMBER} ${Math.round(18 + 82 * (v / max))}%, transparent)`;

function Tip({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  return (
    <div
      className="hp-card pointer-events-none fixed z-50 max-w-[260px] px-3 py-2 text-sm"
      style={{ left: x + 14, top: y + 14 }}
      role="tooltip"
      data-testid="pattern-tip"
    >
      {children}
    </div>
  );
}

function Heatmap({ data, onStop }: { data: Data; onStop: (code: string) => void }) {
  const [tip, setTip] = useState<{ x: number; y: number; stop: string; h: number; v: number } | null>(null);
  const max = Math.max(...data.stops.flatMap((s) => s.per_hour));
  const LW = 190;
  const CW = 52;
  const CH = 34;
  const W = LW + CW * data.hours.length;
  const H = 26 + CH * data.stops.length;
  return (
    <div className="overflow-x-auto" onMouseLeave={() => setTip(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[760px]" role="img" aria-label="Bunches an hour at each stop, by time of day" data-testid="heatmap">
        {data.hours.map((h, j) => (
          <text key={h} x={LW + j * CW + CW / 2} y="16" textAnchor="middle" className="fill-muted text-[12px]">
            {hourLabel(h)}
          </text>
        ))}
        {data.stops.map((s, i) => (
          <g key={s.code}>
            <text
              x={LW - 10}
              y={26 + i * CH + CH / 2 + 4}
              textAnchor="end"
              className="cursor-pointer fill-[var(--text)] text-[13px] hover:underline"
              onClick={() => onStop(s.code)}
            >
              {s.name}
            </text>
            {s.per_hour.map((v, j) => (
              <rect
                key={j}
                x={LW + j * CW + 1}
                y={26 + i * CH + 1}
                width={CW - 2}
                height={CH - 2}
                rx="4"
                fill={fill(v, max)}
                onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, stop: s.name, h: data.hours[j], v })}
                data-testid="heat-cell"
              />
            ))}
          </g>
        ))}
      </svg>
      {tip && (
        <Tip x={tip.x} y={tip.y}>
          <b>{tip.stop}</b>, {hourLabel(tip.h)} to {hourLabel((tip.h + 1) % 24)}
          <br />
          {tip.v === 0 ? "No bunches" : `About ${tip.v < 1 ? tip.v.toFixed(1) : Math.round(tip.v)} bunch${Math.round(tip.v) === 1 ? "" : "es"} an hour`}
        </Tip>
      )}
      <div className="mt-2 flex items-center gap-2 text-xs text-muted" data-testid="heat-legend">
        <span>Fewer</span>
        {[0.05, 0.25, 0.5, 0.75, 1].map((f) => (
          <i key={f} className="inline-block h-3 w-8 rounded" style={{ background: fill(f * max, max) }} />
        ))}
        <span>More bunches an hour</span>
      </div>
    </div>
  );
}

function ServiceBars({ data }: { data: Data }) {
  const [tip, setTip] = useState<{ x: number; y: number; svc: string; n: number } | null>(null);
  const max = data.services[0]?.count ?? 1;
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-1.5" onMouseLeave={() => setTip(null)} data-testid="service-bars">
      {data.services.map((s) => (
        <button
          key={s.svc}
          type="button"
          className="group grid grid-cols-[3.5rem_1fr] items-center gap-3 rounded-btn py-1 text-left"
          onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, svc: s.svc, n: s.count })}
          onClick={() => navigate(`/radar?svc=${s.svc}`)}
          data-testid={`service-bar-${s.svc}`}
        >
          <span className="font-display text-xl font-bold">{s.svc}</span>
          <span className="flex items-center gap-2">
            <span className="h-4 rounded-r-[4px] transition-[filter] group-hover:brightness-125" style={{ width: `calc(${(s.count / max) * 100}% - 3rem)`, background: AMBER }} />
            <span className="font-mono text-sm">{s.count}</span>
          </span>
        </button>
      ))}
      {tip && (
        <Tip x={tip.x} y={tip.y}>
          <b>Service {tip.svc}</b>: {tip.n} bunches, {Math.round((tip.n / data.total) * 100)}% of all. Tap to see it on the radar.
        </Tip>
      )}
    </div>
  );
}

export function Patterns() {
  const [data, setData] = useState<Data | null>(null);
  const [table, setTable] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const ctl = new AbortController();
    getPatterns(ctl.signal)
      .then(setData)
      .catch(() => undefined);
    return () => ctl.abort();
  }, []);

  const facts = useMemo(() => {
    if (!data) return null;
    const byHour = data.hours.map((h, j) => ({ h, v: data.stops.reduce((n, s) => n + s.per_hour[j], 0) }));
    const worstHour = byHour.reduce((m, x) => (x.v > m.v ? x : m));
    const calmHour = byHour.reduce((m, x) => (x.v < m.v ? x : m));
    const top = data.services[0];
    return { worstHour, calmHour, worstStop: data.stops[0], top, share: Math.round((top.count / data.total) * 100) };
  }, [data]);

  return (
    <AppShell>
      <PageIntro
        kicker="Patterns"
        testid="patterns-title"
        title="When and where do buses bunch?"
        lead={
          data
            ? `Every time two of the same bus reached one of ten busy stops within 2 minutes of each other, over ${Math.round(data.hours_recorded)} hours of LTA's live feed on Saturday 12 and Sunday 13 December: ${data.total} times in all.`
            : "Loading the pattern…"
        }
      />
      {!data && <Loading what="route" />}
      {data && facts && (
        <>
          <div className="mb-5 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]" data-testid="pattern-facts">
            {[
              [String(data.total), `bunches in ${Math.round(data.hours_recorded)} hours at ten stops`],
              [hourLabel(facts.worstHour.h), "the worst hour of the day"],
              [facts.worstStop.name, `the worst stop: ${facts.worstStop.total} bunches`],
              [`${facts.share}%`, `of all bunches were service ${facts.top.svc}`],
            ].map(([n, l]) => (
              <div key={l} className="hp-card px-4 py-3">
                <div className="font-display text-[34px] leading-none font-bold">{n}</div>
                <div className="mt-1 text-sm text-muted">{l}</div>
              </div>
            ))}
          </div>

          <section className="hp-card mb-5 p-4">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl font-bold tracking-[.02em]">Bunches an hour, by stop and time of day</h2>
              <button type="button" className="hp-chip" onClick={() => setTable(!table)} data-testid="pattern-table-toggle">
                {table ? "Show as a chart" : "Show as a table"}
              </button>
            </div>
            <p className="mb-3 text-sm text-muted">
              The darker the square, the more often two buses turned up together in that hour. Quietest around{" "}
              {hourLabel(facts.calmHour.h)}, worst around {hourLabel(facts.worstHour.h)}. Hours before 4 pm are from Sunday;
              later ones from both days, mostly Saturday. Tap a stop to open its board.
            </p>
            {table ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="pattern-table">
                  <thead>
                    <tr>
                      <th className="text-left">Stop</th>
                      {data.hours.map((h) => (
                        <th key={h} className="px-1 text-right font-normal text-muted">
                          {hourLabel(h)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.stops.map((s) => (
                      <tr key={s.code} className="border-t border-[var(--card-border)]">
                        <td className="py-1">
                          <Link to={`/board?stop=${s.code}`} className="hover:underline">
                            {s.name}
                          </Link>
                        </td>
                        {s.per_hour.map((v, j) => (
                          <td key={j} className="px-1 text-right font-mono">
                            {v ? v.toFixed(1) : "–"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Heatmap data={data} onStop={(c) => navigate(`/board?stop=${c}`)} />
            )}
          </section>

          <section className="hp-card mb-5 p-4">
            <h2 className="mb-1 font-display text-2xl font-bold tracking-[.02em]">Which services bunch the most</h2>
            <p className="mb-3 text-sm text-muted">
              Bunches at these ten stops, by service. Tap a service to see where its buses are right now.
            </p>
            <ServiceBars data={data} />
          </section>
        </>
      )}
    </AppShell>
  );
}
