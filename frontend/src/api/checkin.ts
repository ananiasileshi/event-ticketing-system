import type { CheckInResult, StaffEvent } from "../types";
import { api } from "./client";

export const listStaffEvents = () => api<StaffEvent[]>("/staff/events/");

export const checkIn = (eventId: number, code: string) =>
  api<CheckInResult>(`/staff/events/${eventId}/check-in/`, { method: "POST", body: { code } });
