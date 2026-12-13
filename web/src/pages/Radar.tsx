import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { searchServices, type RouteStop, type ServiceHit } from "@/lib/api";
import { bunchedPairs, gapWords, nextStop, useRadar } from "@/lib/radar";
import { ModeSwitch, momentAt } from "@/pages/Board";
import { AppShell } from "@/ui/AppShell";
import { Loading } from "@/ui/Loading";
import { RouteLine } from "@/ui/RouteLine";
import { RouteMap } from "@/ui/RouteMap";
import { TOUR_START } from "@/ui/Tour";

const POPULAR = ["190", "65", "7", "14", "16", "174", "36", "2"];

function ServicePicker({ onPick }: { onPick: (svc: string) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<ServiceHit[]>([]);
  useEffect(() => {
    const term = q.trim();
    if (!term) {
      setHits([]);
      return;
    }
    const ctl = new AbortController();
    const id = setTimeout(() => searchServices(term, ctl.signal).then(setHits).catch(() => undefined), 120);
    return () => {
      clearTimeout(id);
      ctl.abort();
    };
  }, [q]);
  return (
    <div className="relative w-full max-w-[300px]">
      <input
        data-testid="service-search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Any bus number"
        aria-label="Search for a bus service"
        inputMode="text"
        className="hp-card w-full px-4 py-2.5 text-[15px] text-ink outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent"
      />
      {hits.length > 0 && (
        <ul className="hp-card absolute z-[1000] mt-2 max-h-80 w-full overflow-auto p-1" data-testid="service-results">
          {hits.map((h) => (
            <li key={h.svc}>
              <button
                type="button"
                data-testid={`service-result-${h.svc}`}
                onClick={() => {
                  onPick(h.svc);
                  setQ("");
                  setHits([]);
                }}
                className="flex w-full items-baseline gap-3 rounded-btn px-3 py-2 text-left hover:bg-[var(--ghost-bg)]"
              >
                <span className="font-display text-xl font-bold">{h.svc}</span>
                <span className="truncate text-xs text-muted">
                  {h.directions[0]?.from} to {h.directions[0]?.to}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value, testid, tone }: { label: string; value: string; testid: string; tone?: string }) {
  return (
    <div className="hp-card px-4 py-3" data-testid={testid}>
      <div className="font-display text-[40px] leading-none font-bold" style={tone ? { color: tone } : undefined}>
        {value}
      </div>
      <div className="mt-1 text-sm text-muted">{label}</div>
    </div>
  );
}

export function Radar() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const svc = params.get("svc") ?? "190";
  const direction = params.get("dir") ?? "2";
  const [live, setLive] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);
  // ?pause=1 opens the replay held on its busiest moment (the tour and the video use it).
  const radar = useRadar(svc, direction, live, params.get("pause") === "1");
  const frame = radar.frame;

  useEffect(() => {
    const reset = () => setLive(false);
    window.addEventListener(TOUR_START, reset);
    return () => window.removeEventListener(TOUR_START, reset);
  }, []);

  const pairs = useMemo(() => (frame ? bunchedPairs(frame.buses) : []), [frame]);
  const longest = useMemo(() => {
    const gaps = (frame?.buses ?? []).filter((b) => b.gap_ahead_s != null);
    return gaps.reduce<(typeof gaps)[number] | null>((m, b) => (!m || b.gap_ahead_s! > m.gap_ahead_s! ? b : m), null);
  }, [frame]);
  const end = radar.ends.find((e) => e.direction === direction);
  const focusBus = frame?.buses.find((b) => b.id === focus);
  const openStop = (s: RouteStop) => navigate(`/board?stop=${s.code}`);

  const pick = (next: string, dir?: string) => {
    setFocus(null);
    setParams({ svc: next, dir: dir ?? "1" });
  };

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-4 pt-6 pb-5">
        <div>
          <p className="hp-subtitle">Every bus on the route</p>
          <h1 className="hp-heading mt-2 text-[clamp(36px,5vw,56px)]" data-testid="radar-title">
            Route radar · {svc}
          </h1>
          {end && (
            <p className="mt-1 text-muted" data-testid="radar-meta">
              {end.from} to {end.to} · {end.km.toFixed(1)} km · {end.stops} stops
            </p>
          )}
        </div>
        <ServicePicker onPick={(s) => pick(s)} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2" data-testid="popular">
        {POPULAR.map((s) => (
          <button
            key={s}
            type="button"
            className="hp-chip font-mono"
            data-on={s === svc ? "true" : "false"}
            data-testid={`svc-chip-${s}`}
            onClick={() => pick(s, s === "190" || s === "65" ? "2" : "1")}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <ModeSwitch live={live} onChange={setLive} />
        {radar.ends.length > 1 && (
          <div className="hp-card inline-flex gap-1 p-1" role="group" aria-label="Direction" data-testid="direction">
            {radar.ends.map((e) => (
              <button
                key={e.direction}
                type="button"
                data-testid={`dir-${e.direction}`}
                aria-pressed={e.direction === direction}
                onClick={() => pick(svc, e.direction)}
                className={`rounded-btn px-3 py-1.5 text-sm font-semibold ${
                  e.direction === direction ? "bg-[var(--ghost-bg)] text-ink" : "text-muted hover:text-ink"
                }`}
              >
                To {e.to}
              </button>
            ))}
          </div>
        )}
        {radar.shown === "replay" && frame && (
          <span className="hp-chip" data-on="true" data-testid="radar-replay-badge">
            <button
              type="button"
              aria-label={radar.playing ? "Pause" : "Play"}
              onClick={() => radar.setPlaying(!radar.playing)}
              data-testid="radar-play"
              className="text-accent"
            >
              {radar.playing ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <span data-testid="radar-when">
              {momentAt(frame.t)} on the {svc}
            </span>
            <button
              type="button"
              onClick={() => setLive(true)}
              className="font-semibold text-accent underline-offset-4 hover:underline"
              data-testid="radar-to-live"
            >
              Switch to live
            </button>
          </span>
        )}
        {radar.shown === "live" && <span className="hp-live" data-testid="radar-live-badge">LIVE</span>}
        {radar.liveDown && <span className="text-sm text-muted">Live feed unavailable</span>}
        {radar.noReplay && !live && (
          <span className="text-sm text-muted" data-testid="radar-no-replay">
            No replay for this route, so this is live.
          </span>
        )}
      </div>

      {radar.shown === "replay" && radar.count > 1 && (
        <input
          type="range"
          min={0}
          max={radar.count - 1}
          value={radar.index}
          onChange={(e) => radar.seek(Number(e.target.value))}
          aria-label="Time in the replay"
          data-testid="radar-scrub"
          className="mb-5 w-full max-w-[520px] accent-[var(--accent)]"
        />
      )}

      {!frame && <Loading what="route" error={radar.error} />}

      {frame && (
        <>
          <div className="mb-4 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
            <Stat label="buses on the road" value={String(frame.buses.length)} testid="stat-buses" />
            <Stat
              label={pairs.length === 1 ? "pair bunched" : "pairs bunched"}
              value={String(pairs.length)}
              testid="stat-bunched"
              tone={pairs.length ? "var(--elevated)" : undefined}
            />
            <Stat label="usual gap between buses" value={gapWords(frame.median_gap_s) || "–"} testid="stat-usual" />
            <Stat label="longest gap, the wait riders get" value={gapWords(longest?.gap_ahead_s ?? null) || "–"} testid="stat-longest" />
          </div>

          <section className="hp-card mb-4 overflow-x-auto p-3" aria-label="The route as a line">
            <RouteLine stops={radar.stops} buses={frame.buses} onStop={openStop} focus={focus} />
            <div className="flex flex-wrap gap-4 px-2 pt-1 text-xs text-muted">
              <span><i className="mr-1 inline-block size-2.5 rounded-full bg-[var(--safe)]" />Seats</span>
              <span><i className="mr-1 inline-block size-2.5 rounded-full bg-[var(--elevated)]" />Standing</span>
              <span><i className="mr-1 inline-block size-2.5 rounded-full bg-[var(--critical)]" />Packed</span>
              <span><i className="mr-1 inline-block h-1.5 w-5 rounded bg-[var(--elevated)]" />Bunched pair</span>
              <span>Tap a stop to open its board</span>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
            <RouteMap
              stops={radar.stops}
              buses={frame.buses}
              onStop={openStop}
              focus={focusBus ? [focusBus.lat, focusBus.lon] : null}
            />
            <aside className="flex flex-col gap-3" data-testid="radar-pairs">
              <h2 className="font-display text-2xl font-bold tracking-[.02em]">Bunched now</h2>
              {pairs.length === 0 && (
                <p className="text-sm text-muted">No bunched pairs on this route right now. The buses are spread out.</p>
              )}
              {pairs.map(([behind, ahead]) => {
                const at = nextStop(radar.stops, ahead.km);
                return (
                  <div key={behind.id} className="hp-card flex flex-col gap-1 p-3" data-testid="radar-pair">
                    <button
                      type="button"
                      className="text-left"
                      onClick={() => setFocus(behind.id)}
                      data-testid="radar-pair-focus"
                    >
                      <span className="block font-bold">
                        Two {svc}s, {gapWords(behind.gap_ahead_s)} apart
                      </span>
                      <span className="block text-sm text-muted">Heading to {at?.name}. Tap to find them on the map.</span>
                    </button>
                    {at && (
                      <Link to={`/board?stop=${at.code}`} className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
                        Open the board at {at.name}
                      </Link>
                    )}
                  </div>
                );
              })}
              {longest && longest.gap_ahead_s != null && longest.gap_ahead_s > 600 && (
                <p className="text-sm" data-testid="radar-longest">
                  <span className="font-bold">The cost of a bunch:</span> riders near{" "}
                  {nextStop(radar.stops, longest.km + (longest.gap_ahead_km ?? 0) / 2)?.name} face a{" "}
                  {gapWords(longest.gap_ahead_s)} gap.
                </p>
              )}
            </aside>
          </div>
        </>
      )}
    </AppShell>
  );
}
