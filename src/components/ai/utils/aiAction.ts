import type { ButtonVariant } from "../../../utils/buttonStyles.ts";
import type { AiWork } from "../../../customHooks/useAiTask.ts";

export interface Confirm {
  question: string;
  note?: string;
  // what going through with it says
  label: string;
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
  onDone: (result: Result) => void;
}

export interface AiAction extends ActionButton {
  // the result is what to do with the reply, so actions with different replies can share
  // one runner
  run: AiWork<() => void>;
}

export function aiAction<Result>({
  work,
  onDone,
  ...button
}: AiActionOptions<Result>): AiAction {
  return {
    ...button,
    run: async (client, signal, onStep) => {
      const result = await work(client, signal, onStep);
      return () => {
        onDone(result);
      };
    },
  };
}
