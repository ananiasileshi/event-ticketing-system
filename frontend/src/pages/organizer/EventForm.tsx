import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { applyFieldErrors, errorMessage } from "../../api/client";
import { createEvent, getMyEvent, updateEvent } from "../../api/events";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button, buttonClass } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ErrorState } from "../../components/ui/ErrorState";
import { Input, Textarea } from "../../components/ui/Input";
import { SkeletonForm } from "../../components/ui/Skeleton";
import { fromLocalInput, toLocalInput } from "../../lib/format";
import type { EventInput, OrganizerEvent } from "../../types";

interface Values {
  title: string;
  description: string;
  venue: string;
  starts_at: string;
  ends_at: string;
  price: string;
  capacity: string;
}

const fieldNames = ["title", "description", "venue", "starts_at", "ends_at", "price", "capacity"] as const;

function toInput(values: Values): EventInput {
  return {
    ...values,
    starts_at: fromLocalInput(values.starts_at),
    ends_at: fromLocalInput(values.ends_at),
    capacity: Number(values.capacity),
  };
}

export function EventForm() {
  const { id } = useParams();
  const eventId = id ? Number(id) : null;
  const event = useQuery({
    queryKey: ["organizer", "event", eventId],
    queryFn: () => getMyEvent(eventId!),
    enabled: eventId !== null,
  });

  if (eventId === null) return <Fields />;
  if (event.isPending) return <SkeletonForm />;
  if (!event.data) {
    return <ErrorState error={event.error} onRetry={() => void event.refetch()}
      action={<Link to="/organizer" className={buttonClass("secondary")}>Dashboard</Link>} />;
  }
  return <Fields key={event.data.id} event={event.data} />;
}

function Fields({ event }: { event?: OrganizerEvent }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState("");
  const { register, handleSubmit, setError, getValues, formState: { errors, dirtyFields } } = useForm<Values>({
    defaultValues: event
      ? {
          title: event.title,
          description: event.description,
          venue: event.venue,
          starts_at: toLocalInput(event.starts_at),
          ends_at: toLocalInput(event.ends_at),
          price: event.price,
          capacity: String(event.capacity),
        }
      : { description: "" },
  });

  const save = useMutation({
    mutationFn: (values: Values) => {
      const input = toInput(values);
      if (!event) return createEvent(input);
      // Send only what was edited, so untouched fields are never overwritten.
      const changed = Object.fromEntries(
        fieldNames.filter((name) => dirtyFields[name]).map((name) => [name, input[name]]),
      ) as Partial<EventInput>;
      return updateEvent(event.id, changed);
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ["organizer"] });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
      void queryClient.invalidateQueries({ queryKey: ["event", saved.id] });
      toast.success(event ? "Changes saved." : "Draft created. Assign door staff, then publish.");
      navigate(`/organizer/events/${saved.id}`);
    },
    onError: (error) => {
      if (!applyFieldErrors<Values>(error, setError, [...fieldNames])) setFailure(errorMessage(error));
      toast.error("The event was not saved.");
    },
  });

  const submit = handleSubmit((values) => {
    setFailure("");
    save.mutate(values);
  });
  const required = (what: string) => ({ validate: (value: string) => value.trim() !== "" || `Enter ${what}.` });
  const back = event
    ? { to: `/organizer/events/${event.id}`, label: "Event overview" }
    : { to: "/organizer", label: "Dashboard" };

  return (
    <div className="max-w-2xl">
      <PageHeader
        title={event ? "Edit event" : "New event"}
        back={back}
        description={
          event?.status === "PUBLISHED"
            ? "This event is published: changes are visible immediately. A new price applies to future orders only."
            : "The event is saved as a draft until you publish it."
        }
      />
      <Card>
        <form onSubmit={submit} noValidate className="space-y-4">
          {failure && <p role="alert" className="rounded-control border border-danger p-3 text-sm text-danger">{failure}</p>}
          <Input label="Title" maxLength={160} error={errors.title?.message} {...register("title", required("a title"))} />
          <Textarea label="Description (optional)" maxLength={5000} error={errors.description?.message} {...register("description")} />
          <Input label="Venue" maxLength={200} error={errors.venue?.message} {...register("venue", required("a venue"))} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Starts" type="datetime-local" error={errors.starts_at?.message} hint="Your local time."
              {...register("starts_at", { required: "Choose when it starts." })} />
            <Input label="Ends" type="datetime-local" error={errors.ends_at?.message}
              {...register("ends_at", {
                required: "Choose when it ends.",
                validate: (end) => end > getValues("starts_at") || "The end must be after the start.",
              })} />
            <Input label="Price per ticket (ETB)" type="number" inputMode="decimal" min="0" step="0.01" error={errors.price?.message}
              {...register("price", {
                required: "Enter a price. Use 0 for free.",
                validate: (price) => Number(price) >= 0 || "The price cannot be negative.",
              })} />
            <Input label="Capacity" type="number" inputMode="numeric" min={Math.max(1, event?.tickets_sold ?? 1)} step="1"
              error={errors.capacity?.message}
              hint={event?.tickets_sold ? `${event.tickets_sold} already sold.` : undefined}
              {...register("capacity", {
                required: "Enter the number of tickets.",
                validate: (value) => {
                  const count = Number(value);
                  if (!Number.isInteger(count) || count < 1) return "Use a whole number of at least 1.";
                  return count >= (event?.tickets_sold ?? 0) || `At least ${event?.tickets_sold} tickets are already sold.`;
                },
              })} />
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button type="submit" loading={save.isPending}>{event ? "Save changes" : "Create draft"}</Button>
            <Link to={back.to} className={buttonClass("secondary")}>Cancel</Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
