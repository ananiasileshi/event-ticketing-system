import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Armchair, Banknote, CalendarPlus, CalendarX, CircleCheck, Pencil, Plus, Send, Ticket, Trash2, TriangleAlert, UserCheck } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { errorMessage } from "../../api/client";
import { deleteEvent, listMyEvents, publishEvent } from "../../api/events";
import { PageHeader } from "../../components/layout/PageHeader";
import { Badge } from "../../components/ui/Badge";
import { Button, buttonClass } from "../../components/ui/Button";
import { Figure } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { SkeletonDashboard } from "../../components/ui/Skeleton";
import { Table } from "../../components/ui/Table";
import { formatDateTime, formatMoney, hasEnded } from "../../lib/format";
import type { OrganizerEvent } from "../../types";

export function EventStatusBadge({ event }: { event: OrganizerEvent }) {
  if (event.status === "DRAFT") return <Badge tone="warning" icon={Pencil}>Draft</Badge>;
  if (hasEnded(event)) return <Badge icon={CalendarX}>Ended</Badge>;
  return <Badge tone="success" icon={CircleCheck}>Published</Badge>;
}

interface EventActionOptions {
  /** Shown when confirming a publish, e.g. when no door staff is assigned yet. */
  publishWarning?: string;
}

/** Publish and delete both ask first: neither can be undone. */
export function useEventActions(onDeleted?: () => void, { publishWarning }: EventActionOptions = {}) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<{ kind: "publish" | "delete"; event: OrganizerEvent } | null>(null);

  const action = useMutation({
    mutationFn: async ({ kind, event }: NonNullable<typeof pending>) => {
      if (kind === "publish") await publishEvent(event.id);
      else await deleteEvent(event.id);
    },
    onSuccess: (_, { kind, event }) => {
      toast.success(kind === "publish" ? `"${event.title}" is now published.` : "Draft deleted.");
      setPending(null);
      if (kind === "delete") onDeleted?.();
      void queryClient.invalidateQueries({ queryKey: ["organizer"] });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (error) => {
      toast.error(errorMessage(error));
      setPending(null);
    },
  });

  const publishing = pending?.kind === "publish";
  const dialog = (
    <Dialog
      open={pending !== null}
      title={publishing ? "Publish this event?" : "Delete this draft?"}
      confirmLabel={publishing ? "Publish" : "Delete draft"}
      danger={!publishing}
      busy={action.isPending}
      onClose={() => setPending(null)}
      onConfirm={() => pending && action.mutate(pending)}
    >
      <strong className="break-words text-ink">{pending?.event.title}</strong>
      {publishing && publishWarning && (
        <p role="alert" className="mt-3 flex items-start gap-2 rounded-control border border-warning bg-page p-3 text-warning">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span>{publishWarning}</span>
        </p>
      )}
      <p className={publishing && publishWarning ? "mt-3" : "mt-1"}>
        {publishing
          ? "Anyone will be able to see it and buy tickets. A published event cannot return to draft or be deleted."
          : "The draft will be removed permanently."}
      </p>
    </Dialog>
  );

  return {
    dialog,
    askPublish: (event: OrganizerEvent) => setPending({ kind: "publish", event }),
    askDelete: (event: OrganizerEvent) => setPending({ kind: "delete", event }),
  };
}

export function Dashboard() {
  const events = useQuery({ queryKey: ["organizer", "events"], queryFn: listMyEvents });
  const { dialog, askPublish, askDelete } = useEventActions();
  const newLink = (
    <Link to="/organizer/events/new" className={buttonClass()}>
      <Plus aria-hidden className="size-4" /> New event
    </Link>
  );

  let body;
  if (events.isPending) body = <SkeletonDashboard />;
  else if (events.isError) body = <ErrorState error={events.error} onRetry={() => void events.refetch()} />;
  else if (events.data.length === 0) {
    body = <EmptyState icon={CalendarPlus} title="No events yet" description="Create your first event. It starts as a draft." action={newLink} />;
  } else {
    const sum = (pick: (event: OrganizerEvent) => number) => events.data.reduce((total, e) => total + pick(e), 0);
    body = (
      <>
        <dl className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Figure label="Tickets sold" value={sum((e) => e.tickets_sold)} icon={Ticket} />
          <Figure label="Remaining" value={sum((e) => (hasEnded(e) ? 0 : e.remaining))} icon={Armchair} />
          <Figure label="Checked in" value={sum((e) => e.checked_in)} icon={UserCheck} />
          <Figure label="Revenue" value={formatMoney(sum((e) => Number(e.revenue)))} icon={Banknote} />
        </dl>
        <Table
          caption="Your events"
          rows={events.data}
          rowKey={(event) => event.id}
          columns={[
            {
              header: "Event",
              cell: (event) => (
                <>
                  <Link to={`/organizer/events/${event.id}`} className="flex min-h-11 items-center font-semibold break-all text-navy hover:underline">{event.title}</Link>
                  <div className="text-sm text-muted">{formatDateTime(event.starts_at)}</div>
                </>
              ),
            },
            { header: "Status", cell: (event) => <EventStatusBadge event={event} /> },
            { header: "Sold", cell: (event) => `${event.tickets_sold} of ${event.capacity}` },
            { header: "Checked in", cell: (event) => event.checked_in },
            { header: "Revenue", cell: (event) => formatMoney(event.revenue) },
          ]}
          actions={(event) => (
            <>
              <Link to={`/organizer/events/${event.id}`} className={buttonClass("secondary")}>Manage</Link>
              <Link to={`/organizer/events/${event.id}/edit`} className={buttonClass("secondary")}>Edit</Link>
              {event.status === "DRAFT" && (
                <>
                  {!hasEnded(event) && <Button variant="secondary" onClick={() => askPublish(event)}><Send aria-hidden className="size-4" /> Publish</Button>}
                  <span className="ml-auto flex items-center border-l border-line pl-2">
                    <Button variant="danger" onClick={() => askDelete(event)}><Trash2 aria-hidden className="size-4" /> Delete</Button>
                  </span>
                </>
              )}
            </>
          )}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Dashboard" description="Your events and their sales."
        actions={events.data?.length ? newLink : undefined} />
      {body}
      {dialog}
    </>
  );
}
