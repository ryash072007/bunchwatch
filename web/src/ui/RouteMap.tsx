import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { RouteStop } from "@/lib/api";
import { bunchedPairs, gapWords, type TrackedBus } from "@/lib/radar";

const TONE: Record<string, string> = { SEA: "#2f9a80", SDA: "#e0911c", LSD: "#d0443c" };
const AMBER = "#f0a23a";
const ATTRIBUTION =
  '<a href="https://www.onemap.gov.sg/" target="_blank" rel="noopener noreferrer">OneMap</a> © contributors | <a href="https://www.sla.gov.sg/" target="_blank" rel="noopener noreferrer">Singapore Land Authority</a>';

function tiles() {
  const style = document.documentElement.dataset.time === "dusk" ? "Grey" : "Night";
  return `https://www.onemap.gov.sg/maps/tiles/${style}/{z}/{x}/{y}.png`;
}

/** The route on a real map of Singapore, every bus on it, bunched pairs ringed in amber. */
export function RouteMap({
  stops,
  buses,
  focus,
  onStop,
}: {
  stops: RouteStop[];
  buses: TrackedBus[];
  focus?: [number, number] | null;
  onStop?: (s: RouteStop) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const routeLayer = useRef<L.LayerGroup | null>(null);
  const busLayer = useRef<L.LayerGroup | null>(null);
  const markers = useRef(new Map<number, L.CircleMarker>());

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
    m.setView([1.3, 103.83], 12);
    L.tileLayer(tiles(), { maxZoom: 19, minZoom: 11, attribution: ATTRIBUTION, detectRetina: true }).addTo(m);
    routeLayer.current = L.layerGroup().addTo(m);
    busLayer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      markers.current.clear();
    };
  }, []);

  // The route line and its stops: redraw when the route changes.
  const routeKey = stops.map((s) => s.code).join(",");
  useEffect(() => {
    const m = map.current;
    const layer = routeLayer.current;
    if (!m || !layer || stops.length < 2) return;
    layer.clearLayers();
    markers.current.forEach((mk) => mk.remove());
    markers.current.clear();
    busLayer.current?.clearLayers();
    const pts = stops.map((s) => [s.lat, s.lon] as [number, number]);
    L.polyline(pts, { color: "#8f87a3", weight: 5, opacity: 0.75 }).addTo(layer);
    stops.forEach((s) => {
      const c = L.circleMarker([s.lat, s.lon], { radius: 3.5, color: "#c9c1d6", weight: 1.5, fillColor: "#121128", fillOpacity: 1 })
        .bindTooltip(s.name, { direction: "top" })
        .addTo(layer);
      if (onStop) c.on("click", () => onStop(s));
    });
    m.fitBounds(L.latLngBounds(pts), { padding: [24, 24] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  // The buses: move the markers we have, add new ones, drop the ones that left.
  useEffect(() => {
    const layer = busLayer.current;
    if (!layer) return;
    const seen = new Set<number>();
    const tail = new Set(bunchedPairs(buses).flat().map((b) => b.id));
    for (const b of buses) {
      seen.add(b.id);
      const style = {
        radius: tail.has(b.id) ? 10 : 8,
        color: tail.has(b.id) ? AMBER : "#0b0a1c",
        weight: tail.has(b.id) ? 4 : 2,
        fillColor: b.load ? TONE[b.load] : "#8f87a3",
        fillOpacity: 1,
      };
      const mk = markers.current.get(b.id);
      if (mk) {
        mk.setLatLng([b.lat, b.lon]);
        mk.setStyle(style);
      } else {
        markers.current.set(b.id, L.circleMarker([b.lat, b.lon], style).addTo(layer));
      }
      markers.current.get(b.id)!.bindTooltip(
        b.bunched && b.gap_ahead_s != null ? `${gapWords(b.gap_ahead_s)} behind the bus ahead` : "On the route",
      );
    }
    for (const [id, mk] of markers.current) {
      if (!seen.has(id)) {
        mk.remove();
        markers.current.delete(id);
      }
    }
  }, [buses]);

  useEffect(() => {
    if (focus && map.current) map.current.flyTo(focus, 15, { duration: 0.8 });
  }, [focus]);

  return (
    <div
      ref={el}
      data-testid="route-map"
      className="h-[420px] w-full overflow-hidden rounded-card border border-[var(--card-border)]"
      role="region"
      aria-label={`Map of the route with ${buses.length} buses. The list above has the same buses as text.`}
    />
  );
}
