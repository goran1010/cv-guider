const linkClass = "underline hover:text-stone-800";

export function OdinProjectCredit() {
  return (
    <p className="max-w-[75ch] text-xs text-stone-500">
      Guidelines from The Odin Project's lessons are adapted from{" "}
      <a
        className={linkClass}
        href="https://github.com/TheOdinProject/curriculum"
        target="_blank"
        rel="noreferrer"
      >
        its curriculum
      </a>{" "}
      by Erik Trautman and contributors, and are under{" "}
      <a
        className={linkClass}
        href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
        target="_blank"
        rel="noreferrer"
      >
        CC BY-NC-SA 4.0
      </a>
      . No author quoted here endorses CVGuider.
    </p>
  );
}
