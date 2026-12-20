import {
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useMatch,
  type Location,
} from "react-router";
import { ReturnToCv } from "../pages/ReturnToCv.tsx";
import { Notice } from "../ui/Notice.tsx";
import { useWorkspaceState, useWorkspaceStore } from "../workspace/hooks.ts";
import { UnreadableData } from "./UnreadableData.tsx";

const NAV_ITEMS = [
  { to: "/profile", label: "Profile" },
  { to: "/cvs", label: "CVs" },
  { to: "/guidance", label: "Guidance" },
  { to: "/ai", label: "AI" },
  { to: "/data", label: "Your data" },
];

// every page opened by its address has the key "default"
function scrollKey({ key, pathname }: Location): string {
  return key === "default" ? pathname : key;
}

function navLinkClass({ isActive }: { isActive: boolean }): string {
  const base = "block rounded-md px-1.5 py-1 font-medium sm:px-3 sm:py-1.5";
  return isActive
    ? `${base} bg-accent-50 text-accent-800`
    : `${base} text-stone-600 hover:bg-stone-100 hover:text-stone-900`;
}

function Content() {
  const store = useWorkspaceStore();
  const state = useWorkspaceState();

  if (state.status === "unreadable") {
    return <UnreadableData raw={state.raw} issues={state.issues} />;
  }
  return (
    <>
      {(state.saveFailed || !store.persistent) && (
        <div className="mb-6">
          <Notice tone="warning">
            {store.persistent
              ? "Your last change couldn't be saved: this browser's storage is full. "
              : "This browser blocks site storage, so your changes last only until you close this tab. "}
            Download a backup from{" "}
            <Link className="underline" to="/data">
              Your data
            </Link>{" "}
            to keep your work.
          </Notice>
        </div>
      )}
      <ReturnToCv />
      <Outlet />
    </>
  );
}

export function AppLayout() {
  // a CV's editor shares its page with the PDF preview
  const { draftId = "new" } = useMatch("/cvs/:draftId")?.params ?? {};
  const isCv = draftId !== "new";
  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link
            to="/"
            className="flex items-center gap-2 text-lg font-semibold"
          >
            <img src="/favicon.svg" alt="" className="size-7" />
            CVGuider
          </Link>
          <nav aria-label="Main">
            <ul className="-mx-1.5 flex flex-wrap gap-x-0.5 sm:mx-0 sm:gap-1">
              {NAV_ITEMS.map(({ to, label }) => (
                <li key={to}>
                  <NavLink to={to} className={navLinkClass}>
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main
        className={`mx-auto w-full flex-1 px-4 py-8 ${isCv ? "max-w-[100rem]" : "max-w-4xl"}`}
      >
        <Content />
      </main>
      <footer className="border-t border-stone-200 text-sm text-stone-500">
        <div className="mx-auto max-w-4xl px-4 py-4">
          Open source under AGPL-3.0, on{" "}
          <a
            className="underline hover:text-stone-800"
            href="https://github.com/goran1010/cv-guider"
          >
            GitHub
          </a>
          .
        </div>
      </footer>
      <ScrollRestoration getKey={scrollKey} />
    </div>
  );
}
