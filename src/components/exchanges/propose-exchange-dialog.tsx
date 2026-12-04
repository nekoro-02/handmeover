"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeftRight, Check, Heart } from "lucide-react";
import { getCategoryLabel, getConditionLabel } from "@/lib/constants";
import { proposalCreateSchema } from "@/lib/validation";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";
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
import type { ClothingItemWithRelations } from "@/types/database";

interface ItemActionsProps {
  targetItem: ClothingItemWithRelations;
  viewerId: string | null;
  viewerClosetItems: ClothingItemWithRelations[];
  initialWishlisted: boolean;
  hasActiveProposal: boolean;
}

export function ItemActions({
  targetItem,
  viewerId,
  viewerClosetItems,
  initialWishlisted,
  hasActiveProposal,
}: ItemActionsProps) {
  const router = useRouter();
  const [wishlisted, setWishlisted] = useState(initialWishlisted);
  const [togglingWish, setTogglingWish] = useState(false);

  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isOwner = Boolean(viewerId && viewerId === targetItem.owner_id);
  const isAvailable = targetItem.availability_status === "available";

  async function toggleWishlist() {
    if (!viewerId) {
      router.push(`/login?next=/items/${targetItem.id}`);
      return;
    }
    if (!getSupabaseConfig().isConfigured) return;

    setTogglingWish(true);
    try {
      const supabase = createClient();
      if (wishlisted) {
        const { error } = await supabase
          .from("wishlists")
          .delete()
          .eq("user_id", viewerId)
          .eq("item_id", targetItem.id);
        if (error) throw error;
        setWishlisted(false);
        toast.success("Removed from wishlist");
      } else {
        const { error } = await supabase
          .from("wishlists")
          .insert({ user_id: viewerId, item_id: targetItem.id });
        if (error && error.code !== "23505") throw error;
        setWishlisted(true);
        toast.success("Saved to wishlist");
      }
      router.refresh();
    } catch {
      toast.error("Could not update wishlist");
    } finally {
      setTogglingWish(false);
    }
  }

  function toggleOfferedItem(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function submitProposal(e: React.FormEvent) {
    e.preventDefault();
    if (!viewerId) {
      router.push(`/login?next=/items/${targetItem.id}`);
      return;
    }

    const parsed = proposalCreateSchema.safeParse({
      targetItemId: targetItem.id,
      offeredItemIds: selectedIds,
      message,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check your proposal selection");
      return;
    }
    if (!getSupabaseConfig().isConfigured) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/proposals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetItemId: parsed.data.targetItemId,
          offeredItemIds: parsed.data.offeredItemIds,
          message: parsed.data.message || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Could not send proposal");

      toast.success("Exchange proposal sent!");
      setOpen(false);
      router.push("/exchanges");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send proposal");
    } finally {
      setSubmitting(false);
    }
  }

  if (isOwner) {
    return (
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline" size="lg">
          <Link href={`/closet/${targetItem.id}/edit`}>Edit your listing</Link>
        </Button>
        <Button asChild variant="ghost" size="lg">
          <Link href="/closet">Back to My Closet</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {!viewerId ? (
        <Button asChild variant="accent" size="lg" className="flex-1 sm:flex-none">
          <Link href={`/login?next=/items/${targetItem.id}`}>
            <ArrowLeftRight className="h-4 w-4" />
            Log in to propose exchange
          </Link>
        </Button>
      ) : hasActiveProposal ? (
        <Button asChild variant="primary" size="lg" className="flex-1 sm:flex-none">
          <Link href="/exchanges">
            <ArrowLeftRight className="h-4 w-4" />
            View active proposal
          </Link>
        </Button>
      ) : !isAvailable ? (
        <Button type="button" variant="outline" size="lg" disabled>
          Not available for proposals
        </Button>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button type="button" variant="accent" size="lg" className="flex-1 sm:flex-none">
              <ArrowLeftRight className="h-4 w-4" />
              Propose an exchange
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Propose an exchange</DialogTitle>
              <DialogDescription>
                Choose one or more available pieces from your closet to offer for{" "}
                <span className="font-medium text-[#141210]">{targetItem.title}</span>.
              </DialogDescription>
            </DialogHeader>

            {viewerClosetItems.length === 0 ? (
              <div className="mt-4 rounded-md border border-[#E4DDD1] bg-white p-6 text-center space-y-3">
                <p className="text-sm text-[#4E4942]">
                  You do not have any available items in your closet to offer yet.
                </p>
                <Button asChild variant="accent">
                  <Link href="/closet/new">Add a garment to your closet</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={submitProposal} className="mt-4 space-y-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-h-72 overflow-y-auto pr-1">
                  {viewerClosetItems.map((closetItem) => {
                    const checked = selectedIds.includes(closetItem.id);
                    const img = closetItem.images?.[0];
                    return (
                      <button
                        key={closetItem.id}
                        type="button"
                        onClick={() => toggleOfferedItem(closetItem.id)}
                        className={cn(
                          "flex items-center gap-3 rounded-md border p-2.5 text-left transition-colors cursor-pointer",
                          checked
                            ? "border-[#D9381E] bg-[#FCEBDF]/40"
                            : "border-[#E4DDD1] bg-white hover:border-[#141210]"
                        )}
                      >
                        <div className="h-14 w-12 shrink-0 overflow-hidden rounded bg-[#F2EDE4]">
                          {img && (
                            <img
                              src={img.public_url}
                              alt={closetItem.title}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[#141210]">
                            {closetItem.title}
                          </p>
                          <p className="text-xs text-[#787168]">
                            {getCategoryLabel(closetItem.category)} · {closetItem.size} ·{" "}
                            {getConditionLabel(closetItem.condition)}
                          </p>
                        </div>
                        <div
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded border",
                            checked
                              ? "border-[#D9381E] bg-[#D9381E] text-white"
                              : "border-[#CFC5B4] bg-white"
                          )}
                        >
                          {checked && <Check className="h-3.5 w-3.5" />}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="proposal-note" className="text-sm font-medium text-[#141210]">
                    Note to owner (optional)
                  </label>
                  <Textarea
                    id="proposal-note"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Mention fit notes, flexible swap options, or handover preference..."
                    maxLength={800}
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="accent"
                    disabled={submitting || selectedIds.length === 0}
                  >
                    {submitting
                      ? "Sending..."
                      : `Send proposal (${selectedIds.length} selected)`}
                  </Button>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>
      )}

      <Button
        type="button"
        variant="outline"
        size="lg"
        onClick={toggleWishlist}
        disabled={togglingWish}
      >
        <Heart className={cn("h-4 w-4", wishlisted && "fill-[#D9381E] text-[#D9381E]")} />
        {wishlisted ? "Saved" : "Save"}
      </Button>
    </div>
  );
}
