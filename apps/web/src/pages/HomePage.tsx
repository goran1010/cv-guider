import { Link } from "react-router";
import { ButtonLink } from "../ui/Button.tsx";

export function HomePage() {
  return (
    <div className="max-w-prose">
      <title>CVGuider</title>
      <h1 className="text-3xl font-semibold tracking-tight">
        Write the CV for your first developer job
      </h1>
      <p className="mt-4 text-lg text-stone-700">
        For people who learned to code on their own, in a course or after
        another career. Write down once what you've built, done and learned,
        then make a CV for each kind of role.
      </p>
      <p className="mt-3 text-stone-700">
        Write it yourself, or let AI draft it from what you wrote. The AI
        follows CV advice from The Odin Project's lessons and the articles they
        link, and you can read, change or turn off{" "}
        <Link className="underline" to="/guidance">
          every piece of it
        </Link>
        .
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink to="/profile" variant="primary">
          Start with your profile
        </ButtonLink>
        <ButtonLink to="/cvs">Your CVs</ButtonLink>
      </div>
      <p className="mt-8 text-sm text-stone-600">
        Everything you enter is saved in this browser only. When you use the AI,
        the provider you chose gets your career facts, without your name,
        contact details and photo. Download a backup from <em>Your data</em> to
        keep it safe or move it to another device.
      </p>
    </div>
  );
}
