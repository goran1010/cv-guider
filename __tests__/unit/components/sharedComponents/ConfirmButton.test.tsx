import { fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { StrictMode } from "react";
import { expect, test, vi } from "vitest";
import { ConfirmButton } from "../../../../src/components/sharedComponents/ConfirmButton.tsx";

const press = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

function renderButton(option?: { label: string; isOn?: boolean }) {
  const onConfirm = vi.fn();
  render(
    <StrictMode>
      <ConfirmButton
        question="Delete the page?"
        note="It can't be undone."
        confirmLabel="Yes, delete it"
        option={option}
        onConfirm={onConfirm}
      >
        Delete
      </ConfirmButton>
    </StrictMode>,
  );
  return onConfirm;
}

test("asks in a dialog, with the keyboard on the way out", async () => {
  const onConfirm = renderButton();
  expect(screen.queryByRole("dialog")).toBeNull();

  await press("Delete");

  expect(
    screen.getByRole("dialog", { name: "Delete the page?" }),
  ).toHaveAccessibleDescription("It can't be undone.");
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  expect(onConfirm).not.toHaveBeenCalled();
});

test.each([
  ["Yes, delete it", 1],
  ["Cancel", 0],
])("closes on %s", async (name, times) => {
  const onConfirm = renderButton();

  await press("Delete");
  await press(name);

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(onConfirm).toHaveBeenCalledTimes(times);
  expect(screen.getByRole("button", { name: "Delete" })).toHaveFocus();
});

test.each([false, true])(
  "has a box to tick that starts as %s every time",
  async (isOn) => {
    const onConfirm = renderButton({ label: "Keep a copy", isOn });
    const box = () =>
      screen.getByRole<HTMLInputElement>("checkbox", { name: "Keep a copy" });

    await press("Delete");
    expect(box()).toHaveFocus();
    await userEvent.click(box());
    await press("Cancel");
    await press("Delete");
    expect(box().checked).toBe(isOn);
    await userEvent.click(box());
    await press("Yes, delete it");

    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(!isOn);
  },
);

test("closes on a click beside it, but not inside", async () => {
  const onConfirm = renderButton();

  await press("Delete");
  await userEvent.click(screen.getByText("It can't be undone."));
  fireEvent.click(screen.getByRole("dialog"));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(onConfirm).not.toHaveBeenCalled();
});

test("closes when the browser closes it, as on Escape", async () => {
  renderButton();

  await press("Delete");
  const dialog = screen.getByRole<HTMLDialogElement>("dialog");
  // not wrapped in a user event, since jsdom does nothing on Escape
  fireEvent(dialog, new Event("cancel"));
  dialog.open = false;
  fireEvent(dialog, new Event("close"));

  expect(screen.queryByRole("dialog")).toBeNull();
});
