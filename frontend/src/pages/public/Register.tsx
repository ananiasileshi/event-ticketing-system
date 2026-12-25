import { UserPlus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { applyFieldErrors, errorMessage } from "../../api/client";
import { roleHome, useAuth } from "../../auth/AuthProvider";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Input, PasswordInput } from "../../components/ui/Input";
import { SkeletonAuthForm } from "../../components/ui/Skeleton";

interface Values {
  full_name: string;
  email: string;
  password: string;
}

export function Register() {
  const { user, isLoading, register: createAccount } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [failure, setFailure] = useState("");
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Values>();

  if (user) return <Navigate to={from ?? roleHome[user.role]} replace />;

  const submit = handleSubmit(async (values) => {
    setFailure("");
    try {
      await createAccount(values);
      toast.success("Your account is ready.");
      navigate(from ?? "/", { replace: true });
    } catch (error) {
      if (!applyFieldErrors(error, setError, ["full_name", "email", "password"])) setFailure(errorMessage(error));
      toast.error("The account was not created.");
    }
  });

  return (
    <div className="mx-auto w-full max-w-md">
      <PageHeader title="Create an attendee account" description="Organizer and door staff accounts are set up by an administrator." />
      {isLoading ? (
        <SkeletonAuthForm fields={3} />
      ) : (
        <>
          <Card>
            <form onSubmit={submit} noValidate className="space-y-4">
              {failure && <p role="alert" className="rounded-control border border-danger p-3 text-sm text-danger">{failure}</p>}
              <Input label="Full name" autoComplete="name" maxLength={120} error={errors.full_name?.message}
                {...register("full_name", { validate: (v) => v.trim() !== "" || "Enter your name." })} />
              <Input label="Email" type="email" autoComplete="email" error={errors.email?.message}
                {...register("email", { required: "Enter your email." })} />
              <PasswordInput label="Password" autoComplete="new-password" error={errors.password?.message}
                hint="At least 8 characters. Avoid common passwords."
                {...register("password", { required: "Choose a password.", minLength: { value: 8, message: "Use at least 8 characters." } })} />
              <Button type="submit" loading={isSubmitting} className="w-full">
                <UserPlus aria-hidden className="size-4" /> Create account
              </Button>
            </form>
          </Card>
          <p className="mt-4 text-sm text-muted">
            Already registered?{" "}
            <Link to="/login" state={{ from }} className="inline-flex min-h-11 min-w-11 items-center justify-center font-medium text-navy underline">Log in</Link>
          </p>
        </>
      )}
    </div>
  );
}
