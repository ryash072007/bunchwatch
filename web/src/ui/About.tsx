import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { config } from "@/config";

/** What the app does and where its data comes from, for riders. */
export function About() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm font-semibold text-muted hover:text-ink"
        data-testid="about-open"
      >
        About
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[min(560px,calc(100%-2rem))] border-[var(--card-border)]" data-testid="about-sheet">
          <DialogHeader>
            <DialogTitle className="font-display text-3xl tracking-[.02em]">About {config.name}</DialogTitle>
            <DialogDescription>{config.subtitle}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 text-[15px]">
            <p>
              Pick your stop to see the next three buses on every service and how full each one is. When two of the
              same bus are about to arrive together, the card turns amber and tells you whether to take the first or
              wait a few seconds for the emptier one.
            </p>
            <p>
              Arrival times, crowd levels and bus positions come from the Land Transport Authority&apos;s live bus
              arrival feed, refreshed about every 20 seconds.
            </p>
            {config.accuracy && <p data-testid="about-accuracy">{config.accuracy}</p>}
            <p className="text-muted">
              Recording plays back a real busy moment from LTA&apos;s feed, so there&apos;s something to see at any hour,
              even when buses aren&apos;t running. Live now shows the buses right now.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
