import type { User } from "../types";
import { api, ApiError } from "./client";

export async function getMe(): Promise<User | null> {
  try {
    return await api<User>("/auth/me/");
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) return null; // Logged out.
    throw error;
  }
}

export const login = (body: { email: string; password: string }) =>
  api<User>("/auth/login/", { method: "POST", body });

export const register = (body: { email: string; full_name: string; password: string }) =>
  api<User>("/auth/register/", { method: "POST", body });

export const logout = () => api<void>("/auth/logout/", { method: "POST" });
