import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/queries";
import { ListingForm } from "@/components/listings/listing-form";
import type { ClothingItemWithRelations } from "@/types/database";

export const metadata = {
  title: "Edit Listing",
};

async function EditListingContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const viewer = await getViewerContext();
  if (!viewer.userId) redirect(`/login?next=/closet/${id}/edit`);

  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("clothing_items")
    .select("*, images:clothing_item_images(*)")
    .eq("id", id)
    .maybeSingle();

  const item = data as unknown as ClothingItemWithRelations | null;
  if (!item || item.owner_id !== viewer.userId) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
          My Closet
        </p>
        <h1 className="font-editorial text-4xl text-[#141210]">Edit listing</h1>
      </div>

      <ListingForm userId={viewer.userId} item={item} />
    </div>
  );
}

export default function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-10">Loading...</div>}>
      <EditListingContent params={params} />
    </Suspense>
  );
}
