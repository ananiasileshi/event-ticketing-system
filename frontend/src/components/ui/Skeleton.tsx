import type { ReactNode } from "react";

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-control bg-line motion-reduce:animate-none ${className}`} />;
}

export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="rounded-panel border border-line bg-surface p-6">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="mt-4 h-4 w-3/4" />
          <Skeleton className="mt-2 h-4 w-1/3" />
        </div>
      ))}
    </div>
  );
}

function Loading({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      <div aria-hidden>{children}</div>
    </div>
  );
}

function FigureCards({ count, className }: { count: number; className: string }) {
  return (
    <div className={`grid gap-4 ${className}`}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rounded-panel border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <Skeleton className="size-4 shrink-0" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <Skeleton className="mt-2 h-7 w-2/3" />
        </div>
      ))}
    </div>
  );
}

function ProgressCard() {
  return (
    <div className="mt-4 space-y-4 rounded-panel border border-line bg-surface p-4 sm:p-6">
      {[0, 1].map((row) => (
        <div key={row}>
          <div className="flex justify-between gap-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="mt-2 h-2 w-full" />
        </div>
      ))}
    </div>
  );
}

function CheckoutGraphic() {
  return (
    <div className="rounded-panel border border-line bg-surface p-4 sm:p-6">
      <Skeleton className="h-6 w-32" />
      <Skeleton className="mt-4 h-4 w-full" />
      <Skeleton className="mt-2 h-4 w-2/3" />
      <Skeleton className="mt-6 h-11 w-full" />
    </div>
  );
}

function StaffListGraphic({ rows = 2, className = "" }: { rows?: number; className?: string }) {
  return (
    <div className={`divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface ${className}`}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex flex-wrap items-center justify-between gap-2 p-4">
          <div className="min-w-0 flex-1">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="mt-2 h-4 w-2/3" />
          </div>
          <Skeleton className="h-11 w-28" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonEventList({ rows = 3 }: { rows?: number }) {
  return (
    <Loading label="Loading events">
      <div className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="min-w-0 flex-1">
              <Skeleton className="h-5 w-3/5" />
              <div className="mt-2 flex items-center gap-2">
                <Skeleton className="size-4 shrink-0" />
                <Skeleton className="h-4 w-1/2" />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Skeleton className="size-4 shrink-0" />
                <Skeleton className="h-4 w-2/5" />
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-2">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-5 w-24" />
            </div>
          </div>
        ))}
      </div>
    </Loading>
  );
}

export function SkeletonEventDetail() {
  return (
    <Loading label="Loading event">
      <div className="mb-6">
        <Skeleton className="mb-2 h-4 w-24" />
        <Skeleton className="h-8 w-2/3 max-w-md" />
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 rounded-panel border border-line bg-surface p-4 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index}>
                <Skeleton className="h-4 w-20" />
                <Skeleton className="mt-2 h-5 w-3/4" />
              </div>
            ))}
          </div>
          <Skeleton className="mt-4 h-5 w-24" />
          <div className="mt-6 space-y-2 border-t border-line pt-6">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
        <CheckoutGraphic />
      </div>
    </Loading>
  );
}

export function SkeletonCheckout() {
  return (
    <Loading label="Loading checkout">
      <CheckoutGraphic />
    </Loading>
  );
}

export function SkeletonTicketList({ rows = 3 }: { rows?: number }) {
  return (
    <Loading label="Loading tickets">
      <div className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex items-center gap-4 p-4 sm:px-6">
            <div className="min-w-0 flex-1">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="mt-2 h-4 w-2/5" />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-5 w-16" />
              </div>
            </div>
            <Skeleton className="size-5 shrink-0" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

export function SkeletonTicketDetail() {
  return (
    <Loading label="Loading ticket" className="mx-auto w-full max-w-md">
      <div className="mb-6">
        <Skeleton className="mb-2 h-4 w-28" />
        <Skeleton className="h-8 w-3/4" />
      </div>
      <div className="rounded-panel border border-line bg-surface p-4 text-center sm:p-6">
        <Skeleton className="mx-auto h-5 w-20" />
        <Skeleton className="mx-auto mt-4 aspect-square w-full max-w-72" />
        <Skeleton className="mx-auto mt-3 h-7 w-48" />
        <div className="mt-6 space-y-4 border-t border-line pt-4 text-left">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index}>
              <Skeleton className="h-4 w-20" />
              <Skeleton className="mt-1 h-4 w-2/3" />
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}

export function SkeletonDashboard() {
  return (
    <Loading label="Loading dashboard">
      <FigureCards count={4} className="mb-6 grid-cols-2 lg:grid-cols-4" />
      <div className="hidden overflow-hidden rounded-panel border border-line bg-surface lg:block">
        <div className="flex items-center gap-4 border-b border-line p-4">
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-14" />
          <Skeleton className="h-4 w-12" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-14" />
          <Skeleton className="h-4 w-28" />
        </div>
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex items-center gap-4 border-b border-line p-4 last:border-b-0">
            <div className="min-w-0 flex-1">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="mt-1 h-4 w-1/3" />
            </div>
            <Skeleton className="h-5 w-14" />
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-14" />
            <div className="flex w-44 shrink-0 gap-2">
              <Skeleton className="h-11 flex-1" />
              <Skeleton className="h-11 flex-1" />
            </div>
          </div>
        ))}
      </div>
      <div className="space-y-4 lg:hidden">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="rounded-panel border border-line bg-surface p-4">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="mt-1 h-4 w-1/3" />
            <div className="mt-4 grid grid-cols-2 gap-4">
              {Array.from({ length: 4 }, (_, cell) => (
                <div key={cell}>
                  <Skeleton className="h-4 w-14" />
                  <Skeleton className="mt-1 h-4 w-20" />
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Skeleton className="h-11 w-24" />
              <Skeleton className="h-11 w-20" />
              <Skeleton className="h-11 w-24" />
            </div>
          </div>
        ))}
      </div>
    </Loading>
  );
}

export function SkeletonStats() {
  return (
    <Loading label="Loading sales and attendance">
      <FigureCards count={5} className="grid-cols-2 lg:grid-cols-5" />
      <ProgressCard />
    </Loading>
  );
}

export function SkeletonStaffList({ rows = 2 }: { rows?: number }) {
  return (
    <Loading label="Loading door staff">
      <StaffListGraphic rows={rows} />
    </Loading>
  );
}

export function SkeletonStatsPage() {
  return (
    <Loading label="Loading event">
      <div className="mb-6">
        <Skeleton className="mb-2 h-4 w-24" />
        <Skeleton className="h-8 w-2/3 max-w-lg" />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <FigureCards count={5} className="grid-cols-2 lg:grid-cols-5" />
      <ProgressCard />
      <div className="mt-8">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="mt-2 h-4 w-2/3 max-w-md" />
        <StaffListGraphic className="mt-4" />
      </div>
    </Loading>
  );
}

export function SkeletonForm() {
  return (
    <Loading label="Loading event" className="max-w-2xl">
      <div className="mb-6">
        <Skeleton className="mb-2 h-4 w-32" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-2 h-4 w-2/3" />
      </div>
      <div className="rounded-panel border border-line bg-surface p-4 sm:p-6">
        <div className="space-y-4">
          <div>
            <Skeleton className="h-4 w-16" />
            <Skeleton className="mt-2 h-11 w-full" />
          </div>
          <div>
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-2 h-28 w-full" />
          </div>
          <div>
            <Skeleton className="h-4 w-16" />
            <Skeleton className="mt-2 h-11 w-full" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index}>
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-2 h-11 w-full" />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <Skeleton className="h-11 w-32" />
            <Skeleton className="h-11 w-24" />
          </div>
        </div>
      </div>
    </Loading>
  );
}

export function SkeletonStaffEvents({ rows = 2 }: { rows?: number }) {
  return (
    <Loading label="Loading your events">
      <div className="space-y-4">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex flex-col gap-4 rounded-panel border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="min-w-0 flex-1">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="mt-2 h-4 w-2/5" />
              <Skeleton className="mt-1 h-4 w-1/3" />
              <Skeleton className="mt-3 h-4 w-1/2" />
            </div>
            <Skeleton className="h-11 w-full shrink-0 sm:w-36" />
          </div>
        ))}
      </div>
    </Loading>
  );
}

export function SkeletonCheckIn() {
  return (
    <Loading label="Loading check-in" className="mx-auto w-full max-w-md">
      <div className="mb-6">
        <Skeleton className="mb-2 h-4 w-24" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="mt-2 h-4 w-1/2" />
        <Skeleton className="mt-1 h-4 w-2/5" />
      </div>
      <div className="space-y-4">
        <div className="rounded-panel border border-line bg-surface p-4 sm:p-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-2 h-14 w-full" />
          <Skeleton className="mt-4 h-12 w-full" />
        </div>
        <Skeleton className="h-12 w-full" />
      </div>
    </Loading>
  );
}

export function SkeletonAuthForm({ fields = 2 }: { fields?: number }) {
  return (
    <Loading label="Loading form">
      <div className="rounded-panel border border-line bg-surface p-4 sm:p-6">
        <div className="space-y-4">
          {Array.from({ length: fields }, (_, index) => (
            <div key={index}>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-2 h-11 w-full" />
            </div>
          ))}
          <Skeleton className="h-11 w-full" />
        </div>
      </div>
    </Loading>
  );
}
