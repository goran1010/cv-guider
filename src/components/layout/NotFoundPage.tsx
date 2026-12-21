import { ButtonLink } from "../sharedComponents/Button.tsx";
import { PageHeading } from "../sharedComponents/PageHeading.tsx";

export function NotFoundPage() {
  return (
    <>
      <PageHeading title="Page not found">
        There's nothing at this address. Odin's ravens looked too.
      </PageHeading>
      <ButtonLink to="/">Go to the start</ButtonLink>
    </>
  );
}
