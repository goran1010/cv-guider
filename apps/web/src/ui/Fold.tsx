import type { ReactNode, Ref } from "react";

interface FoldProps {
  title: string;
  // what to know about it while it's closed
  inShort?: ReactNode;
  open: boolean;
  onToggle: (open: boolean) => void;
  summaryRef?: Ref<HTMLElement>;
  children: ReactNode;
}

// a part of a page that closes to one line
export function Fold({
  title,
  inShort,
  open,
  onToggle,
  summaryRef,
  children,
}: FoldProps) {
  return (
    <details
      open={open}
      onToggle={(event) => {
        onToggle(event.currentTarget.open);
      }}
      className="group rounded-lg border border-stone-200 bg-white"
    >
      <summary
        ref={summaryRef}
        className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3"
      >
        <span
          aria-hidden="true"
          className="inline-block text-stone-400 transition-transform group-open:rotate-90"
        >
          ▸
        </span>
        <h2 className="text-lg font-semibold">{title}</h2>
        {inShort}
      </summary>
      <div className="flex flex-col gap-4 border-t border-stone-200 p-4">
        {children}
      </div>
    </details>
  );
}
