/**
 * <Scene>: the house-style backdrop. Sky, glow, stars (night only) and 3 or 4
 * silhouette layers that drift slowly. Colours come from tokens.css, so the
 * same component follows data-time (night/dusk) and data-scene (palette).
 *
 * variant="hero"  silhouettes fill the bottom 60%: landing and title screens.
 * variant="strip" a low band along the bottom: app screens, behind the cards.
 *
 * Pick the motif at kickoff (HOUSE-STYLE.md). Add a new one by drawing 3 or 4
 * paths in a 1200x200 viewBox, back layer first, each closed along the bottom.
 */
import type { CSSProperties } from "react";

export type Motif = "ridges" | "waves" | "fields" | "skyline" | "none";

export const MOTIFS: Record<Exclude<Motif, "none">, readonly string[]> = {
  ridges: [
    "M0 120 L120 70 L220 110 L340 40 L470 100 L590 60 L720 115 L860 50 L990 95 L1100 65 L1200 100 V200 H0Z",
    "M0 130 L150 80 L280 125 L400 70 L540 120 L680 85 L800 130 L940 75 L1060 120 L1200 90 V200 H0Z",
    "M0 110 L180 60 L320 120 L460 80 L620 130 L760 70 L900 115 L1050 80 L1200 120 V200 H0Z",
    "M0 120 L200 90 L380 130 L560 95 L740 135 L920 100 L1200 130 V200 H0Z",
  ],
  waves: [
    "M0 110 C150 80 300 125 480 100 S800 70 1000 105 S1150 95 1200 100 V200 H0Z",
    "M0 140 C200 110 300 150 500 125 S800 100 1000 130 S1150 120 1200 125 V200 H0Z",
    "M0 130 C150 150 350 110 550 135 S850 150 1050 125 S1180 135 1200 130 V200 H0Z",
    "M0 140 C250 125 400 155 650 140 S1000 125 1200 145 V200 H0Z",
  ],
  fields: [
    "M0 90 Q150 40 320 85 T640 80 T960 70 T1200 85 V200 H0Z",
    "M0 120 Q200 80 420 115 T820 105 T1200 110 V200 H0Z",
    "M0 140 Q260 105 520 135 T1000 125 T1200 135 V200 H0Z",
    "M0 160 Q300 135 600 155 T1200 150 V200 H0Z",
  ],
  skyline: [
    "M0 120 H60 V70 H110 V95 H170 V40 H230 V90 H300 V60 H360 V110 H430 V50 H470 V30 H500 V50 H540 V100 H620 V65 H690 V95 H760 V45 H830 V85 H900 V55 H960 V100 H1040 V70 H1110 V90 H1200 V200 H0Z",
    "M0 140 H80 V100 H150 V125 H220 V85 H290 V120 H370 V95 H450 V130 H520 V90 H600 V115 H680 V80 H750 V125 H830 V100 H910 V130 H990 V95 H1070 V120 H1200 V200 H0Z",
    "M0 160 H120 V135 H210 V150 H330 V125 H420 V155 H540 V140 H660 V160 H770 V130 H880 V150 H1010 V140 H1200 V200 H0Z",
  ],
};

const HEIGHTS = [92, 74, 56, 38];
const DURATIONS = ["var(--par-slow)", "90s", "50s", "var(--par-fast)"];

export interface SceneProps {
  motif?: Motif;
  variant?: "hero" | "strip";
  className?: string;
}

export function Scene({ motif = "ridges", variant = "hero", className = "" }: SceneProps) {
  const layers = motif === "none" ? [] : MOTIFS[motif];
  const offset = HEIGHTS.length - layers.length;
  const band: CSSProperties =
    variant === "hero" ? { height: "60%" } : { height: "clamp(90px, 18vh, 190px)" };

  return (
    <div className={`hp-scene ${className}`} aria-hidden="true">
      <div className="hp-scene-sky" />
      <div className="hp-scene-stars" />
      <div className="hp-scene-glow" style={variant === "strip" ? { bottom: "-10%" } : undefined} />
      <div className="hp-scene-layers" style={band}>
        {layers.map((d, i) => (
          <svg
            key={d}
            viewBox="0 0 1200 200"
            preserveAspectRatio="none"
            style={
              {
                height: `${HEIGHTS[i + offset]}%`,
                "--d": DURATIONS[i + offset],
              } as CSSProperties
            }
          >
            <path d={d} fill={`var(--r${i + offset})`} />
          </svg>
        ))}
      </div>
    </div>
  );
}
