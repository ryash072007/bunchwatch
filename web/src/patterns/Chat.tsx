/**
 * Pattern 2: chat / AI screen, minimal assistant. No sidebar and no history:
 * one centred thread and a large composer pinned to the bottom. The answer
 * carries its evidence as a compact card, not a wall of text. No sparkles and
 * no "AI-powered" badge: the assistant is just the product talking.
 *
 * The composer calls ask() from lib/api.ts. If the API is unreachable it falls
 * back to a canned answer from data/seed.ts, so the demo never breaks.
 */
import { useRef, useState } from "react";
import { config } from "@/config";
import { CANNED_ANSWERS, CHAT_OPENING, CHAT_PLACEHOLDER, CHAT_SUGGESTIONS, DRIVERS } from "@/data/seed";
import { ask } from "@/lib/api";
import { Scene } from "@/scene/Scene";
import { Header, StatusPill } from "@/ui/AppShell";

interface Turn {
  id: number;
  question: string;
  answer?: string;
  meta?: string;
}

const clock = () => new Date().toTimeString().slice(0, 5);

function UserTurn({ time, children }: { time: string; children: string }) {
  return (
    <div className="ml-auto w-fit max-w-[80%]" data-testid="chat-question">
      <div className="rounded-card rounded-br-sm border border-line bg-[var(--ghost-bg)] px-4 py-2.5">{children}</div>
      <div className="mt-1 text-right font-mono text-[11px] text-muted">you · {time}</div>
    </div>
  );
}

function AssistantMeta({ time }: { time: string }) {
  return (
    <div className="mb-1.5 flex items-center gap-2">
      <span className="font-display text-base font-bold tracking-[.06em]">{config.name}</span>
      <span className="font-mono text-[11px] text-muted">{time}</span>
    </div>
  );
}

export function Chat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const next = useRef(0);
  const canned = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);

  const send = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    const id = ++next.current;
    const time = clock();
    setText("");
    setBusy(true);
    setTurns((t) => [...t, { id, question, meta: time }]);
    const t0 = performance.now();
    let answer: string;
    let note = "";
    try {
      const r = await ask(question);
      answer = r.answer;
      note = r.cached ? " · cached" : "";
    } catch {
      answer = CANNED_ANSWERS[canned.current++ % CANNED_ANSWERS.length];
    }
    const secs = ((performance.now() - t0) / 1000).toFixed(1);
    setTurns((t) => t.map((x) => (x.id === id ? { ...x, answer, meta: `${time} · ${secs}s${note}` } : x)));
    setBusy(false);
    requestAnimationFrame(() => bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }));
  };

  const latest = [...turns].reverse().find((t) => t.answer);

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden text-ink">
      <Scene motif={config.motif} variant="strip" />
      <Header />

      <main className="relative z-10 mx-auto flex w-full max-w-[720px] flex-1 flex-col px-4">
        <div className="pt-6 pb-8 text-center">
          <p className="hp-subtitle">{config.subtitle}</p>
        </div>

        <div className="flex-1 space-y-7 pb-6" aria-live="polite">
          <UserTurn time="14:31">{CHAT_OPENING.question}</UserTurn>

          <div>
            <AssistantMeta time="14:31 · 1.2s" />
            <p className="leading-relaxed" data-testid={latest ? "chat-answer" : "chat-latest-answer"}>
              {CHAT_OPENING.answer}
            </p>

            <div className="hp-card mt-3 p-4" data-testid="chat-evidence">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="hp-stat text-[30px]">0.71</span>
                  <StatusPill status="elevated">elevated</StatusPill>
                </div>
                <span className="font-mono text-xs text-muted">Riverside Rd · Sat 07:00 · 34 of 48 runs</span>
              </div>
              <div className="mt-3 space-y-2">
                {DRIVERS.map((d) => (
                  <div key={d.k} className="grid grid-cols-[120px_1fr_40px] items-center gap-3 text-sm">
                    <span className="text-muted">{d.k}</span>
                    <span className="h-1.5 rounded-full bg-line">
                      <span className="block h-1.5 rounded-full bg-accent" style={{ width: `${(d.v / 0.42) * 100}%` }} />
                    </span>
                    <span className="text-right font-mono text-xs">{d.v.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {turns.map((t) => (
            <div key={t.id} className="space-y-7">
              <UserTurn time={t.meta?.slice(0, 5) ?? ""}>{t.question}</UserTurn>
              <div>
                <AssistantMeta time={t.answer ? (t.meta ?? "") : "thinking"} />
                {t.answer ? (
                  <p
                    className="leading-relaxed"
                    data-testid={t === latest ? "chat-latest-answer" : "chat-answer"}
                  >
                    {t.answer}
                  </p>
                ) : (
                  <p className="text-muted" data-testid="chat-pending">…</p>
                )}
              </div>
            </div>
          ))}
          <div ref={bottom} />
        </div>

        <div className="sticky bottom-0 pt-4 pb-8">
          <div className="mb-2.5 flex flex-wrap justify-center gap-2">
            {CHAT_SUGGESTIONS.map((s, i) => (
              <button key={s} className="hp-chip" data-testid={`chat-suggestion-${i}`} onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
          <form
            className="hp-card p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send(text);
            }}
          >
            <label htmlFor="ask" className="sr-only">Ask {config.name}</label>
            <textarea
              id="ask"
              rows={2}
              data-testid="chat-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(text);
                }
              }}
              className="block w-full resize-none bg-transparent px-2 pt-1 text-[16px] text-ink placeholder:text-muted focus:outline-none"
              placeholder={CHAT_PLACEHOLDER}
            />
            <div className="mt-1 flex items-center justify-between px-2">
              <span className="font-mono text-[11px] text-muted">Answers cite the model runs they use</span>
              <button type="submit" data-testid="chat-ask" disabled={busy} className="hp-btn hp-btn-primary disabled:opacity-60">
                Ask
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
