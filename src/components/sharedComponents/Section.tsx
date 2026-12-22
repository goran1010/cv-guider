import type { LucideIcon } from "lucide-react";
import { useId, type ReactNode } from "react";
import { IconTile, type IconTone } from "./IconTile.tsx";

interface SectionProps {
  // for a link that leads straight to it
  id?: string;
  title: string;
  icon?: LucideIcon;
  tone?: IconTone;
  // what can be done with all of it
  action?: ReactNode;
  children: ReactNode;
}

export function Section({
  id,
  title,
  icon,
  tone,
  action,
  children,
}: SectionProps) {
  const headingId = useId();
  return (
    <section
      id={id}
      tabIndex={id === undefined ? undefined : -1}
      aria-labelledby={headingId}
      className="rounded-lg border border-stone-200 bg-white p-5"
    >
      <div className="flex items-center gap-3">
        {icon !== undefined && <IconTile icon={icon} tone={tone} />}
        <h2 id={headingId} className="text-lg font-semibold">
          {title}
        </h2>
        <div className="ml-auto">{action}</div>
      </div>
      <div className="mt-3 space-y-3 text-stone-700 [&_p]:max-w-[75ch]">
        {children}
      </div>
    </section>
  );
}
