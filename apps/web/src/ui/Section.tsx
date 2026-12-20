import { useId, type ReactNode } from "react";

interface SectionProps {
  // for a link that leads straight to it
  id?: string;
  title: string;
  children: ReactNode;
}

export function Section({ id, title, children }: SectionProps) {
  const headingId = useId();
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="rounded-lg border border-stone-200 bg-white p-5"
    >
      <h2 id={headingId} className="text-lg font-semibold">
        {title}
      </h2>
      <div className="mt-2 space-y-3 text-stone-700 [&_p]:max-w-[75ch]">
        {children}
      </div>
    </section>
  );
}
