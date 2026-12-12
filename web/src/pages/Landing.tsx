import { Link } from "react-router-dom";
import { config } from "@/config";
import { Scene } from "@/scene/Scene";
import { Header } from "@/ui/AppShell";

/** Landing: the scene fills the screen, the title and two buttons sit on top (design/variants.html B). */
export function Landing() {
  return (
    <div className="relative min-h-screen overflow-hidden text-ink">
      <Scene motif={config.motif} variant="hero" />
      <Header />
      <main className="relative z-10 px-4 pt-[8vh] text-center">
        <h1 className="hp-hero" data-testid="hero-title">
          {config.name}
        </h1>
        <p className="hp-subtitle mt-3" data-testid="hero-subtitle">
          {config.subtitle}
        </p>
        <p className="mx-auto mt-5 max-w-[30em] text-[17px] text-balance text-muted" data-testid="hero-hook">
          {config.hook}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to="/dashboard" className="hp-btn hp-btn-primary" data-testid="cta-primary">
            {config.cta.primary}
          </Link>
          <Link to="/chat" className="hp-btn hp-btn-ghost" data-testid="cta-secondary">
            {config.cta.secondary}
          </Link>
        </div>
      </main>
    </div>
  );
}
