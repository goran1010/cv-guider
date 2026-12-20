import { Eye, Pencil, Sparkles, type LucideIcon } from "lucide-react";
import { useRef, type KeyboardEvent } from "react";
import { panelId, tabId, type CvTab } from "./use-cv-tab.ts";

const TABS: {
  id: CvTab;
  label: string;
  icon: LucideIcon;
  selected: string;
}[] = [
  {
    id: "edit",
    label: "Edit",
    icon: Pencil,
    selected: "border-stone-300 border-b-stone-50 bg-stone-50 text-stone-900",
  },
  {
    id: "ai",
    label: "AI assistant",
    icon: Sparkles,
    selected:
      "border-indigo-200 border-b-indigo-50 bg-indigo-50 text-indigo-800",
  },
  {
    id: "preview",
    label: "Preview",
    icon: Eye,
    selected: "border-stone-300 border-b-stone-50 bg-stone-50 text-stone-900",
  },
];

interface CvTabsProps {
  tab: CvTab;
  hasPreview: boolean;
  // whether something in the AI's tab waits for a decision
  isWaiting: boolean;
  onSelect: (tab: CvTab) => void;
}

export function CvTabs({ tab, hasPreview, isWaiting, onSelect }: CvTabsProps) {
  const list = useRef<HTMLDivElement>(null);
  const tabs = TABS.filter(({ id }) => id !== "preview" || hasPreview);
  const at = tabs.findIndex(({ id }) => id === tab);

  function onKeyDown(event: KeyboardEvent) {
    const last = tabs.length - 1;
    const to = {
      ArrowLeft: at === 0 ? last : at - 1,
      ArrowRight: at === last ? 0 : at + 1,
      Home: 0,
      End: last,
    }[event.key];
    const next = to === undefined ? undefined : tabs[to];
    if (next === undefined) return;
    event.preventDefault();
    onSelect(next.id);
    list.current?.querySelector<HTMLElement>(`#${tabId(next.id)}`)?.focus();
  }

  return (
    <div
      ref={list}
      role="tablist"
      aria-label="Ways to work on this CV"
      className="sticky top-0 z-10 flex gap-1 border-b border-stone-300 bg-stone-50 pt-2"
      onKeyDown={onKeyDown}
    >
      {tabs.map(({ id, label, icon: Icon, selected }) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={tabId(id)}
          aria-selected={id === tab}
          aria-controls={panelId(id)}
          tabIndex={id === tab ? 0 : -1}
          className={`-mb-px flex -scroll-mt-16 items-center gap-1.5 rounded-t-lg border px-3 py-2 font-medium sm:px-4 ${
            id === tab
              ? selected
              : "border-transparent text-stone-600 hover:text-stone-900"
          }`}
          onClick={() => {
            onSelect(id);
          }}
        >
          <Icon className="size-4 shrink-0 max-sm:hidden" />
          {label}
          {id === "ai" && isWaiting && (
            <>
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-indigo-700"
              />
              <span className="sr-only">, a suggestion is waiting</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}
