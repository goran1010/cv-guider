import type { ReactNode } from "react";

const TONES = {
  info: "border-sky-200 bg-sky-50 text-sky-900",
  warning: "border-amber-300 bg-amber-50 text-amber-950",
};

interface NoticeProps {
  tone?: keyof typeof TONES;
  children: ReactNode;
}

export function Notice({ tone = "info", children }: NoticeProps) {
  return (
    <div
      role="status"
      className={`rounded-md border px-4 py-3 text-sm ${TONES[tone]}`}
    >
      {children}
    </div>
  );
}
