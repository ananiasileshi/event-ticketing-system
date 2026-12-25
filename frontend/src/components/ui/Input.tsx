import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type InputHTMLAttributes, type Ref, type TextareaHTMLAttributes } from "react";

interface FieldProps {
  label: string;
  error?: string;
  hint?: string;
}

const control =
  "block w-full min-w-0 rounded-control border bg-surface px-3 text-base text-ink placeholder:text-muted";

function describe(id: string, { error, hint }: FieldProps) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  };
}

function Messages({ id, error, hint }: FieldProps & { id: string }) {
  if (error) return <p id={`${id}-error`} className="mt-1 text-sm text-danger">{error}</p>;
  if (hint) return <p id={`${id}-hint`} className="mt-1 text-sm text-muted">{hint}</p>;
  return null;
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & FieldProps & { ref?: Ref<HTMLInputElement> };

export function Input({ label, error, hint, className = "", ...props }: InputProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      <input
        {...props}
        {...describe(id, { label, error, hint })}
        className={`${control} min-h-11 ${error ? "border-danger" : "border-line"} ${className}`}
      />
      <Messages id={id} label={label} error={error} hint={hint} />
    </div>
  );
}

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & FieldProps & { ref?: Ref<HTMLInputElement> };

export function PasswordInput({ label, error, hint, className = "", ...props }: PasswordInputProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      <div className="relative">
        <input
          {...props}
          type={visible ? "text" : "password"}
          {...describe(id, { label, error, hint })}
          className={`${control} min-h-11 pr-12 ${error ? "border-danger" : "border-line"} ${className}`}
        />
        <button
          type="button"
          onClick={() => setVisible((shown) => !shown)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-control text-muted hover:text-ink"
        >
          {visible ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
        </button>
      </div>
      <Messages id={id} label={label} error={error} hint={hint} />
    </div>
  );
}

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps & { ref?: Ref<HTMLTextAreaElement> };

export function Textarea({ label, error, hint, ...props }: TextareaProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      <textarea
        rows={5}
        {...props}
        {...describe(id, { label, error, hint })}
        className={`${control} py-2 ${error ? "border-danger" : "border-line"}`}
      />
      <Messages id={id} label={label} error={error} hint={hint} />
    </div>
  );
}
