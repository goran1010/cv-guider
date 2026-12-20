import { isRouteErrorResponse, useRouteError } from "react-router";

export function ErrorPage() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${String(error.status)} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : "Unknown error";

  return (
    <main className="mx-auto max-w-prose px-4 py-16">
      <title>Something went wrong - CVGuider</title>
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-stone-700">
        Your data is still saved in this browser. Reload the page to carry on.
      </p>
      <pre className="mt-4 overflow-auto rounded-md bg-stone-100 p-3 text-sm whitespace-pre-wrap">
        {message}
      </pre>
    </main>
  );
}
