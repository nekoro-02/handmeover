import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeftRight,
  ArrowRight,
  Bell,
  Heart,
  MapPin,
  MessageSquare,
  Plus,
  Settings,
  Shirt,
  Sparkles,
  Star,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/queries";
import { rankItemsForUser } from "@/lib/matching";
import { EXCHANGE_STATUS_META, PROPOSAL_STATUS_META } from "@/lib/exchange-state";
import { formatRelativeDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClothingCard } from "@/components/listings/clothing-card";
import { ListingGridSkeleton } from "@/components/ui/skeleton";
import type {
  ClothingItemWithRelations,
  Exchange,
  ExchangeProposal,
  Notification,
} from "@/types/database";

export const metadata = {
  title: "Dashboard",
};

async function DashboardContent() {
  const viewer = await getViewerContext();
  if (!viewer.userId) redirect("/login?next=/dashboard");
  if (!viewer.profile?.onboarding_completed) redirect("/onboarding");

  const supabase = await createClient();
  if (!supabase) return null;

  const userId = viewer.userId;
  const profile = viewer.profile;

  const [
    myItemsRes,
    proposalsRes,
    exchangesRes,
    wishlistRes,
    reviewsRes,
    notificationsRes,
    exploreItemsRes,
  ] = await Promise.all([
    supabase
      .from("clothing_items")
      .select("id, availability_status")
      .eq("owner_id", userId)
      .neq("availability_status", "removed"),
    supabase
      .from("exchange_proposals")
      .select(
        `
        *,
        proposer:profiles!exchange_proposals_proposer_id_fkey(username, display_name),
        recipient:profiles!exchange_proposals_recipient_id_fkey(username, display_name)
      `
      )
      .or(`proposer_id.eq.${userId},recipient_id.eq.${userId}`)
      .in("status", ["pending", "counter_proposed"])
      .order("updated_at", { ascending: false })
      .limit(5),
    supabase
      .from("exchanges")
      .select("*")
      .or(`initiator_id.eq.${userId},recipient_id.eq.${userId}`)
      .order("updated_at", { ascending: false }),
    supabase.from("wishlists").select("item_id").eq("user_id", userId),
    supabase.from("reviews").select("rating").eq("reviewee_id", userId),
    supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(4),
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
      .neq("owner_id", userId)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const myItems = myItemsRes.data ?? [];
  const availableCount = myItems.filter((i) => i.availability_status === "available").length;

  const openProposals = (proposalsRes.data ?? []) as unknown as (ExchangeProposal & {
    proposer: { username: string; display_name: string };
    recipient: { username: string; display_name: string };
  })[];
  const incomingActionCount = openProposals.filter(
    (p) => p.last_actor_id !== userId
  ).length;

  const allExchanges = (exchangesRes.data ?? []) as Exchange[];
  const activeExchanges = allExchanges.filter(
    (e) => e.status === "accepted" || e.status === "confirmed" || e.status === "in_progress"
  );
  const completedExchanges = allExchanges.filter((e) => e.status === "completed");

  const wishIds = (wishlistRes.data ?? []).map((w: { item_id: string }) => w.item_id);
  const wishSet = new Set(wishIds);

  const ratings = (reviewsRes.data ?? []).map((r: { rating: number }) => r.rating);
  const avgRating =
    ratings.length > 0
      ? (ratings.reduce((sum, r) => sum + r, 0) / ratings.length).toFixed(1)
      : null;

  const recentNotifications = (notificationsRes.data ?? []) as Notification[];

  const candidateItems = (
    (exploreItemsRes.data ?? []) as unknown as ClothingItemWithRelations[]
  ).filter((item) => item.owner?.account_status === "active");

  const topMatches = rankItemsForUser(
    candidateItems,
    profile,
    viewer.preferences
  ).slice(0, 3);

  const isGoogleUser = viewer.authProvider === "google";

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      {/* Member Header */}
      <section className="rounded-lg border border-[#141210] bg-white p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border border-[#CFC5B4] bg-[#F2EDE4]">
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

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
                  Member Dashboard
                </p>
                <Badge variant="neutral">
                  {isGoogleUser ? "Signed in with Google" : "Email account"}
                </Badge>
              </div>
              <h1 className="font-editorial text-3xl text-[#141210] sm:text-4xl">
                Welcome back, {profile.display_name}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#4E4942]">
                <span>@{profile.username}</span>
                {viewer.email && <span>· {viewer.email}</span>}
                {(profile.city || profile.region) && (
                  <span className="inline-flex items-center gap-1">
                    · <MapPin className="h-3 w-3 text-[#787168]" />
                    {[profile.city, profile.region].filter(Boolean).join(", ")}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button asChild variant="accent" size="md">
              <Link href="/closet/new">
                <Plus className="h-4 w-4" />
                List a piece
              </Link>
            </Button>
            <Button asChild variant="outline" size="md">
              <Link href="/settings">
                <Settings className="h-4 w-4" />
                Sizes &amp; profile
              </Link>
            </Button>
            <Button asChild variant="ghost" size="md">
              <Link href={`/u/${profile.username}`}>Public wardrobe</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Metrics Grid */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Link
          href="/closet"
          className="rounded-lg border border-[#E4DDD1] bg-white p-5 transition-colors hover:border-[#141210]"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#787168]">
            <span>My Closet</span>
            <Shirt className="h-4 w-4 text-[#D9381E]" />
          </div>
          <p className="mt-3 font-editorial text-3xl text-[#141210]">{availableCount}</p>
          <p className="mt-1 text-xs text-[#4E4942]">
            {myItems.length} total listed
          </p>
        </Link>

        <Link
          href="/exchanges"
          className="rounded-lg border border-[#E4DDD1] bg-white p-5 transition-colors hover:border-[#141210]"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#787168]">
            <span>Needs Reply</span>
            <ArrowLeftRight className="h-4 w-4 text-[#D9381E]" />
          </div>
          <p className="mt-3 font-editorial text-3xl text-[#141210]">
            {incomingActionCount}
          </p>
          <p className="mt-1 text-xs text-[#4E4942]">
            {openProposals.length} open {openProposals.length === 1 ? "proposal" : "proposals"}
          </p>
        </Link>

        <Link
          href="/exchanges"
          className="rounded-lg border border-[#E4DDD1] bg-white p-5 transition-colors hover:border-[#141210]"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#787168]">
            <span>Active Swaps</span>
            <MessageSquare className="h-4 w-4 text-[#D9381E]" />
          </div>
          <p className="mt-3 font-editorial text-3xl text-[#141210]">
            {activeExchanges.length}
          </p>
          <p className="mt-1 text-xs text-[#4E4942]">
            {viewer.unreadMessages} unread {viewer.unreadMessages === 1 ? "message" : "messages"}
          </p>
        </Link>

        <Link
          href={`/u/${profile.username}`}
          className="rounded-lg border border-[#E4DDD1] bg-white p-5 transition-colors hover:border-[#141210]"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#787168]">
            <span>Completed</span>
            <Star className="h-4 w-4 text-[#D9381E]" />
          </div>
          <p className="mt-3 font-editorial text-3xl text-[#141210]">
            {completedExchanges.length}
          </p>
          <p className="mt-1 text-xs text-[#4E4942]">
            {avgRating ? `${avgRating}/5 rating` : "No reviews yet"}
          </p>
        </Link>

        <Link
          href="/wishlist"
          className="col-span-2 lg:col-span-1 rounded-lg border border-[#E4DDD1] bg-white p-5 transition-colors hover:border-[#141210]"
        >
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#787168]">
            <span>Wishlist</span>
            <Heart className="h-4 w-4 text-[#D9381E]" />
          </div>
          <p className="mt-3 font-editorial text-3xl text-[#141210]">{wishIds.length}</p>
          <p className="mt-1 text-xs text-[#4E4942]">Saved garments</p>
        </Link>
      </section>

      {/* Two-column activity: Exchanges & Notifications */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-lg border border-[#E4DDD1] bg-white p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#F2EDE4] pb-3">
            <h2 className="font-editorial text-2xl text-[#141210]">
              Exchange Activity
            </h2>
            <Link
              href="/exchanges"
              className="text-xs font-semibold uppercase tracking-wider text-[#D9381E] hover:underline"
            >
              Open Swap Desk
            </Link>
          </div>

          {openProposals.length === 0 && activeExchanges.length === 0 ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm text-[#4E4942]">
                No pending proposals or active swaps right now.
              </p>
              <Button asChild variant="outline" size="sm">
                <Link href="/explore">Browse member closets</Link>
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-[#F2EDE4]">
              {openProposals.map((p) => {
                const partner =
                  p.proposer_id === userId ? p.recipient : p.proposer;
                const meta = PROPOSAL_STATUS_META[p.status];
                const isYourTurn = p.last_actor_id !== userId;
                return (
                  <Link
                    key={p.id}
                    href="/exchanges"
                    className="flex items-center justify-between gap-4 py-3.5 hover:bg-[#FAF7F2]/60 px-2 rounded transition-colors"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Badge variant={meta.tone}>{meta.label}</Badge>
                        {isYourTurn && <Badge variant="ink">Your turn</Badge>}
                      </div>
                      <p className="text-sm font-medium text-[#141210]">
                        Swap proposal with {partner.display_name} (@{partner.username})
                      </p>
                    </div>
                    <span className="text-xs text-[#787168] shrink-0">
                      {formatRelativeDate(p.updated_at)}
                    </span>
                  </Link>
                );
              })}

              {activeExchanges.slice(0, 3).map((ex) => {
                const meta = EXCHANGE_STATUS_META[ex.status];
                return (
                  <Link
                    key={ex.id}
                    href="/exchanges"
                    className="flex items-center justify-between gap-4 py-3.5 hover:bg-[#FAF7F2]/60 px-2 rounded transition-colors"
                  >
                    <div className="space-y-0.5">
                      <Badge variant={meta.tone}>{meta.label}</Badge>
                      <p className="text-sm font-medium text-[#141210]">
                        {meta.description}
                      </p>
                    </div>
                    <span className="text-xs text-[#787168] shrink-0">
                      {formatRelativeDate(ex.updated_at)}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-lg border border-[#E4DDD1] bg-white p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#F2EDE4] pb-3">
            <h2 className="font-editorial text-2xl text-[#141210]">
              Notifications
            </h2>
            <Link
              href="/notifications"
              className="text-xs font-semibold uppercase tracking-wider text-[#D9381E] hover:underline"
            >
              View all ({viewer.unreadNotifications} unread)
            </Link>
          </div>

          {recentNotifications.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <Bell className="mx-auto h-6 w-6 text-[#787168]" />
              <p className="text-sm text-[#4E4942]">You&apos;re all caught up.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F2EDE4]">
              {recentNotifications.map((n) => (
                <li key={n.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#141210]">{n.title}</span>
                    <span className="text-[11px] text-[#787168]">
                      {formatRelativeDate(n.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-[#4E4942] line-clamp-2">{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Personalized Matches */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
              <Sparkles className="h-3.5 w-3.5" />
              Matched To Your Profile
            </p>
            <h2 className="font-editorial text-3xl text-[#141210]">
              Recommended from member closets
            </h2>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/explore">
              Explore all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        {topMatches.length === 0 ? (
          <div className="rounded-lg border border-[#E4DDD1] bg-white p-8 text-center text-sm text-[#4E4942]">
            No listings from other members are available right now. Check back soon or{" "}
            <Link href="/closet/new" className="font-medium text-[#D9381E] underline">
              add items to your closet
            </Link>
            .
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {topMatches.map(({ item, match }) => (
              <ClothingCard
                key={item.id}
                item={item}
                viewerId={userId}
                match={match}
                initialWishlisted={wishSet.has(item.id)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <ListingGridSkeleton count={3} />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
