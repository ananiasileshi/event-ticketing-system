import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, Ref } from "react";

export type Variant = "primary" | "secondary" | "danger" | "ghost";

const variants: Record<Variant, string> = {
  primary: "border-navy bg-navy text-white hover:bg-navy-dark",
  secondary: "border-line bg-surface text-ink hover:border-navy",
  danger: "border-danger bg-surface text-danger hover:bg-danger hover:text-white",
  ghost: "border-transparent text-navy hover:underline",
};

/** Also used to style links that look like buttons. */
export function buttonClass(variant: Variant = "primary", extra = ""): string {
  return `inline-flex min-h-11 items-center justify-center gap-2 rounded-control border px-4 text-sm font-medium disabled:pointer-events-none disabled:opacity-60 ${variants[variant]} ${extra}`;
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({ variant, loading, className, children, disabled, type = "button", ...props }: Props) {
  return (
    <button type={type} className={buttonClass(variant, className)} disabled={disabled || loading} {...props}>
      {loading && <LoaderCircle aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />}
      {children}
    </button>
  );
}
