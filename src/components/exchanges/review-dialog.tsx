"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { reviewSchema } from "@/lib/validation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface ReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exchangeId: string;
  reviewerId: string;
  revieweeId: string;
  partnerName: string;
  onSuccess: () => void;
}

export function ReviewDialog({
  open,
  onOpenChange,
  exchangeId,
  reviewerId,
  revieweeId,
  partnerName,
  onSuccess,
}: ReviewDialogProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = reviewSchema.safeParse({
      exchangeId,
      revieweeId,
      rating,
      comment,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check your review");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("reviews").insert({
        exchange_id: parsed.data.exchangeId,
        reviewer_id: reviewerId,
        reviewee_id: parsed.data.revieweeId,
        rating: parsed.data.rating,
        comment: parsed.data.comment || null,
      });
      if (error) {
        if (error.code === "23505") {
          throw new Error("You have already reviewed this exchange.");
        }
        throw error;
      }
      toast.success("Review published to partner's profile");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit review");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Review your swap with {partnerName}</DialogTitle>
          <DialogDescription>
            Share honest feedback on communication, garment accuracy, and handover.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#141210]">Rating</p>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  aria-label={`Rate ${value} out of 5`}
                  className="rounded-md p-1.5 hover:bg-[#F2EDE4] cursor-pointer"
                >
                  <Star
                    className={cn(
                      "h-6 w-6",
                      value <= rating
                        ? "fill-[#D9381E] text-[#D9381E]"
                        : "text-[#CFC5B4]"
                    )}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="review-comment" className="text-sm font-medium text-[#141210]">
              Written feedback (optional)
            </label>
            <Textarea
              id="review-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Everything arrived clean and matched the photos..."
              maxLength={1000}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={submitting}>
              {submitting ? "Submitting..." : "Publish review"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
