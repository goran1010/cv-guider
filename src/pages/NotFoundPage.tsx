import { ButtonLink } from "../ui/Button.tsx";
import { PageHeading } from "../ui/PageHeading.tsx";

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
