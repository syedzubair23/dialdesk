import { APP_NAME } from "@/lib/labels";

/**
 * Dialdesk mark: a dial pad on a charcoal tile, the last key in violet ("the next call").
 * src/app/icon.svg (favicon) must equal <LogoMark standalone /> (tested). Swap both to rebrand.
 */
type Props = { size?: number; className?: string; standalone?: boolean };

const KEYS = [18, 32, 46].flatMap((y) => [18, 32, 46].map((x) => [x, y] as const));

export function LogoMark({ size = 20, className, standalone }: Props) {
  const sizing = standalone ? { xmlns: "http://www.w3.org/2000/svg" } : { width: size, height: size, className, "aria-hidden": true };
  return (
    <svg viewBox="0 0 64 64" {...sizing}>
      <rect width="64" height="64" rx="14" fill="#111111" />
      {KEYS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="5.5" fill={i === KEYS.length - 1 ? "#B57BD6" : "#FFFFFF"} />
      ))}
    </svg>
  );
}

export function Logo({ size = 20 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight">
      <LogoMark size={size} /> {APP_NAME}
    </span>
  );
}
