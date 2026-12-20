import { ChevronRight } from "lucide-react";

// turns when the <details class="group"> around it opens
export function SummaryChevron() {
  return (
    <ChevronRight className="mt-1 size-4 shrink-0 text-stone-500 transition-transform group-open:rotate-90" />
  );
}
