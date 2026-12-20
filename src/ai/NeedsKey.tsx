import { useFromThisCv } from "../from-cv.ts";
import { ButtonLink } from "../ui/Button.tsx";

export function NeedsKey() {
  const fromThisCv = useFromThisCv();
  return (
    <div className="space-y-2">
      <p className="text-sm text-stone-600">
        This needs a free AI key of your own. It takes a couple of minutes to
        get one.
      </p>
      <ButtonLink to="/settings#ai" state={fromThisCv}>
        Set up AI
      </ButtonLink>
    </div>
  );
}
