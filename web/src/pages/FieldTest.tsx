import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { config } from "@/config";
import { getFieldTest, type FieldRun, type FieldTest as FieldTestData } from "@/lib/api";
import { AppShell, Card } from "@/ui/AppShell";

const MEASURING = "measuring";

const num = (n: number | null, digits = 0) => (n == null ? MEASURING : n.toFixed(digits));
const pct = (n: number | null) => (n == null ? MEASURING : `${Math.round(n * 100)}%`);

function placeholder(i: number): FieldRun {
  return {
    key: `placeholder-${i}`,
    label: i === 0 ? "First run" : "Second run",
    pending: true,
    rule: "",
    rule_text: null,
    stops: null,
    hours: null,
    window: null,
    warnings: null,
    real: null,
    false: null,
    missed: null,
    precision: null,
    recall: null,
    causes: [],
  };
}

function Metric({ label, value, note, testid }: { label: string; value: string; note?: string; testid: string }) {
  return (
    <div className="hp-card p-4">
      <p className="hp-label">{label}</p>
      <p className={`mt-1 ${value === MEASURING ? "font-mono text-lg text-muted" : "hp-stat"}`} data-testid={testid}>
        {value}
      </p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}

function Causes({ run }: { run: FieldRun }) {
  const max = Math.max(1, ...run.causes.map((c) => c.count));
  return (
    <Card testid="causes" className="h-full">
      <h3 className="hp-label">Why the wrong warnings were wrong</h3>
      {run.causes.length === 0 ? (
        <p className="mt-3 font-mono text-muted">{run.pending ? MEASURING : "No wrong warnings."}</p>
      ) : (
        <ul className="mt-3 grid gap-2">
          {run.causes.map((c) => (
            <li key={c.cause}>
              <div className="flex justify-between text-sm">
                <span>{c.cause}</span>
                <span className="font-mono">{c.count}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-[var(--ghost-bg)]">
                <div className="h-2 rounded-full bg-accent" style={{ width: `${(c.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {run.key.startsWith("run1") && (
        <Link
          to="/board?stop=08111&rec=4-winsland-65-wrong"
          className="mt-4 inline-block text-sm font-semibold text-accent underline-offset-4 hover:underline"
          data-testid="wrong-example"
        >
          Replay one wrong warning on the board
        </Link>
      )}
    </Card>
  );
}

function Where({ where }: { where: NonNullable<FieldRun["where"]> }) {
  const list = (title: string, rows: { name: string; count: number }[], testid: string) => (
    <div>
      <h4 className="text-sm font-semibold">{title}</h4>
      <ol className="mt-2 grid gap-1.5" data-testid={testid}>
        {rows.map((r) => (
          <li key={r.name} className="grid grid-cols-[1fr_auto] items-center gap-x-3 text-sm">
            <span>{r.name}</span>
            <span className="font-mono">{r.count}</span>
            <span className="col-span-2 h-1.5 rounded-full bg-[var(--ghost-bg)]">
              <span className="block h-1.5 rounded-full bg-[var(--elevated)]" style={{ width: `${(r.count / where.total) * 100}%` }} />
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
  const top = where.services[0];
  return (
    <Card testid="where">
      <h3 className="hp-label">Where the buses bunched</h3>
      <p className="mt-2 text-[15px]">
        {where.total} pairs of buses arrived within 2 minutes of each other.
        {top && ` Service ${top.name} alone made ${top.count} of them.`}
      </p>
      <div className="mt-4 grid gap-6 sm:grid-cols-2">
        {list("By service", where.services.map((s) => ({ ...s, name: `Service ${s.name}` })), "where-services")}
        {list("By stop", where.stops, "where-stops")}
      </div>
    </Card>
  );
}

function RunView({ run }: { run: FieldRun }) {
  return (
    <div className="grid gap-4" data-testid="run-view" data-run={run.key}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="hp-heading">{run.label}</h2>
        {run.pending && (
          <span className="hp-chip" data-on="true" data-testid="run-pending">
            {run.key.startsWith("placeholder") ? "Not started yet" : "Running"}
          </span>
        )}
        {run.window && <span className="font-mono text-xs text-muted">{run.window}</span>}
      </div>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
        <Metric label="Stops" value={num(run.stops)} testid="metric-stops" />
        <Metric label="Hours" value={num(run.hours, 1)} testid="metric-hours" />
        <Metric label="Warnings flagged" value={num(run.warnings)} testid="metric-warnings" />
        <Metric label="Really arrived together" value={num(run.real)} note="of the warnings, checked against the buses that came" testid="metric-real" />
        <Metric label="Precision" value={pct(run.precision)} note="warnings that were right" testid="metric-precision" />
      </div>
      <div className="grid gap-4 md:grid-cols-[2fr_3fr]">
        <Causes run={run} />
        <Card className="h-full">
          <h3 className="hp-label">The rule in this run</h3>
          <p className="mt-3 text-[15px]" data-testid="rule-text">
            {run.rule_text ?? <span className="font-mono text-muted">{MEASURING}</span>}
          </p>
        </Card>
      </div>
      {run.where && <Where where={run.where} />}
    </div>
  );
}

function Compare({ a, b, change }: { a: FieldRun; b: FieldRun; change: string | null }) {
  const rows: { label: string; va: string; vb: string }[] = [
    { label: "Warnings flagged", va: num(a.warnings), vb: num(b.warnings) },
    { label: "Really arrived together", va: num(a.real), vb: num(b.real) },
    { label: "Wrong warnings", va: num(a.false), vb: num(b.false) },
    { label: "Precision", va: pct(a.precision), vb: pct(b.precision) },
    { label: "Recall", va: pct(a.recall), vb: pct(b.recall) },
  ];
  return (
    <Card testid="compare">
      <h2 className="hp-heading">Before and after</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-[15px]">
          <thead>
            <tr className="hp-label">
              <th className="py-2 font-bold"></th>
              <th className="py-2 font-bold">{a.label}</th>
              <th className="py-2 font-bold">{b.label}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t border-[var(--card-border)]">
                <td className="py-2 text-muted">{r.label}</td>
                <td className={`py-2 font-mono ${r.va === MEASURING ? "text-muted" : ""}`}>{r.va}</td>
                <td className={`py-2 font-mono ${r.vb === MEASURING ? "text-muted" : ""}`}>{r.vb}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-5 rounded-btn border border-[color-mix(in_oklab,var(--accent)_45%,transparent)] bg-[color-mix(in_oklab,var(--accent)_12%,transparent)] p-4">
        <p className="hp-label">The rule that changed</p>
        <p className="mt-2" data-testid="rule-change">
          {change ?? <span className="font-mono text-muted">{MEASURING}</span>}
        </p>
        <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
          <p>
            <span className="hp-label block">{a.label}</span>
            {a.rule_text ?? <span className="font-mono text-muted">{MEASURING}</span>}
          </p>
          <p>
            <span className="hp-label block">{b.label}</span>
            {b.rule_text ?? <span className="font-mono text-muted">{MEASURING}</span>}
          </p>
        </div>
      </div>
    </Card>
  );
}

export function FieldTest() {
  const [data, setData] = useState<FieldTestData | null>(null);
  const [failed, setFailed] = useState(false);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const ctl = new AbortController();
    getFieldTest(ctl.signal)
      .then(setData)
      .catch((e: unknown) => {
        if (!(e instanceof DOMException && e.name === "AbortError")) setFailed(true);
      });
    return () => ctl.abort();
  }, []);

  const runs = [data?.runs[0] ?? placeholder(0), data?.runs[1] ?? placeholder(1)];
  const run = runs[idx];

  return (
    <AppShell>
      <div className="pt-6 pb-5">
        <p className="hp-subtitle">{config.subtitle}</p>
        <h1 className="hp-heading mt-2 text-[clamp(36px,5vw,56px)]" data-testid="page-title">
          Field test
        </h1>
        <p className="mt-2 max-w-[40em] text-muted">
          The same rule that runs in the app was run against the live feed while buses ran, then checked against the
          buses that really turned up.
        </p>
      </div>

      {failed && <p className="mb-4 text-muted">Can't reach the results. Trying again on reload.</p>}

      <div className="mb-5 inline-flex gap-1 hp-card p-1" role="group" aria-label="Field test run" data-testid="run-switch" data-run={idx + 1}>
        {runs.map((r, i) => (
          <button
            key={i}
            type="button"
            data-testid={`run-tab-${i + 1}`}
            aria-pressed={idx === i}
            onClick={() => setIdx(i)}
            className={`rounded-btn px-4 py-1.5 text-sm font-bold transition-colors ${
              idx === i ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6">
        <RunView run={run} />
        {idx === 1 && <Compare a={runs[0]} b={runs[1]} change={data?.change ?? null} />}
      </div>
    </AppShell>
  );
}
