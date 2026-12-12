import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { config } from "@/config";
import {
  getReplays,
  searchStops,
  type Advice,
  type Bus,
  type Load,
  type Recording,
  type Service,
  type Stop,
  type WrongWarning,
} from "@/lib/api";
import {
  etaNow,
  letThisOneGo,
  LOAD_LABEL,
  LOAD_STATUS,
  LOAD_WORDS,
  minutesLabel,
  useArrivals,
  useNow,
} from "@/lib/arrivals";
import { AppShell, StatusPill } from "@/ui/AppShell";
import { PairMap } from "@/ui/PairMap";
import { TOUR_START } from "@/ui/Tour";

function StopSearch({ onPick }: { onPick: (code: string) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Stop[]>([]);

  useEffect(() => {
    const term = q.trim();
    if (!term) {
      setHits([]);
      return;
    }
    const ctl = new AbortController();
    const id = setTimeout(() => {
      searchStops(term, ctl.signal)
        .then(setHits)
        .catch(() => undefined);
    }, 150);
    return () => {
      clearTimeout(id);
      ctl.abort();
    };
  }, [q]);

  return (
    <div className="relative w-full max-w-[420px]">
      <input
        data-testid="stop-search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search a stop, a road or a code"
        aria-label="Search for a bus stop"
        className="hp-card w-full px-4 py-2.5 text-[15px] text-ink outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent"
      />
      {hits.length > 0 && (
        <ul className="hp-card absolute z-30 mt-2 max-h-80 w-full overflow-auto p-1" data-testid="stop-results">
          {hits.map((s) => (
            <li key={s.code}>
              <button
                type="button"
                data-testid={`stop-result-${s.code}`}
                onClick={() => {
                  onPick(s.code);
                  setQ("");
                  setHits([]);
                }}
                className="flex w-full items-baseline justify-between gap-3 rounded-btn px-3 py-2 text-left hover:bg-[var(--ghost-bg)]"
              >
                <span>
                  <span className="block font-semibold">{s.name}</span>
                  <span className="block text-xs text-muted">{s.road}</span>
                </span>
                <span className="font-mono text-xs text-muted">{s.code}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ModeSwitch({ live, onChange }: { live: boolean; onChange: (live: boolean) => void }) {
  const opt = (isLive: boolean, label: string) => (
    <button
      type="button"
      data-testid={isLive ? "mode-live" : "mode-replay"}
      aria-pressed={live === isLive}
      onClick={() => onChange(isLive)}
      className={`rounded-btn px-4 py-1.5 text-sm font-bold transition-colors ${
        live === isLive ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
      }`}
    >
      {label}
    </button>
  );
  return (
    <div className="hp-card inline-flex gap-1 p-1" role="group" aria-label="Data source" data-testid="mode-switch" data-mode={live ? "live" : "replay"}>
      {opt(false, "Replay")}
      {opt(true, "Live")}
    </div>
  );
}

/** LTA's bus type: a double decker with seats has far more room than a single decker. */
const BUS_TYPE: Record<NonNullable<Bus["type"]>, string> = { SD: "single deck", DD: "double deck", BD: "bendy" };

function CrowdChip({ load }: { load: Bus["load"] }) {
  if (!load) return <StatusPill status="abstain">No data</StatusPill>;
  return <StatusPill status={LOAD_STATUS[load]}>{LOAD_LABEL[load]}</StatusPill>;
}

function BusRow({ bus, fetchedAt, now }: { bus: Bus; fetchedAt: number; now: number }) {
  const m = minutesLabel(etaNow(bus.eta_s, fetchedAt, now));
  return (
    <li className="flex items-center gap-3 py-1.5">
      <span className="w-[4.5rem] font-mono text-[22px] leading-none font-semibold">
        {m.big}
        {m.unit && <span className="ml-1 text-xs font-normal text-muted">{m.unit}</span>}
      </span>
      <CrowdChip load={bus.load} />
      {bus.type && (
        <span className="text-xs text-muted" data-testid="bus-type">
          {BUS_TYPE[bus.type]}
        </span>
      )}
      {!bus.monitored && (
        <span className="text-xs text-muted" title="LTA has no live position for this bus; the time is from the timetable">
          scheduled
        </span>
      )}
    </li>
  );
}

/** A replay of a warning an earlier run got wrong, and what the field test measured. */
function WrongBanner({ w }: { w: WrongWarning }) {
  const real = w.real_gap_s != null ? Math.round(w.real_gap_s / 60) : null;
  return (
    <div className="hp-card mb-5 max-w-[46em] border-dashed p-4" data-testid="wrong-banner">
      <p className="hp-label">A wrong warning from the first run</p>
      <p className="mt-2 text-[15px]">
        The first run warned that two {w.svc}s here would arrive together. They didn&apos;t:
        {real != null ? ` the second came about ${real} min after the first.` : " they came further apart."} The rule from
        the second run gives no warning for this pair.
      </p>
    </div>
  );
}

/** "Sat 12 Dec, 7:53 pm", Singapore time: when the replayed reply was recorded. */
function recordedAt(iso: string) {
  return new Intl.DateTimeFormat("en-SG", {
    timeZone: "Asia/Singapore",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function adviceLine(advice: Advice, load2: Load | null) {
  if (advice === "wait") return `Wait for the second: it has ${load2 ? LOAD_WORDS[load2] : "more room"}.`;
  if (advice === "first") return "Take the first: the second is fuller.";
  return "Same crowd on both: take the first.";
}

function ServiceCard({
  s,
  fetchedAt,
  now,
  onOpen,
  then = null,
}: {
  s: Service;
  fetchedAt: number;
  now: number;
  onOpen: () => void;
  then?: WrongWarning | null;
}) {
  const b = s.bunch;
  // The amber warning already gives the advice for a bunched pair; this is for the rest.
  const go = b ? null : letThisOneGo(s.buses);
  return (
    <section
      data-testid={`svc-${s.svc}`}
      data-bunched={b ? "true" : "false"}
      className="hp-card flex flex-col gap-2 p-4"
      style={b ? { borderColor: "var(--elevated)", boxShadow: "0 0 0 1px var(--elevated), var(--card-shadow)" } : undefined}
    >
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-[34px] leading-none font-bold tracking-[.02em]">{s.svc}</h2>
        {s.operator && <span className="font-mono text-[11px] text-muted">{s.operator}</span>}
      </div>
      {then && then.then_gap != null && !b && (
        <p
          className="rounded-btn border border-dashed border-[var(--card-border)] px-3 py-2 text-sm text-muted"
          data-testid={`then-${s.svc}`}
        >
          <span className="block font-semibold text-ink">Run 1&apos;s rule: two buses, {then.then_gap} s apart.</span>
          The current rule stays quiet here.
        </p>
      )}
      {b && (
        <button
          type="button"
          data-testid={`bunch-${s.svc}`}
          onClick={onOpen}
          className="rounded-btn border border-[color-mix(in_oklab,var(--elevated)_60%,transparent)] bg-[color-mix(in_oklab,var(--elevated)_22%,transparent)] px-3 py-2 text-left transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--elevated)]"
        >
          <span className="block font-bold">Two buses, {b.gap} s apart.</span>
          <span className="block text-sm">{adviceLine(b.advice, b.load2)}</span>
          <span className="mt-1 block text-xs text-muted">Tap to see the pair on the map</span>
        </button>
      )}
      <ul className="divide-y divide-[var(--card-border)]">
        {s.buses.slice(0, 3).map((bus, i) => (
          <BusRow key={i} bus={bus} fetchedAt={fetchedAt} now={now} />
        ))}
        {s.buses.length === 0 && <li className="py-2 text-sm text-muted">No buses due</li>}
      </ul>
      {go && (
        <p className="text-sm" data-testid={`go-${s.svc}`}>
          <span className="font-bold">Let this one go:</span>{" "}
          {go.index === 1 ? "the next bus" : "the bus after that"}, {go.later_min} min later, has {LOAD_WORDS[go.load]}.
        </p>
      )}
    </section>
  );
}

export function Board() {
  const [params, setParams] = useSearchParams();
  const stop = params.get("stop");
  const rec = params.get("rec");
  const [live, setLive] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const feed = useArrivals(stop, live, rec);
  const [recordings, setRecordings] = useState<Recording[]>([]);

  useEffect(() => {
    const ctl = new AbortController();
    getReplays(ctl.signal)
      .then(setRecordings)
      .catch(() => undefined);
    return () => ctl.abort();
  }, []);
  const now = useNow(1000);

  // The Board link in the nav has no stop in it: reopen the last one picked this session.
  useEffect(() => {
    try {
      if (stop) sessionStorage.setItem("bunchwatch-stop", stop);
      else {
        const last = sessionStorage.getItem("bunchwatch-stop");
        if (last) setParams({ stop: last }, { replace: true });
      }
    } catch {
      /* storage can be blocked; the board then just starts empty */
    }
  }, [stop, setParams]);

  // The tour starts on the recording with nothing open.
  useEffect(() => {
    const reset = () => {
      setLive(false);
      setOpen(null);
    };
    window.addEventListener(TOUR_START, reset);
    return () => window.removeEventListener(TOUR_START, reset);
  }, []);

  const pick = (code: string) => {
    setOpen(null);
    setParams({ stop: code });
  };

  const playRecording = (r: Recording) => {
    setOpen(null);
    setLive(false);
    setParams({ stop: r.stop.code, rec: r.id });
  };

  const data = feed.data;
  const pairService = open ? data?.services.find((s) => s.svc === open) : undefined;

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4 pt-6 pb-5">
        <div>
          <p className="hp-subtitle">{config.subtitle}</p>
          <h1 className="hp-heading mt-2 text-[clamp(36px,5vw,56px)]" data-testid="page-title">
            {data ? data.stop.name : "Stop board"}
          </h1>
          {data && (
            <p className="mt-1 text-muted" data-testid="stop-meta">
              {data.stop.road} · <span className="font-mono">{data.stop.code}</span>
            </p>
          )}
        </div>
        <StopSearch onPick={pick} />
      </div>

      {stop && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <ModeSwitch live={live} onChange={setLive} />
          {feed.shown === "replay" && data && (
            <span className="hp-chip" data-on="true" data-testid="replay-badge">
              Replay
              <span className="font-normal text-muted" data-testid="replay-when">
                recorded {recordedAt(data.t)}
              </span>
            </span>
          )}
          {feed.shown === "live" && data && (
            <span className="hp-live" data-testid="live-badge">
              LIVE
            </span>
          )}
          {live && feed.liveDown && (
            <span className="text-sm text-muted" data-testid="live-unavailable">
              Live feed unavailable
            </span>
          )}
          {feed.error && <span className="text-sm text-muted">{feed.error}</span>}
        </div>
      )}

      {!live && recordings.filter((r) => r.kind === "bunch").length > 1 && (
        <div className="mb-5 flex flex-wrap items-center gap-2" data-testid="replay-chips">
          <span className="text-sm text-muted">Recorded moments:</span>
          {recordings.filter((r) => r.kind === "bunch").map((r) => (
            <button
              key={r.id}
              type="button"
              className="hp-chip"
              data-on={feed.shown === "replay" && data?.rec === r.id ? "true" : "false"}
              data-testid={`replay-chip-${r.id}`}
              onClick={() => playRecording(r)}
            >
              {r.stop.name}
              {r.svc && <span className="font-mono">{r.svc}</span>}
              <span className="font-normal text-muted">{recordedAt(r.play_from)}</span>
            </button>
          ))}
        </div>
      )}

      {!stop && (
        <p className="hp-card max-w-[34em] p-4 text-muted" data-testid="board-empty">
          Pick a stop to see the next three buses on every service, and how full each one is.
        </p>
      )}
      {stop && !data && feed.noReplay && (
        <p className="hp-card max-w-[34em] p-4 text-muted" data-testid="no-replay">
          The recording does not cover this stop. Switch to Live to see its buses.
        </p>
      )}
      {stop && !data && !feed.noReplay && !feed.error && (
        <p className="text-muted" data-testid="board-loading">Loading the board</p>
      )}

      {data?.recording && feed.shown === "replay" && <WrongBanner w={data.recording} />}

      {data && (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(290px,1fr))]" data-testid="board">
          {data.services.map((s) => (
            <ServiceCard
              key={s.svc}
              s={s}
              fetchedAt={feed.fetchedAt}
              now={now}
              onOpen={() => setOpen(s.svc)}
              then={feed.shown === "replay" && data.recording?.svc === s.svc ? data.recording : null}
            />
          ))}
          {data.services.length === 0 && <p className="text-muted">No services are running at this stop right now.</p>}
        </div>
      )}

      {data && (
        <p className="mt-8 font-display text-2xl tracking-[.04em]" data-testid="board-footer">
          {config.name} <span className="text-muted">{config.tagline}</span>
        </p>
      )}

      <Dialog open={open != null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-[min(680px,calc(100%-2rem))] sm:max-w-[680px] border-[var(--card-border)]">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl tracking-[.02em]">Service {open}: the pair</DialogTitle>
            <DialogDescription>Both buses closing on {data?.stop.name}.</DialogDescription>
          </DialogHeader>
          {data && pairService?.bunch ? (
            <PairMap stop={data.stop} service={pairService} fetchedAt={feed.fetchedAt} now={now} />
          ) : (
            <p className="text-muted">These two buses are no longer bunched.</p>
          )}
          <Link
            to="/fieldtest"
            onClick={() => setOpen(null)}
            className="text-sm font-semibold text-accent underline-offset-4 hover:underline"
            data-testid="pair-fieldtest"
          >
            How I checked these warnings
          </Link>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
