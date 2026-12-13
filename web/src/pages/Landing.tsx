import { ArrowRight, Bell, Map, MapPin, Navigation, Route } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MyStops } from "@/ui/Actions";
import { config } from "@/config";
import { getCity, getCityReplay, type CityFrame } from "@/lib/api";
import { momentAt } from "@/pages/Board";
import { Scene } from "@/scene/Scene";
import { Header } from "@/ui/AppShell";
import { TwoBuses } from "@/ui/TwoBuses";

/** One line of what's happening in town: live if the feed answers, else the recording. */
function RightNow() {
  const [line, setLine] = useState<{ live: boolean; t: string; pairs: number; stops: number; of: number; svcs: string[] } | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    const sum = (f: CityFrame, of: number, live: boolean) => {
      const v = Object.values(f.flags);
      setLine({
        live,
        t: f.t,
        pairs: v.reduce((n, x) => n + x.length, 0),
        stops: v.length,
        of,
        svcs: [...new Set(v.flatMap((x) => x.map((y) => y.svc)))].slice(0, 4),
      });
    };
    const recorded = () =>
      getCityReplay(ctl.signal)
        .then((r) => {
          const busiest = r.frames.reduce((m, f) => (Object.keys(f.flags).length > Object.keys(m.flags).length ? f : m));
          sum(busiest, r.stops.length, false);
        })
        .catch(() => undefined);
    // Live when buses are bunching; outside service hours a quiet live line says little, so show the recording.
    getCity(ctl.signal)
      .then((r) => {
        const hour = Number(new Intl.DateTimeFormat("en-SG", { timeZone: "Asia/Singapore", hour: "numeric", hourCycle: "h23" }).format(new Date()));
        if (Object.keys(r.flags).length === 0 && (hour < 6 || hour >= 24)) return recorded();
        sum(r, r.stops.length, true);
      })
      .catch(recorded);
    return () => ctl.abort();
  }, []);
  return (
    <Link
      to="/city"
      className="hp-card mx-auto mt-8 flex max-w-[640px] items-center gap-3 px-4 py-3 text-left transition-[filter] hover:brightness-110"
      data-testid="right-now"
    >
      {line?.live ? <span className="hp-live shrink-0">LIVE</span> : <span className="hp-chip shrink-0">Recorded</span>}
      <span className="min-w-0 flex-1 text-[15px]">
        {!line && "Checking ten busy stops in town…"}
        {line && (
          <>
            {line.live ? "Right now" : momentAt(line.t)}:{" "}
            {line.pairs === 0 ? (
              <>no bunching at the {line.of} busiest stops in town.</>
            ) : (
              <>
                <b>
                  {line.pairs} {line.pairs === 1 ? "pair" : "pairs"} of buses
                </b>{" "}
                about to arrive together at {line.stops} of {line.of} busy stops
                {line.svcs.length > 0 && <> (services {line.svcs.join(", ")})</>}.
              </>
            )}
          </>
        )}
      </span>
      <ArrowRight size={18} className="shrink-0 text-accent" />
    </Link>
  );
}

/** A tiny road with buses on it, for the three steps of how bunching happens. */
function Road({ buses }: { buses: { x: number; full: number; tone: string }[] }) {
  return (
    <svg viewBox="0 0 240 64" className="h-auto w-full" aria-hidden>
      <rect x="0" y="50" width="240" height="3" rx="1.5" fill="rgba(255,255,255,.2)" />
      {[30, 120, 210].map((x) => (
        <rect key={x} x={x} y="38" width="3" height="14" fill="rgba(255,255,255,.35)" />
      ))}
      {buses.map((b, i) => (
        <g key={i} transform={`translate(${b.x} 18)`}>
          <rect width="58" height="28" rx="6" fill={b.tone} />
          {Array.from({ length: 4 }, (_, w) => (
            <rect key={w} x={5 + w * 13} y="5" width="10" height="11" rx="2" fill="#1b1730" />
          ))}
          {Array.from({ length: b.full }, (_, w) => (
            <circle key={w} cx={10 + w * 13} cy="10" r="3" fill="#ffd9b8" />
          ))}
          <circle cx="14" cy="29" r="5" fill="#0e0c1c" />
          <circle cx="44" cy="29" r="5" fill="#0e0c1c" />
        </g>
      ))}
    </svg>
  );
}

const STEPS = [
  {
    buses: [
      { x: 150, full: 4, tone: "#e8895a" },
      { x: 20, full: 1, tone: "#d9a35f" },
    ],
    title: "One bus runs a little late",
    body: "More people have piled up at each stop, so it fills up and takes longer to load. It falls further behind.",
  },
  {
    buses: [
      { x: 150, full: 4, tone: "#e8895a" },
      { x: 84, full: 1, tone: "#d9a35f" },
    ],
    title: "The one behind catches up",
    body: "It finds nearly empty stops, so it gets quicker and closes the gap.",
  },
  {
    buses: [
      { x: 150, full: 4, tone: "#e8895a" },
      { x: 88, full: 0, tone: "#d9a35f" },
    ],
    title: "They arrive together",
    body: "A packed bus with a near-empty one right behind it, then a long wait for the next. That's bus bunching.",
  },
];

function Tool({ to, icon, kicker, title, body, cta, testid }: { to: string; icon: ReactNode; kicker: string; title: string; body: string; cta: string; testid: string }) {
  return (
    <Link to={to} className="hp-card group flex flex-col gap-2 p-5 text-left transition-[filter] hover:brightness-110" data-testid={testid}>
      <span className="flex items-center gap-2 text-accent">
        {icon}
        <span className="text-xs font-bold tracking-[.16em] uppercase">{kicker}</span>
      </span>
      <span className="font-display text-[28px] leading-tight font-bold">{title}</span>
      <span className="text-[15px] text-muted">{body}</span>
      <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-semibold text-accent">
        {cta} <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

/** Landing: what bunching is, what Bunchwatch does about it, and the three ways in. */
export function Landing() {
  const navigate = useNavigate();
  return (
    <div className="relative min-h-screen overflow-x-hidden text-ink">
      <Scene motif={config.motif} variant="hero" />
      <Header />
      <main className="relative z-10 px-4 pt-[5vh] pb-40 text-center">
        <h1 className="hp-hero" data-testid="hero-title">
          {config.name}
        </h1>
        <p className="hp-subtitle mt-3" data-testid="hero-subtitle">
          {config.subtitle}
        </p>
        <p className="mx-auto mt-5 max-w-[30em] font-display text-[clamp(26px,3.4vw,40px)] leading-tight text-balance" data-testid="hero-hook">
          {config.hook}
        </p>
        <p className="mx-auto mt-3 max-w-[38em] text-[17px] text-muted">
          In Singapore, two of the same bus often turn up together: the first packed, the one right behind it half empty.
          Bunchwatch reads LTA&apos;s live bus feed and tells you which one to get on.
        </p>
        <TwoBuses className="mx-auto mt-8 w-[min(560px,86vw)]" />
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/trip" className="hp-btn hp-btn-primary" data-testid="open-trip">
            Plan a trip
          </Link>
          <Link to="/board?stop=08041" className="hp-btn hp-btn-ghost" data-testid="open-board">
            {config.cta.primary}
          </Link>
          <Link to="/radar" className="hp-btn hp-btn-ghost" data-testid="open-radar">
            See every bus on a route
          </Link>
        </div>
        <div className="mt-4 flex justify-center">
          <MyStops onPick={(c) => navigate(`/board?stop=${c}`)} />
        </div>
        <RightNow />

        <section className="mx-auto mt-20 max-w-[1100px]" data-testid="how-bunching">
          <p className="hp-subtitle">Why it happens</p>
          <h2 className="hp-heading mt-2 text-[clamp(30px,4vw,44px)]">How two buses end up together</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="hp-card p-4 text-left">
                <Road buses={s.buses} />
                <p className="mt-2 font-bold">
                  <span className="mr-2 font-mono text-accent">{i + 1}</span>
                  {s.title}
                </p>
                <p className="text-sm text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto mt-20 max-w-[1100px]" data-testid="tools">
          <p className="hp-subtitle">What you can do</p>
          <h2 className="hp-heading mt-2 text-[clamp(30px,4vw,44px)]">Four ways in</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Tool
              to="/trip"
              icon={<Navigation size={18} />}
              kicker="Get me there"
              title="Which bus gets me there first?"
              body="Say where you are and where you're going. It checks every bus between the two and picks yours, skipping the packed one when an emptier one is right behind."
              cta="Plan a trip"
              testid="tool-trip"
            />
            <Tool
              to="/board?stop=08041"
              icon={<MapPin size={18} />}
              kicker="At your stop"
              title="Which bus should I get on?"
              body="Every bus due at your stop, how full each one is, and a clear call when two are about to arrive together: take the first, or wait for the emptier one."
              cta="Open a stop"
              testid="tool-board"
            />
            <Tool
              to="/radar"
              icon={<Route size={18} />}
              kicker="On your route"
              title="Where is every bus?"
              body="Any of Singapore's bus services, end to end, on a map. See pairs running together before they reach you, and the long gap they leave behind."
              cta="Open the radar"
              testid="tool-radar"
            />
            <Tool
              to="/city"
              icon={<Map size={18} />}
              kicker="Across the city"
              title="Where is it bunching now?"
              body="Ten of the busiest stops in town at once, lit up wherever two buses are about to arrive together."
              cta="Open the city view"
              testid="tool-city"
            />
          </div>
          <Link to="/patterns" className="mx-auto mt-4 inline-flex items-center gap-1 text-[15px] font-semibold text-accent" data-testid="tool-patterns">
            And see when and where buses bunch most <ArrowRight size={15} />
          </Link>
          <p className="mx-auto mt-5 flex max-w-[40em] items-center justify-center gap-2 text-[15px] text-muted">
            <Bell size={16} className="shrink-0 text-accent" />
            Tap Watch on any bus and Bunchwatch tells you when to leave, and when two are about to come together.
          </p>
        </section>

        <section className="mx-auto mt-16 grid max-w-[1100px] gap-3 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]" data-testid="numbers">
          {[
            ["605", "bus services, every one on the radar"],
            ["5,210", "bus stops you can open"],
            ["20 s", "between refreshes of LTA's live feed"],
            ["6 in 10", "warnings right, 7 in 10 bunches caught, on Sunday 13 Dec"],
          ].map(([n, l]) => (
            <div key={l} className="hp-card px-4 py-4">
              <div className="font-display text-[44px] leading-none font-bold text-accent">{n}</div>
              <div className="mt-1 text-sm text-muted">{l}</div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
