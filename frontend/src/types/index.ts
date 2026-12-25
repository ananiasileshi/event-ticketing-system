export type Role = "ORGANIZER" | "ATTENDEE" | "STAFF";
export type EventStatus = "DRAFT" | "PUBLISHED";

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: Role;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface PublicEvent {
  id: number;
  title: string;
  description: string;
  venue: string;
  starts_at: string;
  ends_at: string;
  price: string;
  currency: string;
  remaining: number;
}

export interface OrganizerEvent {
  id: number;
  title: string;
  description: string;
  venue: string;
  starts_at: string;
  ends_at: string;
  price: string;
  capacity: number;
  tickets_sold: number;
  status: EventStatus;
  remaining: number;
  checked_in: number;
  revenue: string;
}

export interface EventInput {
  title: string;
  description: string;
  venue: string;
  starts_at: string;
  ends_at: string;
  price: string;
  capacity: number;
}

export interface EventStats {
  capacity: number;
  sold: number;
  remaining: number;
  checked_in: number;
  revenue: string;
}

export interface StaffMember {
  id: number;
  email: string;
  full_name: string;
}

export interface Ticket {
  id: number;
  code: string;
  display_code: string;
  checked_in_at: string | null;
  holder_name: string;
  purchased_at: string;
  order_id: number;
  event: { id: number; title: string; venue: string; starts_at: string; ends_at: string };
}

export interface PurchaseInput {
  quantity: number;
  idempotency_key: string;
  payment_outcome: "success" | "failure";
}

export interface Order {
  id: number;
  event: number;
  quantity: number;
  total_amount: string;
  status: "PAID" | "FAILED";
  created_at: string;
  ticket_ids: number[];
}

export interface StaffEvent {
  id: number;
  title: string;
  venue: string;
  starts_at: string;
  ends_at: string;
  status: EventStatus;
  tickets_sold: number;
  checked_in: number;
}

export type RefusalReason = "NOT_FOUND" | "WRONG_EVENT" | "EVENT_ENDED" | "ALREADY_USED";

export interface CheckInResult {
  result: "ADMITTED" | "REFUSED";
  reason: RefusalReason | null;
  message: string;
  checked_in_at: string | null;
  holder_name?: string;
  code?: string;
}
