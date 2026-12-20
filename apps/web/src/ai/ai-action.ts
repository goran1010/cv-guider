import type { ButtonVariant } from "../ui/styles.ts";
import type { AiWork } from "./use-ai-task.ts";

export interface Confirm {
  question: string;
  note?: string;
  // what going through with it says
  label: string;
  // what another way of going through with it says
  alternativeLabel?: string;
}

interface ActionButton {
  label: string;
  variant?: ButtonVariant;
  // while what it needs isn't filled in
  disabled?: boolean;
  // set when running it replaces something
  confirm?: Confirm | undefined;
}

export interface AiActionOptions<Result> extends ActionButton {
  work: AiWork<Result>;
  onDone: (result: Result, choseAlternative: boolean) => void;
}

export interface AiAction extends ActionButton {
  // the result is what to do with the reply, so actions with different replies can share
  // one runner
  run: (choseAlternative: boolean) => AiWork<() => void>;
}

export function aiAction<Result>({
  work,
  onDone,
  ...button
}: AiActionOptions<Result>): AiAction {
  return {
    ...button,
    run: (choseAlternative) => async (client, signal, onStep) => {
      const result = await work(client, signal, onStep);
      return () => {
        onDone(result, choseAlternative);
      };
    },
  };
}
