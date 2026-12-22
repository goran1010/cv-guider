import { Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { Button } from "../sharedComponents/Button.tsx";
import { ConfirmButton } from "../sharedComponents/ConfirmButton.tsx";
import { SummaryChevron } from "../sharedComponents/SummaryChevron.tsx";
import { useIssues, type IssuePath } from "../../customHooks/useWorkspace.ts";
import { moveItem, type Update } from "../../utils/update.ts";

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

// a new item is opened to be filled in
function focusFirstField(item: HTMLElement | null) {
  item?.querySelector<HTMLElement>("input, textarea, select")?.focus();
}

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
  const [addedId, setAddedId] = useState<string | undefined>(undefined);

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
      {items.length === 0 && (
        <p className="rounded-lg border border-dashed border-stone-300 px-4 py-6 text-center text-stone-600">
          {emptyText}
        </p>
      )}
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
            <li
              key={item.id}
              ref={item.id === addedId ? focusFirstField : undefined}
            >
              <details
                open={open.has(item.id)}
                onToggle={(event) => {
                  setItemOpen(item.id, event.currentTarget.open);
                }}
                className="group rounded-lg border border-stone-200 bg-white"
              >
                <summary
                  id={item.id}
                  className="flex scroll-mt-4 items-center gap-3 rounded-lg px-4 py-3 hover:bg-stone-50"
                >
                  <SummaryChevron />
                  <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span className="font-medium">{title(item)}</span>
                    {issueCount > 0 && (
                      <span className="rounded-full bg-amber-100 px-2 text-xs font-medium text-amber-900">
                        {issueCount} to fix
                      </span>
                    )}
                    {subtitle?.(item) !== undefined && (
                      <span className="ml-auto text-right text-sm text-stone-500">
                        {subtitle(item)}
                      </span>
                    )}
                  </span>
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
            setAddedId(item.id);
          }}
        >
          <Plus />
          {addLabel}
        </Button>
      </div>
    </div>
  );
}
