import { ButtonLink } from "../ui/Button.tsx";
import { useFromHere } from "../way-back.ts";
import { KEY_IS_FREE } from "./key-cost.ts";

export function NeedsKey() {
  const fromHere = useFromHere();
  return (
    <div className="space-y-2">
      <p className="text-sm text-stone-600">
        This needs an AI key of your own. {KEY_IS_FREE} Settings shows you how,
        step by step.
      </p>
      <ButtonLink to="/settings#ai" state={fromHere}>
        Set up AI
      </ButtonLink>
    </div>
  );
}
