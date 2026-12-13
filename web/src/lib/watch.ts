import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { Arrivals } from "@/lib/api";
import { etaNow, letThisOneGo, LOAD_WORDS } from "@/lib/arrivals";

export interface Watch {
  stop: string;
  svc: string;
}

const KEY = "bunchwatch-watch";

function load(): Watch | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null") as Watch | null;
  } catch {
    return null;
  }
}

/** Says it twice: a toast on the page, and a system notification if the rider allowed them. */
function tell(title: string, body: string) {
  toast(title, { description: body, duration: 12_000 });
  try {
    if ("Notification" in window && Notification.permission === "granted" && document.visibilityState !== "visible") {
      new Notification(title, { body, tag: "bunchwatch", icon: "/favicon.svg" });
    }
    navigator.vibrate?.([120, 60, 120]);
  } catch {
    /* some browsers block notifications from pages; the toast still shows */
  }
}

/** Watch one bus at one stop: say when to leave, and when two are about to come together. */
export function useWatch(data: Arrivals | null, fetchedAt: number, walkS: number) {
  const [watch, setWatch] = useState<Watch | null>(load);
  const told = useRef(new Set<string>());

  const start = (w: Watch) => {
    setWatch(w);
    told.current.clear();
    try {
      localStorage.setItem(KEY, JSON.stringify(w));
    } catch {
      /* fine: the watch then lasts for this visit only */
    }
    if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
    toast(`Watching the ${w.svc}`, { description: "Keep this tab open. You'll hear when to leave, and when two are coming together." });
  };
  const stop = () => {
    setWatch(null);
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nothing to clear */
    }
  };

  useEffect(() => {
    if (!watch || !data || data.stop.code !== watch.stop) return;
    const s = data.services.find((x) => x.svc === watch.svc);
    if (!s) return;
    const now = Date.now();
    const b = s.bunch;
    if (b) {
      const key = `bunch-${Math.round((fetchedAt + b.eta1 * 1000) / 60_000)}`;
      if (!told.current.has(key)) {
        told.current.add(key);
        const advice =
          b.advice === "wait"
            ? `Wait for the second, it has ${b.load2 ? LOAD_WORDS[b.load2] : "more room"}.`
            : "Take the first, the second is no emptier.";
        tell(`Two ${s.svc}s, ${b.gap} s apart`, `At ${data.stop.name}. ${advice}`);
      }
    }
    const reach = s.buses.findIndex((bus) => etaNow(bus.eta_s, fetchedAt, now) >= walkS);
    if (reach < 0) return;
    const go = letThisOneGo(s.buses.slice(reach));
    const target = go ? s.buses[reach + go.index] : s.buses[reach];
    const left = etaNow(target.eta_s, fetchedAt, now) - walkS;
    const key = `leave-${Math.round((fetchedAt + target.eta_s * 1000) / 60_000)}`;
    if (left <= 90 && !told.current.has(key)) {
      told.current.add(key);
      const room = target.load ? `, it has ${LOAD_WORDS[target.load]}` : "";
      tell(`Leave now for the ${s.svc}`, `${Math.max(1, Math.round((left + walkS) / 60))} min to ${data.stop.name}${room}.`);
    }
  }, [watch, data, fetchedAt, walkS]);

  return { watch, start, stop };
}
