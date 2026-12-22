import type { ReactNode } from "react";

interface PageHeadingProps {
  title: string;
  // beside the title
  sign?: ReactNode;
  // what can be done with the whole page
  action?: ReactNode;
  children?: ReactNode;
}

export function PageHeading({
  title,
  sign,
  action,
  children,
}: PageHeadingProps) {
  return (
    <div className="mb-6">
      <title>{`${title} - CVGuider`}</title>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1
          tabIndex={-1}
          className="min-w-0 text-2xl font-semibold tracking-tight break-words"
        >
          {title}
        </h1>
        {sign}
        <div className="ml-auto">{action}</div>
      </div>
      {Boolean(children) && (
        <div className="mt-2 max-w-prose text-pretty text-stone-600">
          {children}
        </div>
      )}
    </div>
  );
}
