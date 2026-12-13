import { useEffect, useRef, useState } from "react";
import {
  ApiError,
  getRoute,
  getRouteReplay,
  type RouteBus,
  type RouteEnd,
  type RouteFrame,
  type RouteStop,
} from "@/lib/api";

/** A bus with a steady id across refreshes, so it glides instead of jumping. */
export type TrackedBus = RouteBus & { id: number };

let nextId = 1;

/** Match each bus to the one it was last time: same route, a little further along. */
export function track(prev: TrackedBus[], buses: RouteBus[]): TrackedBus[] {
  const free = new Set(prev);
  return [...buses]
    .sort((a, b) => b.km - a.km)
    .map((b) => {
      let best: TrackedBus | null = null;
      for (const p of free) {
        const moved = b.km - p.km;
        if (moved < -0.4 || moved > 4) continue;
        if (!best || Math.abs(moved) < Math.abs(b.km - best.km)) best = p;
      }
      if (best) free.delete(best);
      return { ...b, id: best ? best.id : nextId++ };
    })
    .sort((a, b) => a.km - b.km);
}

export interface Radar {
  stops: RouteStop[];
  ends: RouteEnd[];
  frame: (Omit<RouteFrame, "buses"> & { buses: TrackedBus[] }) | null;
  /** Which source is on screen. */
  shown: "live" | "replay" | null;
  /** Replay only: where we are, of how many frames. */
  index: number;
  count: number;
  playing: boolean;
  setPlaying: (p: boolean) => void;
  seek: (i: number) => void;
  noReplay: boolean;
  liveDown: boolean;
  loading: boolean;
  error: string | null;
}

const LIVE_EVERY_MS = 20_000;
export const REPLAY_STEP_MS = 2_200;

export function useRadar(svc: string, direction: string, live: boolean, hold = false): Radar {
  const [stops, setStops] = useState<RouteStop[]>([]);
  const [ends, setEnds] = useState<RouteEnd[]>([]);
  const [frames, setFrames] = useState<RouteFrame[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(!hold);
  const [liveFrame, setLiveFrame] = useState<RouteFrame | null>(null);
  const [noReplay, setNoReplay] = useState(false);
  const [liveDown, setLiveDown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tracked, setTracked] = useState<TrackedBus[]>([]);
  const prev = useRef<TrackedBus[]>([]);

  // The recording for this route, if there is one.
  useEffect(() => {
    const ctl = new AbortController();
    setFrames([]);
    setNoReplay(false);
    setLoading(true);
    prev.current = [];
    getRouteReplay(svc, direction, ctl.signal)
      .then((r) => {
        setStops(r.stops);
        setEnds(r.ends);
        setFrames(r.frames);
        setIndex((r as { start?: number }).start ?? 0);
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 404) setNoReplay(true);
        else if (!(e instanceof DOMException)) setError("Couldn't reach Bunchwatch. Retrying…");
      })
      .finally(() => setLoading(false));
    return () => ctl.abort();
  }, [svc, direction]);

  const useLive = live || noReplay;

  // Live: ask every 20 s.
  useEffect(() => {
    if (!useLive) return;
    let stop = false;
    let ctl = new AbortController();
    const tick = () => {
      ctl = new AbortController();
      setLoading(true);
      getRoute(svc, direction, ctl.signal)
        .then((r) => {
          if (stop) return;
          setStops(r.stops);
          setEnds(r.ends);
          setLiveFrame(r);
          setLiveDown(false);
          setError(null);
        })
        .catch((e) => {
          if (e instanceof DOMException) return;
          setLiveDown(true);
        })
        .finally(() => !stop && setLoading(false));
    };
    tick();
    const id = setInterval(tick, LIVE_EVERY_MS);
    return () => {
      stop = true;
      clearInterval(id);
      ctl.abort();
    };
  }, [svc, direction, useLive]);

  // Replay: step through the recorded frames.
  useEffect(() => {
    if (useLive || !playing || frames.length < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % frames.length), REPLAY_STEP_MS);
    return () => clearInterval(id);
  }, [useLive, playing, frames.length]);

  const raw = useLive ? liveFrame : (frames[index] ?? null);
  useEffect(() => {
    if (!raw) return;
    prev.current = track(prev.current, raw.buses);
    setTracked(prev.current);
  }, [raw]);

  return {
    stops,
    ends,
    frame: raw ? { ...raw, buses: tracked } : null,
    shown: raw ? (useLive ? "live" : "replay") : null,
    index,
    count: frames.length,
    playing,
    setPlaying,
    seek: (i) => {
      setPlaying(false);
      setIndex(i);
    },
    noReplay,
    liveDown: live && liveDown,
    loading,
    error,
  };
}

/** The pairs that are bunched: the bus behind and the one it's on the tail of. */
export function bunchedPairs(buses: TrackedBus[]): [TrackedBus, TrackedBus][] {
  const out: [TrackedBus, TrackedBus][] = [];
  buses.forEach((b, i) => {
    if (b.bunched && buses[i + 1]) out.push([b, buses[i + 1]]);
  });
  return out;
}

/** The stop a bus is heading to next. */
export function nextStop(stops: RouteStop[], km: number): RouteStop | undefined {
  return stops.find((s) => s.km >= km) ?? stops[stops.length - 1];
}

export function gapWords(s: number | null) {
  if (s == null) return "";
  if (s < 90) return `${Math.max(0, s)} s`;
  return `${Math.round(s / 60)} min`;
}
