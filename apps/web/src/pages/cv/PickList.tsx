import { useId, useState, type ReactNode } from "react";
import { moveItem, type Update } from "../../fields/update.ts";
import { Button } from "../../ui/Button.tsx";
import { ConfirmButton } from "../../ui/ConfirmButton.tsx";

export interface PickOption {
  id: string;
  label: string;
  detail?: string | undefined;
}

interface PickListProps<Entry extends { profileItemId: string }> {
  entries: Entry[];
  update: Update<Entry[]>;
  // the profile's items of this kind that no other section of the kind shows
  options: PickOption[];
  pick: (id: string) => Entry;
  // whether leaving the entry out would lose changes made for this CV
  edited?: (entry: Entry) => boolean;
  emptyText: ReactNode;
  summary?: (entry: Entry) => string | undefined;
  // how many things in the entry are for the person to check
  checks?: (entry: Entry) => number;
  children?: (entry: Entry, update: Update<Entry>) => ReactNode;
}

const MISSING: PickOption = { id: "", label: "No longer in your profile" };

// what one section shows from the profile: the entries in their CV order, and
// the items left out, ready to put back
export function PickList<Entry extends { profileItemId: string }>({
  entries,
  update,
  options,
  pick,
  edited = () => false,
  emptyText,
  summary,
  checks = () => 0,
  children,
}: PickListProps<Entry>) {
  const baseId = useId();
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const included = new Set(entries.map(({ profileItemId }) => profileItemId));
  const leftOut = options.filter(({ id }) => !included.has(id));

  if (entries.length === 0 && leftOut.length === 0) {
    return <p className="text-sm text-stone-600">{emptyText}</p>;
  }

  function toggle(id: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {entries.length === 0 ? (
        <p className="text-sm text-stone-600">
          Nothing here is included, so the section won't show on the CV.
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {entries.map((entry, index) => {
            const id = entry.profileItemId;
            const { label, detail } =
              options.find((option) => option.id === id) ?? MISSING;
            const note = summary?.(entry);
            const toCheck = checks(entry);
            const isOpen = open.has(id);
            const bodyId = `${baseId}-${id}`;
            const updateEntry: Update<Entry> = (recipe) => {
              update((current) =>
                current.map((candidate) =>
                  candidate.profileItemId === id
                    ? recipe(candidate)
                    : candidate,
                ),
              );
            };
            const actions = (
              <div className="flex flex-wrap items-center gap-1">
                <Button
                  variant="quiet"
                  aria-label={`Move ${label} up`}
                  disabled={index === 0}
                  onClick={() => {
                    update((current) => moveItem(current, index, index - 1));
                  }}
                >
                  ↑
                </Button>
                <Button
                  variant="quiet"
                  aria-label={`Move ${label} down`}
                  disabled={index === entries.length - 1}
                  onClick={() => {
                    update((current) => moveItem(current, index, index + 1));
                  }}
                >
                  ↓
                </Button>
                <LeaveOutButton
                  label={label}
                  edited={edited(entry)}
                  onLeaveOut={() => {
                    update((current) =>
                      current.filter(
                        (candidate) => candidate.profileItemId !== id,
                      ),
                    );
                  }}
                />
              </div>
            );
            const heading = (
              <>
                <span className="font-medium">{label}</span>
                {detail !== undefined && (
                  <span className="text-sm text-stone-500">{detail}</span>
                )}
                {note !== undefined && (
                  <span className="text-xs text-stone-500">{note}</span>
                )}
                {toCheck > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 text-xs font-medium text-amber-900">
                    {toCheck} to check
                  </span>
                )}
              </>
            );

            return (
              <li
                key={id}
                aria-label={label}
                className="rounded-md border border-stone-200 bg-white"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
                  {children === undefined ? (
                    <div className="flex flex-wrap items-baseline gap-x-3">
                      {heading}
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={bodyId}
                      className="flex min-w-0 flex-1 items-baseline gap-2 text-left"
                      onClick={() => {
                        toggle(id);
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block text-stone-400 transition-transform ${isOpen ? "rotate-90" : ""}`}
                      >
                        ▸
                      </span>
                      <span className="flex min-w-0 flex-wrap items-baseline gap-x-3">
                        {heading}
                      </span>
                    </button>
                  )}
                  {actions}
                </div>
                {children !== undefined && isOpen && (
                  <div
                    id={bodyId}
                    className="flex flex-col gap-3 border-t border-stone-200 px-3 py-3"
                  >
                    {children(entry, updateEntry)}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {leftOut.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-stone-700">Left out</h4>
          <ul className="mt-1 flex flex-col gap-1">
            {leftOut.map(({ id, label, detail }) => (
              <li
                key={id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed border-stone-300 px-3 py-1.5"
              >
                <span className="flex flex-wrap items-baseline gap-x-3 text-stone-600">
                  <span>{label}</span>
                  {detail !== undefined && (
                    <span className="text-sm text-stone-500">{detail}</span>
                  )}
                </span>
                <Button
                  variant="quiet"
                  aria-label={`Put back ${label}`}
                  onClick={() => {
                    update((current) => [...current, pick(id)]);
                  }}
                >
                  Put back
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function LeaveOutButton({
  label,
  edited,
  onLeaveOut,
}: {
  label: string;
  edited: boolean;
  onLeaveOut: () => void;
}) {
  if (!edited) {
    return (
      <Button
        variant="quiet"
        aria-label={`Leave out ${label}`}
        onClick={onLeaveOut}
      >
        Leave out
      </Button>
    );
  }
  return (
    <ConfirmButton
      variant="quiet"
      question={`Leave out "${label}"?`}
      note="What you changed in it for this CV is lost. Your profile stays as it is."
      confirmLabel="Yes, leave it out"
      onConfirm={onLeaveOut}
    >
      Leave out
    </ConfirmButton>
  );
}
