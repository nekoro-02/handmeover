import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowLeftRight, Calendar, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/queries";
import {
  AVAILABILITY_LABELS,
  getCategoryLabel,
  getConditionLabel,
} from "@/lib/constants";
import { formatRelativeDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ItemGallery } from "@/components/listings/item-gallery";
import { ItemActions } from "@/components/exchanges/propose-exchange-dialog";
import { ReportDialog } from "@/components/moderation/report-dialog";
import type { ClothingItemWithRelations } from "@/types/database";

async function ItemDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  if (!supabase) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-[#4E4942]">
        Supabase is not configured.
      </div>
    );
  }

  const viewer = await getViewerContext();

  const { data } = await supabase
    .from("clothing_items")
    .select(
      `
      *,
      images:clothing_item_images(*),
      owner:profiles!clothing_items_owner_id_fkey(id, username, display_name, avatar_url, city, region, account_status)
    `
    )
    .eq("id", id)
    .maybeSingle();

  const item = data as unknown as ClothingItemWithRelations | null;
  if (!item || (item.availability_status === "removed" && !viewer.isAdmin && viewer.userId !== item.owner_id)) {
    notFound();
  }

  const [completedSwapsRes, viewerClosetRes, wishlistRes, activeProposalRes] =
    await Promise.all([
      supabase
        .from("exchanges")
        .select("id", { count: "exact", head: true })
        .eq("status", "completed")
        .or(`initiator_id.eq.${item.owner_id},recipient_id.eq.${item.owner_id}`),
      viewer.userId && viewer.userId !== item.owner_id
        ? supabase
            .from("clothing_items")
            .select("*, images:clothing_item_images(*)")
            .eq("owner_id", viewer.userId)
            .eq("availability_status", "available")
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [] as unknown[] }),
      viewer.userId
        ? supabase
            .from("wishlists")
            .select("id")
            .eq("user_id", viewer.userId)
            .eq("item_id", item.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      viewer.userId && viewer.userId !== item.owner_id
        ? supabase
            .from("exchange_proposals")
            .select("id")
            .eq("proposer_id", viewer.userId)
            .eq("target_item_id", item.id)
            .in("status", ["pending", "counter_proposed"])
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  const statusMeta = AVAILABILITY_LABELS[item.availability_status];
  const viewerClosetItems = (viewerClosetRes.data ?? []) as unknown as ClothingItemWithRelations[];
  const completedSwapsCount = completedSwapsRes.count ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <Link
        href="/explore"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4E4942] hover:text-[#141210]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Explore
      </Link>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <ItemGallery images={item.images ?? []} title={item.title} />
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3 border-b border-[#E4DDD1] pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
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
              <span className="inline-flex items-center gap-1 text-xs text-[#787168]">
                <Calendar className="h-3.5 w-3.5" />
                Listed {formatRelativeDate(item.created_at)}
              </span>
            </div>

            <h1 className="font-editorial text-3xl sm:text-4xl text-[#141210]">
              {item.title}
            </h1>

            <div className="flex flex-wrap gap-2 pt-1 text-sm text-[#4E4942]">
              <span className="rounded border border-[#E4DDD1] bg-white px-2.5 py-0.5 font-medium text-[#141210]">
                Size {item.size}
              </span>
              <span className="rounded border border-[#E4DDD1] bg-white px-2.5 py-0.5">
                {getCategoryLabel(item.category)}
              </span>
              <span className="rounded border border-[#E4DDD1] bg-white px-2.5 py-0.5">
                {getConditionLabel(item.condition)}
              </span>
              {item.brand && (
                <span className="rounded border border-[#E4DDD1] bg-white px-2.5 py-0.5">
                  {item.brand}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-[#787168]">
              Description & Notes
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[#141210]">
              {item.description}
            </p>
          </div>

          {item.style_tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {item.style_tags.map((tag) => (
                <Badge key={tag} variant="accent">
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          {(item.city || item.region || item.owner?.city) && (
            <p className="inline-flex items-center gap-1.5 text-sm text-[#4E4942]">
              <MapPin className="h-4 w-4 text-[#D9381E]" />
              Approximate location:{" "}
              {[item.city ?? item.owner?.city, item.region ?? item.owner?.region]
                .filter(Boolean)
                .join(", ")}
            </p>
          )}

          <div className="pt-2">
            <ItemActions
              targetItem={item}
              viewerId={viewer.userId}
              viewerClosetItems={viewerClosetItems}
              initialWishlisted={Boolean(wishlistRes.data)}
              hasActiveProposal={Boolean(activeProposalRes.data)}
            />
          </div>

          {/* Owner card */}
          {item.owner && (
            <div className="rounded-lg border border-[#E4DDD1] bg-white p-5">
              <div className="flex items-center justify-between gap-4">
                <Link
                  href={`/u/${item.owner.username}`}
                  className="flex items-center gap-3.5 group"
                >
                  <div className="h-12 w-12 overflow-hidden rounded-full border border-[#CFC5B4] bg-[#F2EDE4]">
                    {item.owner.avatar_url ? (
                      <img
                        src={item.owner.avatar_url}
                        alt={item.owner.display_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-editorial text-lg text-[#4E4942]">
                        {item.owner.display_name.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="font-medium text-[#141210] group-hover:text-[#D9381E]">
                      {item.owner.display_name}
                    </p>
                    <p className="text-xs text-[#787168]">
                      @{item.owner.username} ·{" "}
                      <span className="inline-flex items-center gap-1">
                        <ArrowLeftRight className="h-3 w-3" />
                        {completedSwapsCount} completed{" "}
                        {completedSwapsCount === 1 ? "swap" : "swaps"}
                      </span>
                    </p>
                  </div>
                </Link>

                {viewer.userId !== item.owner_id && (
                  <ReportDialog
                    targetType="listing"
                    targetItemId={item.id}
                    targetUserId={item.owner_id}
                    targetLabel={item.title}
                    viewerId={viewer.userId}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-12">Loading listing...</div>}>
      <ItemDetailContent params={params} />
    </Suspense>
  );
}
