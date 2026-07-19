import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useLocation,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "~/styles/app.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { name: "theme-color", content: "#2563eb" },
      { title: "RoofFlow — Free Roof Inspection | DFW" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  notFoundComponent: () => (
    <div className="p-6 text-center">Page not found</div>
  ),
  component: RootComponent,
});

function RootComponent() {
  const { pathname } = useLocation();

  const isPmPage =
    pathname.startsWith("/leads") ||
    pathname.startsWith("/calendar") ||
    pathname.startsWith("/settings");

  return (
    <RootDocument>
      {isPmPage ? <PmLayout /> : <LandingLayout />}
    </RootDocument>
  );
}

// ---------------------------------------------------------------------------
// Landing page layout (homeowners)
// ---------------------------------------------------------------------------

function LandingLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      {/* Minimal header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-blue-100 bg-white/95 px-4 backdrop-blur-sm">
        <a href="/" className="flex items-center gap-2">
          <span className="text-xl" role="img" aria-label="RoofFlow logo">
            🏠
          </span>
          <span className="text-lg font-bold tracking-tight text-gray-900">
            RoofFlow
          </span>
        </a>
        <a
          href="#inspection-form"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 active:bg-blue-800"
        >
          Get Free Inspection
        </a>
      </header>

      {/* Main content — no bottom padding since no tab bar */}
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------
// PM workspace layout (project manager)
// ---------------------------------------------------------------------------

function PmLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-gray-50">
      {/* PM header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-center border-b border-gray-200 bg-white px-4 shadow-sm">
        <Link to="/leads" className="flex items-center gap-2">
          <span className="text-xl" role="img" aria-label="RoofFlow logo">
            🏠
          </span>
          <span className="text-lg font-bold tracking-tight text-gray-900">
            RoofFlow
          </span>
        </Link>
      </header>

      {/* Main content area with bottom padding for tab bar */}
      <main className="flex-1 pb-16">
        <Outlet />
      </main>

      {/* Bottom tab navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex h-14 items-center justify-around border-t border-gray-200 bg-white shadow-[0_-2px_8px_rgba(0,0,0,0.06)] safe-area-bottom">
        <TabItem to="/leads" label="Leads">
          <LeadsIcon />
        </TabItem>
        <TabItem to="/calendar" label="Calendar">
          <CalendarIcon />
        </TabItem>
        <TabItem to="/settings" label="Settings">
          <SettingsIcon />
        </TabItem>
      </nav>
    </div>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="overscroll-none">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// ---------------------------------------------------------------------------
// Tab bar item
// ---------------------------------------------------------------------------

function TabItem({
  to,
  label,
  children,
}: {
  to: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-3 py-1 text-gray-500 transition-colors hover:text-gray-700 [&.active]:text-blue-600"
      activeProps={{ className: "text-blue-600" }}
    >
      <span className="h-6 w-6">{children}</span>
      <span className="text-[10px] font-medium leading-none">{label}</span>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Simple SVG icons
// ---------------------------------------------------------------------------

function LeadsIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6"
      aria-hidden="true"
    >
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-6 w-6"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
