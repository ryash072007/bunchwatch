import { Share2, Star, Volume2, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

/** Small buttons every page can use: read a line aloud, share the page, star a stop. */

const btn =
  "inline-flex items-center gap-1.5 rounded-btn border border-[var(--card-border)] px-2.5 py-1.5 text-sm font-semibold text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

export function SpeakButton({ text, testid = "speak" }: { text: string; testid?: string }) {
  const [speaking, setSpeaking] = useState(false);
  const ok = typeof window !== "undefined" && "speechSynthesis" in window;
  useEffect(() => () => (ok ? window.speechSynthesis.cancel() : undefined), [ok]);
  if (!ok) return null;
  return (
    <button
      type="button"
      className={btn}
      data-testid={testid}
      aria-pressed={speaking}
      onClick={() => {
        const s = window.speechSynthesis;
        if (speaking) {
          s.cancel();
          setSpeaking(false);
          return;
        }
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "en-SG";
        u.rate = 0.95;
        u.onend = () => setSpeaking(false);
        s.cancel();
        s.speak(u);
        setSpeaking(true);
      }}
    >
      {speaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
      {speaking ? "Stop" : "Read it to me"}
    </button>
  );
}

export function ShareButton({ title, testid = "share" }: { title: string; testid?: string }) {
  return (
    <button
      type="button"
      className={btn}
      data-testid={testid}
      onClick={async () => {
        const url = location.href.replace(/[?&]tour=\d/, "");
        try {
          if (navigator.share) await navigator.share({ title, url });
          else {
            await navigator.clipboard.writeText(url);
            toast("Link copied", { description: "Anyone with it opens this same view." });
          }
        } catch {
          /* the rider closed the share sheet */
        }
      }}
    >
      <Share2 size={15} /> Share
    </button>
  );
}

// --- My stops -------------------------------------------------------------------------

export interface Fav {
  code: string;
  name: string;
}
const KEY = "bunchwatch-stops";
const EVENT = "bunchwatch-stops";

export function readFavs(): Fav[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Fav[];
  } catch {
    return [];
  }
}

function writeFavs(f: Fav[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(f));
  } catch {
    /* storage blocked: stars last for this visit */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useFavs() {
  const [favs, setFavs] = useState<Fav[]>(readFavs);
  useEffect(() => {
    const on = () => setFavs(readFavs());
    window.addEventListener(EVENT, on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener(EVENT, on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return favs;
}

export function StarButton({ stop }: { stop: Fav }) {
  const favs = useFavs();
  const on = favs.some((f) => f.code === stop.code);
  return (
    <button
      type="button"
      className={btn}
      aria-pressed={on}
      data-testid="star-stop"
      onClick={() => {
        writeFavs(on ? favs.filter((f) => f.code !== stop.code) : [...favs, stop].slice(-8));
        toast(on ? `${stop.name} removed from My stops` : `${stop.name} saved to My stops`);
      }}
    >
      <Star size={15} fill={on ? "currentColor" : "none"} className={on ? "text-accent" : undefined} />
      {on ? "Saved" : "Save stop"}
    </button>
  );
}

/** Saved stops as one-tap chips. */
export function MyStops({ onPick, label = "My stops:" }: { onPick: (code: string) => void; label?: string }) {
  const favs = useFavs();
  if (!favs.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="my-stops">
      <span className="text-sm font-semibold">{label}</span>
      {favs.map((f) => (
        <button key={f.code} type="button" className="hp-chip" onClick={() => onPick(f.code)}>
          <Star size={12} fill="currentColor" className="text-accent" /> {f.name}
        </button>
      ))}
    </div>
  );
}

// --- Install on the phone ---------------------------------------------------------------

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
}

/** Shows "Install app" only when the browser offers it. */
export function InstallButton() {
  const [evt, setEvt] = useState<InstallPrompt | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", on);
    return () => window.removeEventListener("beforeinstallprompt", on);
  }, []);
  if (!evt) return null;
  return (
    <button
      type="button"
      className={btn}
      data-testid="install-app"
      onClick={async () => {
        await evt.prompt();
        setEvt(null);
      }}
    >
      Install app
    </button>
  );
}
