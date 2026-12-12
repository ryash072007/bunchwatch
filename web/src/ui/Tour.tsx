import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { TOUR_DONE, TOUR_STEPS, type Side } from "@/tour";

/**
 * The judge tour (playbook/HACKATHON.md, "Judge tour"). The steps in src/tour.ts follow
 * the storyboard; each one spotlights a real control and moves on when the judge clicks
 * it. It opens on the first visit, ?tour=1 opens it again (the Devpost "Try it out" link),
 * ?tour=0 keeps it shut (the recorded demo), and the "Take the tour" button replays it.
 */

const KEY = "hp-tour";
/** Fired when a tour starts, so a page can put itself back in its starting state. */
export const TOUR_START = "hp-tour-start";

function seen() {
  try {
    return localStorage.getItem(KEY) === "done";
  } catch {
    return true; // storage blocked: don't pop the tour on every page load
  }
}

function markSeen() {
  try {
    localStorage.setItem(KEY, "done");
  } catch {
    /* nothing to do */
  }
}

/** Starts the tour from anywhere (the header button). */
export function startTour() {
  window.dispatchEvent(new Event(TOUR_START));
}

const pathOf = (p: string) => p.split("?")[0];

/** Where the card goes: the step's side if it fits, else the first side that does. */
function placeCard(r: DOMRect, w: number, h: number, prefer?: Side) {
  const gap = 16;
  const m = 12;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const x = Math.min(Math.max(m, r.left + r.width / 2 - w / 2), vw - w - m);
  const y = Math.min(Math.max(m, r.top + r.height / 2 - h / 2), vh - h - m);
  const fits: Record<Side, { top: number; left: number } | null> = {
    below: r.bottom + gap + h < vh - m ? { top: r.bottom + gap, left: x } : null,
    above: r.top - gap - h > m ? { top: r.top - gap - h, left: x } : null,
    right: r.right + gap + w < vw - m ? { top: y, left: r.right + gap } : null,
    left: r.left - gap - w > m ? { top: y, left: r.left - gap - w } : null,
  };
  const order: Side[] = ["below", "above", "right", "left"];
  for (const side of prefer ? [prefer, ...order] : order) if (fits[side]) return fits[side]!;
  return { top: vh - h - m, left: x };
}

export function Tour() {
  const steps = TOUR_STEPS;
  const [step, setStep] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const loc = useLocation();
  const navigate = useNavigate();
  const scrolled = useRef(-1);
  const card = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(200);

  const begin = useCallback(() => {
    scrolled.current = -1;
    setStep(0);
    navigate(steps[0].path);
  }, [navigate, steps]);

  const end = useCallback((finished: boolean) => {
    markSeen();
    setStep(null);
    if (finished) toast(TOUR_DONE);
  }, []);

  // First visit, ?tour=1 and the header button all start it; ?tour=0 never does.
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("tour");
    if (q === "0") markSeen();
    else if (q === "1" || !seen()) begin();
    const onStart = () => begin();
    window.addEventListener(TOUR_START, onStart);
    return () => window.removeEventListener(TOUR_START, onStart);
    // Only on load: later visits start it from the button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = step == null ? null : steps[step];

  // A step on another route: take the judge there (the click that led here usually did).
  useEffect(() => {
    if (current && pathOf(current.path) !== loc.pathname) navigate(current.path);
  }, [current, loc.pathname, navigate]);

  // Follow the target as the page loads, scrolls and re-renders.
  useLayoutEffect(() => {
    if (!current) return;
    let raf = 0;
    const track = () => {
      const el = document.querySelector(current.target);
      if (el && scrolled.current !== step) {
        scrolled.current = step!;
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      const r = el?.getBoundingClientRect() ?? null;
      if (card.current) setCardH(card.current.offsetHeight);
      setRect((old) =>
        old && r && old.x === r.x && old.y === r.y && old.width === r.width && old.height === r.height ? old : r,
      );
      raf = requestAnimationFrame(track);
    };
    track();
    return () => cancelAnimationFrame(raf);
  }, [current, step]);

  // Clicking the real control moves the tour on, after the app has handled the click.
  useEffect(() => {
    if (!current) return;
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest(current.target)) return;
      setTimeout(() => (step! + 1 < steps.length ? setStep(step! + 1) : end(true)), 60);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [current, step, steps.length, end]);

  if (!current || step == null) return null;

  const W = 340;
  const pad = 8;
  const { top, left } = rect
    ? placeCard(rect, W, cardH, current.place)
    : { top: window.innerHeight / 2 - cardH / 2, left: window.innerWidth / 2 - W / 2 };

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[1000]" data-testid="tour" data-step={step + 1}>
      {rect && (
        <div
          aria-hidden
          className="absolute rounded-[14px] transition-all duration-200"
          style={{
            top: rect.top - pad,
            left: rect.left - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: "0 0 0 2px var(--accent), 0 0 0 200vmax rgb(0 0 0 / 0.42)",
          }}
        />
      )}
      <div
        role="dialog"
        aria-label={`Tour, step ${step + 1} of ${steps.length}`}
        className="hp-card pointer-events-auto absolute p-4 text-ink"
        style={{ top, left, width: W }}
        ref={card}
        data-testid="tour-card"
      >
        <p className="font-mono text-[11px] tracking-[.08em] text-muted uppercase">
          Tour · {step + 1} of {steps.length}
        </p>
        <h2 className="mt-1 font-display text-2xl leading-tight font-bold tracking-[.02em]">{current.title}</h2>
        <p className="mt-2 text-[15px] leading-snug">{current.body}</p>
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => end(false)}
            className="text-sm font-semibold text-muted hover:text-ink"
            data-testid="tour-skip"
          >
            End tour
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** The header button that replays the tour. */
export function TourButton() {
  return (
    <button
      type="button"
      onClick={startTour}
      className="hp-btn hp-btn-ghost px-3 py-1.5 text-sm"
      data-testid="tour-start"
    >
      Take the tour
    </button>
  );
}
