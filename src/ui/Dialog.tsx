import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface DialogProps {
  title: string;
  note?: ReactNode;
  // the buttons; the first one gets the keyboard
  children: ReactNode;
  onClose: () => void;
}

// Open for as long as it's rendered, in the middle of the screen with the page behind
// it out of reach. The browser closes it on Escape and gives the keyboard back to where
// it was.
export function Dialog({ title, note, children, onClose }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  // a layout effect, since the keyboard only goes back while the dialog is in the page
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={note === undefined ? undefined : `${id}-note`}
      className="m-auto w-[min(100%-2rem,28rem)] rounded-lg border border-stone-200 bg-white text-stone-900 shadow-xl backdrop:bg-stone-900/50"
      onClose={(event) => {
        // in StrictMode it's closed and opened again before this arrives
        if (!event.currentTarget.open) onClose();
      }}
      onClick={(event) => {
        // the page behind counts as the dialog itself
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="space-y-3 p-5">
        <h2 id={`${id}-title`} className="text-lg font-semibold break-words">
          {title}
        </h2>
        {note !== undefined && (
          <div
            id={`${id}-note`}
            className="space-y-2 break-words text-stone-700"
          >
            {note}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-2">{children}</div>
      </div>
    </dialog>,
    document.body,
  );
}
