import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import * as authApi from "../api/auth";
import type { Role, User } from "../types";

interface AuthValue {
  user: User | null;
  isLoading: boolean;
  error: Error | null;
  retry: () => void;
  login: (body: { email: string; password: string }) => Promise<User>;
  register: (body: { email: string; full_name: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);
export const ME_KEY = ["me"];

export const roleHome: Record<Role, string> = { ATTENDEE: "/", ORGANIZER: "/organizer", STAFF: "/staff" };

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ME_KEY, queryFn: authApi.getMe, staleTime: 60_000 });

  // Drop everything cached for the previous user before showing the next one.
  const signedIn = (user: User) => {
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ME_KEY[0] });
    queryClient.setQueryData(ME_KEY, user);
    return user;
  };

  const value: AuthValue = {
    user: me.data ?? null,
    isLoading: me.isPending,
    error: me.data === undefined ? me.error : null,
    retry: () => void me.refetch(),
    login: async (body) => signedIn(await authApi.login(body)),
    register: async (body) => signedIn(await authApi.register(body)),
    logout: async () => {
      try {
        await authApi.logout();
      } catch (error) {
        // An expired session cannot be logged out again, and that is fine.
        if ((await authApi.getMe()) !== null) throw error;
      }
      queryClient.setQueryData(ME_KEY, null);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ME_KEY[0] });
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
