import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { ApiError, errorMessage } from "../../api/client";
import { Button } from "./Button";

export function ErrorState({ error, onRetry, action }: { error: unknown; onRetry?: () => void; action?: ReactNode }) {
  const missing = error instanceof ApiError && error.status === 404;
  return (
    <div role="alert" className="rounded-panel border border-danger bg-surface p-6">
      <h2 className="flex items-center gap-2 font-semibold text-danger">
        <TriangleAlert aria-hidden className="size-5" />
        {missing ? "Not found" : "This did not load"}
      </h2>
      <p className="mt-1 text-sm">
        {missing ? "It does not exist, is no longer available, or is not yours to view." : errorMessage(error)}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
        {action}
      </div>
    </div>
  );
}
