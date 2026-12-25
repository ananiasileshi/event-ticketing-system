import type { LucideIcon } from "lucide-react";
import type { HTMLAttributes } from "react";

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-panel border border-line bg-surface p-4 sm:p-6 ${className}`} {...props} />;
}

/** A single labelled figure, e.g. "Revenue". */
export function Figure({ label, value, icon: Icon }: { label: string; value: string | number; icon?: LucideIcon }) {
  return (
    <div className="rounded-panel border border-line bg-surface p-4">
      <dt className="flex items-center gap-2 text-sm text-muted">
        {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
        {label}
      </dt>
      <dd className="mt-1 text-xl font-semibold break-words sm:text-2xl">{value}</dd>
    </div>
  );
}
