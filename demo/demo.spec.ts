/**
 * The demo path: one `shot()` per `app` shot in STORYBOARD.md (same number and title),
 * and a `step()` for every other feature, so all of it stays gated. Red means revert
 * first, debug later.
 *
 * The shots share one page, so the recording in out/video is one continuous take.
 * out/shots.json holds the time each shot started, in seconds from the end of a
 * short magenta sync flash at the start of the recording (the video is cut there);
 * its line starts just after, so the voice plays over the action.
 * `hackpilot video` writes out/holds.json first: how long each shot lasts from
 * its start (its line plus about 0.5 s), so lines follow each other closely.
 *
 * Each shot also records what the video needs: where the pointer clicked, the app's
 * visible text, and boxes the video must keep out of frame (replay labels, spinners).
 * Keep the shot titles in step with STORYBOARD.md's app shots.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { TOUR_STEPS } from "../web/src/tour";

const OUT = fileURLToPath(new URL("./out/", import.meta.url));
const VIDEO = join(OUT, "video");
/** How long a shot lasts from its start when there is no holds.json yet. */
const HOLD = Number(process.env.DEMO_HOLD_MS ?? 1500);
const HOLDS_FILE = join(OUT, "holds.json");
const HOLDS: Record<string, number> = existsSync(HOLDS_FILE)
  ? JSON.parse(readFileSync(HOLDS_FILE, "utf-8"))
  : {};

let context: BrowserContext;
let page: Page;
let t0 = 0;
interface Box { sel: string; x: number; y: number; w: number; h: number; text: string }
interface Mark {
  shot: number;
  title: string;
  t: number;
  end?: number;
  pointer: { t: number; x: number; y: number }[];
  screens: { t: number; boxes: Box[]; texts: Box[] }[];
}
const marks: Mark[] = [];
let pointer: Mark["pointer"] = [];

/** Never in a video frame: the app's replay label and chips, spinners and loaders. */
const KEEP_OUT = [
  '[data-testid$="replay-badge"]',
  '[data-testid="replay-chips"]',
  '[data-testid$="replay-to-live"]',
  ".animate-spin",
  '[role="progressbar"]',
  '[aria-busy="true"]',
];

async function screen(p: Page) {
  const t = (Date.now() - t0) / 1000;
  const got = await p.evaluate((keepOut: string[]) => {
    const box = (el: Element, sel: string, text: string) => {
      const r = el.getBoundingClientRect();
      return { sel, x: r.x, y: r.y, w: r.width, h: r.height, text };
    };
    const boxes = keepOut.flatMap((sel) =>
      [...document.querySelectorAll(sel)]
        .filter((el) => {
          if ((el as HTMLElement).offsetParent === null) return false;
          for (let e: Element | null = el; e; e = e.parentElement) {
            if (Number(getComputedStyle(e).opacity) < 0.05) return false;
          }
          return true;
        })
        .map((el) => box(el, sel, (el.textContent ?? "").trim().slice(0, 120))),
    );
    const texts: ReturnType<typeof box>[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = (n.textContent ?? "").replace(/\s+/g, " ").trim();
      const el = n.parentElement;
      if (!text || !el || el.closest("script,style,[aria-hidden='true']")) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      let faded = false;
      for (let e: Element | null = el; e; e = e.parentElement) {
        if (Number(getComputedStyle(e).opacity) < 0.05) faded = true;
      }
      if (faded) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight) continue;
      texts.push({ sel: "text", x: r.x, y: r.y, w: r.width, h: r.height, text });
    }
    return { boxes, texts };
  }, KEEP_OUT);
  return { t, ...got };
}

test.describe.configure({ mode: "serial" });

test.describe("Demo", () => {
  /** Shown for one beat when the clock starts; `hackpilot video` finds it and cuts there. */
  const SYNC_COLOR = "#ff00ff";
  const SYNC_MS = 150;

  test.beforeAll(async ({ browser, baseURL }) => {
    mkdirSync(VIDEO, { recursive: true });
    // Warm the dev server up off camera: the first load compiles, and a recording
    // that starts on a blank page loses time it can't account for.
    const warm = await browser.newPage();
    await warm.goto(baseURL ?? "/");
    await warm.waitForLoadState("networkidle");
    await warm.close();

    context = await browser.newContext({
      baseURL,
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: VIDEO, size: { width: 1920, height: 1080 } },
    });
    // The judge tour stays shut in the recording; it has its own tests below.
    await context.addInitScript(() => localStorage.setItem("hp-tour", "done"));
    // The video labels each moment itself: the recording bar stays out of frame (index.css).
    await context.addInitScript(() =>
      document.addEventListener("DOMContentLoaded", () => document.documentElement.setAttribute("data-video", "")),
    );
    // Where the pointer clicks, so the video can draw a cursor that glides there.
    await context.exposeBinding("__hpPointer", (_src, x: number, y: number) => {
      pointer.push({ t: (Date.now() - t0) / 1000, x, y });
    });
    await context.addInitScript(() => {
      document.addEventListener(
        "pointerdown",
        (e) => (window as unknown as { __hpPointer?: (x: number, y: number) => void }).__hpPointer?.(e.clientX, e.clientY),
        true,
      );
    });
    page = await context.newPage();
    // The sync flash: the frame where it appears is t = 0 for every mark.
    await page.setContent(`<body style="margin:0;background:${SYNC_COLOR}"></body>`);
    await page.waitForTimeout(SYNC_MS);
    t0 = Date.now();
    await page.setContent("<body style='margin:0;background:#071318'></body>");
  });

  test.afterAll(async () => {
    await context?.close(); // flushes the video
    writeFileSync(join(OUT, "shots.json"), JSON.stringify(marks, null, 2));
  });

  function shot(n: number, title: string, body: () => Promise<void>) {
    test(`Shot ${n}: ${title}`, async () => {
      const start = Date.now();
      pointer = [];
      const mark: Mark = { shot: n, title, t: (start - t0) / 1000, pointer, screens: [] };
      marks.push(mark);
      await body();
      mark.screens.push(await screen(page));
      const left = (HOLDS[String(n)] ?? HOLD) - (Date.now() - start);
      if (left > 0) await page.waitForTimeout(left);
      mark.screens.push(await screen(page));
      mark.end = (Date.now() - t0) / 1000;
    });
  }

  /** A feature the demo checks that isn't in the video. */
  function step(title: string, body: () => Promise<void>) {
    test(`Step: ${title}`, body);
  }

  step("Landing", async () => {
    await page.goto("/");
    await expect(page.getByTestId("hero-title")).toBeVisible();
    await expect(page.getByTestId("hero-hook")).toBeVisible();
    await expect(page.getByTestId("right-now")).toBeVisible();
    await expect(page.getByTestId("how-bunching")).toBeVisible();
    await expect(page.getByTestId("tools")).toBeVisible();
    await page.getByTestId("open-board").click();
    await expect(page).toHaveURL(/\/board/);
    await expect(page.getByTestId("stop-search")).toBeVisible();
  });

  shot(3, "Stop board", async () => {
    await page.getByTestId("stop-search").click();
    await page.getByTestId("stop-search").pressSequentially("YMCA", { delay: 90 });
    await page.getByTestId("stop-result-08041").click();
    await expect(page).toHaveURL(/stop=08041/);
    await expect(page.getByTestId("replay-badge")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("replay-chip-1-ymca-65")).toHaveAttribute("data-on", "true");
    await expect(page.locator('[data-testid^="svc-"]').first()).toBeVisible();
    await expect(page.getByTestId("bus-type").first()).toHaveText(/single deck|double deck|bendy/);
    // Where a later bus on a service has more room, its card says so.
    await expect(page.locator('[data-testid^="go-"]').first()).toContainText("Let this one go");
  });

  shot(4, "Bunch warning", async () => {
    // Nothing to do: the replay runs and a service card turns amber when a pair is due together.
    const bunch = page.locator('[data-testid^="bunch-"]').first();
    await expect(bunch).toBeVisible({ timeout: 15_000 });
    await bunch.scrollIntoViewIfNeeded();
    await expect(bunch).toContainText(/Two buses, \d+ s apart\./);
  });

  step("Two on the map", async () => {
    await page.locator('[data-testid^="bunch-"]').first().click();
    await expect(page.getByTestId("pair-map")).toBeVisible();
    await expect(page.getByTestId("pair-gap")).toBeVisible();
    await expect(page.getByTestId("pair-history")).toContainText("How the gap closed");
    await page.keyboard.press("Escape"); // closes the map
    await page.evaluate(() => window.scrollTo(0, 0));
  });

  shot(6, "Get me there", async () => {
    await page.getByTestId("board-to-trip").click();
    await page.getByTestId("trip-try-09022").click();
    await expect(page.getByTestId("trip-pick-line")).toContainText(/Take the \w+/, { timeout: 15_000 });
    await expect(page.locator('[data-testid^="trip-option-"]').first()).toBeVisible();
  });

  step("Watch my bus", async () => {
    await page.goBack();
    await page.goBack();
    await expect(page.getByTestId("board")).toBeVisible({ timeout: 10_000 });
    await page.getByTestId("watch-65").click();
    await expect(page.getByTestId("watching-65")).toBeVisible();
    // On the replay the 65s are bunched, so the warning comes straight away.
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: /Two 65s|Watching the 65/ }).first()).toBeVisible();
    await page.goto("/radar?svc=190&dir=1&pause=1"); // held on the busiest recorded moment
    await expect(page.getByTestId("route-line")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("route-bus").first()).toBeVisible();
  });

  shot(8, "Every bus on the route", async () => {
    await expect(page.getByTestId("route-map")).toBeVisible();
    await expect(page.getByTestId("route-bunch").first()).toBeVisible();
    await page.getByTestId("radar-pair-focus").first().click(); // the map flies to the pair
  });

  shot(9, "Bunched right now", async () => {
    await page.getByTestId("nav-city").click();
    await expect(page.getByTestId("city-map")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("city-timeline")).toBeVisible();
    await expect(page.locator('[data-testid^="city-stop-"]').first()).toBeVisible({ timeout: 10_000 });
  });

  step("When and where", async () => {
    await page.getByTestId("nav-patterns").click();
    await expect(page.getByTestId("heatmap")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("pattern-facts")).toContainText("bunches in");
    await expect(page.getByTestId("service-bar-190")).toBeVisible();
  });

  step("Live", async () => {
    await page.goto("/board?stop=08041");
    await expect(page.getByTestId("board")).toBeVisible({ timeout: 10_000 });
    await page.getByTestId("mode-live").click();
    await expect(page.getByTestId("mode-switch")).toHaveAttribute("data-mode", "live");
    // The live feed answers, or the board says it is unavailable and stays on the replay.
    await expect(page.locator('[data-testid="live-badge"], [data-testid="live-unavailable"]').first()).toBeVisible({
      timeout: 10_000,
    });
    await page.getByTestId("board-footer").scrollIntoViewIfNeeded();
    await expect(page.getByTestId("board-footer")).toBeVisible();
  });
});

/**
 * The judge tour (web/src/tour.ts) is gated too: a fresh visitor gets it, every step is
 * a real click on a real control, and it can be skipped, replayed and linked with ?tour=1.
 * Its own context, no recording, so the video above is untouched.
 */
test.describe("Tour", () => {
  let tctx: BrowserContext;
  let tp: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    tctx = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
    tp = await tctx.newPage();
  });
  test.afterAll(async () => {
    await tctx?.close();
  });

  test("Tour: opens on the first visit and every step is a real click", async () => {
    expect(TOUR_STEPS.length).toBeGreaterThanOrEqual(3);
    expect(TOUR_STEPS.length).toBeLessThanOrEqual(5);
    await tp.goto("/");
    for (const [i, step] of TOUR_STEPS.entries()) {
      await expect(tp.getByTestId("tour")).toHaveAttribute("data-step", String(i + 1), { timeout: 15_000 });
      await expect(tp.getByTestId("tour-card")).toContainText(step.title);
      const target = tp.locator(step.target).first();
      await expect(target).toBeVisible({ timeout: 15_000 });
      await target.click();
    }
    await expect(tp.getByTestId("tour")).toBeHidden();
  });

  test("Tour: replays from the button, skips, and stays shut after", async () => {
    await tp.getByTestId("tour-start").click();
    await expect(tp.getByTestId("tour")).toHaveAttribute("data-step", "1");
    await tp.getByTestId("tour-skip").click();
    await expect(tp.getByTestId("tour")).toBeHidden();
    await tp.goto("/");
    await expect(tp.getByTestId("hero-title")).toBeVisible();
    await expect(tp.getByTestId("tour")).toBeHidden();
  });

  test("Tour: ?tour=1 opens it for the Try it out link", async () => {
    await tp.goto("/?tour=1");
    await expect(tp.getByTestId("tour")).toHaveAttribute("data-step", "1");
    await expect(tp).toHaveURL(new RegExp(TOUR_STEPS[0].path.split("?")[0]));
    await tp.getByTestId("tour-skip").click();
  });

  test("Loading: a slow first answer shows what's happening, not a blank page", async () => {
    await tp.route("**/api/arrivals**", async (r) => {
      await new Promise((ok) => setTimeout(ok, 7_000));
      await r.continue();
    });
    await tp.goto("/board?stop=08041&tour=0");
    await expect(tp.getByTestId("board-loading")).toBeVisible();
    await expect(tp.getByTestId("loading-text")).toContainText(/first load can take up to a minute/, { timeout: 8_000 });
    await expect(tp.getByTestId("board")).toBeVisible({ timeout: 15_000 });
    await tp.unroute("**/api/arrivals**");
  });

  test("Stops near me: outside Singapore it offers busy stops to try", async () => {
    await tctx.grantPermissions(["geolocation"]);
    await tctx.setGeolocation({ latitude: 37.39, longitude: -122.08 }); // Mountain View
    await tp.goto("/board?tour=0");
    await tp.getByTestId("near-me-button").click();
    await expect(tp.getByTestId("near-me-far")).toContainText("Bunchwatch covers Singapore");
    await tctx.setGeolocation({ latitude: 1.2988, longitude: 103.8475 }); // Dhoby Ghaut
    await tp.reload();
    await tp.getByTestId("near-me-button").click();
    await expect(tp.getByTestId("near-me-results")).toContainText(/\d+ m/);
  });

  test("City: the half hour plays back and every stop links to its board", async () => {
    await tp.goto("/city?tour=0");
    await expect(tp.getByTestId("city-timeline")).toBeVisible({ timeout: 15_000 });
    const first = tp.locator('[data-testid^="city-stop-"] a').first();
    await expect(first).toBeVisible({ timeout: 10_000 });
    await first.click();
    await expect(tp).toHaveURL(/\/board\?stop=/);
  });

  test("Patterns: hover says what a square means, and there is a table view", async () => {
    await tp.goto("/patterns?tour=0");
    await expect(tp.getByTestId("heatmap")).toBeVisible({ timeout: 10_000 });
    await tp.getByTestId("heat-cell").first().hover();
    await expect(tp.getByTestId("pattern-tip")).toContainText(/an hour|No bunches/);
    await tp.getByTestId("pattern-table-toggle").click();
    await expect(tp.getByTestId("pattern-table")).toContainText("Somerset Stn");
  });

  test("Board: the best move comes first, and the bell watches a bus", async () => {
    await tp.goto("/board?stop=08041&tour=0");
    await expect(tp.getByTestId("best-move")).toContainText(/Your best move/i);
    await expect(tp.getByTestId("replay-badge")).toContainText("Playing a recording from");
  });

  test("Get me there: picks a bus between two stops, and says why", async () => {
    await tp.goto("/trip?from=08041&to=09022&tour=0");
    await expect(tp.getByTestId("trip-pick-line")).toContainText(/Take the \w+/, { timeout: 15_000 });
    await expect(tp.locator('[data-pick="true"]')).toHaveCount(1);
    await expect(tp.locator('[data-testid^="trip-option-"]').nth(2)).toBeVisible();
    await tp.getByTestId("trip-swap").click();
    await expect(tp).toHaveURL(/from=09022&to=08041/);
  });

  test("My stops: a saved stop shows up as one tap", async () => {
    await tp.goto("/board?stop=08041&tour=0");
    await tp.getByTestId("star-stop").click();
    await expect(tp.getByTestId("star-stop")).toHaveAttribute("aria-pressed", "true");
    await tp.goto("/?tour=0");
    await expect(tp.getByTestId("my-stops")).toContainText("YMCA");
  });

  test("Accessibility: no axe violations on any page", async () => {
    for (const path of ["/", "/trip?from=08041&to=09022", "/board?stop=08041", "/radar?svc=190&dir=1&pause=1", "/city", "/patterns"]) {
      await tp.goto(path + (path.includes("?") ? "&" : "?") + "tour=0");
      await tp.locator("main").first().waitFor();
      await tp.waitForTimeout(2500);
      const r = await new AxeBuilder({ page: tp })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .exclude(".leaflet-tile-pane")
        .analyze();
      expect(r.violations.map((v) => `${path}: ${v.id}`)).toEqual([]);
    }
  });

  test("Walk time: buses you can't reach fade out", async () => {
    await tp.goto("/board?stop=08041&tour=0");
    await expect(tp.getByTestId("board")).toBeVisible({ timeout: 10_000 });
    await tp.getByTestId("walk-8").click();
    await expect(tp.getByTestId("walk-8")).toHaveAttribute("data-on", "true");
    await expect(tp.locator('[data-missed="true"]').first()).toBeVisible();
    await expect(tp.getByTestId("spare").first()).toHaveText(/Leave now|\d+ min to spare/);
    await tp.getByTestId("walk-0").click();
    await expect(tp.locator('[data-missed="true"]')).toHaveCount(0);
  });
});
