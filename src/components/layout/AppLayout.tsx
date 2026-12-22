import type { MouseEvent } from "react";
import { FileText, Lightbulb, Settings, UserRound } from "lucide-react";
import {
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useMatch,
  type Location,
} from "react-router";
import { ReturnLink } from "./ReturnLink.tsx";
import { Notice } from "../sharedComponents/Notice.tsx";
import {
  useWorkspaceState,
  useWorkspaceStore,
} from "../../customHooks/useWorkspace.ts";
import { Footer } from "./Footer.tsx";
import { UnreadableData } from "./UnreadableData.tsx";
import { focusPageStart, usePageStart } from "./usePageStart.ts";

const NAV_ITEMS = [
  { to: "/profile", label: "Your info", icon: UserRound },
  { to: "/cvs", label: "CVs", icon: FileText },
  { to: "/guidance", label: "Advice", icon: Lightbulb },
  { to: "/settings", label: "Settings", icon: Settings, isApart: true },
];

// every page opened by its address has the key "default"
function scrollKey({ key, pathname }: Location): string {
  return key === "default" ? pathname : key;
}

function navLinkClass({ isActive }: { isActive: boolean }): string {
  const base =
    "flex items-center gap-2 rounded-md px-1.5 py-1 font-medium sm:px-3 sm:py-1.5";
  return isActive
    ? `${base} bg-accent-50 text-accent-800`
    : `${base} text-stone-600 hover:bg-stone-100 hover:text-stone-900`;
}

function SkipLink() {
  function skip(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    focusPageStart("");
  }
  return (
    <a
      href="#content"
      onClick={skip}
      className="sr-only rounded-md bg-white px-3 py-2 font-medium text-accent-800 shadow focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
    >
      Skip to content
    </a>
  );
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
            <Link className="underline" to="/settings#backup">
              Settings
            </Link>{" "}
            to keep your work.
          </Notice>
        </div>
      )}
      <ReturnLink />
      <Outlet />
    </>
  );
}

export function AppLayout() {
  // a CV's editor shares its page with the PDF preview
  const { draftId = "new" } = useMatch("/cvs/:draftId")?.params ?? {};
  const isCv = draftId !== "new";
  usePageStart();
  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 text-stone-900">
      <SkipLink />
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link
            to="/"
            className="flex items-center gap-2 text-lg font-semibold"
          >
            <img src="/favicon.svg" alt="" className="size-7" />
            CVGuider
          </Link>
          <nav aria-label="Main" className="grow">
            <ul className="-mx-1.5 flex flex-wrap gap-x-0.5 sm:mx-0 sm:gap-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon, isApart = false }) => (
                <li key={to} className={isApart ? "ml-auto" : ""}>
                  <NavLink to={to} className={navLinkClass}>
                    <Icon className="size-4.5 shrink-0 max-sm:hidden" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main
        id="content"
        className={`mx-auto w-full flex-1 px-4 py-8 ${isCv ? "max-w-[100rem]" : "max-w-4xl"}`}
      >
        <Content />
      </main>
      <Footer />
      <ScrollRestoration getKey={scrollKey} />
    </div>
  );
}
