import { config } from "@/config";

export type Time = "night" | "dusk";

/**
 * Sets data-time on <html>. Scene palettes are night palettes, so dusk drops
 * data-scene and uses its own palette (add dusk scene blocks to tokens.css if needed).
 */
export function applyTime(time: Time, scene: string = config.scene) {
  const root = document.documentElement;
  root.dataset.time = time;
  if (time === "night") root.dataset.scene = scene;
  else delete root.dataset.scene;
}
