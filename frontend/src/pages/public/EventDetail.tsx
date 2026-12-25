import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleAlert, LogIn, Minus, Plus, RefreshCw, Ticket, WifiOff } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { ApiError, errorMessage, NetworkError } from "../../api/client";
import { getEvent } from "../../api/events";
import { newIdempotencyKey, purchaseTickets } from "../../api/tickets";
import { useAuth } from "../../auth/AuthProvider";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button, buttonClass } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ErrorState } from "../../components/ui/ErrorState";
import { SkeletonCheckout, SkeletonEventDetail } from "../../components/ui/Skeleton";
import { formatDateTime, formatMoney } from "../../lib/format";
import type { PublicEvent, PurchaseInput } from "../../types";
import { Availability } from "./EventList";

export function EventDetail() {
  const id = Number(useParams().id);
  const event = useQuery({ queryKey: ["event", id], queryFn: () => getEvent(id) });
  const back = { to: "/", label: "All events" };

  if (event.isPending) return <SkeletonEventDetail />;
  if (event.isError) {
    return <ErrorState error={event.error} onRetry={() => void event.refetch()}
      action={<Link to="/" className={buttonClass("secondary")}>All events</Link>} />;
  }

  const data = event.data;
  return (
    <>
      <PageHeader title={data.title} back={back} />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Card className="min-w-0">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Detail label="Starts" value={formatDateTime(data.starts_at)} />
            <Detail label="Ends" value={formatDateTime(data.ends_at)} />
            <Detail label="Venue" value={data.venue} />
            <Detail label="Price per ticket" value={formatMoney(data.price)} />
          </dl>
          <div className="mt-4"><Availability remaining={data.remaining} /></div>
          {data.description && (
            <p className="mt-6 border-t border-line pt-6 break-words whitespace-pre-line">{data.description}</p>
          )}
        </Card>
        <Checkout key={data.id} event={data} />
      </div>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-medium break-words">{value}</dd>
    </div>
  );
}

function Checkout({ event }: { event: PublicEvent }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [wanted, setWanted] = useState(1);
  const [outcome, setOutcome] = useState<PurchaseInput["payment_outcome"]>("success");
  // Set only when a request got no response: that exact request may be resent.
  const [unanswered, setUnanswered] = useState<PurchaseInput | null>(null);

  const max = Math.max(1, Math.min(10, event.remaining));
  // A pending resend shows exactly what will be sent again.
  const quantity = unanswered?.quantity ?? Math.min(wanted, max);

  const buy = useMutation({
    mutationFn: (input: PurchaseInput) => purchaseTickets(event.id, input),
    onSuccess: (order) => {
      setUnanswered(null);
      void queryClient.invalidateQueries({ queryKey: ["tickets"] });
      toast.success(`Payment succeeded. ${order.quantity} ${order.quantity === 1 ? "ticket" : "tickets"} issued.`);
      navigate("/tickets");
    },
    onError: (error, input) => {
      setUnanswered(error instanceof NetworkError ? input : null);
      toast.error(errorMessage(error));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["event", event.id] });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });

  // Every new attempt gets a new key, including a retry after a failed payment.
  const attempt = () =>
    buy.mutate({ quantity, payment_outcome: outcome, idempotency_key: newIdempotencyKey() });

  // Changing the order makes it a new attempt, so the old key is dropped.
  const change = (apply: () => void) => {
    apply();
    setUnanswered(null);
    buy.reset();
  };

  if (isLoading) return <SkeletonCheckout />;

  let body;
  if (!user) {
    body = (
      <>
        <p className="text-sm text-muted">Log in with an attendee account to buy tickets.</p>
        <Link to="/login" state={{ from: location.pathname }} className={buttonClass("primary", "mt-4 w-full")}>
          <LogIn aria-hidden className="size-4" /> Log in to buy
        </Link>
      </>
    );
  } else if (user.role !== "ATTENDEE") {
    body = <p className="text-sm text-muted">Only attendee accounts can buy tickets.</p>;
  } else if (event.remaining === 0 && !unanswered) {
    body = <p className="text-sm">This event is sold out.</p>;
  } else {
    body = (
      <form
        onSubmit={(submit) => {
          submit.preventDefault();
          if (buy.isPending) return;
          if (unanswered) buy.mutate(unanswered);
          else attempt();
        }}
        className="space-y-6"
      >
        <div role="group" aria-labelledby="quantity-label">
          <p id="quantity-label" className="mb-1 text-sm font-medium">Quantity (1 to {max})</p>
          <div className="flex items-center gap-2">
            <Button variant="secondary" aria-label="One ticket fewer" className="size-11 !px-0"
              disabled={quantity <= 1 || buy.isPending} onClick={() => change(() => setWanted(quantity - 1))}>
              <Minus aria-hidden className="size-4" />
            </Button>
            <output aria-live="polite" className="w-12 text-center text-xl font-semibold">{quantity}</output>
            <Button variant="secondary" aria-label="One ticket more" className="size-11 !px-0"
              disabled={quantity >= max || buy.isPending} onClick={() => change(() => setWanted(quantity + 1))}>
              <Plus aria-hidden className="size-4" />
            </Button>
          </div>
        </div>

        <fieldset disabled={buy.isPending}>
          <legend className="mb-1 text-sm font-medium">Simulated payment result</legend>
          <div className="grid grid-cols-2 gap-2">
            {([["success", "Succeed"], ["failure", "Fail"]] as const).map(([value, label]) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-line px-3 has-checked:border-navy has-checked:font-semibold">
                <input type="radio" name="outcome" value={value} checked={outcome === value}
                  onChange={() => change(() => setOutcome(value))} className="size-4 accent-navy" />
                {label}
              </label>
            ))}
          </div>
          <p className="mt-1 text-sm text-muted">This is a demo. No money is taken.</p>
        </fieldset>

        <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-4">
          <span className="text-muted">Total</span>
          <span className="text-2xl font-semibold">{formatMoney(Number(event.price) * quantity)}</span>
        </div>

        {buy.error && !unanswered && (
          <p role="alert" className="flex gap-2 rounded-control border border-danger p-3 text-sm text-danger">
            <CircleAlert aria-hidden className="size-5 shrink-0" />
            {buy.error instanceof ApiError && buy.error.code === "PAYMENT_FAILED"
              ? "Payment failed. No tickets were issued and nothing was charged. You can try again."
              : buy.error.message}
          </p>
        )}
        {unanswered && (
          <p role="alert" className="flex gap-2 rounded-control border border-warning p-3 text-sm text-warning">
            <WifiOff aria-hidden className="size-5 shrink-0" />
            We got no response, so we do not know whether the order went through. Resending is safe: it cannot buy twice.
          </p>
        )}

        <Button type="submit" loading={buy.isPending} className="w-full">
          {unanswered ? <RefreshCw aria-hidden className="size-4" /> : <Ticket aria-hidden className="size-4" />}
          {unanswered ? "Resend order" : `Buy ${quantity === 1 ? "ticket" : "tickets"}`}
        </Button>
      </form>
    );
  }

  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold">Checkout</h2>
      {body}
    </Card>
  );
}
