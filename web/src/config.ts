import type { Motif } from "@/scene/Scene";

/**
 * The one file a new project edits. Everything product-specific on the landing
 * page, the nav and the three screens reads from here. See design/HOUSE-STYLE.md
 * for how to pick the motif and the palette.
 */
export const config = {
  /** Shown in the nav, the hero and the chat header. Keep it short and capitalised. */
  name: "TIDEWATCH",
  subtitle: "Flood risk, explained",
  hook: "Street-level flood forecasts for the next 72 hours, with the reasoning behind each one.",
  /** Scene silhouettes: ridges | waves | fields | skyline | none */
  motif: "waves" as Motif,
  /** Palette on <html data-scene>: night | ocean | forest | ember | gold (or a block you add to tokens.css) */
  scene: "ocean",
  /** Start in night (default) or dusk. Users can flip it with the toggle in the nav. */
  time: "night" as "night" | "dusk",
  /** Mono label in the top right of every screen. */
  live: "LIVE · 14:32Z",
  cta: { primary: "Start the tour", secondary: "See the evidence" },
} as const;
