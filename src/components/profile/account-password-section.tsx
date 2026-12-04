"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { updatePasswordSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

type PasswordValues = z.infer<typeof updatePasswordSchema>;

export function AccountPasswordSection({ email }: { email: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(updatePasswordSchema),
  });

  async function onSubmit(values: PasswordValues) {
    setError(null);
    if (!getSupabaseConfig().isConfigured) {
      setError("Supabase is not configured.");
      return;
    }
    const supabase = createClient();
    const { error: updateErr } = await supabase.auth.updateUser({
      password: values.password,
    });
    if (updateErr) {
      setError(updateErr.message);
      return;
    }
    reset();
    toast.success("Password updated");
  }

  return (
    <section className="rounded-lg border border-[#E4DDD1] bg-white p-6 space-y-5">
      <div className="border-b border-[#F2EDE4] pb-3">
        <h2 className="font-editorial text-2xl text-[#141210]">Account Security</h2>
        <p className="text-sm text-[#4E4942]">
          Signed in as <span className="font-medium text-[#141210]">{email ?? "Member"}</span>
          . Only you can see this email address.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {error && (
          <div className="sm:col-span-2 rounded-md border border-[#EDC2C2] bg-[#FBEAEA] px-3 py-2 text-sm text-[#9E1C1C]">
            {error}
          </div>
        )}
        <div className="space-y-1.5">
          <label htmlFor="new-pw" className="text-sm font-medium">
            New password
          </label>
          <Input id="new-pw" type="password" {...register("password")} />
          {errors.password && (
            <p className="text-xs text-[#9E1C1C]">{errors.password.message}</p>
          )}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="confirm-pw" className="text-sm font-medium">
            Confirm password
          </label>
          <Input id="confirm-pw" type="password" {...register("confirmPassword")} />
          {errors.confirmPassword && (
            <p className="text-xs text-[#9E1C1C]">{errors.confirmPassword.message}</p>
          )}
        </div>
        <div className="sm:col-span-2 flex justify-end">
          <Button type="submit" variant="outline" disabled={isSubmitting}>
            {isSubmitting ? "Updating..." : "Update password"}
          </Button>
        </div>
      </form>
    </section>
  );
}
