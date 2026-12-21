import { describeOrigin } from "../../core/index.ts";
import { useWorkspace } from "../../customHooks/useWorkspace.ts";

// guidelines a plan refers to, each with where it comes from
export function GuidelineList({ ids }: { ids: readonly string[] }) {
  const { guidelines, resources } = useWorkspace();
  return ids.map((id) => {
    const guideline = guidelines.find((entry) => entry.id === id);
    return (
      <li key={id}>
        {guideline === undefined ? (
          "A guideline that's been deleted"
        ) : (
          <>
            {guideline.text}
            <span className="block text-xs text-stone-500">
              {describeOrigin(guideline, resources)}
            </span>
          </>
        )}
      </li>
    );
  });
}
