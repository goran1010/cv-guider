import { Link } from "react-router";
import { Notice } from "../ui/Notice.tsx";

// shown where a CV would be made while the profile has nothing to put on one
export function NothingForACv() {
  return (
    <Notice>
      There's nothing in your info to put on a CV yet. Add{" "}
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
      first. For an idea of where it leads, see{" "}
      <Link className="underline" to="/cvs#examples">
        the examples
      </Link>
      .
    </Notice>
  );
}
