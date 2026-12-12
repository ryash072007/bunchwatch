import type { Motif } from "@/scene/Scene";

/**
 * The product-specific text and look. See design/HOUSE-STYLE.md in the hackpilot
 * repo for how the motif and the palette were picked.
 */
export const config = {
  name: "BUNCHWATCH",
  subtitle: "Bus bunching, one stop at a time",
  hook: "Two buses, one stop, forty seconds apart",
  tagline: "Let the full one go.",
  /** A city skyline at dusk: the stops are in town, the buses come in pairs. */
  motif: "skyline" as Motif,
  /** Night palette with the warm amber glow of a city at dusk. */
  scene: "night",
  time: "night" as "night" | "dusk",
  /** Mono label in the top right of every screen. */
  live: "LTA BUS ARRIVAL",
  cta: { primary: "Open the stop board" },
} as const;
