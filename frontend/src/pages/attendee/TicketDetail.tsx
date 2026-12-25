import { useQuery } from "@tanstack/react-query";
import { Ban } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Link, useParams } from "react-router";
import { getTicket } from "../../api/tickets";
import { PageHeader } from "../../components/layout/PageHeader";
import { buttonClass } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ErrorState } from "../../components/ui/ErrorState";
import { SkeletonTicketDetail } from "../../components/ui/Skeleton";
import { formatDateTime } from "../../lib/format";
import { TicketStatus } from "./MyTickets";

export function TicketDetail() {
  const id = Number(useParams().id);
  const ticket = useQuery({
    queryKey: ["tickets", id],
    queryFn: () => getTicket(id),
    // While it is unused, check now and then so it flips to "Already used" at the door.
    refetchInterval: (query) => (query.state.data && !query.state.data.checked_in_at ? 5000 : false),
  });

  if (ticket.isPending) return <SkeletonTicketDetail />;
  // Keep showing a loaded ticket even if a later refresh fails: the door has weak signal.
  if (!ticket.data) {
    return <ErrorState error={ticket.error} onRetry={() => void ticket.refetch()}
      action={<Link to="/tickets" className={buttonClass("secondary")}>My tickets</Link>} />;
  }

  const { event, ...data } = ticket.data;
  const used = Boolean(data.checked_in_at);
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title={event.title} back={{ to: "/tickets", label: "My tickets" }} />
      <Card className={used ? "!bg-page text-muted" : ""}>
        {data.checked_in_at ? (
          <div role="status" className="flex items-start gap-3 rounded-control border border-line bg-surface p-3 text-left">
            <Ban aria-hidden className="mt-0.5 size-5 shrink-0 text-muted" />
            <div>
              <p className="font-semibold text-ink">Already used</p>
              <p className="text-sm text-muted">
                Checked in {formatDateTime(data.checked_in_at)}. This ticket cannot be used again.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex justify-center"><TicketStatus ticket={ticket.data} /></div>
        )}
        <div className="mx-auto mt-4 max-w-72 bg-white">
          <QRCodeSVG value={data.code} size={288} level="M" marginSize={4} fgColor="#000000"
            title={`QR code for ticket ${data.display_code}`}
            className={`h-auto w-full ${used ? "opacity-25 grayscale" : ""}`} />
        </div>
        <p className={`mt-2 font-mono text-xl font-semibold tracking-wide sm:text-2xl ${used ? "text-muted line-through decoration-1" : ""}`}>{data.display_code}</p>
        <dl className="mt-6 space-y-4 border-t border-line pt-4 text-left text-sm">
          {[
            ["Holder", data.holder_name],
            ["Starts", formatDateTime(event.starts_at)],
            ["Ends", formatDateTime(event.ends_at)],
            ["Venue", event.venue],
            ["Order", `#${data.order_id}, bought ${formatDateTime(data.purchased_at)}`],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted">{label}</dt>
              <dd className="font-medium break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
