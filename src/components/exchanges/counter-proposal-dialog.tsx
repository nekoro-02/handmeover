"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { counterProposalSchema } from "@/lib/validation";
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
import type { ClothingItemWithRelations } from "@/types/database";

interface CounterProposalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposalId: string;
  proposerId: string;
  recipientId: string;
  initialOfferedIds: string[];
  initialRequestedIds: string[];
  onSuccess: () => void;
}

export function CounterProposalDialog({
  open,
  onOpenChange,
  proposalId,
  proposerId,
  recipientId,
  initialOfferedIds,
  initialRequestedIds,
  onSuccess,
}: CounterProposalDialogProps) {
  const [proposerItems, setProposerItems] = useState<ClothingItemWithRelations[]>([]);
  const [recipientItems, setRecipientItems] = useState<ClothingItemWithRelations[]>([]);
  const [offeredIds, setOfferedIds] = useState<string[]>(initialOfferedIds);
  const [requestedIds, setRequestedIds] = useState<string[]>(initialRequestedIds);
  const [counterMessage, setCounterMessage] = useState("");
  const [loadingItems, setLoadingItems] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !getSupabaseConfig().isConfigured) return;
    let active = true;

    async function loadClosets() {
      setLoadingItems(true);
      try {
        const supabase = createClient();
        const [pRes, rRes] = await Promise.all([
          supabase
            .from("clothing_items")
            .select("*, images:clothing_item_images(*)")
            .eq("owner_id", proposerId)
            .eq("availability_status", "available"),
          supabase
            .from("clothing_items")
            .select("*, images:clothing_item_images(*)")
            .eq("owner_id", recipientId)
            .eq("availability_status", "available"),
        ]);
        if (!active) return;
        setProposerItems((pRes.data ?? []) as unknown as ClothingItemWithRelations[]);
        setRecipientItems((rRes.data ?? []) as unknown as ClothingItemWithRelations[]);
      } finally {
        if (active) setLoadingItems(false);
      }
    }
    void loadClosets();
    return () => {
      active = false;
    };
  }, [open, proposerId, recipientId]);

  function toggle(list: string[], setList: (v: string[]) => void, id: string) {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = counterProposalSchema.safeParse({
      proposalId,
      offeredItemIds: offeredIds,
      requestedItemIds: requestedIds,
      counterMessage,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Select items for both sides");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/exchanges/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "counter",
          proposalId: parsed.data.proposalId,
          offeredItemIds: parsed.data.offeredItemIds,
          requestedItemIds: parsed.data.requestedItemIds,
          counterMessage: parsed.data.counterMessage || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Failed to counter-propose");
      toast.success("Counter-proposal sent");
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to counter-propose");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Send a counter-proposal</DialogTitle>
          <DialogDescription>
            Adjust the garments on either side of the swap and add a short note.
          </DialogDescription>
        </DialogHeader>

        {loadingItems ? (
          <p className="py-8 text-center text-sm text-[#4E4942]">Loading available closets...</p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#787168]">
                  Proposer&apos;s offered items
                </p>
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {proposerItems.map((item) => {
                    const selected = offeredIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggle(offeredIds, setOfferedIds, item.id)}
                        className={cn(
                          "flex w-full items-center justify-between rounded border px-3 py-2 text-left text-xs cursor-pointer",
                          selected
                            ? "border-[#D9381E] bg-[#FCEBDF]/40 font-medium"
                            : "border-[#E4DDD1] bg-white"
                        )}
                      >
                        <span className="truncate pr-2">
                          {item.title} ({item.size})
                        </span>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#D9381E]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#787168]">
                  Recipient&apos;s requested items
                </p>
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {recipientItems.map((item) => {
                    const selected = requestedIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggle(requestedIds, setRequestedIds, item.id)}
                        className={cn(
                          "flex w-full items-center justify-between rounded border px-3 py-2 text-left text-xs cursor-pointer",
                          selected
                            ? "border-[#D9381E] bg-[#FCEBDF]/40 font-medium"
                            : "border-[#E4DDD1] bg-white"
                        )}
                      >
                        <span className="truncate pr-2">
                          {item.title} ({item.size})
                        </span>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#D9381E]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="counter-msg" className="text-sm font-medium text-[#141210]">
                Message (optional)
              </label>
              <Textarea
                id="counter-msg"
                value={counterMessage}
                onChange={(e) => setCounterMessage(e.target.value)}
                placeholder="Explain the adjusted swap..."
                maxLength={800}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent" disabled={submitting}>
                {submitting ? "Sending..." : "Send counter-proposal"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
