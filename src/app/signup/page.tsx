"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { signUpSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GoogleOAuthButton } from "@/components/auth/google-oauth-button";
import { toast } from "sonner";

type SignUpValues = z.infer<typeof signUpSchema>;

export default function SignUpPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
  });

  async function onSubmit(values: SignUpValues) {
    setServerError(null);

    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      setServerError(data?.error ?? "Unable to create account");
      return;
    }

    if (data?.sessionCreated) {
      toast.success("Account created — let's set up your wardrobe");
      router.push("/onboarding");
      router.refresh();
    } else {
      setVerificationEmail(values.email);
      toast.success("Verification email sent");
    }
  }

  async function handleResend() {
    if (!verificationEmail) return;
    setResending(true);
    try {
      const res = await fetch("/api/auth/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: verificationEmail }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Could not resend verification");
      toast.success("Verification email resent");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Resend failed");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-lg border border-[#E4DDD1] bg-white p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
            Join HANDMEOVER
          </p>
          <h1 className="font-editorial text-3xl text-[#141210]">Create your account</h1>
          <p className="text-sm text-[#4E4942]">
            Sign up with Google (Gmail) or your email to start exchanging clothes.
          </p>
        </div>

        {verificationEmail ? (
          <div className="rounded-md border border-[#C6DFCF] bg-[#EAF3ED] p-4 text-sm text-[#245C3E] space-y-3">
            <p className="font-semibold">Check your inbox</p>
            <p>
              We sent a verification link to{" "}
              <span className="font-medium">{verificationEmail}</span>. Open the link to
              confirm your account and continue to onboarding.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResend}
                disabled={resending}
              >
                {resending ? "Resending..." : "Resend email"}
              </Button>
              <Button asChild variant="primary" size="sm">
                <Link href="/login">Back to login</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {serverError && (
              <div
                role="alert"
                className="rounded-md border border-[#EDC2C2] bg-[#FBEAEA] px-3.5 py-2.5 text-sm text-[#9E1C1C]"
              >
                {serverError}
              </div>
            )}

            <GoogleOAuthButton
              nextPath="/dashboard"
              label="Sign up with Google (Gmail)"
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
                <label htmlFor="displayName" className="text-sm font-medium text-[#141210]">
                  Your name
                </label>
                <Input
                  id="displayName"
                  type="text"
                  autoComplete="name"
                  placeholder="e.g. Maya Lin"
                  {...register("displayName")}
                />
                {errors.displayName && (
                  <p className="text-xs text-[#9E1C1C]">{errors.displayName.message}</p>
                )}
              </div>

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
                <label htmlFor="password" className="text-sm font-medium text-[#141210]">
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  {...register("password")}
                />
                {errors.password && (
                  <p className="text-xs text-[#9E1C1C]">{errors.password.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="confirmPassword"
                  className="text-sm font-medium text-[#141210]"
                >
                  Confirm password
                </label>
                <Input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Repeat your password"
                  {...register("confirmPassword")}
                />
                {errors.confirmPassword && (
                  <p className="text-xs text-[#9E1C1C]">{errors.confirmPassword.message}</p>
                )}
              </div>

              <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? "Creating account..." : "Create account"}
              </Button>
            </form>
          </div>
        )}

        <p className="text-center text-sm text-[#4E4942]">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-[#141210] underline underline-offset-4 hover:text-[#D9381E]"
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
