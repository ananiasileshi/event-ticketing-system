import { Suspense } from "react";
import { Outlet, useLocation } from "react-router";
import { SkeletonList } from "../ui/Skeleton";
import { TopNav } from "./TopNav";

export function AppShell() {
  const location = useLocation();
  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-surface focus:p-4">
        Skip to content
      </a>
      <TopNav />
      <main id="main" className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        <Suspense fallback={<SkeletonList />}>
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </Suspense>
      </main>
    </div>
  );
}
