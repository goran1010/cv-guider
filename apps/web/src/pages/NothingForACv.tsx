import { Link } from "react-router";
import { Notice } from "../ui/Notice.tsx";

// shown where a CV would be made while the profile has nothing to put on one
export function NothingForACv() {
  return (
    <Notice>
      There's nothing in your profile to put on a CV yet. Add{" "}
      <Link className="underline" to="/profile/projects">
        a project
      </Link>
      ,{" "}
      <Link className="underline" to="/profile/work">
        a job
      </Link>{" "}
      or{" "}
      <Link className="underline" to="/profile/education">
        your education
      </Link>{" "}
      first. To look around before that, load a sample from{" "}
      <Link className="underline" to="/settings#samples">
        Settings
      </Link>
      .
    </Notice>
  );
}
