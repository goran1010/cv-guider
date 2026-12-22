import type { ReactNode } from "react";
import { Link } from "react-router";
import { KEY_IS_FREE } from "../../utils/keyCost.ts";
import { profileItemNames, type Workspace } from "../../core/index.ts";
import { nextStep, type NextStep } from "../../utils/nextStep.ts";
import { ButtonLink } from "../sharedComponents/Button.tsx";
import { IMPORT_PATH } from "../../customHooks/useWayBack.ts";
import { useWorkspace } from "../../customHooks/useWorkspace.ts";

const STEPS: { title: string; text: string }[] = [
  {
    title: "Fill in your info",
    text: "What you've built, done and learned, in your own words. You write it once, and every CV uses it. If you have a CV already, the AI can fill in most of it from that.",
  },
  {
    title: "Say what the CV is for",
    text: "The role you're after, or the ad for one job.",
  },
  {
    title: "Write it, with AI or yourself",
    text: `The AI needs a key of your own. ${KEY_IS_FREE} Everything else works without one.`,
  },
  {
    title: "Read it through and download it",
    text: "Change any part, by hand or with AI, and take it as a PDF or as text for application forms.",
  },
];

// beside the next step, for whoever has something else in mind
function otherSteps({ profile, drafts }: Workspace): NextStep[] {
  if (drafts.length > 0) return [{ to: "/cvs/new", label: "New CV" }];
  return profileItemNames(profile).size > 0
    ? [{ to: "/profile", label: "Your info" }]
    : [
        { to: IMPORT_PATH, label: "Import your CV" },
        { to: "/cvs#examples", label: "See an example" },
      ];
}

function Step({ number, children }: { number: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-50 text-sm font-semibold text-accent-800"
      >
        {number}
      </span>
      <div>{children}</div>
    </li>
  );
}

export function HomePage() {
  const workspace = useWorkspace();
  const next = nextStep(workspace);
  return (
    <div className="max-w-prose">
      <title>CVGuider</title>
      <h1 tabIndex={-1} className="text-3xl font-semibold tracking-tight">
        Write the CV for your first developer job
      </h1>
      <p className="mt-4 text-lg text-stone-700">
        For people who learned to code on their own, in a course or after
        another career. Write down once what you've built, done and learned,
        then make a CV for each kind of role.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink to={next.to} variant="primary">
          {next.label}
        </ButtonLink>
        {otherSteps(workspace).map(({ to, label }) => (
          <ButtonLink key={to} to={to}>
            {label}
          </ButtonLink>
        ))}
      </div>
      <h2 className="mt-10 text-lg font-semibold">How it works</h2>
      <ol className="mt-4 flex flex-col gap-4">
        {STEPS.map(({ title, text }, index) => (
          <Step key={title} number={index + 1}>
            <h3 className="font-medium">{title}</h3>
            <p className="text-stone-700">{text}</p>
          </Step>
        ))}
      </ol>
      <p className="mt-8 text-stone-700">
        The AI follows CV advice from The Odin Project's lessons and the
        articles they link, and you can read, change or turn off{" "}
        <Link className="underline" to="/guidance">
          every piece of it
        </Link>
        . It only writes from what's in your info.
      </p>
      <p className="mt-4 text-sm text-stone-600">
        Everything you enter is saved in this browser only. When you use the AI,
        the provider you chose gets your career facts, without your name,
        contact details and photo; the{" "}
        <Link className="underline" to="/privacy">
          privacy page
        </Link>{" "}
        says what goes where. Download a backup from{" "}
        <Link className="underline" to="/settings#backup">
          Settings
        </Link>{" "}
        to keep it safe or move it to another device.
      </p>
    </div>
  );
}
