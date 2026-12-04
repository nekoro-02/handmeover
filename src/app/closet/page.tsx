import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { ClosetClient } from "@/components/closet/closet-client";
import { ListingGridSkeleton } from "@/components/ui/skeleton";
import type { ClothingItemWithRelations } from "@/types/database";

export const metadata = {
  title: "My Closet",
};

async function ClosetContent() {
  const viewer = await getViewerContext();
  if (!viewer.userId) redirect("/login?next=/closet");
  if (!viewer.profile?.onboarding_completed) redirect("/onboarding");

  const supabase = await createClient();
  if (!supabase) return null;

  const [itemsRes, proposalItemsRes] = await Promise.all([
    supabase
      .from("clothing_items")
      .select("*, images:clothing_item_images(*)")
      .eq("owner_id", viewer.userId)
      .neq("availability_status", "removed")
      .order("created_at", { ascending: false }),
    supabase
      .from("exchange_proposal_items")
      .select(
        "item_id, proposal:exchange_proposals!inner(id, status)"
      )
      .eq("owner_id", viewer.userId)
      .in("proposal.status", ["pending", "counter_proposed"]),
  ]);

  const items = (itemsRes.data ?? []) as unknown as ClothingItemWithRelations[];
  const proposalCountByItem: Record<string, number> = {};
  for (const row of proposalItemsRes.data ?? []) {
    const id = (row as { item_id: string }).item_id;
    proposalCountByItem[id] = (proposalCountByItem[id] ?? 0) + 1;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end border-b border-[#E4DDD1] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
            Personal Wardrobe
          </p>
          <h1 className="font-editorial text-4xl text-[#141210]">My Closet</h1>
          <p className="text-sm text-[#4E4942]">
            Manage the garments you are offering for exchange.
          </p>
        </div>

        <Button asChild variant="accent">
          <Link href="/closet/new">
            <Plus className="h-4 w-4" />
            Add clothing item
          </Link>
        </Button>
      </div>

      <ClosetClient initialItems={items} proposalCountByItem={proposalCountByItem} />
    </div>
  );
}

export default function ClosetPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <ListingGridSkeleton count={6} />
        </div>
      }
    >
      <ClosetContent />
    </Suspense>
  );
}
