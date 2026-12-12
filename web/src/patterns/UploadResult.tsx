/**
 * Pattern 3: upload -> result. Three steps along the top, the input on the left,
 * the verdict on the right with its confidence, alternatives and what to do next.
 * Sample: crop disease from a leaf photo (forest palette, fields motif).
 */
import { useRef, useState } from "react";
import { config } from "@/config";
import { UPLOAD_ACTIONS as ACTIONS, UPLOAD_ALTERNATIVES as ALTERNATIVES, UPLOAD_SAMPLE_FILE } from "@/data/seed";
import { AppShell, Card, StatusPill } from "@/ui/AppShell";

const STEPS = ["Upload", "Analyse", "Result"];

export function UploadResult() {
  const input = useRef<HTMLInputElement>(null);
  const [fileLabel, setFileLabel] = useState(UPLOAD_SAMPLE_FILE);
  const [over, setOver] = useState(false);

  const take = (f?: File) => {
    if (f) setFileLabel(`${f.name} · ${(f.size / 1048576).toFixed(1)} MB`);
  };

  return (
    <AppShell>
      <div className="pt-6 pb-6">
        <p className="hp-subtitle">{config.subtitle}</p>
        <h1 data-testid="page-title" className="hp-heading mt-2 text-[clamp(36px,5vw,56px)]">Scan a leaf</h1>
        <ol className="mt-5 flex flex-wrap items-center gap-2" aria-label="Progress">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span className="hp-chip" data-on="true" aria-current={i === 2 ? "step" : undefined}>
                <span className="font-mono text-[11px]">{i + 1}</span> {s}
              </span>
              {i < STEPS.length - 1 && <span className="h-px w-8 bg-line" />}
            </li>
          ))}
        </ol>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_1.25fr]">
        <Card className="p-5">
          <div className="hp-label">Your photo</div>
          <div className="mt-3 grid aspect-[4/3] place-items-center overflow-hidden rounded-btn border border-line bg-[color-mix(in_oklab,var(--r2)_70%,transparent)]">
            {/* Stand-in for the uploaded image; the real app shows the photo with the lesions boxed. */}
            <svg viewBox="0 0 200 150" className="h-4/5" aria-label="Uploaded leaf with three marked lesions" role="img">
              <path d="M100 140 C40 120 30 60 100 10 C170 60 160 120 100 140Z" fill="var(--r0)" stroke="var(--accent)" strokeOpacity=".5" />
              <path d="M100 140 V20" stroke="var(--accent)" strokeOpacity=".4" />
              {[
                [78, 70],
                [118, 52],
                [112, 98],
              ].map(([cx, cy]) => (
                <g key={`${cx}-${cy}`}>
                  <circle cx={cx} cy={cy} r="7" fill="var(--r3)" />
                  <rect x={cx - 12} y={cy - 12} width="24" height="24" rx="3" fill="none" stroke="var(--elevated)" strokeWidth="1.5" />
                </g>
              ))}
            </svg>
          </div>
          <div className="mt-3 flex items-center justify-between font-mono text-xs text-muted">
            <span data-testid="upload-file">{fileLabel}</span>
            <span>3 lesions found</span>
          </div>
          <div
            data-testid="upload-dropzone"
            data-over={over}
            className="mt-4 rounded-btn border border-dashed border-line p-4 text-center text-sm text-muted transition-colors data-[over=true]:border-accent"
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              take(e.dataTransfer.files[0]);
            }}
          >
            Drop another photo here, or{" "}
            <button
              type="button"
              data-testid="upload-choose"
              className="font-semibold text-ink underline underline-offset-4"
              onClick={() => input.current?.click()}
            >
              choose a file
            </button>
            <input
              ref={input}
              type="file"
              accept="image/*"
              className="sr-only"
              data-testid="upload-input"
              onChange={(e) => take(e.target.files?.[0])}
            />
          </div>
        </Card>

        <Card className="p-6" testid="result-card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="hp-label">Diagnosis</div>
              <div data-testid="result-title" className="mt-1 font-display text-[clamp(40px,5vw,60px)] leading-[.95] font-bold tracking-[.02em] text-ink">
                {ALTERNATIVES[0].k}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <StatusPill status="elevated">treat this week</StatusPill>
                <span className="font-mono text-xs text-muted">Alternaria solani</span>
              </div>
            </div>
            <div className="text-right">
              <div className="hp-label">Confidence</div>
              <div data-testid="result-confidence" className="hp-stat">91%</div>
            </div>
          </div>

          <div className="mt-6 space-y-2.5">
            <div className="hp-label">Other possibilities</div>
            {ALTERNATIVES.map((a) => (
              <div key={a.k} className="grid grid-cols-[150px_1fr_44px] items-center gap-3 text-sm">
                <span>{a.k}</span>
                <span className="h-2 rounded-full bg-line">
                  <span className="block h-2 rounded-full bg-accent" style={{ width: `${a.v * 100}%` }} />
                </span>
                <span className="text-right font-mono text-xs">{a.v.toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="mt-6">
            <div className="hp-label">What to do</div>
            <ol className="mt-2 space-y-2">
              {ACTIONS.map((a, i) => (
                <li key={a} className="flex gap-3">
                  <span className="font-mono text-xs leading-6 text-accent">{String(i + 1).padStart(2, "0")}</span>
                  <span>{a}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <button data-testid="primary-action" className="hp-btn hp-btn-primary">Save to Row 12</button>
            <button data-testid="secondary-action" className="hp-btn hp-btn-ghost" onClick={() => input.current?.click()}>Scan another leaf</button>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
