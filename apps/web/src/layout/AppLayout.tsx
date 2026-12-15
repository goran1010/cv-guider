import { Link, NavLink, Outlet } from "react-router";

const NAV_ITEMS = [
  { to: "/profile", label: "Profile" },
  { to: "/cvs", label: "CVs" },
  { to: "/data", label: "Your data" },
];

function navLinkClass({ isActive }: { isActive: boolean }): string {
  const base = "rounded-md px-2 py-1 text-sm font-medium";
  return isActive
    ? `${base} bg-accent-50 text-accent-800`
    : `${base} text-stone-600 hover:bg-stone-100 hover:text-stone-900`;
}

export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <img src="/favicon.svg" alt="" className="size-6" />
            CVGuider
          </Link>
          <nav aria-label="Main">
            <ul className="flex gap-1">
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
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-stone-200 text-sm text-stone-500">
        <div className="mx-auto max-w-6xl px-4 py-4">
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
    </div>
  );
}
