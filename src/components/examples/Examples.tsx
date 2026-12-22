import { Eye } from "lucide-react";
import { Link } from "react-router";
import { ButtonLink } from "../sharedComponents/Button.tsx";
import { useWorkspace } from "../../customHooks/useWorkspace.ts";
import { ExamplePicture } from "./ExamplePicture.tsx";
import { EXAMPLES } from "./utils/examples.ts";
import { LoadExample } from "./LoadExample.tsx";
import { hasOwnData } from "./utils/ownData.ts";

export function Examples() {
  const workspace = useWorkspace();
  return (
    <section id="examples" tabIndex={-1} aria-labelledby="examples-heading">
      <h2 id="examples-heading" className="text-lg font-semibold">
        Examples
      </h2>
      <p className="mt-1 max-w-[75ch] text-stone-600">
        CVs of made-up people. Looking at one changes nothing.{" "}
        {hasOwnData(workspace)
          ? "Trying one out replaces your info, CVs and advice with that person's, and asks you first."
          : "Try one out to click around with that person's info filled in."}
      </p>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {EXAMPLES.map((example) => {
          const { persona, label, about } = example;
          return (
            <li
              key={persona}
              className="flex flex-col gap-1 rounded-lg border border-stone-200 bg-stone-100/60 p-3 sm:p-4"
            >
              <h3 className="font-medium">
                <Link
                  to={`/cvs/examples/${persona}`}
                  className="group flex flex-col gap-3 text-accent-800"
                >
                  <ExamplePicture persona={persona} />
                  <span className="group-hover:underline">{label}</span>
                </Link>
              </h3>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-sm text-stone-600">{about}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  <ButtonLink
                    to={`/cvs/examples/${persona}`}
                    aria-label={`See the CV: ${label}`}
                  >
                    <Eye />
                    See the CV
                  </ButtonLink>
                  <LoadExample {...example} />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
