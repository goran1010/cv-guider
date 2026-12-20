import type { LucideIcon } from "lucide-react";

const TONES = {
  accent: "bg-accent-50 text-accent-800 ring-accent-100",
  amber: "bg-amber-50 text-amber-900 ring-amber-200",
  sky: "bg-sky-50 text-sky-900 ring-sky-200",
  red: "bg-red-50 text-red-800 ring-red-200",
};

export type IconTone = keyof typeof TONES;

interface IconTileProps {
  icon: LucideIcon;
  tone?: IconTone | undefined;
}

// what something is at a glance, always beside the words that say it
export function IconTile({ icon: Icon, tone = "accent" }: IconTileProps) {
  return (
    <span
      className={`grid size-9 shrink-0 place-items-center rounded-lg ring-1 ring-inset ${TONES[tone]}`}
    >
      <Icon className="size-5" />
    </span>
  );
}
