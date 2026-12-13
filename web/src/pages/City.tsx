import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Pause, Play } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getCity, getCityReplay, type CityFlag, type CityFrame, type Stop } from "@/lib/api";
import { LOAD_WORDS } from "@/lib/arrivals";
import { ModeSwitch, momentAt } from "@/pages/Board";
import { AppShell } from "@/ui/AppShell";
import { Loading } from "@/ui/Loading";
import { TOUR_START } from "@/ui/Tour";

const STEP_MS = 1_500;
const LIVE_EVERY_MS = 20_000;

function tiles() {
  const style = document.documentElement.dataset.time === "dusk" ? "Grey" : "Night";
  return `https://www.onemap.gov.sg/maps/tiles/${style}/{z}/{x}/{y}.png`;
}

function useCity(live: boolean) {
  const [stops, setStops] = useState<Stop[]>([]);
  const [frames, setFrames] = useState<CityFrame[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [liveFrame, setLiveFrame] = useState<CityFrame | null>(null);
  const [liveDown, setLiveDown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctl = new AbortController();
    getCityReplay(ctl.signal)
      .then((r) => {
        setStops(r.stops);
        setFrames(r.frames);
      })
      .catch((e) => !(e instanceof DOMException) && setError("Couldn't reach Bunchwatch. Retrying…"));
    return () => ctl.abort();
  }, []);

  useEffect(() => {
    if (!live) return;
    let ctl = new AbortController();
    const tick = () => {
      ctl = new AbortController();
      getCity(ctl.signal)
        .then((r) => {
          setStops(r.stops);
          setLiveFrame(r);
          setLiveDown(false);
        })
        .catch((e) => !(e instanceof DOMException) && setLiveDown(true));
    };
    tick();
    const id = setInterval(tick, LIVE_EVERY_MS);
    return () => {
      clearInterval(id);
      ctl.abort();
    };
  }, [live]);

  useEffect(() => {
    if (live || !playing || frames.length < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % frames.length), STEP_MS);
    return () => clearInterval(id);
  }, [live, playing, frames.length]);

  const shownLive = live && liveFrame != null;
  return {
    stops,
    frames,
    index,
    setIndex: (i: number) => {
      setPlaying(false);
      setIndex(i);
    },
    playing,
    setPlaying,
    frame: shownLive ? liveFrame : (frames[index] ?? null),
    shown: shownLive ? ("live" as const) : frames.length ? ("replay" as const) : null,
    liveDown: live && liveDown,
    error,
  };
}

function CityMap({ stops, flags }: { stops: Stop[]; flags: Record<string, CityFlag[]> }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { scrollWheelZoom: false });
    L.tileLayer(tiles(), {
      maxZoom: 19,
      minZoom: 11,
      detectRetina: true,
      attribution:
        '<a href="https://www.onemap.gov.sg/" target="_blank" rel="noopener noreferrer">OneMap</a> © contributors | <a href="https://www.sla.gov.sg/" target="_blank" rel="noopener noreferrer">Singapore Land Authority</a>',
    }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  const key = stops.map((s) => s.code).join();
  useEffect(() => {
    if (map.current && stops.length) map.current.fitBounds(L.latLngBounds(stops.map((s) => [s.lat, s.lon])), { padding: [40, 40] });
  }, [key, stops]);

  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    for (const s of stops) {
      const n = flags[s.code]?.length ?? 0;
      const icon = L.divIcon({
        className: "",
        html: `<span class="hp-city-dot" data-n="${n}"><b>${n || ""}</b></span>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });
      L.marker([s.lat, s.lon], { icon, keyboard: true, title: s.name })
        .bindTooltip(n ? `${s.name}: ${flags[s.code].map((f) => f.svc).join(", ")} bunched` : `${s.name}: no bunches`)
        .on("click", () => navigate(`/board?stop=${s.code}`))
        .addTo(g);
    }
  }, [stops, flags, navigate]);

  return <div ref={el} data-testid="city-map" className="h-[460px] w-full overflow-hidden rounded-card border border-[var(--card-border)]" />;
}

/** Bunches per 30 s across the recorded half hour, with where we are. */
function Timeline({ frames, index, onSeek }: { frames: CityFrame[]; index: number; onSeek: (i: number) => void }) {
  const counts = frames.map((f) => Object.values(f.flags).reduce((n, v) => n + v.length, 0));
  const max = Math.max(1, ...counts);
  const W = 600;
  const H = 70;
  const bw = W / counts.length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 18}`} className="h-auto w-full max-w-[600px]" data-testid="city-timeline" role="img" aria-label="Bunches through the half hour">
      {counts.map((c, i) => (
        <rect
          key={i}
          x={i * bw + 1}
          y={H - (c / max) * H}
          width={bw - 2}
          height={Math.max(2, (c / max) * H)}
          rx="2"
          fill={i === index ? "var(--accent)" : "color-mix(in oklab, var(--elevated) 55%, transparent)"}
          className="cursor-pointer"
          onClick={() => onSeek(i)}
        />
      ))}
      <text x="0" y={H + 15} className="fill-muted text-[12px]">{momentAt(frames[0].t)}</text>
      <text x={W} y={H + 15} textAnchor="end" className="fill-muted text-[12px]">{momentAt(frames[frames.length - 1].t)}</text>
    </svg>
  );
}

const ADVICE: Record<CityFlag["advice"], string> = {
  wait: "wait for the second",
  first: "take the first",
  either: "take the first",
};

export function City() {
  const [live, setLive] = useState(false);
  const city = useCity(live);
  const frame = city.frame;
  useEffect(() => {
    const reset = () => setLive(false);
    window.addEventListener(TOUR_START, reset);
    return () => window.removeEventListener(TOUR_START, reset);
  }, []);

  const rows = useMemo(
    () =>
      city.stops
        .map((s) => ({ stop: s, flags: frame?.flags[s.code] ?? [] }))
        .filter((r) => r.flags.length)
        .sort((a, b) => b.flags.length - a.flags.length),
    [city.stops, frame],
  );
  const total = rows.reduce((n, r) => n + r.flags.length, 0);
  const services = new Set(rows.flatMap((r) => r.flags.map((f) => f.svc)));

  return (
    <AppShell>
      <div className="pt-6 pb-5">
        <p className="hp-subtitle">Ten busy stops, Orchard to Bras Basah</p>
        <h1 className="hp-heading mt-2 text-[clamp(36px,5vw,56px)]" data-testid="city-title">
          Bunched right now
        </h1>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <ModeSwitch live={live} onChange={setLive} />
        {city.shown === "replay" && frame && (
          <span className="hp-chip" data-on="true" data-testid="city-replay-badge">
            <button type="button" aria-label={city.playing ? "Pause" : "Play"} onClick={() => city.setPlaying(!city.playing)} className="text-accent">
              {city.playing ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <span data-testid="city-when">{momentAt(frame.t)} in the city centre</span>
            <button type="button" onClick={() => setLive(true)} className="font-semibold text-accent underline-offset-4 hover:underline" data-testid="city-to-live">
              Switch to live
            </button>
          </span>
        )}
        {city.shown === "live" && <span className="hp-live" data-testid="city-live-badge">LIVE</span>}
        {live && !city.liveDown && city.shown !== "live" && <span className="text-sm text-muted">Asking every stop…</span>}
        {city.liveDown && <span className="text-sm text-muted">Live feed unavailable</span>}
      </div>

      {!frame && <Loading what="route" error={city.error} />}

      {frame && (
        <>
          <div className="mb-4 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
            <div className="hp-card px-4 py-3" data-testid="city-stat-bunches">
              <div className="font-display text-[40px] leading-none font-bold" style={total ? { color: "var(--elevated)" } : undefined}>{total}</div>
              <div className="mt-1 text-sm text-muted">bunched pairs on their way</div>
            </div>
            <div className="hp-card px-4 py-3">
              <div className="font-display text-[40px] leading-none font-bold">{rows.length} <span className="text-2xl text-muted">/ {city.stops.length}</span></div>
              <div className="mt-1 text-sm text-muted">stops with a bunch coming</div>
            </div>
            <div className="hp-card px-4 py-3">
              <div className="font-display text-[40px] leading-none font-bold">{services.size}</div>
              <div className="mt-1 text-sm text-muted">services bunched</div>
            </div>
          </div>
          {city.shown === "replay" && city.frames.length > 1 && (
            <div className="mb-4">
              <Timeline frames={city.frames} index={city.index} onSeek={city.setIndex} />
            </div>
          )}
          <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
            <CityMap stops={city.stops} flags={frame.flags} />
            <aside className="flex flex-col gap-3" data-testid="city-list">
              {rows.length === 0 && <p className="text-sm text-muted">No bunches at these stops right now.</p>}
              {rows.map(({ stop, flags }) => (
                <div key={stop.code} className="hp-card p-3" data-testid={`city-stop-${stop.code}`}>
                  <Link to={`/board?stop=${stop.code}`} className="font-bold underline-offset-4 hover:underline">
                    {stop.name}
                  </Link>
                  <span className="ml-2 text-xs text-muted">{stop.road}</span>
                  <ul className="mt-1 text-sm">
                    {flags.map((f) => (
                      <li key={f.svc}>
                        <span className="font-mono font-bold">{f.svc}</span> two buses {f.gap} s apart,{" "}
                        {ADVICE[f.advice]}
                        {f.advice === "wait" && f.load2 ? ` (${LOAD_WORDS[f.load2]})` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </aside>
          </div>
        </>
      )}
    </AppShell>
  );
}
