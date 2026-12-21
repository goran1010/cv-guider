import { Sparkles } from "lucide-react";
import { ButtonLink } from "../sharedComponents/Button.tsx";
import { ASKS, partInAiTab } from "./useCvTab.ts";

interface AskAiProps {
  part: string;
  title: string;
}

// from a part that's being edited by hand to the AI tab, with that part picked
export function AskAi({ part, title }: AskAiProps) {
  return (
    <ButtonLink
      variant="askAi"
      to={partInAiTab(part)}
      state={ASKS}
      aria-label={`Ask AI to change ${title}`}
    >
      <Sparkles />
      Ask AI
    </ButtonLink>
  );
}
