import { LogIn } from "lucide-react";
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
  email: string;
  password: string;
}

export function Login() {
  const { user, isLoading, login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [failure, setFailure] = useState("");
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<Values>();

  if (user) return <Navigate to={from ?? roleHome[user.role]} replace />;

  const submit = handleSubmit(async (values) => {
    setFailure("");
    try {
      const signedIn = await login(values);
      toast.success(`Welcome, ${signedIn.full_name}.`);
      navigate(from ?? roleHome[signedIn.role], { replace: true });
    } catch (error) {
      if (!applyFieldErrors(error, setError, ["email", "password"])) setFailure(errorMessage(error));
      toast.error("You were not logged in.");
    }
  });

  return (
    <div className="mx-auto w-full max-w-md">
      <PageHeader title="Log in" />
      {isLoading ? (
        <SkeletonAuthForm />
      ) : (
        <>
          <Card>
            <form onSubmit={submit} noValidate className="space-y-4">
              {failure && <p role="alert" className="rounded-control border border-danger p-3 text-sm text-danger">{failure}</p>}
              <Input label="Email" type="email" autoComplete="username" error={errors.email?.message}
                {...register("email", { required: "Enter your email." })} />
              <PasswordInput label="Password" autoComplete="current-password" error={errors.password?.message}
                {...register("password", { required: "Enter your password." })} />
              <Button type="submit" loading={isSubmitting} className="w-full">
                <LogIn aria-hidden className="size-4" /> Log in
              </Button>
            </form>
          </Card>
          <p className="mt-4 text-sm text-muted">
            No account?{" "}
            <Link to="/register" state={{ from }} className="inline-flex min-h-11 items-center font-medium text-navy underline">
              Register as an attendee
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
