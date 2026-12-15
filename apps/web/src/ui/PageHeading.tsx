import type { ReactNode } from "react";

interface PageHeadingProps {
  title: string;
  children?: ReactNode;
}

export function PageHeading({ title, children }: PageHeadingProps) {
  return (
    <div className="mb-6">
      <title>{`${title} - CVGuider`}</title>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children !== undefined && (
        <div className="mt-2 max-w-prose text-stone-600">{children}</div>
      )}
    </div>
  );
}
