import { BackLink } from "../sharedComponents/BackLink.tsx";
import { useWayBack } from "../../customHooks/useWayBack.ts";

// at the top of a page that was opened on the way to something else
export function ReturnLink() {
  const back = useWayBack();
  if (back === undefined) return null;
  return <BackLink to={back.to}>Back to {back.name}</BackLink>;
}
