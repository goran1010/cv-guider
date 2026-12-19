import { ButtonLink } from "../ui/Button.tsx";

export function HomePage() {
  return (
    <div className="max-w-prose">
      <title>CVGuider</title>
      <h1 className="text-3xl font-semibold tracking-tight">
        Write your CV from your own facts
      </h1>
      <p className="mt-4 text-lg text-stone-700">
        Fill in your career profile once, then make a CV for each kind of role:
        choose what goes in and in what order, write it your way, and download
        it.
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
