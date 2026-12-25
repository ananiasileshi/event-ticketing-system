import type {
  EventInput,
  EventStats,
  OrganizerEvent,
  Paginated,
  PublicEvent,
  StaffMember,
} from "../types";
import { api } from "./client";

export const PAGE_SIZE = 9;

export function listEvents(search: string, page: number) {
  const query = new URLSearchParams({ page: String(page) });
  if (search) query.set("search", search);
  return api<Paginated<PublicEvent>>(`/events/?${query}`);
}

export const getEvent = (id: number) => api<PublicEvent>(`/events/${id}/`);

const base = "/organizer/events";

export const listMyEvents = () => api<OrganizerEvent[]>(`${base}/`);
export const getMyEvent = (id: number) => api<OrganizerEvent>(`${base}/${id}/`);
export const createEvent = (body: EventInput) => api<OrganizerEvent>(`${base}/`, { method: "POST", body });
export const updateEvent = (id: number, body: Partial<EventInput>) =>
  api<OrganizerEvent>(`${base}/${id}/`, { method: "PATCH", body });
export const deleteEvent = (id: number) => api<void>(`${base}/${id}/`, { method: "DELETE" });
export const publishEvent = (id: number) => api<OrganizerEvent>(`${base}/${id}/publish/`, { method: "POST" });
export const getStats = (id: number) => api<EventStats>(`${base}/${id}/stats/`);

export const listStaff = (id: number) => api<StaffMember[]>(`${base}/${id}/staff/`);
export const assignStaff = (id: number, email: string) =>
  api<StaffMember>(`${base}/${id}/staff/`, { method: "POST", body: { email } });
export const removeStaff = (id: number, userId: number) =>
  api<void>(`${base}/${id}/staff/${userId}/`, { method: "DELETE" });
