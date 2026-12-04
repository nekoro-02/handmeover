import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftRight, MapPin, Star } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/queries";
import { getCategoryLabel } from "@/lib/constants";
import { formatRelativeDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClothingCard } from "@/components/listings/clothing-card";
import { ReportDialog } from "@/components/moderation/report-dialog";
import type { ClothingItemWithRelations, Profile, Review } from "@/types/database";

async function PublicProfileContent({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const supabase = await createClient();
  if (!supabase) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <p className="text-sm text-[#4E4942]">Supabase is not configured.</p>
      </div>
    );
  }

  const viewer = await getViewerContext();

  const { data: profileData } = await supabase
    .from("profiles")
    .select("*")
    .eq("username", username.toLowerCase())
    .maybeSingle();

  const profile = profileData as Profile | null;
  if (!profile || (profile.account_status !== "active" && viewer.userId !== profile.id && !viewer.isAdmin)) {
    notFound();
  }

  const [itemsRes, styleRes, completedCountRes, reviewsRes, wishlistRes] = await Promise.all([
    supabase
      .from("clothing_items")
      .select(
        `
        *,
        images:clothing_item_images(*),
        owner:profiles!clothing_items_owner_id_fkey(id, username, display_name, avatar_url, city, region, account_status)
      `
      )
      .eq("owner_id", profile.id)
      .eq("availability_status", "available")
      .order("created_at", { ascending: false }),
    supabase.rpc("get_public_style_summary", { target_user_id: profile.id }),
    supabase
      .from("exchanges")
      .select("id", { count: "exact", head: true })
      .eq("status", "completed")
      .or(`initiator_id.eq.${profile.id},recipient_id.eq.${profile.id}`),
    supabase
      .from("reviews")
      .select(
        `
        *,
        reviewer:profiles!reviews_reviewer_id_fkey(id, username, display_name, avatar_url)
      `
      )
      .eq("reviewee_id", profile.id)
      .order("created_at", { ascending: false }),
    viewer.userId
      ? supabase.from("wishlists").select("item_id").eq("user_id", viewer.userId)
      : Promise.resolve({ data: [] as { item_id: string }[] }),
  ]);

  const items = (itemsRes.data ?? []) as unknown as ClothingItemWithRelations[];
  const styleSummary = Array.isArray(styleRes.data) ? styleRes.data[0] : styleRes.data;
  const preferredStyles: string[] = styleSummary?.preferred_styles ?? [];
  const preferredCategories: string[] = styleSummary?.preferred_categories ?? [];
  const completedCount = completedCountRes.count ?? 0;
  const reviews = (reviewsRes.data ?? []) as unknown as Review[];
  const wishlistedIds = new Set((wishlistRes.data ?? []).map((w) => w.item_id));
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  const isOwnProfile = viewer.userId === profile.id;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      {/* Header card */}
      <section className="rounded-lg border border-[#E4DDD1] bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full border border-[#CFC5B4] bg-[#F2EDE4]">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-editorial text-3xl text-[#4E4942]">
                  {profile.display_name.charAt(0).toUpperCase()}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-editorial text-3xl text-[#141210]">
                  {profile.display_name}
                </h1>
                <span className="text-sm text-[#787168]">@{profile.username}</span>
                {profile.account_status !== "active" && (
                  <Badge variant="danger">{profile.account_status}</Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#4E4942]">
                {(profile.city || profile.region) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#787168]" />
                    {[profile.city, profile.region].filter(Boolean).join(", ")}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <ArrowLeftRight className="h-3.5 w-3.5 text-[#D9381E]" />
                  {completedCount} completed {completedCount === 1 ? "exchange" : "exchanges"}
                </span>
                {avgRating && (
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 fill-[#D9381E] text-[#D9381E]" />
                    {avgRating} ({reviews.length} {reviews.length === 1 ? "review" : "reviews"})
                  </span>
                )}
              </div>

              {profile.bio && (
                <p className="max-w-2xl text-sm leading-relaxed text-[#4E4942]">
                  {profile.bio}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isOwnProfile ? (
              <>
                <Button asChild variant="outline" size="sm">
                  <Link href="/settings">Edit profile</Link>
                </Button>
                <Button asChild variant="accent" size="sm">
                  <Link href="/closet/new">Add listing</Link>
                </Button>
              </>
            ) : (
              <ReportDialog
                targetType="user"
                targetUserId={profile.id}
                targetLabel={`@${profile.username}`}
                viewerId={viewer.userId}
              />
            )}
          </div>
        </div>

        {(preferredStyles.length > 0 || preferredCategories.length > 0) && (
          <div className="mt-6 flex flex-wrap gap-2 border-t border-[#F2EDE4] pt-4">
            {preferredCategories.map((cat) => (
              <Badge key={cat} variant="neutral">
                {getCategoryLabel(cat)}
              </Badge>
            ))}
            {preferredStyles.map((style) => (
              <Badge key={style} variant="accent">
                {style}
              </Badge>
            ))}
          </div>
        )}
      </section>

      {/* Active Wardrobe */}
      <section className="space-y-5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-editorial text-2xl text-[#141210]">
            Available Closet ({items.length})
          </h2>
        </div>

        {items.length === 0 ? (
          <div className="rounded-lg border border-[#E4DDD1] bg-white p-8 text-center text-sm text-[#4E4942]">
            No available garments listed at the moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <ClothingCard
                key={item.id}
                item={item}
                viewerId={viewer.userId}
                initialWishlisted={wishlistedIds.has(item.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Reviews from completed exchanges */}
      <section className="space-y-5">
        <h2 className="font-editorial text-2xl text-[#141210]">
          Exchange Reviews ({reviews.length})
        </h2>

        {reviews.length === 0 ? (
          <div className="rounded-lg border border-[#E4DDD1] bg-white p-8 text-center text-sm text-[#4E4942]">
            No reviews yet. Reviews appear here after completed swaps.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {reviews.map((review) => (
              <div
                key={review.id}
                className="rounded-lg border border-[#E4DDD1] bg-white p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#141210]">
                      {review.reviewer?.display_name ?? "Member"}
                    </span>
                    <span className="text-xs text-[#787168]">
                      @{review.reviewer?.username}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-semibold text-[#D9381E]">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    {review.rating}/5
                  </div>
                </div>
                {review.comment && (
                  <p className="text-sm leading-relaxed text-[#4E4942]">{review.comment}</p>
                )}
                <p className="text-xs text-[#787168]">
                  {formatRelativeDate(review.created_at)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-12">Loading profile...</div>}>
      <PublicProfileContent params={params} />
    </Suspense>
  );
}
