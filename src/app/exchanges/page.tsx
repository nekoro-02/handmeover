import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/queries";
import {
  ExchangesClient,
  type HydratedExchange,
  type HydratedProposal,
} from "@/components/exchanges/exchanges-client";
import type { ExchangeEvent } from "@/types/database";

export const metadata = {
  title: "My Exchanges",
};

async function ExchangesContent() {
  const viewer = await getViewerContext();
  if (!viewer.userId) redirect("/login?next=/exchanges");

  const supabase = await createClient();
  if (!supabase) return null;

  const [proposalsRes, exchangesRes, eventsRes, convsRes, myReviewsRes] = await Promise.all([
    supabase
      .from("exchange_proposals")
      .select(
        `
        *,
        proposer:profiles!exchange_proposals_proposer_id_fkey(id, username, display_name, avatar_url),
        recipient:profiles!exchange_proposals_recipient_id_fkey(id, username, display_name, avatar_url),
        items:exchange_proposal_items(
          *,
          item:clothing_items(
            *,
            images:clothing_item_images(*)
          )
        )
      `
      )
      .or(`proposer_id.eq.${viewer.userId},recipient_id.eq.${viewer.userId}`)
      .order("updated_at", { ascending: false }),
    supabase
      .from("exchanges")
      .select(
        `
        *,
        initiator:profiles!exchanges_initiator_id_fkey(id, username, display_name, avatar_url),
        recipient:profiles!exchanges_recipient_id_fkey(id, username, display_name, avatar_url)
      `
      )
      .or(`initiator_id.eq.${viewer.userId},recipient_id.eq.${viewer.userId}`)
      .order("updated_at", { ascending: false }),
    supabase
      .from("exchange_events")
      .select("*")
      .order("created_at", { ascending: true }),
    supabase.from("conversations").select("id, proposal_id, exchange_id"),
    supabase.from("reviews").select("exchange_id").eq("reviewer_id", viewer.userId),
  ]);

  const events = (eventsRes.data ?? []) as ExchangeEvent[];
  const convByProposal = new Map<string, string>();
  const convByExchange = new Map<string, string>();
  for (const c of convsRes.data ?? []) {
    if (c.proposal_id) convByProposal.set(c.proposal_id, c.id);
    if (c.exchange_id) convByExchange.set(c.exchange_id, c.id);
  }

  const reviewedExchangeIds = new Set(
    (myReviewsRes.data ?? []).map((r: { exchange_id: string }) => r.exchange_id)
  );

  const hydratedProposals: HydratedProposal[] = (
    (proposalsRes.data ?? []) as unknown as HydratedProposal[]
  ).map((p) => ({
    ...p,
    events: events.filter((e) => e.proposal_id === p.id),
    conversation_id: convByProposal.get(p.id) ?? null,
  }));

  const proposalMap = new Map(hydratedProposals.map((p) => [p.id, p]));

  const hydratedExchanges: HydratedExchange[] = (exchangesRes.data ?? [])
    .map((ex) => {
      const proposal = proposalMap.get(ex.proposal_id);
      if (!proposal) return null;
      return {
        ...(ex as unknown as HydratedExchange),
        proposal,
        events: events.filter((e) => e.exchange_id === ex.id || e.proposal_id === ex.proposal_id),
        conversation_id: convByExchange.get(ex.id) ?? proposal.conversation_id,
        viewer_has_reviewed: reviewedExchangeIds.has(ex.id),
      };
    })
    .filter((x): x is HydratedExchange => Boolean(x));

  return (
    <ExchangesClient
      viewerId={viewer.userId}
      proposals={hydratedProposals}
      exchanges={hydratedExchanges}
    />
  );
}

export default function ExchangesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="border-b border-[#E4DDD1] pb-6 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
          Swap Desk
        </p>
        <h1 className="font-editorial text-4xl text-[#141210]">My Exchanges</h1>
        <p className="text-sm text-[#4E4942]">
          Track proposals, counter-offers, active handovers, and completed swaps.
        </p>
      </div>

      <Suspense fallback={<div className="py-12 text-sm text-[#4E4942]">Loading exchanges...</div>}>
        <ExchangesContent />
      </Suspense>
    </div>
  );
}
