import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import "./index.css";
import { Toaster } from "@/components/ui/sonner";
import { config } from "@/config";
import { applyTime } from "@/lib/theme";
import { Board } from "@/pages/Board";
import { Landing } from "@/pages/Landing";
import { Radar } from "@/pages/Radar";
import { City } from "@/pages/City";
import { Patterns } from "@/pages/Patterns";
import { getHealth } from "@/lib/api";
import { Tour } from "@/ui/Tour";

// ?time=dusk and ?scene=ocean are handy for screenshots; config is the default.
const q = new URLSearchParams(location.search);
const time = q.get("time") === "dusk" ? "dusk" : q.get("time") === "night" ? "night" : config.time;
applyTime(time, q.get("scene") ?? config.scene);
// Wake the API on the first paint, so it is ready by the time someone opens a page.
getHealth().catch(() => undefined);

document.title = `${config.name} · ${config.subtitle}`;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/board" element={<Board />} />
        <Route path="/radar" element={<Radar />} />
        <Route path="/city" element={<City />} />
        <Route path="/patterns" element={<Patterns />} />
        <Route path="*" element={<Landing />} />
      </Routes>
      <Tour />
      <Toaster />
    </BrowserRouter>
  </StrictMode>,
);
