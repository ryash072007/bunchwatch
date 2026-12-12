import type { Status } from "@/ui/AppShell";

/** Sample data for the three screens. Replace it with real data per project. */

export const STATS = [
  { k: "Sensors online", v: "312", d: "of 320 · 8 offline" },
  { k: "Highest risk", v: "0.82", d: "Zone 14 · in 6h", pill: true },
  { k: "Alerts today", v: "7", d: "3 acknowledged" },
  { k: "Model accuracy", v: "94%", d: "2 seasons held out" },
];

/** Risk index over the last 24 hours, one point per hour. */
export const SERIES = [
  0.31, 0.29, 0.28, 0.27, 0.26, 0.27, 0.3, 0.35, 0.41, 0.47, 0.52, 0.58, 0.63, 0.67, 0.72, 0.76,
  0.79, 0.82, 0.8, 0.74, 0.66, 0.58, 0.52, 0.49,
];

export const ZONES: { id: string; name: string; risk: number; status: Status; eta: string }[] = [
  { id: "Z14", name: "Cedar Ridge", risk: 0.82, status: "critical", eta: "06:10" },
  { id: "Z09", name: "Pine Hollow", risk: 0.64, status: "elevated", eta: "11:45" },
  { id: "Z21", name: "Ashford Basin", risk: 0.51, status: "elevated", eta: "18:20" },
  { id: "Z03", name: "Millbrook", risk: 0.22, status: "safe", eta: "-" },
  { id: "Z17", name: "North Spur", risk: 0, status: "abstain", eta: "no data" },
];

export const DRIVERS = [
  { k: "Spring tide", v: 0.42 },
  { k: "Rain, 48h total", v: 0.31 },
  { k: "Drain capacity", v: 0.18 },
];

export const CHAT_PLACEHOLDER = "Ask about a street, a date or a season";
export const CHAT_SUGGESTIONS = ["Which streets stay dry?", "Compare with last spring"];

/** First turn, shown on load so the screen is never empty. */
export const CHAT_OPENING = {
  question: "Will Riverside Rd flood this weekend? I need to know by Friday whether to move the market.",
  answer:
    "Probably yes, on Saturday morning. The risk peaks at 0.71 around 07:00, when the spring tide meets the rain from Thursday night. Move the market to Sunday, or to the upper car park, which stays dry in every run.",
};

/** Used when the API is unreachable, so the demo never breaks. */
export const CANNED_ANSWERS = [
  "Then it drops to 0.38: wet kerbs, no standing water. The tide alone is not enough. I will check the Thursday rain forecast again on Friday at 09:00 and tell you if it changes.",
  "The upper car park and Mill Lane stay dry in all 48 runs. Riverside Rd and the lower quay flood in 34 of them.",
  "Last spring the same tide height brought 0.64 at the peak. This weekend is slightly higher because the drains are already full.",
];

export const UPLOAD_ALTERNATIVES = [
  { k: "Early blight", v: 0.91 },
  { k: "Septoria leaf spot", v: 0.06 },
  { k: "Healthy", v: 0.02 },
];

export const UPLOAD_ACTIONS = [
  "Remove the lower leaves on the affected rows today.",
  "Spray copper fungicide within 48 hours; repeat in 7 days.",
  "Water at the base, in the morning, to keep the leaves dry.",
];

export const UPLOAD_SAMPLE_FILE = "row-12-tomato.jpg · 2.4 MB";
