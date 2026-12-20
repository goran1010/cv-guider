import type { ReactNode } from "react";

interface GroupHeadingProps {
  id: string;
  title: string;
  action: ReactNode;
  children: ReactNode;
}

export function GroupHeading({
  id,
  title,
  action,
  children,
}: GroupHeadingProps) {
  return (
    <div>
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {action}
      </div>
      <p className="mt-1 max-w-[75ch] text-stone-700">{children}</p>
    </div>
  );
}
