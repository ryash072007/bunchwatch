import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { config } from "@/config";
import { Scene } from "@/scene/Scene";
import { About } from "@/ui/About";
import { ThemeToggle } from "@/ui/ThemeToggle";
import { TourButton } from "@/ui/Tour";
import { InstallButton } from "@/ui/Actions";

export const NAV = [
  { to: "/", label: "Home", testid: "nav-home" },
  { to: "/trip", label: "Get me there", testid: "nav-trip" },
  { to: "/board", label: "My stop", testid: "nav-board" },
  { to: "/radar", label: "Route radar", testid: "nav-radar" },
  { to: "/city", label: "City", testid: "nav-city" },
  { to: "/patterns", label: "Patterns", testid: "nav-patterns" },
];

/** The name and the nav links, shared by every screen. */
export function Header({ className = "" }: { className?: string }) {
  return (
    <header className={`relative z-10 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 sm:flex-nowrap sm:gap-6 sm:px-8 ${className}`}>
      <NavLink to="/" data-testid="brand" className="font-display text-2xl font-bold tracking-[.06em]">
        {config.name}
      </NavLink>
      <nav className="flex min-w-0 gap-4 overflow-x-auto text-sm font-semibold whitespace-nowrap sm:gap-5" aria-label="Main">
        {NAV.slice(1).map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            data-testid={l.testid}
            className={({ isActive }) => (isActive ? "text-ink" : "text-muted hover:text-ink")}
          >
            {l.label}
          </NavLink>
        ))}
        <About />
      </nav>
      <span className="hp-live ml-auto hidden sm:inline-flex" data-testid="live-label">
        {config.live}
      </span>
      <InstallButton />
      <TourButton />
      <ThemeToggle />
    </header>
  );
}

/** App screen frame: nav on top, the scene as a strip along the bottom, content in between. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-hidden text-ink">
      <a href="#main" className="hp-skip">Skip to the content</a>
      <Scene motif={config.motif} variant="strip" />
      <Header />
      <main id="main" tabIndex={-1} className="relative z-10 mx-auto max-w-[1240px] px-4 pb-48 outline-none sm:px-8">
        {children}
      </main>
    </div>
  );
}

export function Card({
  className = "",
  children,
  testid,
}: {
  className?: string;
  children: ReactNode;
  testid?: string;
}) {
  return (
    <section className={`hp-card p-4 ${className}`} data-testid={testid}>
      {children}
    </section>
  );
}

export type Status = "safe" | "elevated" | "critical" | "abstain";

export function StatusPill({ status, children }: { status: Status; children: ReactNode }) {
  return (
    <span className="hp-status" data-status={status}>
      {children}
    </span>
  );
}
