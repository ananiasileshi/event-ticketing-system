import { useQuery } from "@tanstack/react-query";
import { CalendarX, Pencil, RefreshCw, ScanLine } from "lucide-react";
import { Link } from "react-router";
import { listStaffEvents } from "../../api/checkin";
import { PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button, buttonClass } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { SkeletonStaffEvents } from "../../components/ui/Skeleton";
import { formatDateTime, hasEnded } from "../../lib/format";

export function StaffEvents() {
  const events = useQuery({ queryKey: ["staff", "events"], queryFn: listStaffEvents });
  // Still-running events first; finished ones sink to the bottom.
  const sorted = [...(events.data ?? [])].sort((a, b) => Number(hasEnded(a)) - Number(hasEnded(b)));

  return (
    <>
      <PageHeader title="Your events" description="Choose the event whose door you are on." />
      {events.isPending ? (
        <SkeletonStaffEvents />
      ) : !events.data ? (
        <ErrorState error={events.error} onRetry={() => void events.refetch()} />
      ) : sorted.length === 0 ? (
        <EmptyState icon={CalendarX} title="No events assigned to you" description="Ask the organizer to add your email to their event."
          action={<Button variant="secondary" onClick={() => void events.refetch()}><RefreshCw aria-hidden className="size-4" /> Refresh</Button>} />
      ) : (
        <ul className="space-y-4">
          {sorted.map((event) => (
            <li key={event.id}>
              <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h2 className="font-semibold">{event.title}</h2>
                  <p className="text-sm text-muted">{formatDateTime(event.starts_at)}</p>
                  <p className="text-sm break-words text-muted">{event.venue}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    {event.checked_in} of {event.tickets_sold} checked in
                    {hasEnded(event) && <Badge icon={CalendarX}>Ended</Badge>}
                    {event.status === "DRAFT" && <Badge tone="warning" icon={Pencil}>Draft</Badge>}
                  </p>
                </div>
                <Link to={`/staff/events/${event.id}`} className={buttonClass("secondary", "shrink-0")}>
                  <ScanLine aria-hidden className="size-4" /> Open check-in
                </Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
