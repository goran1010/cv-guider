import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

interface BackLinkProps {
  to: string;
  children: ReactNode;
}

export function BackLink({ to, children }: BackLinkProps) {
  return (
    <p className="mb-2 text-sm">
      <Link
        to={to}
        className="inline-flex items-center gap-1 text-accent-800 hover:underline"
      >
        <ArrowLeft className="size-4 shrink-0" />
        {children}
      </Link>
    </p>
  );
}
