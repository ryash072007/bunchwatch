import { useEffect, useRef, useState } from "react";
import { ApiError, getArrivals, type Arrivals, type Load, type Mode } from "@/lib/api";

/** A clock that re-renders every `ms`; the board's ETAs tick down from it. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export interface Feed {
  data: Arrivals | null;
  /** Wall-clock ms when `data` arrived: ETAs count down from here. */
  fetchedAt: number;
  /** What the data on screen is: the live feed or the recording. */
  shown: Mode;
  /** The Live switch is on but the server has no key (or LTA is down). */
  liveDown: boolean;
  /** The recording does not cover this stop. */
  noReplay: boolean;
  error: string | null;
}

const EMPTY: Feed = { data: null, fetchedAt: 0, shown: "replay", liveDown: false, noReplay: false, error: null };

/**
 * Polls /api/arrivals. In replay mode the client keeps a replay clock (seconds since the
 * replay started; the server loops it) and polls every 2 s. If Live answers 503 the
 * board stays on the replay and says so.
 */
export function useArrivals(stop: string | null, wantLive: boolean, rec: string | null = null): Feed {
  const [feed, setFeed] = useState<Feed>(EMPTY);
  const startRef = useRef(0);

  useEffect(() => {
    setFeed(EMPTY);
    if (!stop) return;
    startRef.current = Date.now();
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    let liveDown = false;
    const ctl = new AbortController();

    const tick = async () => {
      const useLive = wantLive && !liveDown;
      const mode: Mode = useLive ? "live" : "replay";
      try {
        const at = (Date.now() - startRef.current) / 1000;
        const data = await getArrivals(stop, mode, at, rec, ctl.signal);
        if (!alive) return;
        setFeed({ data, fetchedAt: Date.now(), shown: mode, liveDown, noReplay: false, error: null });
      } catch (e) {
        if (!alive || (e instanceof DOMException && e.name === "AbortError")) return;
        if (useLive && e instanceof ApiError && e.status === 503) {
          liveDown = true;
          timer = setTimeout(tick, 0); // fall back to the replay straight away
          return;
        }
        const noReplay = mode === "replay" && e instanceof ApiError && e.status === 404;
        setFeed((f) => ({
          ...f,
          liveDown,
          noReplay,
          error: noReplay ? null : "Can't reach the arrival feed. Trying again.",
        }));
      }
      if (alive) timer = setTimeout(tick, mode === "live" ? 5000 : 2000);
    };
    void tick();
    return () => {
      alive = false;
      clearTimeout(timer);
      ctl.abort();
    };
  }, [stop, wantLive, rec]);

  return feed;
}

/** Seconds until a bus, counting down locally from when the data arrived. */
export const etaNow = (eta_s: number, fetchedAt: number, now: number) =>
  eta_s - Math.max(0, now - fetchedAt) / 1000;

/** "Now" under a minute, else whole minutes. */
export function minutesLabel(s: number): { big: string; unit: string } {
  if (s < 60) return { big: "Now", unit: "" };
  return { big: String(Math.floor(s / 60)), unit: "min" };
}

export const LOAD_LABEL: Record<Load, string> = { SEA: "Seats", SDA: "Standing", LSD: "Packed" };
export const LOAD_STATUS: Record<Load, "safe" | "elevated" | "critical"> = {
  SEA: "safe",
  SDA: "elevated",
  LSD: "critical",
};
/** How the second bus is described in the advice line. */
export const LOAD_WORDS: Record<Load, string> = { SEA: "seats", SDA: "standing room", LSD: "no room" };

export function mmss(s: number) {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

const RANK: Record<Load, number> = { SEA: 0, SDA: 1, LSD: 2 };

/**
 * "Let this one go": when the next bus has standing room or less and one of the two after
 * it, due within 15 minutes of it, has more room. Null when taking the next bus is fine.
 * A later bus with no live position (its time is only the timetable's) never counts: it may
 * not come when it says.
 */
export function letThisOneGo(
  buses: { eta_s: number; load: Load | null; monitored?: boolean }[],
): { index: number; later_min: number; load: Load } | null {
  const first = buses[0];
  if (!first?.load || first.load === "SEA") return null;
  for (let i = 1; i < Math.min(3, buses.length); i++) {
    const b = buses[i];
    const later = b.eta_s - first.eta_s;
    if (b.monitored !== false && b.load && RANK[b.load] < RANK[first.load] && later <= 900) {
      return { index: i, later_min: Math.max(1, Math.round(later / 60)), load: b.load };
    }
  }
  return null;
}
