import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Armchair, Banknote, Send, Ticket, Trash2, UserCheck, UserMinus, UserPlus, UserRound, Users } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { applyFieldErrors, errorMessage } from "../../api/client";
import { assignStaff, getMyEvent, getStats, listStaff, removeStaff } from "../../api/events";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button, buttonClass } from "../../components/ui/Button";
import { Card, Figure } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { Input } from "../../components/ui/Input";
import { SkeletonStaffList, SkeletonStats, SkeletonStatsPage } from "../../components/ui/Skeleton";
import { formatDateTime, formatMoney, hasEnded } from "../../lib/format";
import type { StaffMember } from "../../types";
import { EventStatusBadge, useEventActions } from "./Dashboard";

export function EventStats() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const event = useQuery({ queryKey: ["organizer", "event", id], queryFn: () => getMyEvent(id) });
  const staff = useQuery({ queryKey: ["organizer", "staff", id], queryFn: () => listStaff(id) });
  const noStaff = staff.isSuccess && staff.data.length === 0;
  const { dialog, askPublish, askDelete } = useEventActions(
    () => navigate("/organizer"),
    {
      publishWarning: noStaff
        ? "No door staff is assigned to this event yet. You can still publish, but nobody will be able to check guests in until you add door staff below."
        : undefined,
    },
  );

  if (event.isPending) return <SkeletonStatsPage />;
  if (!event.data) {
    return <ErrorState error={event.error} onRetry={() => void event.refetch()}
      action={<Link to="/organizer" className={buttonClass("secondary")}>Dashboard</Link>} />;
  }

  const data = event.data;
  const draft = data.status === "DRAFT";
  return (
    <>
      <PageHeader
        title={data.title}
        back={{ to: "/organizer", label: "Dashboard" }}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <EventStatusBadge event={data} />
            <span>{formatDateTime(data.starts_at)}</span>
            <span className="break-words">{data.venue}</span>
          </span>
        }
        actions={
          <>
            {draft && !hasEnded(data) && <Button onClick={() => askPublish(data)}><Send aria-hidden className="size-4" /> Publish</Button>}
            <Link to={`/organizer/events/${id}/edit`} className={buttonClass("secondary")}>Edit</Link>
            {draft && (
              <span className="ml-auto flex items-center border-l border-line pl-2">
                <Button variant="danger" onClick={() => askDelete(data)}><Trash2 aria-hidden className="size-4" /> Delete draft</Button>
              </span>
            )}
          </>
        }
      />
      <Figures id={id} />
      <Staff id={id} />
      {dialog}
    </>
  );
}

function Figures({ id }: { id: number }) {
  const stats = useQuery({
    queryKey: ["organizer", "stats", id],
    queryFn: () => getStats(id),
    refetchInterval: 10_000, // Live enough to watch check-ins on the day.
  });

  if (stats.isPending) return <SkeletonStats />;
  if (!stats.data) return <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />;

  const { capacity, sold, remaining, checked_in, revenue } = stats.data;
  return (
    <section aria-label="Sales and attendance">
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Figure label="Capacity" value={capacity} icon={Users} />
        <Figure label="Sold" value={sold} icon={Ticket} />
        <Figure label="Remaining" value={remaining} icon={Armchair} />
        <Figure label="Checked in" value={checked_in} icon={UserCheck} />
        <Figure label="Revenue" value={formatMoney(revenue)} icon={Banknote} />
      </dl>
      <Card className="mt-4 space-y-4">
        <Progress label="Sold of capacity" value={sold} max={capacity} />
        <Progress label="Checked in of sold" value={checked_in} max={sold} />
      </Card>
    </section>
  );
}

function Progress({ label, value, max }: { label: string; value: number; max: number }) {
  const percent = max ? Math.round((value / max) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between gap-4 text-sm">
        <span>{label}</span>
        <span className="font-semibold">{value} / {max} ({percent}%)</span>
      </div>
      <progress aria-label={label} value={value} max={max || 1}
        className="mt-1 block h-2 w-full appearance-none overflow-hidden rounded-control [&::-moz-progress-bar]:bg-navy [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-navy" />
    </div>
  );
}

function Staff({ id }: { id: number }) {
  const queryClient = useQueryClient();
  const key = ["organizer", "staff", id];
  const staff = useQuery({ queryKey: key, queryFn: () => listStaff(id) });
  const [leaving, setLeaving] = useState<StaffMember | null>(null);
  const { register, handleSubmit, setError, reset, formState: { errors } } = useForm<{ email: string }>();

  const refresh = () => queryClient.invalidateQueries({ queryKey: key });

  const assign = useMutation({
    mutationFn: (email: string) => assignStaff(id, email),
    onSuccess: async (member) => {
      reset({ email: "" });
      toast.success(`${member.full_name} can now check in tickets.`);
      await refresh();
    },
    onError: (error) => {
      if (!applyFieldErrors(error, setError, ["email"])) setError("email", { message: errorMessage(error) });
      toast.error("Staff member was not assigned.");
    },
  });

  const remove = useMutation({
    mutationFn: (member: StaffMember) => removeStaff(id, member.id),
    onSuccess: async (_, member) => {
      toast.success(`${member.full_name} was removed.`);
      await refresh();
      setLeaving(null);
    },
    onError: (error) => {
      toast.error(errorMessage(error));
      setLeaving(null);
    },
  });

  return (
    <section className="mt-8" aria-labelledby="staff-heading">
      <h2 id="staff-heading" className="text-lg font-semibold">Door staff</h2>
      <p className="mb-4 text-sm text-muted">Only the people listed here can check in tickets for this event.</p>

      {staff.isPending ? (
        <SkeletonStaffList />
      ) : !staff.data ? (
        <ErrorState error={staff.error} onRetry={() => void staff.refetch()} />
      ) : staff.data.length === 0 ? (
        <EmptyState icon={UserRound} title="No door staff assigned" description="Nobody can check guests in until you add someone below." />
      ) : (
        <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
          {staff.data.map((member) => (
            <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div className="min-w-0">
                <p className="font-medium break-words">{member.full_name}</p>
                <p className="text-sm break-all text-muted">{member.email}</p>
              </div>
              <Button variant="danger" onClick={() => setLeaving(member)} aria-label={`Remove ${member.full_name}`}>
                <UserMinus aria-hidden className="size-4" /> Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Card className="mt-4">
        <form onSubmit={handleSubmit(({ email }) => assign.mutate(email))} noValidate
          className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <Input label="Staff member's email" type="email" autoComplete="off" error={errors.email?.message}
              hint="They need an existing door staff account."
              {...register("email", { required: "Enter an email address." })} />
          </div>
          <Button type="submit" variant="secondary" loading={assign.isPending} className="sm:mt-6">
            <UserPlus aria-hidden className="size-4" /> Assign
          </Button>
        </form>
      </Card>

      <Dialog open={leaving !== null} title="Remove door staff?" confirmLabel="Remove" danger busy={remove.isPending}
        onClose={() => setLeaving(null)} onConfirm={() => leaving && remove.mutate(leaving)}>
        {leaving?.full_name} will no longer be able to check in tickets for this event.
      </Dialog>
    </section>
  );
}
