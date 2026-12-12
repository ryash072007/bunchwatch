import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import "./index.css";
import { Toaster } from "@/components/ui/sonner";
import { config } from "@/config";
import { applyTime } from "@/lib/theme";
import { Chat } from "@/patterns/Chat";
import { Dashboard } from "@/patterns/Dashboard";
import { UploadResult } from "@/patterns/UploadResult";
import { Landing } from "@/pages/Landing";

// ?time=dusk and ?scene=ocean are handy for screenshots; config is the default.
const q = new URLSearchParams(location.search);
const time = q.get("time") === "dusk" ? "dusk" : q.get("time") === "night" ? "night" : config.time;
applyTime(time, q.get("scene") ?? config.scene);
document.title = `${config.name} · ${config.subtitle}`;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/upload" element={<UploadResult />} />
        <Route path="*" element={<Landing />} />
      </Routes>
      <Toaster />
    </BrowserRouter>
  </StrictMode>,
);
