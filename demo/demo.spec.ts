/**
 * The demo path, one test per storyboard shot. Red means revert first, debug later.
 *
 * The shots share one page, so the recording in out/video is one continuous take.
 * out/shots.json holds the time each shot started, in seconds from the end of a
 * short magenta sync flash at the start of the recording (the video is cut there);
 * its line starts just after, so the voice plays over the action.
 * `hackpilot video` writes out/holds.json first: how long each shot lasts from
 * its start (its line plus about 0.5 s), so lines follow each other closely.
 *
 * Keep the shot titles in step with STORYBOARD.md: "Shot N: Title".
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { TOUR_STEPS } from "../web/src/tour";

interface FieldRun {
  pending: boolean;
  window: string | null;
  precision: number | null;
  recall: number | null;
  /** The old rule replayed over this run's recorded replies, for a same-day comparison. */
  old_rule_same_day?: { precision: number; recall: number };
}

/** Shot 5's slide, filled from the measured field test (fieldtest/results.json). */
function changedSlide(): string {
  const here = fileURLToPath(new URL(".", import.meta.url));
  const results = JSON.parse(readFileSync(join(here, "../fieldtest/results.json"), "utf-8")) as {
    change: string | null;
    runs: FieldRun[];
  };
  const pct = (x: number | null | undefined) => (x == null ? "measuring" : `${Math.round(x * 100)}%`);
  const [sat, sun] = results.runs;
  const old = sun.old_rule_same_day;
  const slots: Record<string, string> = {
    change: results.change ?? "measuring",
    when: sun.window ? sun.window.split(",")[0] : "",
    cls: sun.pending ? "pending" : "",
    old_precision: pct(old?.precision),
    old_recall: pct(old?.recall),
    new_precision: pct(sun.precision),
    new_recall: pct(sun.recall),
    before: sat.pending
      ? ""
      : `${sat.window?.split(",")[0]}, old rule live: ${pct(sat.precision)} right, ${pct(sat.recall)} caught.`,
  };
  return readFileSync(join(here, "slides/changed.html"), "utf-8").replace(/\{\{(\w+)\}\}/g, (_, key: string) => slots[key] ?? "");
}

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
const marks: { shot: number; title: string; t: number }[] = [];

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
      marks.push({ shot: n, title, t: (start - t0) / 1000 });
      await body();
      const left = (HOLDS[String(n)] ?? HOLD) - (Date.now() - start);
      if (left > 0) await page.waitForTimeout(left);
    });
  }

  shot(1, "Hook", async () => {
    await page.goto("/");
    await expect(page.getByTestId("hero-title")).toBeVisible();
    await expect(page.getByTestId("hero-hook")).toBeVisible();
    await expect(page.getByTestId("right-now")).toBeVisible();
    await expect(page.getByTestId("how-bunching")).toBeVisible();
    await expect(page.getByTestId("tools")).toBeVisible();
  });

  shot(2, "Stop board", async () => {
    await page.getByTestId("open-board").click();
    await expect(page).toHaveURL(/\/board/);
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

  shot(3, "Bunch warning", async () => {
    // Nothing to do: the replay runs and a service card turns amber when a pair is due together.
    const bunch = page.locator('[data-testid^="bunch-"]').first();
    await expect(bunch).toBeVisible({ timeout: 15_000 });
    await bunch.scrollIntoViewIfNeeded();
    await expect(bunch).toContainText(/Two buses, \d+ s apart\./);
  });

  shot(4, "Two on the map", async () => {
    await page.locator('[data-testid^="bunch-"]').first().click();
    await expect(page.getByTestId("pair-map")).toBeVisible();
    await expect(page.getByTestId("pair-gap")).toBeVisible();
    await expect(page.getByTestId("pair-history")).toContainText("How the gap closed");
  });

  shot(5, "Get me there", async () => {
    await page.keyboard.press("Escape"); // closes the map
    await page.getByTestId("board-to-trip").click();
    await page.getByTestId("trip-try-09022").click();
    await expect(page.getByTestId("trip-pick-line")).toContainText(/Take the \w+/, { timeout: 15_000 });
    await expect(page.locator('[data-testid^="trip-option-"]').first()).toBeVisible();
    await page.goBack();
    await page.goBack();
    await expect(page.getByTestId("board")).toBeVisible({ timeout: 10_000 });
  });

  shot(6, "Watch my bus", async () => {
    await page.getByTestId("watch-65").click();
    await expect(page.getByTestId("watching-65")).toBeVisible();
    // On the replay the 65s are bunched, so the warning comes straight away.
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: /Two 65s|Watching the 65/ }).first()).toBeVisible();
  });

  shot(7, "Every bus on the route", async () => {
    await page.goto("/radar?svc=190&dir=2&pause=1"); // held on the busiest recorded moment
    await expect(page.getByTestId("route-line")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("route-map")).toBeVisible();
    await expect(page.getByTestId("route-bus").first()).toBeVisible();
    await expect(page.getByTestId("route-bunch").first()).toBeVisible();
    await page.getByTestId("radar-pair-focus").first().click(); // the map flies to the pair
    await page.getByTestId("radar-play").click(); // then it plays on: the buses move along the line
  });

  shot(8, "Bunched right now", async () => {
    await page.getByTestId("nav-city").click();
    await expect(page.getByTestId("city-map")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("city-timeline")).toBeVisible();
    await expect(page.locator('[data-testid^="city-stop-"]').first()).toBeVisible({ timeout: 10_000 });
  });

  shot(9, "When and where", async () => {
    await page.getByTestId("nav-patterns").click();
    await expect(page.getByTestId("heatmap")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("pattern-facts")).toContainText("bunches in");
    await expect(page.getByTestId("service-bar-190")).toBeVisible();
  });

  shot(10, "What we changed", async () => {
    // The field test story is told in the video only, never in the app.
    await page.setContent(changedSlide());
    await expect(page.getByTestId("slide-changed")).toBeVisible();
    await expect(page.getByTestId("slide-change")).not.toContainText("{{");
  });

  shot(11, "Close", async () => {
    await page.goto("/board?stop=08041");
    await expect(page.getByTestId("board")).toBeVisible({ timeout: 10_000 });
    await page.getByTestId("mode-live").click();
    await expect(page.getByTestId("mode-switch")).toHaveAttribute("data-mode", "live");
    // The live feed answers, or the board says it is unavailable and stays on the replay.
    await expect(page.locator('[data-testid="live-badge"], [data-testid="live-unavailable"]').first()).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByTestId("board")).toBeVisible();
    await page.getByTestId("board-footer").scrollIntoViewIfNeeded(); // the name and the tagline close the video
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
    for (const path of ["/", "/trip?from=08041&to=09022", "/board?stop=08041", "/radar?svc=190&dir=2&pause=1", "/city", "/patterns"]) {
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
