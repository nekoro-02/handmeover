import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/queries";
import { ExploreClient } from "@/components/explore/explore-client";
import { ListingGridSkeleton } from "@/components/ui/skeleton";
import type { ClothingItemWithRelations } from "@/types/database";

export const metadata = {
  title: "Explore the Closet",
};

async function ExploreContent({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const viewer = await getViewerContext();

  let items: ClothingItemWithRelations[] = [];
  let wishlistedIds: string[] = [];

  if (supabase) {
    const [itemsRes, wishRes] = await Promise.all([
      supabase
        .from("clothing_items")
        .select(
          `
          *,
          images:clothing_item_images(*),
          owner:profiles!clothing_items_owner_id_fkey(id, username, display_name, avatar_url, city, region, account_status)
        `
        )
        .eq("availability_status", "available")
        .order("created_at", { ascending: false })
        .limit(120),
      viewer.userId
        ? supabase.from("wishlists").select("item_id").eq("user_id", viewer.userId)
        : Promise.resolve({ data: [] as { item_id: string }[] }),
    ]);

    items = ((itemsRes.data ?? []) as unknown as ClothingItemWithRelations[]).filter(
      (i) => i.owner?.account_status === "active"
    );
    wishlistedIds = (wishRes.data ?? []).map((w) => w.item_id);
  }

  return (
    <ExploreClient
      items={items}
      viewerProfile={viewer.profile}
      viewerPreferences={viewer.preferences}
      wishlistedIds={wishlistedIds}
      initialCategory={params.category ?? ""}
    />
  );
}

export default function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="space-y-1 border-b border-[#E4DDD1] pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
          Discovery
        </p>
        <h1 className="font-editorial text-4xl text-[#141210]">Explore the Closet</h1>
        <p className="text-sm text-[#4E4942]">
          Real pieces offered for direct garment-to-garment exchange.
        </p>
      </div>

      <Suspense fallback={<ListingGridSkeleton count={6} />}>
        <ExploreContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
