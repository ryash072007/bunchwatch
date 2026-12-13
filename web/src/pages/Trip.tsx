import { ArrowDownUp, MapPin, Navigation } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError, getStop, getTrip, type Stop, type Trip as TripData } from "@/lib/api";
import { etaNow, LOAD_LABEL, LOAD_STATUS, LOAD_WORDS, minutesLabel, useNow } from "@/lib/arrivals";
import { momentAt, StopSearch } from "@/pages/Board";
import { MyStops, ShareButton, SpeakButton } from "@/ui/Actions";
import { AppShell, StatusPill } from "@/ui/AppShell";
import { Loading } from "@/ui/Loading";
import { PageIntro, SourceBar } from "@/ui/SourceBar";
import { TOUR_START } from "@/ui/Tour";

/** Places riders often head to from Orchard Road, to try a trip in one tap. */
const TRY_TO = [
  { code: "09022", name: "Orchard Stn" },
  { code: "08121", name: "Somerset Stn" },
  { code: "09011", name: "Opp Ngee Ann City" },
];

function clock(ms: number) {
  return new Intl.DateTimeFormat("en-SG", { timeZone: "Asia/Singapore", hour: "numeric", minute: "2-digit" }).format(ms);
}

function useTrip(from: string | null, to: string | null, live: boolean, walk: number) {
  const [data, setData] = useState<TripData | null>(null);
  const [fetchedAt, setFetchedAt] = useState(0);
  const [noReplay, setNoReplay] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = useRef(Date.now());
  useEffect(() => {
    setData(null);
    setNoReplay(false);
    setError(null);
    if (!from || !to) return;
    start.current = Date.now();
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const ctl = new AbortController();
    let mode: "live" | "replay" = live ? "live" : "replay";
    const tick = async () => {
      try {
        const r = await getTrip(from, to, mode, (Date.now() - start.current) / 1000, walk, ctl.signal);
        if (!alive) return;
        setData(r);
        setFetchedAt(Date.now());
        setError(null);
      } catch (e) {
        if (!alive || e instanceof DOMException) return;
        if (mode === "replay" && e instanceof ApiError && e.status === 404) {
          setNoReplay(true);
          mode = "live"; // no recording at this stop: go live
          timer = setTimeout(tick, 0);
          return;
        }
        setError("Can't reach the bus feed. Trying again.");
      }
      if (alive) timer = setTimeout(tick, mode === "live" ? 10_000 : 2_000);
    };
    void tick();
    return () => {
      alive = false;
      clearTimeout(timer);
      ctl.abort();
    };
  }, [from, to, live, walk]);
  return { data, fetchedAt, noReplay, error };
}

function PlaceButton({ stop, label, onClear }: { stop: Stop | null; label: string; onClear: () => void }) {
  if (!stop) return null;
  return (
    <div className="hp-card flex items-center gap-2 px-3 py-2.5">
      <MapPin size={16} className="text-accent" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted">{label}</span>
        <span className="block font-semibold">{stop.name}</span>
      </span>
      <button type="button" onClick={onClear} className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
        Change
      </button>
    </div>
  );
}

export function Trip() {
  const [params, setParams] = useSearchParams();
  const from = params.get("from") ?? "08041";
  const to = params.get("to");
  const [fromStop, setFromStop] = useState<Stop | null>(null);
  const [toStop, setToStop] = useState<Stop | null>(null);
  const [editing, setEditing] = useState<"from" | "to" | null>(to ? null : "to");
  const [live, setLive] = useState(false);
  const [walk, setWalk] = useState(0);
  const now = useNow(1000);
  const trip = useTrip(from, to, live, walk * 60);

  useEffect(() => {
    const ctl = new AbortController();
    getStop(from, ctl.signal).then(setFromStop).catch(() => undefined);
    return () => ctl.abort();
  }, [from]);
  useEffect(() => {
    if (!to) return setToStop(null);
    const ctl = new AbortController();
    getStop(to, ctl.signal).then(setToStop).catch(() => undefined);
    return () => ctl.abort();
  }, [to]);
  useEffect(() => {
    const reset = () => setLive(false);
    window.addEventListener(TOUR_START, reset);
    return () => window.removeEventListener(TOUR_START, reset);
  }, []);

  const set = (k: "from" | "to", code: string) => {
    const next = new URLSearchParams(params);
    next.set(k, code);
    setParams(next);
    setEditing(null);
  };
  const swap = () => to && setParams({ from: to, to: from });

  const d = trip.data;
  // "There around" times count from the moment on screen: the recorded one, or now.
  const base = d?.mode === "replay" && d.t ? Date.parse(d.t) + (now - trip.fetchedAt) : now;
  const best = d?.options[0];
  const left = best ? etaNow(best.bus.eta_s, trip.fetchedAt, now) : 0;
  const bestLine = best
    ? `Take the ${best.svc}${left < 60 ? ", it's here now" : ` in ${Math.round(left / 60)} minutes`}${
        best.bus.load ? `. It has ${LOAD_WORDS[best.bus.load]}` : ""
      }. About ${Math.max(1, Math.round(best.ride_s / 60))} minutes on board, so you're there around ${clock(base + (left + best.ride_s) * 1000)}.`
    : "";

  return (
    <AppShell>
      <PageIntro
        kicker="Get me there"
        testid="trip-title"
        title="Which bus gets me there first?"
        lead="Pick where you are and where you're going. Bunchwatch checks every bus that links the two stops and picks the one to take, skipping the first of a bunched pair when the one behind has more room."
      />

      <div className="mb-5 grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-start">
        <div className="flex flex-col gap-2" data-testid="trip-from">
          {editing === "from" || !fromStop ? (
            <StopSearch onPick={(c) => set("from", c)} testid="trip-from-search" placeholder="Where are you? A stop, road or code" label="Where you are" />
          ) : (
            <PlaceButton stop={fromStop} label="From" onClear={() => setEditing("from")} />
          )}
        </div>
        <button
          type="button"
          onClick={swap}
          disabled={!to}
          className="hp-btn hp-btn-ghost self-center justify-self-center"
          aria-label="Swap from and to"
          data-testid="trip-swap"
        >
          <ArrowDownUp size={16} />
        </button>
        <div className="flex flex-col gap-2" data-testid="trip-to">
          {editing === "to" || !toStop ? (
            <>
              <StopSearch onPick={(c) => set("to", c)} testid="trip-to-search" placeholder="Where to? A stop, road or code" label="Where you're going" />
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted">Try:</span>
                {TRY_TO.filter((t) => t.code !== from).map((t) => (
                  <button key={t.code} type="button" className="hp-chip" onClick={() => set("to", t.code)} data-testid={`trip-try-${t.code}`}>
                    {t.name}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <PlaceButton stop={toStop} label="To" onClear={() => setEditing("to")} />
          )}
          <MyStops onPick={(c) => set("to", c)} label="Or one of my stops:" />
        </div>
      </div>

      {to && (
        <>
          <SourceBar
            live={live}
            onLive={setLive}
            shown={d ? d.mode : null}
            when={d?.t && d.mode === "replay" ? `${momentAt(d.t)} at ${d.from.name}` : undefined}
            fetchedAt={trip.fetchedAt}
            prefix="trip-"
          />
          <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="How far you are from the stop">
            <span className="text-sm font-semibold">How far are you from {fromStop?.name ?? "the stop"}?</span>
            {[0, 3, 5, 8].map((m) => (
              <button key={m} type="button" className="hp-chip" data-on={walk === m ? "true" : "false"} aria-pressed={walk === m} onClick={() => setWalk(m)} data-testid={`trip-walk-${m}`}>
                {m === 0 ? "At the stop" : `${m} min walk`}
              </button>
            ))}
          </div>
        </>
      )}

      {to && trip.error && <p className="mb-4 text-sm text-muted">{trip.error}</p>}
      {to && !d && !trip.error && <Loading what="route" />}

      {d && d.options.length === 0 && (
        <p className="hp-card max-w-[40em] p-4" data-testid="trip-none">
          No single bus runs from {d.from.name} to {d.to.name} right now. Try a stop closer to where you&apos;re going, or{" "}
          <Link to={`/board?stop=${d.from.code}`} className="font-semibold text-accent">
            see every bus at {d.from.name}
          </Link>
          .
        </p>
      )}

      {d && best && (
        <>
          <section
            className="hp-card mb-4 flex flex-col gap-3 p-5"
            style={{ borderColor: "var(--accent)", boxShadow: "0 0 0 1px var(--accent), var(--card-shadow)" }}
            data-testid="trip-pick"
            aria-live="polite"
          >
            <p className="flex items-center gap-2 text-xs font-bold tracking-[.14em] text-accent uppercase">
              <Navigation size={14} aria-hidden /> Your bus
            </p>
            <p className="text-[clamp(20px,2.4vw,26px)] leading-snug" data-testid="trip-pick-line">
              {bestLine}
            </p>
            {best.why !== "the next one you can catch" && (
              <p className="text-sm font-semibold text-[var(--elevated)]" data-testid="trip-pick-why">
                Why this one: {best.why}.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <SpeakButton text={bestLine} testid="trip-speak" />
              <ShareButton title={`Bunchwatch: ${d.from.name} to ${d.to.name}`} testid="trip-share" />
              <Link to={`/radar?svc=${best.svc}`} className="hp-btn hp-btn-ghost text-sm">
                Where is every {best.svc}?
              </Link>
            </div>
          </section>

          <h2 className="mb-2 font-display text-2xl font-bold tracking-[.02em]">Every bus that goes there</h2>
          <ul className="grid gap-2" data-testid="trip-options">
            {d.options.map((o) => {
              const e = etaNow(o.bus.eta_s, trip.fetchedAt, now);
              const m = minutesLabel(e);
              return (
                <li
                  key={o.svc}
                  className="hp-card grid grid-cols-[4rem_5rem_1fr] items-center gap-3 px-4 py-3 sm:grid-cols-[4rem_5rem_8rem_1fr_auto]"
                  data-testid={`trip-option-${o.svc}`}
                  data-pick={o.svc === d.pick ? "true" : "false"}
                >
                  <span className="font-display text-[28px] leading-none font-bold">{o.svc}</span>
                  <span className="font-mono text-[20px] font-semibold">
                    {m.big}
                    {m.unit && <span className="ml-1 text-xs font-normal text-muted">{m.unit}</span>}
                  </span>
                  {o.bus.load ? <StatusPill status={LOAD_STATUS[o.bus.load]}>{LOAD_LABEL[o.bus.load]}</StatusPill> : <span />}
                  <span className="col-span-3 text-sm text-muted sm:col-span-1">
                    {o.stops} stops, about {Math.max(1, Math.round(o.ride_s / 60))} min on board · there around {clock(base + (e + o.ride_s) * 1000)}
                    {o.bunched && <span className="ml-1 font-semibold text-[var(--elevated)]">· two arriving together</span>}
                  </span>
                  {o.svc === d.pick && <span className="hp-chip" data-on="true">Best</span>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </AppShell>
  );
}
