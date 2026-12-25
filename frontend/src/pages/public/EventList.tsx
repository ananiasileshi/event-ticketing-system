import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Ban, CalendarDays, CalendarX, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, MapPin, Search, SearchX, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { listEvents, PAGE_SIZE } from "../../api/events";
import { PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { Input } from "../../components/ui/Input";
import { SkeletonEventList } from "../../components/ui/Skeleton";
import { formatDateTime, formatMoney } from "../../lib/format";

export function Availability({ remaining }: { remaining: number }) {
  if (remaining === 0) return <Badge tone="danger" icon={Ban}>Sold out</Badge>;
  if (remaining <= 10) return <Badge tone="warning" icon={CircleAlert}>Only {remaining} left</Badge>;
  return <Badge tone="success" icon={CircleCheck}>{remaining} remaining</Badge>;
}

export function EventList() {
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [text, setText] = useState(search);

  // Keep the box in step with the address (back button, nav links).
  useEffect(() => setText((current) => (current.trim() === search ? current : search)), [search]);

  // Search shortly after the user stops typing.
  useEffect(() => {
    if (text.trim() === search) return;
    const timer = setTimeout(() => setParams(text.trim() ? { q: text.trim() } : {}, { replace: true }), 300);
    return () => clearTimeout(timer);
  }, [text, search, setParams]);

  const events = useQuery({
    queryKey: ["events", search, page],
    queryFn: () => listEvents(search, page),
    placeholderData: keepPreviousData,
  });

  const goTo = (next: number) => setParams({ ...(search && { q: search }), page: String(next) });
  const pages = events.data ? Math.max(1, Math.ceil(events.data.count / PAGE_SIZE)) : 1;

  return (
    <>
      <PageHeader title="Upcoming events" description="Published events that have not yet ended." />
      <div role="search" className="relative mb-6">
        <Input label="Search by title, venue or description" type="search" value={text} maxLength={100}
          onChange={(event) => setText(event.target.value)} className="pr-10" />
        <Search aria-hidden className="pointer-events-none absolute right-3 bottom-3 size-5 text-muted" />
      </div>

      {events.isPending ? (
        <SkeletonEventList />
      ) : events.isError ? (
        <ErrorState error={events.error} onRetry={() => void events.refetch()}
          action={page > 1 && <Button variant="secondary" onClick={() => goTo(1)}>Go to first page</Button>} />
      ) : events.data.results.length === 0 ? (
        <EmptyState
          icon={search ? SearchX : CalendarX}
          title={search ? "No events match your search" : "No upcoming events"}
          description={search ? "Try a different word or clear the search." : "Check back later for new events."}
          action={search && <Button variant="secondary" onClick={() => setText("")}><X aria-hidden className="size-4" /> Clear search</Button>}
        />
      ) : (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
            {events.data.results.map((event) => (
              <li key={event.id}>
                <Link to={`/events/${event.id}`} className="group flex flex-col gap-4 p-4 hover:bg-page focus-visible:-outline-offset-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-navy group-hover:underline">{event.title}</h2>
                    <p className="mt-1 flex items-start gap-2 text-sm text-muted">
                      <CalendarDays aria-hidden className="mt-0.5 size-4 shrink-0" /> {formatDateTime(event.starts_at)}
                    </p>
                    <p className="mt-1 flex items-start gap-2 text-sm break-words text-muted">
                      <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" /> <span className="min-w-0">{event.venue}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-2">
                    <span className="font-semibold">{formatMoney(event.price)}</span>
                    <Availability remaining={event.remaining} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {pages > 1 && (
            <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-2 sm:gap-4">
              <Button variant="secondary" disabled={!events.data.previous} onClick={() => goTo(page - 1)}>
                <ChevronLeft aria-hidden className="size-4" /> Previous
              </Button>
              <span className="text-sm text-muted">Page {page} of {pages}</span>
              <Button variant="secondary" disabled={!events.data.next} onClick={() => goTo(page + 1)}>
                Next <ChevronRight aria-hidden className="size-4" />
              </Button>
            </nav>
          )}
        </>
      )}
    </>
  );
}
