import { Lock } from "lucide-react";
import { Link, Navigate, Outlet, useLocation } from "react-router";
import { buttonClass } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { SkeletonList } from "../components/ui/Skeleton";
import type { Role } from "../types";
import { roleHome, useAuth } from "./AuthProvider";

/** A convenience for the user only. The server enforces every permission. */
export function RequireRole({ role }: { role: Role }) {
  const { user, isLoading, error, retry } = useAuth();
  const location = useLocation();

  if (isLoading) return <SkeletonList />;
  if (error) return <ErrorState error={error} onRetry={retry} />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) {
    return (
      <EmptyState
        icon={Lock}
        title="You do not have access to this page"
        description="It belongs to a different type of account."
        action={<Link to={roleHome[user.role]} className={buttonClass()}>Go to my home page</Link>}
      />
    );
  }
  return <Outlet />;
}
