import { ButtonLink } from "../ui/Button.tsx";
import { useFromHere } from "../way-back.ts";

export function NeedsKey() {
  const fromHere = useFromHere();
  return (
    <div className="space-y-2">
      <p className="text-sm text-stone-600">
        This needs a free AI key of your own. It takes a couple of minutes to
        get one.
      </p>
      <ButtonLink to="/settings#ai" state={fromHere}>
        Set up AI
      </ButtonLink>
    </div>
  );
}
