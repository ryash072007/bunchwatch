const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { signal });
  if (!res.ok) throw new ApiError(res.status, `GET ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

export type Load = "SEA" | "SDA" | "LSD";
export type Mode = "replay" | "live";
export type Advice = "wait" | "first" | "either";

export interface Stop {
  code: string;
  name: string;
  road: string;
  lat: number;
  lon: number;
}

export interface Bus {
  eta_s: number;
  load: Load | null;
  type: "SD" | "DD" | "BD" | null;
  monitored: boolean;
  lat: number | null;
  lon: number | null;
}

export interface Bunch {
  eta1: number;
  eta2: number;
  gap: number;
  load1: Load | null;
  load2: Load | null;
  mon1: number | boolean | null;
  mon2: number | boolean | null;
  advice: Advice;
  /** The predicted gap at each refresh since the warning came up, oldest first. */
  history?: { ago_s: number; gap: number }[];
}

export interface Service {
  svc: string;
  operator: string | null;
  buses: Bus[];
  bunch: Bunch | null;
}

export interface Arrivals {
  stop: Stop;
  mode: Mode;
  t: string;
  rule: string;
  /** Which recording is playing, in replay mode. */
  rec: string | null;
  services: Service[];
}

export interface Recording {
  id: string;
  svc: string | null;
  stop: Stop;
  play_from: string;
}

export interface Health {
  status: string;
  live: boolean;
  rule: string;
  replay_stop: string | null;
}

export const getHealth = (signal?: AbortSignal) => request<Health>("/api/health", signal);

export const searchStops = (q: string, signal?: AbortSignal) =>
  request<Stop[]>(`/api/stops?q=${encodeURIComponent(q)}`, signal);

export const getArrivals = (stop: string, mode: Mode, at: number, rec: string | null, signal?: AbortSignal) =>
  request<Arrivals>(
    `/api/arrivals?stop=${encodeURIComponent(stop)}&mode=${mode}&at=${at.toFixed(1)}` +
      (rec ? `&rec=${encodeURIComponent(rec)}` : ""),
    signal,
  );

export const getReplays = (signal?: AbortSignal) => request<Recording[]>("/api/replays", signal);


// --- Route radar ---

export interface RouteStop {
  code: string;
  name: string;
  lat: number;
  lon: number;
  km: number;
}

export interface RouteBus {
  km: number;
  lat: number;
  lon: number;
  load: Load | null;
  type: Bus["type"];
  /** Seconds behind the bus ahead, by their arrival at the same stop. */
  gap_ahead_s: number | null;
  /** True when the two share no stop we asked, so the gap comes from the distance. */
  gap_est?: boolean;
  gap_ahead_km: number | null;
  bunched: boolean;
}

export interface RouteEnd {
  direction: string;
  from: string | null;
  to: string | null;
  km: number;
  stops: number;
}

export interface RouteFrame {
  t: string;
  buses: RouteBus[];
  bunched: number;
  median_gap_s: number | null;
}

export interface RouteLive extends RouteFrame {
  svc: string;
  direction: string;
  stops: RouteStop[];
  ends: RouteEnd[];
  mode: "live";
}

export interface RouteRecording {
  id: string;
  svc: string;
  direction: string;
  stops: RouteStop[];
  frames: RouteFrame[];
  ends: RouteEnd[];
  mode: "replay";
}

export interface ServiceHit {
  svc: string;
  directions: RouteEnd[];
}

export const searchServices = (q: string, signal?: AbortSignal) =>
  request<ServiceHit[]>(`/api/services?q=${encodeURIComponent(q)}`, signal);

export const getRoute = (svc: string, direction: string, signal?: AbortSignal) =>
  request<RouteLive>(`/api/route?svc=${encodeURIComponent(svc)}&direction=${direction}`, signal);

export const getRouteReplay = (svc: string, direction: string, signal?: AbortSignal) =>
  request<RouteRecording>(`/api/route/replay?svc=${encodeURIComponent(svc)}&direction=${direction}`, signal);

export const getRouteReplays = (signal?: AbortSignal) =>
  request<{ id: string; svc: string; direction: string; start: string; end: string }[]>("/api/route/replays", signal);

// --- The city ---

export interface CityFlag {
  svc: string;
  gap: number;
  advice: Advice;
  eta1: number;
  load1: Load | null;
  load2: Load | null;
}

export interface CityFrame {
  t: string;
  flags: Record<string, CityFlag[]>;
}

export const getCity = (signal?: AbortSignal) => request<CityFrame & { stops: Stop[]; mode: "live" }>("/api/city", signal);

export const getCityReplay = (signal?: AbortSignal) =>
  request<{ stops: Stop[]; frames: CityFrame[]; mode: "replay" }>("/api/city/replay", signal);

export const nearStops = (lat: number, lon: number, signal?: AbortSignal) =>
  request<(Stop & { m: number })[]>(`/api/stops/near?lat=${lat}&lon=${lon}`, signal);

export interface Patterns {
  hours_recorded: number;
  total: number;
  hours: number[];
  coverage_min: Record<string, number>;
  stops: { code: string; name: string; total: number; per_hour: number[] }[];
  services: { svc: string; count: number }[];
}

export const getPatterns = (signal?: AbortSignal) => request<Patterns>("/api/patterns", signal);

// --- Get me there ---

export interface TripOption {
  svc: string;
  km: number;
  stops: number;
  ride_s: number;
  bus: Bus;
  why: string;
  arrive_s: number;
  bunched: boolean;
}

export interface Trip {
  from: Stop;
  to: Stop;
  mode: Mode;
  t: string | null;
  options: TripOption[];
  pick: string | null;
}

export const getTrip = (from: string, to: string, mode: Mode, at: number, walk: number, signal?: AbortSignal) =>
  request<Trip>(
    `/api/trip?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&mode=${mode}&at=${at.toFixed(1)}&walk=${walk}`,
    signal,
  );

export const getStop = (code: string, signal?: AbortSignal) =>
  request<Stop[]>(`/api/stops?q=${encodeURIComponent(code)}&limit=1`, signal).then((r) => r[0] ?? null);
