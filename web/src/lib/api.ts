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
  /** The predicted gap at each poll in the current run of warnings, oldest first. */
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
  /** Set when the recording is a wrong warning from an earlier run. */
  recording: WrongWarning | null;
  services: Service[];
}

export interface WrongWarning {
  kind: "wrong";
  svc: string;
  then_rule: string;
  run: string | null;
  /** Measured seconds between the two buses' arrivals. */
  real_gap_s: number | null;
  /** The predicted gap the earlier rule warned about at this moment, or null if it was quiet. */
  then_gap: number | null;
}

export interface Recording {
  id: string;
  svc: string | null;
  stop: Stop;
  kind: "bunch" | "wrong";
  play_from: string;
}

export interface Health {
  status: string;
  live: boolean;
  rule: string;
  replay_stop: string | null;
}

export interface FieldRun {
  key: string;
  label: string;
  pending: boolean;
  rule: string;
  rule_text: string | null;
  stops: number | null;
  hours: number | null;
  window: string | null;
  warnings: number | null;
  real: number | null;
  false: number | null;
  missed: number | null;
  precision: number | null;
  recall: number | null;
  causes: { cause: string; count: number }[];
  /** Real bunches in the run (pairs that arrived within 2 minutes), by service and by stop. */
  where?: { total: number; services: { name: string; count: number }[]; stops: { name: string; count: number }[] };
}

export interface FieldTest {
  pending: boolean;
  change: string | null;
  runs: FieldRun[];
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

export const getFieldTest = (signal?: AbortSignal) => request<FieldTest>("/api/fieldtest", signal);
