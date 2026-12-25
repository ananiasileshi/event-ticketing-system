import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const tones = {
  neutral: "border-line text-muted",
  info: "border-navy text-navy",
  success: "border-success text-success",
  warning: "border-warning text-warning",
  danger: "border-danger text-danger",
};

/** Always carries words, so meaning never depends on colour alone. */
export function Badge({ tone = "neutral", icon: Icon, children }: { tone?: keyof typeof tones; icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-control border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tones[tone]}`}>
      {Icon && <Icon aria-hidden className="size-3 shrink-0" />}
      {children}
    </span>
  );
}
