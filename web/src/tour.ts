/**
 * The judge tour (playbook/HACKATHON.md, "Judge tour"): 3 to 5 steps in storyboard
 * order, each on a real control the judge clicks. Start on recorded or seed data and say
 * where and when it is from, so the tour works at any hour. Copy follows
 * playbook/WRITING.md. Plain data with no imports: demo/demo.spec.ts walks the same steps.
 */
export interface TourStep {
  /** The route this step lives on. The tour goes there if the judge is somewhere else. */
  path: string;
  /** CSS selector for the control to spotlight; clicking it moves the tour on. */
  target: string;
  title: string;
  body: string;
  /** Which side of the control the card prefers; it moves if that side has no room. */
  place?: Side;
}

export type Side = "below" | "above" | "right" | "left";

/**
 * Starts on the replay: run 1 of the field test recorded this at YMCA, Orchard Road,
 * on Sat 12 Dec 2026 from 7:53 pm. Both 65s really arrived within 90 s of each other.
 */
export const TOUR_STEPS: TourStep[] = [
  {
    path: "/board?stop=08041",
    target: '[data-testid^="bunch-"]',
    place: "right",
    title: "A real moment at YMCA",
    body: "This is a recording of the live feed at YMCA on Orchard Road, Saturday 12 December at 7:53 pm. Two 65s are due together and the first has standing room only. Tap the amber warning.",
  },
  {
    path: "/board?stop=08041",
    target: '[data-testid="pair-fieldtest"]',
    place: "right",
    title: "The pair on the map",
    body: "Both buses closing on the stop, and how the gap between them closed over the last few minutes. I checked every warning like this against the buses that actually turned up. Tap the link to see how.",
  },
  {
    path: "/fieldtest",
    target: '[data-testid="run-tab-2"]',
    title: "The field test",
    body: "The first run logged every warning at ten busy stops and matched each one to the buses that arrived. Tap Second run to see what I changed.",
  },
  {
    path: "/fieldtest",
    target: '[data-testid="nav-board"]',
    title: "Back to YMCA",
    body: "That was all recorded. Tap Board to go back to the stop.",
  },
  {
    path: "/board?stop=08041",
    target: '[data-testid="mode-live"]',
    title: "Now, live",
    body: "Switch to Live to see the buses at YMCA right now. Buses run from about 5:30 am to midnight, Singapore time.",
  },
];

/** The toast when the last step is done. */
export const TOUR_DONE = "That's the tour. Take the tour in the top bar runs it again.";
