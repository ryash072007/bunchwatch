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
});

shot(2, "Stop board", async () => {
  await page.getByTestId("open-board").click();
  await expect(page).toHaveURL(/\/board/);
  await page.getByTestId("stop-search").pressSequentially("YMCA", { delay: 90 });
  await page.getByTestId("stop-result-08041").click();
  await expect(page).toHaveURL(/stop=08041/);
  await expect(page.getByTestId("replay-badge")).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('[data-testid^="svc-"]').first()).toBeVisible();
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
});

shot(5, "First test", async () => {
  await page.keyboard.press("Escape"); // closes the map
  await page.getByTestId("nav-fieldtest").click();
  await expect(page).toHaveURL(/\/fieldtest$/);
  await expect(page.getByTestId("metric-stops")).toBeVisible();
  await expect(page.getByTestId("causes")).toBeVisible();
});

shot(6, "What changed", async () => {
  await page.getByTestId("run-tab-2").click();
  await expect(page.getByTestId("run-switch")).toHaveAttribute("data-run", "2");
  await expect(page.getByTestId("compare")).toBeVisible();
  await expect(page.getByTestId("rule-change")).toBeVisible();
});

shot(7, "Close", async () => {
  await page.getByTestId("nav-board").click(); // the board remembers the stop
  await expect(page.getByTestId("board")).toBeVisible();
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
