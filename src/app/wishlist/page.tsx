import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Heart } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { ClothingCard } from "@/components/listings/clothing-card";
import { ListingGridSkeleton } from "@/components/ui/skeleton";
import type { ClothingItemWithRelations } from "@/types/database";

export const metadata = {
  title: "Wishlist",
};

async function WishlistContent() {
  const viewer = await getViewerContext();
  if (!viewer.userId) redirect("/login?next=/wishlist");

  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("wishlists")
    .select(
      `
      id,
      item:clothing_items!wishlists_item_id_fkey(
        *,
        images:clothing_item_images(*),
        owner:profiles!clothing_items_owner_id_fkey(id, username, display_name, avatar_url, city, region, account_status)
      )
    `
    )
    .eq("user_id", viewer.userId)
    .order("created_at", { ascending: false });

  const savedItems = (data ?? [])
    .map((row) => (row as unknown as { item: ClothingItemWithRelations | null }).item)
    .filter(
      (item): item is ClothingItemWithRelations =>
        Boolean(item && item.availability_status !== "removed")
    );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="border-b border-[#E4DDD1] pb-6 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
          Saved Pieces
        </p>
        <h1 className="font-editorial text-4xl text-[#141210]">My Wishlist</h1>
        <p className="text-sm text-[#4E4942]">
          Keep track of garments you want to propose an exchange for. Availability
          updates automatically.
        </p>
      </div>

      {savedItems.length === 0 ? (
        <div className="rounded-lg border border-[#E4DDD1] bg-white p-12 text-center space-y-3">
          <Heart className="mx-auto h-9 w-9 text-[#787168]" />
          <h2 className="font-editorial text-2xl text-[#141210]">
            Your wishlist is empty
          </h2>
          <p className="mx-auto max-w-md text-sm text-[#4E4942]">
            Tap the heart on any garment in Explore to save it for later.
          </p>
          <Button asChild variant="accent" className="mt-2">
            <Link href="/explore">Explore the closet</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {savedItems.map((item) => (
            <ClothingCard
              key={item.id}
              item={item}
              viewerId={viewer.userId}
              initialWishlisted={true}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function WishlistPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <ListingGridSkeleton count={6} />
        </div>
      }
    >
      <WishlistContent />
    </Suspense>
  );
}
