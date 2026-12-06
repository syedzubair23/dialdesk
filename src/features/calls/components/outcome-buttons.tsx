import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { OUTCOMES, type Outcome } from "../outcomes";

type Props = { selected: Outcome | null; disabled: boolean; onPick: (o: Outcome) => void };

export function OutcomeButtons({ selected, disabled, onPick }: Props) {
  return (
    <div role="group" aria-label="Call outcome" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      {OUTCOMES.map((o) => (
        <Button
          key={o.value}
          type="button"
          variant="outline"
          disabled={disabled}
          aria-pressed={selected === o.value}
          onClick={() => onPick(o.value)}
          className={cn("bg-card", selected === o.value && "border-foreground bg-accent",
            o.value === "dnc" && "text-destructive")}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}
