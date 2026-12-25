import { useQuery } from "@tanstack/react-query";
import { Ban, CalendarX, ChevronRight, Ticket as TicketIcon } from "lucide-react";
import { Link } from "react-router";
import { listTickets } from "../../api/tickets";
import { PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { buttonClass } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { SkeletonTicketList } from "../../components/ui/Skeleton";
import { formatDateTime, hasEnded } from "../../lib/format";
import type { Ticket } from "../../types";

export function TicketStatus({ ticket }: { ticket: Ticket }) {
  if (ticket.checked_in_at) {
    return <Badge icon={Ban}>Already used</Badge>;
  }
  if (hasEnded(ticket.event)) return <Badge tone="warning" icon={CalendarX}>Unused · event ended</Badge>;
  return <Badge tone="success" icon={TicketIcon}>Unused</Badge>;
}

export function MyTickets() {
  const tickets = useQuery({ queryKey: ["tickets"], queryFn: listTickets });
  // Unused tickets first; used ones keep their relative order at the end.
  const sorted = tickets.data
    ? [...tickets.data].sort((a, b) => Number(Boolean(a.checked_in_at)) - Number(Boolean(b.checked_in_at)))
    : [];

  return (
    <>
      <PageHeader title="My tickets" description="Open a ticket to show its QR code at the door." />
      {tickets.isPending ? (
        <SkeletonTicketList />
      ) : tickets.isError ? (
        <ErrorState error={tickets.error} onRetry={() => void tickets.refetch()} />
      ) : sorted.length === 0 ? (
        <EmptyState icon={TicketIcon} title="You have no tickets yet" description="Tickets you buy will appear here."
          action={<Link to="/" className={buttonClass()}>Browse events</Link>} />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface">
          {sorted.map((ticket) => {
            const checkedInAt = ticket.checked_in_at;
            return (
              <li key={ticket.id}>
                <Link
                  to={`/tickets/${ticket.id}`}
                  className={`flex items-center gap-4 p-4 focus-visible:-outline-offset-4 sm:px-6 ${checkedInAt ? "bg-page text-muted hover:bg-page" : "hover:bg-page"}`}
                >
                  <div className="min-w-0 flex-1">
                    <h2 className={`font-semibold ${checkedInAt ? "text-muted" : "text-navy"}`}>{ticket.event.title}</h2>
                    <p className="text-sm text-muted">{formatDateTime(ticket.event.starts_at)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className={`font-mono text-sm font-medium ${checkedInAt ? "line-through decoration-1" : ""}`}>{ticket.display_code}</span>
                      <TicketStatus ticket={ticket} />
                    </div>
                    {checkedInAt && (
                      <p className="mt-2 flex items-start gap-1.5 text-sm font-medium text-muted">
                        <Ban aria-hidden className="mt-0.5 size-4 shrink-0" />
                        <span>Already used · Checked in {formatDateTime(checkedInAt)}</span>
                      </p>
                    )}
                  </div>
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
