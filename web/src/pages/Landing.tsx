import { Link } from "react-router-dom";
import { config } from "@/config";
import { Scene } from "@/scene/Scene";
import { Header } from "@/ui/AppShell";
import { TwoBuses } from "@/ui/TwoBuses";

/** Landing: the city at dusk, the name, the line, two buses nose to tail and one button. */
export function Landing() {
  return (
    <div className="relative min-h-screen overflow-hidden text-ink">
      <Scene motif={config.motif} variant="hero" />
      <Header />
      <main className="relative z-10 px-4 pt-[5vh] text-center">
        <h1 className="hp-hero" data-testid="hero-title">
          {config.name}
        </h1>
        <p className="hp-subtitle mt-3" data-testid="hero-subtitle">
          {config.subtitle}
        </p>
        <p className="mx-auto mt-5 max-w-[30em] font-display text-[clamp(26px,3.4vw,40px)] leading-tight text-balance" data-testid="hero-hook">
          {config.hook}
        </p>
        <TwoBuses className="mx-auto mt-8 w-[min(640px,88vw)]" />
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/board" className="hp-btn hp-btn-primary" data-testid="open-board">
            {config.cta.primary}
          </Link>
          <Link to="/radar" className="hp-btn hp-btn-ghost" data-testid="open-radar">
            See every bus on a route
          </Link>
        </div>
      </main>
    </div>
  );
}
