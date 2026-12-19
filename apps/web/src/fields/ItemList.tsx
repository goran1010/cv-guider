import { useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { Button } from "../ui/Button.tsx";
import { ConfirmButton } from "../ui/ConfirmButton.tsx";
import { useIssues, type IssuePath } from "../workspace/hooks.ts";
import { moveItem, type Update } from "./update.ts";

interface ItemListProps<Item extends { id: string }> {
  items: Item[];
  update: Update<Item[]>;
  remove: (id: string) => void;
  usedIn: (id: string) => number;
  path: IssuePath;
  newItem: () => Item;
  addLabel: string;
  emptyText: string;
  title: (item: Item) => string;
  subtitle?: (item: Item) => string | undefined;
  children: (item: Item, update: Update<Item>, path: IssuePath) => ReactNode;
}

function removeNote(cvs: number): string {
  if (cvs === 0) return "This can't be undone.";
  return `It also goes from ${String(cvs)} ${cvs === 1 ? "CV that uses it" : "CVs that use it"}. This can't be undone.`;
}

const focusOn = (element: HTMLElement | null) => {
  element?.focus();
};

// an address that ends in #<item ID> opens the list at that item
export function ItemList<Item extends { id: string }>({
  items,
  update,
  remove,
  usedIn,
  path,
  newItem,
  addLabel,
  emptyText,
  title,
  subtitle,
  children,
}: ItemListProps<Item>) {
  const issues = useIssues();
  const linkedId = useLocation().hash.slice(1);
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () => new Set([linkedId]),
  );

  function setItemOpen(id: string, isOpen: boolean) {
    setOpen((current) => {
      if (current.has(id) === isOpen) return current;
      const next = new Set(current);
      if (isOpen) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 && <p className="text-stone-600">{emptyText}</p>}
      <ol className="flex flex-col gap-3">
        {items.map((item, index) => {
          const itemPath = [...path, index];
          const issueCount = issues.countUnder(itemPath);
          const cvs = usedIn(item.id);
          const updateItem: Update<Item> = (recipe) => {
            update((current) =>
              current.map((entry) =>
                entry.id === item.id ? recipe(entry) : entry,
              ),
            );
          };
          return (
            <li key={item.id} id={item.id} className="scroll-mt-4">
              <details
                open={open.has(item.id)}
                onToggle={(event) => {
                  setItemOpen(item.id, event.currentTarget.open);
                }}
                className="group rounded-lg border border-stone-200 bg-white"
              >
                <summary
                  ref={item.id === linkedId ? focusOn : undefined}
                  className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3"
                >
                  <span
                    aria-hidden="true"
                    className="inline-block text-stone-400 transition-transform group-open:rotate-90"
                  >
                    ▸
                  </span>
                  <span className="font-medium">{title(item)}</span>
                  {subtitle?.(item) !== undefined && (
                    <span className="text-sm text-stone-500">
                      {subtitle(item)}
                    </span>
                  )}
                  {issueCount > 0 && (
                    <span className="rounded-full bg-amber-100 px-2 text-xs font-medium text-amber-900">
                      {issueCount} to fix
                    </span>
                  )}
                </summary>
                <div className="flex flex-col gap-4 border-t border-stone-200 px-4 py-4">
                  {children(item, updateItem, itemPath)}
                  <div className="flex flex-wrap gap-2 border-t border-stone-200 pt-3">
                    <Button
                      variant="quiet"
                      disabled={index === 0}
                      onClick={() => {
                        update((current) =>
                          moveItem(current, index, index - 1),
                        );
                      }}
                    >
                      Move up
                    </Button>
                    <Button
                      variant="quiet"
                      disabled={index === items.length - 1}
                      onClick={() => {
                        update((current) =>
                          moveItem(current, index, index + 1),
                        );
                      }}
                    >
                      Move down
                    </Button>
                    <span className="ml-auto">
                      <ConfirmButton
                        variant="danger"
                        question={`Remove "${title(item)}"?`}
                        note={removeNote(cvs)}
                        confirmLabel="Yes, remove it"
                        onConfirm={() => {
                          remove(item.id);
                        }}
                      >
                        Remove
                      </ConfirmButton>
                    </span>
                  </div>
                </div>
              </details>
            </li>
          );
        })}
      </ol>
      <div>
        <Button
          variant="primary"
          onClick={() => {
            const item = newItem();
            update((current) => [...current, item]);
            setItemOpen(item.id, true);
          }}
        >
          {addLabel}
        </Button>
      </div>
    </div>
  );
}
