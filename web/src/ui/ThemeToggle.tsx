import { useState } from "react";
import { Button } from "@/components/ui/button";
import { applyTime, type Time } from "@/lib/theme";

/** Flips data-time on <html> between night (default) and dusk. */
export function ThemeToggle() {
  const [time, setTime] = useState(document.documentElement.dataset.time ?? "night");
  const next: Time = time === "dusk" ? "night" : "dusk";
  return (
    <Button
      variant="outline"
      size="sm"
      data-testid="theme-toggle"
      aria-label={`${time === "dusk" ? "Dusk" : "Night"}: switch to ${next}`}
      onClick={() => {
        applyTime(next);
        setTime(next);
      }}
    >
      {time === "dusk" ? "Dusk" : "Night"}
    </Button>
  );
}
