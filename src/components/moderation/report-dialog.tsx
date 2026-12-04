"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { REPORT_REASONS } from "@/lib/constants";
import { reportSchema } from "@/lib/validation";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface ReportDialogProps {
  targetType: "listing" | "user";
  targetItemId?: string;
  targetUserId?: string;
  targetLabel: string;
  viewerId?: string | null;
}

export function ReportDialog({
  targetType,
  targetItemId,
  targetUserId,
  targetLabel,
  viewerId,
}: ReportDialogProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!viewerId) {
      toast.info("Please log in to submit a report");
      return;
    }

    const parsed = reportSchema.safeParse({
      targetType,
      targetItemId,
      targetUserId,
      reason,
      details,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check your report details");
      return;
    }

    if (!getSupabaseConfig().isConfigured) {
      toast.error("Supabase is not configured");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("reports").insert({
        reporter_id: viewerId,
        target_type: parsed.data.targetType,
        target_item_id: parsed.data.targetItemId ?? null,
        target_user_id: parsed.data.targetUserId ?? null,
        reason: parsed.data.reason,
        details: parsed.data.details || null,
      });
      if (error) throw error;
      toast.success("Report submitted for moderation review");
      setOpen(false);
      setDetails("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit report");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="text-[#787168] hover:text-[#9E1C1C]">
          <Flag className="h-3.5 w-3.5" />
          Report {targetType}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report {targetLabel}</DialogTitle>
          <DialogDescription>
            Help keep HANDMEOVER safe, honest, and strictly barter-only.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="report-reason" className="text-sm font-medium text-[#141210]">
              Reason
            </label>
            <select
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-10 w-full rounded-md border border-[#CFC5B4] bg-white px-3 text-sm text-[#141210]"
            >
              {REPORT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-details" className="text-sm font-medium text-[#141210]">
              Additional context (optional)
            </label>
            <Textarea
              id="report-details"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Share what happened or what seems inaccurate..."
              maxLength={1000}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit report"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
