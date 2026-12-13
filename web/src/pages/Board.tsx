import { Bell, BellRing, Lightbulb, LocateFixed } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { config } from "@/config";
import {
  getReplays,
  nearStops,
  searchStops,
  type Advice,
  type Bus,
  type Load,
  type Recording,
  type Service,
  type Stop,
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
import { useWatch } from "@/lib/watch";
import { Key, Legend, PageIntro, SourceBar } from "@/ui/SourceBar";
import { MyStops, ShareButton, SpeakButton, StarButton } from "@/ui/Actions";
import { AppShell, StatusPill } from "@/ui/AppShell";
import { Loading } from "@/ui/Loading";
import { PairMap } from "@/ui/PairMap";
import { TOUR_START } from "@/ui/Tour";

export function StopSearch({
  onPick,
  testid = "stop-search",
  placeholder = "Search a stop, a road or a code",
  label = "Search for a bus stop",
}: {
  onPick: (code: string) => void;
  testid?: string;
  placeholder?: string;
  label?: string;
}) {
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
        data-testid={testid}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="hp-card w-full px-4 py-2.5 text-[15px] text-ink outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent"
      />
      {hits.length > 0 && (
        <ul className="hp-card absolute z-[1000] mt-2 max-h-80 w-full overflow-auto p-1" data-testid={`${testid}-results`}>
          {hits.map((s) => (
            <li key={s.code}>
              <button
                type="button"
                data-testid={testid === "stop-search" ? `stop-result-${s.code}` : `${testid}-result-${s.code}`}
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

export /** Busy stops to try when the rider isn't in Singapore. */
const TRY_STOPS: { code: string; name: string }[] = [
  { code: "08041", name: "YMCA, Orchard Rd" },
  { code: "04121", name: "SMU, Stamford Rd" },
  { code: "08057", name: "Dhoby Ghaut Stn" },
];

function NearMe({ onPick }: { onPick: (code: string) => void }) {
  const [state, setState] = useState<"idle" | "finding" | "far" | "denied" | "done">("idle");
  const [hits, setHits] = useState<(Stop & { m: number })[]>([]);
  const find = () => {
    if (!("geolocation" in navigator)) return setState("denied");
    setState("finding");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        nearStops(pos.coords.latitude, pos.coords.longitude)
          .then((r) => {
            if (!r.length || r[0].m > 3000) return setState("far");
            setHits(r);
            setState("done");
          })
          .catch(() => setState("denied"));
      },
      () => setState("denied"),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 0 },
    );
  };
  return (
    <div className="flex flex-col gap-2" data-testid="near-me">
      <button type="button" onClick={find} className="hp-btn hp-btn-ghost self-start" data-testid="near-me-button">
        <LocateFixed size={16} /> {state === "finding" ? "Finding stops near you…" : "Stops near me"}
      </button>
      {(state === "far" || state === "denied") && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted" data-testid="near-me-far">
          {state === "far" ? "Bunchwatch covers Singapore. Try a busy stop:" : "Location is off. Try a busy stop:"}
          {TRY_STOPS.map((t) => (
            <button key={t.code} type="button" className="hp-chip" onClick={() => onPick(t.code)}>
              {t.name}
            </button>
          ))}
        </div>
      )}
      {state === "done" && (
        <div className="flex flex-wrap gap-2" data-testid="near-me-results">
          {hits.map((h) => (
            <button key={h.code} type="button" className="hp-chip" onClick={() => onPick(h.code)}>
              {h.name} <span className="font-normal text-muted">{h.m < 1000 ? `${h.m} m` : `${(h.m / 1000).toFixed(1)} km`}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** LTA's bus type: a double decker with seats has far more room than a single decker. */
const BUS_TYPE: Record<NonNullable<Bus["type"]>, string> = { SD: "single deck", DD: "double deck", BD: "bendy" };

function CrowdChip({ load }: { load: Bus["load"] }) {
  if (!load) return <StatusPill status="abstain">No data</StatusPill>;
  return <StatusPill status={LOAD_STATUS[load]}>{LOAD_LABEL[load]}</StatusPill>;
}

function BusRow({
  bus,
  fetchedAt,
  now,
  missed = false,
  spare = null,
}: {
  bus: Bus;
  fetchedAt: number;
  now: number;
  /** Due before the rider can walk to the stop. */
  missed?: boolean;
  /** Seconds to spare for the first bus the rider can catch, when they said how far away they are. */
  spare?: number | null;
}) {
  const m = minutesLabel(etaNow(bus.eta_s, fetchedAt, now));
  return (
    <li className={`flex items-center gap-3 py-1.5 ${missed ? "opacity-40" : ""}`} data-missed={missed ? "true" : "false"}>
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
          timetable time
        </span>
      )}
      {missed && (
        <span className="ml-auto text-xs font-semibold whitespace-nowrap" data-testid="too-close">
          too soon to catch
        </span>
      )}
      {spare != null && (
        <span className="ml-auto text-xs font-semibold whitespace-nowrap text-accent" data-testid="spare">
          {spare < 60 ? "Leave now" : `${Math.floor(spare / 60)} min to spare`}
        </span>
      )}
    </li>
  );
}

/** "Saturday 7:53 pm", Singapore time: the moment a replay plays back. */
export function momentAt(iso: string) {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("en-SG", { timeZone: "Asia/Singapore", weekday: "long" }).format(d);
  const time = new Intl.DateTimeFormat("en-SG", { timeZone: "Asia/Singapore", hour: "numeric", minute: "2-digit" }).format(d);
  return `${day} ${time}`;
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
  walk = 0,
  watching = false,
  onWatch,
}: {
  s: Service;
  fetchedAt: number;
  now: number;
  onOpen: () => void;
  watching?: boolean;
  onWatch?: () => void;
  /** How many seconds the rider is from the stop. */
  walk?: number;
}) {
  const b = s.bunch;
  const shown = s.buses.slice(0, 3);
  const left = shown.map((bus) => etaNow(bus.eta_s, fetchedAt, now));
  const first = walk > 0 ? left.findIndex((e) => e >= walk) : 0;
  // The amber warning already gives the advice for a bunched pair; this is for the rest,
  // starting from the first bus the rider can reach.
  const go = b || first < 0 ? null : letThisOneGo(s.buses.slice(first));
  return (
    <section
      data-testid={`svc-${s.svc}`}
      data-bunched={b ? "true" : "false"}
      className="hp-card flex flex-col gap-2 p-4"
      style={b ? { borderColor: "var(--elevated)", boxShadow: "0 0 0 1px var(--elevated), var(--card-shadow)" } : undefined}
    >
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-[34px] leading-none font-bold tracking-[.02em]">{s.svc}</h2>
        <span className="flex items-center gap-2">
          {onWatch && (
            <button
              type="button"
              onClick={onWatch}
              aria-pressed={watching}
              aria-label={watching ? `Stop watching the ${s.svc}` : `Watch the ${s.svc}`}
              title={watching ? "Stop watching" : "Watch this bus: get told when to leave"}
              data-testid={`watch-${s.svc}`}
              className={`inline-flex items-center gap-1 rounded-btn border px-2 py-1 text-xs font-semibold transition-colors ${
                watching
                  ? "border-transparent bg-[var(--accent)] text-on-primary"
                  : "border-[var(--card-border)] text-muted hover:text-ink"
              }`}
            >
              {watching ? <BellRing size={14} /> : <Bell size={14} />}
              {watching ? "Watching" : "Watch"}
            </button>
          )}
        </span>
      </div>
      {watching && (
        <p className="text-xs font-semibold text-accent" data-testid={`watching-${s.svc}`}>
          Watching: you'll be told when to leave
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
        {shown.map((bus, i) => (
          <BusRow
            key={i}
            bus={bus}
            fetchedAt={fetchedAt}
            now={now}
            missed={walk > 0 && left[i] < walk}
            spare={walk > 0 && i === first ? left[i] - walk : null}
          />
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

/** The answer first: what to do at this stop right now, in one line. */
function BestMove({
  data,
  fetchedAt,
  now,
  walk,
  onOpen,
}: {
  data: NonNullable<ReturnType<typeof useArrivals>["data"]>;
  fetchedAt: number;
  now: number;
  walk: number;
  onOpen: (svc: string) => void;
}) {
  const bunched = data.services.filter((s) => s.bunch);
  let tone = "var(--safe)";
  let line: React.ReactNode = "No bunching here right now. The buses are spread out: take whichever comes first.";
  let open: string | null = null;
  let spoken = "No bunching at this stop right now. Take whichever bus comes first.";
  if (bunched.length) {
    const s = bunched[0];
    const b = s.bunch!;
    tone = "var(--elevated)";
    open = s.svc;
    spoken = `Two ${s.svc}s are about to arrive ${b.gap} seconds apart. ${adviceLine(b.advice, b.load2)}`;
    line = (
      <>
        Two <b>{s.svc}</b>s are about to arrive {b.gap} s apart. {adviceLine(b.advice, b.load2)}
        {bunched.length > 1 && ` ${bunched.length - 1} more service${bunched.length > 2 ? "s are" : " is"} bunched too.`}
      </>
    );
  } else {
    for (const s of data.services) {
      const left = s.buses.map((bus) => etaNow(bus.eta_s, fetchedAt, now));
      const first = walk > 0 ? left.findIndex((e) => e >= walk) : 0;
      const go = first < 0 ? null : letThisOneGo(s.buses.slice(first));
      if (go) {
        tone = "var(--accent)";
        spoken = `On the ${s.svc}, let the next bus go. The one ${go.later_min} minutes after it has ${LOAD_WORDS[go.load]}.`;
        line = (
          <>
            On the <b>{s.svc}</b>, let the next bus go: the one {go.later_min} min after it has {LOAD_WORDS[go.load]}.
          </>
        );
        break;
      }
    }
  }
  return (
    <div
      className="hp-card mb-4 flex flex-wrap items-center gap-3 p-4"
      style={{ borderColor: tone, boxShadow: `0 0 0 1px ${tone}, var(--card-shadow)` }}
      data-testid="best-move"
    >
      <Lightbulb size={22} style={{ color: tone }} aria-hidden />
      <div className="min-w-0 basis-[calc(100%-3rem)] sm:basis-0 sm:flex-1">
        <p className="text-xs font-bold tracking-[.14em] uppercase" style={{ color: tone }}>
          Your best move
        </p>
        <p className="text-[17px]" role="status" aria-live="polite" data-testid="best-move-line">
          {line}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <SpeakButton text={spoken} testid="best-move-speak" />
        {open && (
          <button type="button" className="hp-btn hp-btn-ghost" onClick={() => onOpen(open!)} data-testid="best-move-map">
            See them on the map
          </button>
        )}
      </div>
    </div>
  );
}

export function Board() {
  const [params, setParams] = useSearchParams();
  const stop = params.get("stop");
  const rec = params.get("rec");
  const [live, setLive] = useState(false);
  const [walk, setWalk] = useState(0);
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
  const watcher = useWatch(feed.data, feed.fetchedAt, walk * 60);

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

  // The tour starts on the replay with nothing open.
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

  // A stop with no recording goes straight to live: nothing to choose.
  useEffect(() => {
    if (feed.noReplay && !live) setLive(true);
  }, [feed.noReplay, live]);

  const data = feed.data;
  const pairService = open ? data?.services.find((s) => s.svc === open) : undefined;

  return (
    <AppShell>
      <PageIntro
        kicker="Your stop"
        testid="page-title"
        title={data ? data.stop.name : "Which bus should I get on?"}
        lead={
          data ? (
            <span data-testid="stop-meta">
              {data.stop.road} · <span className="font-mono">{data.stop.code}</span> · every bus due here, how full it is,
              and a warning when two of the same bus are about to arrive together.
            </span>
          ) : (
            "Pick your stop. You'll see every bus due there, how full each one is, and a warning when two of the same bus are about to arrive together."
          )
        }
        aside={
          <div className="flex w-full max-w-[420px] flex-col gap-2">
            <StopSearch onPick={pick} />
            <NearMe onPick={pick} />
            <MyStops onPick={pick} />
          </div>
        }
      />

      {stop && (
        <SourceBar
          live={live}
          onLive={setLive}
          shown={data ? feed.shown : null}
          when={data ? `${momentAt(data.t)} at ${data.stop.name}` : undefined}
          liveDown={live && feed.liveDown}
          fetchedAt={feed.fetchedAt}
        />
      )}
      {stop && feed.error && <p className="mb-4 text-sm text-muted">{feed.error}</p>}
      {data && (
        <div className="-mt-2 mb-4 flex flex-wrap gap-2">
          <StarButton stop={{ code: data.stop.code, name: data.stop.name }} />
          <ShareButton title={`Bunchwatch: buses at ${data.stop.name}`} />
          <Link to={`/trip?from=${data.stop.code}`} className="hp-btn hp-btn-ghost text-sm" data-testid="board-to-trip">
            Going somewhere from here?
          </Link>
        </div>
      )}

      {data && <BestMove data={data} fetchedAt={feed.fetchedAt} now={now} walk={walk * 60} onOpen={setOpen} />}

      {stop && data && (
        <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="How far you are from the stop" data-testid="walk">
          <span className="text-sm font-semibold">How far are you from the stop?</span>
          {[0, 3, 5, 8].map((m) => (
            <button
              key={m}
              type="button"
              className="hp-chip"
              data-on={walk === m ? "true" : "false"}
              aria-pressed={walk === m}
              data-testid={`walk-${m}`}
              onClick={() => setWalk(m)}
            >
              {m === 0 ? "At the stop" : `${m} min walk`}
            </button>
          ))}
          <span className="text-xs text-muted">Buses you can&apos;t make in time fade out.</span>
        </div>
      )}

      {!live && recordings.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center gap-2" data-testid="replay-chips">
          <span className="text-sm font-semibold">More recorded busy moments:</span>
          {recordings.map((r) => (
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
              <span className="font-normal text-muted">{momentAt(r.play_from)}</span>
            </button>
          ))}
        </div>
      )}

      {data && (
        <div className="mb-3">
          <Legend>
            <span className="font-semibold text-ink">How to read a card:</span>
            <span>the big number is the bus service, then its next buses in minutes</span>
            <Key color="var(--safe)" label="Seats" />
            <Key color="var(--elevated)" label="Standing" />
            <Key color="var(--critical)" label="Packed" />
            <Key color="var(--elevated)" bar label="Amber card: two buses about to arrive together" />
          </Legend>
        </div>
      )}

      {!stop && (
        <p className="hp-card max-w-[34em] p-4 text-muted" data-testid="board-empty">
          Pick a stop to see the next three buses on every service, and how full each one is.
        </p>
      )}
      {stop && !data && feed.noReplay && (
        <p className="hp-card max-w-[34em] p-4 text-muted" data-testid="no-replay">
          There&apos;s no recording for this stop, so here are its buses live.
        </p>
      )}
      {stop && !data && !feed.noReplay && !feed.error && (
        <Loading what="board" error={feed.error} />
      )}

      {data && (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(290px,1fr))]" data-testid="board">
          {data.services.map((s) => (
            <ServiceCard
              walk={walk * 60}
              key={s.svc}
              s={s}
              fetchedAt={feed.fetchedAt}
              now={now}
              onOpen={() => setOpen(s.svc)}
              watching={watcher.watch?.stop === data.stop.code && watcher.watch?.svc === s.svc}
              onWatch={() =>
                watcher.watch?.stop === data.stop.code && watcher.watch?.svc === s.svc
                  ? watcher.stop()
                  : watcher.start({ stop: data.stop.code, svc: s.svc })
              }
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
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
