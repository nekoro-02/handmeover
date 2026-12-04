"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeftRight, Edit3, Eye, EyeOff, Plus, Shirt, Trash2 } from "lucide-react";
import { AVAILABILITY_LABELS, getCategoryLabel, getConditionLabel } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "sonner";
import type { ClothingItemWithRelations } from "@/types/database";

interface ClosetClientProps {
  initialItems: ClothingItemWithRelations[];
  proposalCountByItem: Record<string, number>;
}

export function ClosetClient({
  initialItems,
  proposalCountByItem,
}: ClosetClientProps) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [deleteTarget, setDeleteTarget] = useState<ClothingItemWithRelations | null>(null);
  const [workingId, setWorkingId] = useState<string | null>(null);

  async function toggleAvailability(item: ClothingItemWithRelations) {
    if (item.availability_status !== "available" && item.availability_status !== "unavailable") {
      toast.info("Reserved or exchanged pieces cannot be toggled manually.");
      return;
    }
    if (!getSupabaseConfig().isConfigured) return;

    const nextStatus =
      item.availability_status === "available" ? "unavailable" : "available";
    setWorkingId(item.id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("clothing_items")
        .update({ availability_status: nextStatus })
        .eq("id", item.id);

      if (error) throw error;
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, availability_status: nextStatus } : i))
      );
      toast.success(
        nextStatus === "available" ? "Listing is now visible" : "Listing paused"
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update status");
    } finally {
      setWorkingId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || !getSupabaseConfig().isConfigured) return;
    setWorkingId(deleteTarget.id);
    try {
      const supabase = createClient();
      const paths = (deleteTarget.images ?? []).map((img) => img.storage_path);
      const { error } = await supabase
        .from("clothing_items")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;

      if (paths.length > 0) {
        await supabase.storage.from("clothing-images").remove(paths);
      }

      setItems((prev) => prev.filter((i) => i.id !== deleteTarget.id));
      toast.success("Listing removed from your closet");
      setDeleteTarget(null);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete listing");
    } finally {
      setWorkingId(null);
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-[#E4DDD1] bg-white p-12 text-center">
        <Shirt className="mx-auto h-10 w-10 text-[#787168]" />
        <h2 className="mt-4 font-editorial text-2xl text-[#141210]">
          Your closet is empty
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#4E4942]">
          Add clothes you no longer reach for so other members can discover them and
          propose exchanges.
        </p>
        <Button asChild variant="accent" className="mt-6">
          <Link href="/closet/new">
            <Plus className="h-4 w-4" />
            Add your first garment
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const primaryImage = [...(item.images ?? [])].sort(
            (a, b) => a.sort_order - b.sort_order
          )[0];
          const statusMeta = AVAILABILITY_LABELS[item.availability_status];
          const isLocked =
            item.availability_status === "reserved" ||
            item.availability_status === "exchanged" ||
            item.availability_status === "removed";
          const activeProposalCount = proposalCountByItem[item.id] ?? 0;

          return (
            <div
              key={item.id}
              className="flex flex-col overflow-hidden rounded-lg border border-[#E4DDD1] bg-white"
            >
              <Link
                href={`/items/${item.id}`}
                className="relative aspect-[4/5] bg-[#F2EDE4] overflow-hidden"
              >
                {primaryImage ? (
                  <img
                    src={primaryImage.public_url}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-[#787168]">
                    No photo
                  </div>
                )}
                <div className="absolute left-3 top-3">
                  <Badge
                    variant={
                      statusMeta.tone === "available"
                        ? "success"
                        : statusMeta.tone === "reserved"
                          ? "warning"
                          : "neutral"
                    }
                  >
                    {statusMeta.label}
                  </Badge>
                </div>
              </Link>

              <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/items/${item.id}`}
                      className="font-medium text-[#141210] hover:text-[#D9381E]"
                    >
                      {item.title}
                    </Link>
                    <span className="shrink-0 rounded border border-[#E4DDD1] px-2 py-0.5 text-xs font-semibold">
                      {item.size}
                    </span>
                  </div>
                  <p className="text-xs text-[#787168]">
                    {getCategoryLabel(item.category)} · {getConditionLabel(item.condition)}
                  </p>
                  {activeProposalCount > 0 && (
                    <Link
                      href="/exchanges"
                      className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[#D9381E] hover:underline"
                    >
                      <ArrowLeftRight className="h-3 w-3" />
                      {activeProposalCount} active{" "}
                      {activeProposalCount === 1 ? "proposal" : "proposals"}
                    </Link>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-[#F2EDE4] pt-3">
                  {!isLocked && (
                    <>
                      <Button asChild variant="outline" size="sm" className="flex-1">
                        <Link href={`/closet/${item.id}/edit`}>
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={workingId === item.id}
                        onClick={() => toggleAvailability(item)}
                        title={
                          item.availability_status === "available"
                            ? "Mark unavailable"
                            : "Mark available"
                        }
                      >
                        {item.availability_status === "available" ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-[#9E1C1C] hover:bg-[#FBEAEA]"
                        disabled={workingId === item.id}
                        onClick={() => setDeleteTarget(item)}
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                  {isLocked && (
                    <Button asChild variant="outline" size="sm" className="w-full">
                      <Link href="/exchanges">View in Exchanges</Link>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete listing?"
        description={`"${deleteTarget?.title}" and its photos will be permanently removed from your closet.`}
        confirmLabel="Delete listing"
        loading={Boolean(workingId)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
