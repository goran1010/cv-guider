import { fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { StrictMode } from "react";
import { expect, it, vi } from "vitest";
import { ConfirmButton } from "./ConfirmButton.tsx";

const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

function renderButton() {
  const onConfirm = vi.fn();
  const onAlternative = vi.fn();
  render(
    <StrictMode>
      <ConfirmButton
        question="Delete the page?"
        note="It can't be undone."
        confirmLabel="Yes, delete it"
        onConfirm={onConfirm}
        alternative={{ label: "Keep a copy", onConfirm: onAlternative }}
      >
        Delete
      </ConfirmButton>
    </StrictMode>,
  );
  return { onConfirm, onAlternative };
}

it("asks in a dialog, with the keyboard on the way out", async () => {
  const { onConfirm } = renderButton();
  expect(screen.queryByRole("dialog")).toBeNull();

  await press("Delete");

  expect(
    screen.getByRole("dialog", { name: "Delete the page?" }),
  ).toHaveAccessibleDescription("It can't be undone.");
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  expect(onConfirm).not.toHaveBeenCalled();
});

it.each([
  ["Yes, delete it", 1, 0],
  ["Keep a copy", 0, 1],
  ["Cancel", 0, 0],
])("closes on %s", async (name, confirmed, alternative) => {
  const { onConfirm, onAlternative } = renderButton();

  await press("Delete");
  await press(name);

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(onConfirm).toHaveBeenCalledTimes(confirmed);
  expect(onAlternative).toHaveBeenCalledTimes(alternative);
  expect(screen.getByRole("button", { name: "Delete" })).toHaveFocus();
});

it("closes on a click beside it, but not inside", async () => {
  const { onConfirm } = renderButton();

  await press("Delete");
  await userEvent.click(screen.getByText("It can't be undone."));
  fireEvent.click(screen.getByRole("dialog"));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(onConfirm).not.toHaveBeenCalled();
});

it("closes when the browser closes it, as on Escape", async () => {
  renderButton();

  await press("Delete");
  const dialog = screen.getByRole<HTMLDialogElement>("dialog");
  // not wrapped in a user event, since jsdom does nothing on Escape
  fireEvent(dialog, new Event("cancel"));
  dialog.open = false;
  fireEvent(dialog, new Event("close"));

  expect(screen.queryByRole("dialog")).toBeNull();
});
