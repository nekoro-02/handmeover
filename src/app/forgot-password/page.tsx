"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { resetPasswordRequestSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ResetValues = z.infer<typeof resetPasswordRequestSchema>;

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetPasswordRequestSchema),
  });

  async function onSubmit(values: ResetValues) {
    setServerError(null);
    if (!getSupabaseConfig().isConfigured) {
      setServerError("Supabase is not configured.");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    if (error) {
      setServerError(error.message);
      return;
    }
    setSent(true);
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-lg border border-[#E4DDD1] bg-white p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <h1 className="font-editorial text-3xl text-[#141210]">Reset your password</h1>
          <p className="text-sm text-[#4E4942]">
            Enter the email tied to your account and we will send a recovery link.
          </p>
        </div>

        {sent ? (
          <div className="rounded-md border border-[#C6DFCF] bg-[#EAF3ED] p-4 text-sm text-[#245C3E]">
            If an account exists for that address, a password reset link is on its way.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {serverError && (
              <div className="rounded-md border border-[#EDC2C2] bg-[#FBEAEA] px-3 py-2 text-sm text-[#9E1C1C]">
                {serverError}
              </div>
            )}
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium">
                Email address
              </label>
              <Input id="email" type="email" {...register("email")} />
              {errors.email && (
                <p className="text-xs text-[#9E1C1C]">{errors.email.message}</p>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Sending..." : "Send reset link"}
            </Button>
          </form>
        )}

        <p className="text-center text-sm text-[#4E4942]">
          <Link href="/login" className="underline underline-offset-4 hover:text-[#141210]">
            Return to login
          </Link>
        </p>
      </div>
    </div>
  );
}
