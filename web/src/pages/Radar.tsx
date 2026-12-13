import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { searchServices, type RouteStop, type ServiceHit } from "@/lib/api";
import { bunchedPairs, gapWords, nextStop, useRadar } from "@/lib/radar";
import { momentAt } from "@/pages/Board";
import { AppShell } from "@/ui/AppShell";
import { Loading } from "@/ui/Loading";
import { RouteLine } from "@/ui/RouteLine";
import { RouteMap } from "@/ui/RouteMap";
import { Key, Legend, PageIntro, SourceBar } from "@/ui/SourceBar";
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
      <PageIntro
        kicker="Your route"
        testid="radar-title"
        title={<>Where is every {svc}?</>}
        lead={
          <span data-testid="radar-meta">
            Every bus on the {svc}&apos;s whole route{end ? `, ${end.from} to ${end.to} (${end.km.toFixed(0)} km)` : ""}. Buses
            that bunch up leave a long gap behind them, and that gap is the wait everyone further down the road gets.
          </span>
        }
        aside={<ServicePicker onPick={(s) => pick(s)} />}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2" data-testid="popular">
        <span className="text-sm font-semibold">Busy routes:</span>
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
        {radar.ends.length > 1 && (
          <div className="ml-auto inline-flex items-center gap-1" role="group" aria-label="Direction" data-testid="direction">
            <span className="mr-1 text-sm font-semibold">Heading:</span>
            {radar.ends.map((e) => (
              <button
                key={e.direction}
                type="button"
                data-testid={`dir-${e.direction}`}
                aria-pressed={e.direction === direction}
                onClick={() => pick(svc, e.direction)}
                className="hp-chip"
                data-on={e.direction === direction ? "true" : "false"}
              >
                to {e.to}
              </button>
            ))}
          </div>
        )}
      </div>

      <SourceBar
        live={live}
        onLive={setLive}
        shown={radar.shown}
        when={frame && radar.shown === "replay" ? `${momentAt(frame.t)} on the ${svc}` : undefined}
        liveDown={radar.liveDown}
        prefix="radar-"
        controls={
          <button
            type="button"
            aria-label={radar.playing ? "Pause" : "Play"}
            onClick={() => radar.setPlaying(!radar.playing)}
            data-testid="radar-play"
            className="inline-flex items-center gap-1 rounded-btn border border-[var(--card-border)] px-2 py-0.5 text-xs font-semibold text-accent"
          >
            {radar.playing ? <Pause size={12} /> : <Play size={12} />}
            {radar.playing ? "Pause" : "Play"}
          </button>
        }
      />
      {radar.noReplay && !live && (
        <p className="mb-4 text-sm text-muted" data-testid="radar-no-replay">
          There&apos;s no recording of the {svc}, so this is live.
        </p>
      )}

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
            <Stat label={`${svc}s on the road`} value={String(frame.buses.length)} testid="stat-buses" />
            <Stat
              label={pairs.length === 1 ? "pair running together" : "pairs running together"}
              value={String(pairs.length)}
              testid="stat-bunched"
              tone={pairs.length ? "var(--elevated)" : undefined}
            />
            <Stat label="usual time between buses" value={gapWords(frame.median_gap_s) || "–"} testid="stat-usual" />
            <Stat label="longest wait between buses" value={gapWords(longest?.gap_ahead_s ?? null) || "–"} testid="stat-longest" />
          </div>

          <p className="hp-card mb-4 p-4 text-[17px]" data-testid="radar-summary">
            {frame.buses.length} {svc}s are on the road.{" "}
            {pairs.length === 0 ? (
              "None are bunched: they're spread out the way they should be."
            ) : (
              <>
                <b className="text-[var(--elevated)]">
                  {pairs.length} {pairs.length === 1 ? "pair is" : "pairs are"} running together
                </b>
                {pairs[0] && <> (the first near {nextStop(radar.stops, pairs[0][1].km)?.name})</>}.
              </>
            )}
            {longest?.gap_ahead_s != null && longest.gap_ahead_s > 900 && (
              <>
                {" "}The longest wait is {gapWords(longest.gap_ahead_s)}, for riders around{" "}
                {nextStop(radar.stops, longest.km + (longest.gap_ahead_km ?? 0) / 2)?.name}.
              </>
            )}
          </p>

          <section className="hp-card mb-4 overflow-x-auto p-3" aria-label="The route as a line">
            <p className="px-2 pb-1 text-sm font-semibold">
              The route as a line, buses moving left to right towards {end?.to ?? "the end"} →
            </p>
            <RouteLine stops={radar.stops} buses={frame.buses} onStop={openStop} focus={focus} />
            <div className="px-2 pt-1">
              <Legend>
                <span>Each dot is a bus:</span>
                <Key color="var(--safe)" label="● seats" />
                <Key color="var(--elevated)" label="■ standing" />
                <Key color="var(--critical)" label="◆ packed" />
                <Key color="var(--elevated)" bar label="two buses running together" />
                <span>Numbers are the time between buses. Tap a stop to see its board.</span>
              </Legend>
            </div>
          </section>

          <details className="hp-card mb-4 p-3" data-testid="radar-list">
            <summary className="cursor-pointer text-sm font-semibold">Show the buses as a list</summary>
            <ol className="mt-2 grid gap-1 text-sm">
              {[...frame.buses].reverse().map((b, i) => (
                <li key={b.id}>
                  Bus {i + 1}, nearest the front: heading to {nextStop(radar.stops, b.km)?.name},{" "}
                  {b.load ? { SEA: "has seats", SDA: "standing room only", LSD: "packed" }[b.load] : "no crowd data"}
                  {b.gap_ahead_s != null && `, ${gapWords(b.gap_ahead_s)} behind the bus ahead`}
                  {b.bunched && " (running together with it)"}.
                </li>
              ))}
            </ol>
          </details>

          <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
            <RouteMap
              stops={radar.stops}
              buses={frame.buses}
              onStop={openStop}
              focus={focusBus ? [focusBus.lat, focusBus.lon] : null}
            />
            <aside className="flex flex-col gap-3" data-testid="radar-pairs">
              <h2 className="font-display text-2xl font-bold tracking-[.02em]">Running together now</h2>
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
            </aside>
          </div>
        </>
      )}
    </AppShell>
  );
}
