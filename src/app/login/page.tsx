"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { loginSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GoogleOAuthButton } from "@/components/auth/google-oauth-button";
import { toast } from "sonner";

type LoginValues = z.infer<typeof loginSchema>;

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextRaw = searchParams.get("next") ?? "/dashboard";
  const nextPath =
    nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/dashboard";
  const callbackError = searchParams.get("error");

  const initialError =
    callbackError === "auth_callback_failed"
      ? "The sign-in or verification link has expired. Please try again."
      : callbackError === "account_suspended"
        ? "This account has been suspended by moderation."
        : null;

  const [serverError, setServerError] = useState<string | null>(initialError);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginValues) {
    setServerError(null);
    setUnconfirmedEmail(null);

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...values, next: nextPath }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const msg = data?.error ?? "Unable to sign in";
      setServerError(msg);
      if (typeof msg === "string" && msg.toLowerCase().includes("confirm")) {
        setUnconfirmedEmail(values.email);
      }
      return;
    }

    const target = data?.redirectTo ?? nextPath;
    toast.success(
      target === "/onboarding"
        ? "Welcome — finish setting up your profile"
        : "Welcome back"
    );
    router.push(target);
    router.refresh();
  }

  async function handleResend() {
    if (!unconfirmedEmail) return;
    setResending(true);
    try {
      const res = await fetch("/api/auth/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: unconfirmedEmail }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Could not resend confirmation");
      toast.success("Confirmation email resent");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to resend");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-lg border border-[#E4DDD1] bg-white p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
            Welcome Back
          </p>
          <h1 className="font-editorial text-3xl text-[#141210]">Log in to HANDMEOVER</h1>
          <p className="text-sm text-[#4E4942]">
            Access your dashboard, closet, active exchange proposals, and messages.
          </p>
        </div>

        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-[#EDC2C2] bg-[#FBEAEA] px-3.5 py-2.5 text-sm text-[#9E1C1C] space-y-2"
          >
            <p>{serverError}</p>
            {unconfirmedEmail && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResend}
                disabled={resending}
              >
                {resending ? "Sending..." : "Resend verification email"}
              </Button>
            )}
          </div>
        )}

        <GoogleOAuthButton
          nextPath={nextPath}
          label="Continue with Google (Gmail)"
          onErrorMessage={setServerError}
        />

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-[#E4DDD1]" />
          <span className="mx-3 shrink-0 text-[11px] font-semibold uppercase tracking-widest text-[#787168]">
            or with email
          </span>
          <div className="flex-grow border-t border-[#E4DDD1]" />
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-sm font-medium text-[#141210]">
              Email address
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@gmail.com"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-[#9E1C1C]">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="text-sm font-medium text-[#141210]">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs text-[#4E4942] underline underline-offset-4 hover:text-[#D9381E]"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Your password"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-[#9E1C1C]">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Log in"}
          </Button>
        </form>

        <p className="text-center text-sm text-[#4E4942]">
          New to HANDMEOVER?{" "}
          <Link
            href="/signup"
            className="font-medium text-[#141210] underline underline-offset-4 hover:text-[#D9381E]"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <LoginForm />
    </Suspense>
  );
}
