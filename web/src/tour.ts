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
 * Starts on the replay of Saturday 12 Dec, 7:53 pm at YMCA (service 65), then the pair
 * map, another busy moment (SMU, service 16), the walk time and Live. Only using the app: no notes on
 * how it was built or tested (playbook/WRITING.md, "The product talks to its user").
 */
export const TOUR_STEPS: TourStep[] = [
  {
    path: "/board?stop=08041",
    target: '[data-testid^="bunch-"]',
    place: "right",
    title: "Two 65s at once",
    body: "Saturday 7:53 pm at YMCA on Orchard Road, replayed. Two 65s are due together and the first has standing room only. Tap the amber warning.",
  },
  {
    path: "/board?stop=08041",
    target: '[data-slot="dialog-close"]',
    place: "right",
    title: "The pair on the map",
    body: "Both buses closing on the stop, and how the gap between them shrank. Close the map when you're done.",
  },
  {
    path: "/board?stop=08041",
    target: '[data-testid="replay-chip-2-smu-16"]',
    title: "Another busy moment",
    body: "Saturday 4:53 pm at SMU on Stamford Road, where two 16s came together. Tap it to see that stop.",
  },
  {
    path: "/board",
    target: '[data-testid="walk-5"]',
    title: "How far away are you?",
    body: "Say you're a 5 minute walk from the stop: tap 5 min. Buses you can't reach fade out, and the advice moves to the ones you can.",
  },
  {
    path: "/board",
    target: '[data-testid="mode-live"]',
    title: "Now, live",
    body: "Switch to Live to see the buses at this stop right now. Buses run from about 5:30 am to midnight, Singapore time.",
  },
];

/** The toast when the last step is done. */
export const TOUR_DONE = "That's the tour. Take the tour in the top bar runs it again.";
