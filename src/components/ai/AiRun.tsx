import { aiAction, type AiActionOptions } from "./utils/aiAction.ts";
import { AiActions, type AiActionsProps } from "./AiActions.tsx";

type AiRunProps<Result> = AiActionOptions<Result> &
  Omit<AiActionsProps, "actions">;

// the button for a single AI task
export function AiRun<Result>({
  problems,
  warning,
  howToShorten,
  ...action
}: AiRunProps<Result>) {
  return (
    <AiActions
      actions={[aiAction(action)]}
      problems={problems}
      warning={warning}
      howToShorten={howToShorten}
    />
  );
}
