import { History, Radio } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

/**
 * One bar on every page that says what you're looking at: a recording of a real busy
 * moment, or the live feed, and how to switch. Test ids take an optional prefix so the
 * board, the radar and the city each keep their own.
 */
export function SourceBar({
  live,
  onLive,
  shown,
  when,
  liveDown = false,
  fetchedAt,
  prefix = "",
  controls,
}: {
  live: boolean;
  onLive: (live: boolean) => void;
  /** What's on screen right now. */
  shown: "live" | "replay" | null;
  /** "Saturday 7:53 pm at YMCA": when and where the recording is from. */
  when?: string;
  liveDown?: boolean;
  /** Wall-clock ms of the last live answer. */
  fetchedAt?: number;
  prefix?: string;
  /** Play and pause, for recordings that play back. */
  controls?: ReactNode;
}) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const ago = fetchedAt ? Math.max(0, Math.round((Date.now() - fetchedAt) / 1000)) : null;
  const opt = (isLive: boolean, label: string, icon: ReactNode) => (
    <button
      type="button"
      data-testid={isLive ? "mode-live" : "mode-replay"}
      aria-pressed={live === isLive}
      onClick={() => onLive(isLive)}
      className={`inline-flex items-center gap-1.5 rounded-btn px-3.5 py-1.5 text-sm font-bold transition-colors ${
        live === isLive ? "bg-primary text-on-primary" : "text-muted hover:text-ink"
      }`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="hp-card mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5" data-testid={`${prefix}source`}>
      <div className="inline-flex gap-1" role="group" aria-label="What to show" data-testid="mode-switch" data-mode={live ? "live" : "replay"}>
        {opt(false, "Recording", <History size={15} />)}
        {opt(true, "Live now", <Radio size={15} />)}
      </div>
      {shown === "replay" && (
        <p className="flex min-w-0 basis-full flex-wrap items-center gap-x-2 text-sm sm:basis-0 sm:flex-1" data-testid={`${prefix}replay-badge`}>
          {controls}
          <span>
            Playing a recording from <b data-testid={`${prefix}replay-when`}>{when}</b>
            <span className="text-muted">: a real busy moment, so there&apos;s always something to see.</span>
          </span>
          <button
            type="button"
            onClick={() => onLive(true)}
            className="font-semibold text-accent underline-offset-4 hover:underline"
            data-testid={`${prefix}replay-to-live`}
          >
            Watch live instead
          </button>
          {liveDown && (
            <span className="text-muted" data-testid={`${prefix}live-unavailable`}>
              (Live buses aren&apos;t available right now.)
            </span>
          )}
        </p>
      )}
      {shown === "live" && (
        <p className="flex items-center gap-2 text-sm" data-testid={`${prefix}live-badge`}>
          <span className="hp-live">LIVE</span>
          <span>
            Straight from LTA&apos;s bus arrival feed{ago != null && <span className="text-muted">, updated {ago} s ago</span>}.
          </span>
        </p>
      )}
      {shown == null && live && <p className="text-sm text-muted">Asking LTA for the buses right now…</p>}
    </div>
  );
}

/** The top of every page: what it's for in one line, and how to read it. */
export function PageIntro({
  kicker,
  title,
  lead,
  testid,
  aside,
}: {
  kicker: string;
  title: ReactNode;
  lead: ReactNode;
  testid: string;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pt-6 pb-5">
      <div className="max-w-[44em]">
        <p className="hp-subtitle">{kicker}</p>
        <h1 className="hp-heading mt-2 text-[clamp(36px,5vw,56px)]" data-testid={testid}>
          {title}
        </h1>
        <p className="mt-2 text-[15px] text-muted" data-testid={`${testid}-lead`}>
          {lead}
        </p>
      </div>
      {aside}
    </div>
  );
}

/** A row of colour keys. */
export function Legend({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" data-testid="legend">{children}</div>;
}

export function Key({
  color,
  label,
  bar = false,
  shape = "circle",
}: {
  color: string;
  label: string;
  bar?: boolean;
  shape?: "circle" | "square" | "diamond";
}) {
  const cls = bar
    ? "inline-block h-1.5 w-5 rounded"
    : shape === "square"
      ? "inline-block size-2.5 rounded-[2px]"
      : shape === "diamond"
        ? "inline-block size-2.5 rotate-45 rounded-[1px]"
        : "inline-block size-2.5 rounded-full";
  return (
    <span className="inline-flex items-center gap-1.5">
      <i className={cls} style={{ background: color }} />
      {label}
    </span>
  );
}
