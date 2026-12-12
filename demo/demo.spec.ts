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

shot(2, "Dashboard", async () => {
  await page.getByTestId("cta-primary").click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("stat-value-0")).toBeVisible();
});

shot(3, "Riskiest zone", async () => {
  const row = page.getByTestId("zone-row-Z14");
  await row.scrollIntoViewIfNeeded();
  await row.hover();
  await expect(row).toBeVisible();
});

shot(4, "Ask", async () => {
  await page.getByTestId("nav-chat").click();
  await page.getByTestId("chat-input").pressSequentially("What if it doesn't rain on Thursday?", {
    delay: 35,
  });
  await page.getByTestId("chat-ask").click();
  // The API answers from its cache, or the page falls back to a canned answer.
  await expect(page.getByTestId("chat-latest-answer")).not.toBeEmpty({ timeout: 15_000 });
});

shot(5, "Scan", async () => {
  await page.getByTestId("nav-upload").click();
  await page.getByTestId("upload-input").setInputFiles({
    name: "leaf.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await expect(page.getByTestId("result-title")).toBeVisible();
  await expect(page.getByTestId("result-confidence")).toBeVisible();
});

shot(6, "Close", async () => {
  await page.getByTestId("brand").click();
  await expect(page.getByTestId("hero-title")).toBeVisible();
});
