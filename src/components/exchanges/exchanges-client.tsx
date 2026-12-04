"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Clock,
  MessageSquare,
  Star,
  X,
} from "lucide-react";
import {
  EXCHANGE_STATUS_META,
  PROPOSAL_STATUS_META,
  getExchangeActions,
  getProposalActions,
} from "@/lib/exchange-state";
import { cn, formatDateTime, formatRelativeDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CounterProposalDialog } from "@/components/exchanges/counter-proposal-dialog";
import { ReviewDialog } from "@/components/exchanges/review-dialog";
import { toast } from "sonner";
import type {
  ClothingItemWithRelations,
  Exchange,
  ExchangeEvent,
  ExchangeProposal,
  ExchangeProposalItem,
  Profile,
} from "@/types/database";

export interface HydratedProposal extends ExchangeProposal {
  proposer: Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
  recipient: Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
  items: (ExchangeProposalItem & { item: ClothingItemWithRelations })[];
  events: ExchangeEvent[];
  conversation_id: string | null;
}

export interface HydratedExchange extends Exchange {
  initiator: Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
  recipient: Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
  proposal: HydratedProposal;
  events: ExchangeEvent[];
  conversation_id: string | null;
  viewer_has_reviewed: boolean;
}

interface ExchangesClientProps {
  viewerId: string;
  proposals: HydratedProposal[];
  exchanges: HydratedExchange[];
}

type TabKey = "incoming" | "outgoing" | "active" | "completed" | "closed";

export function ExchangesClient({
  viewerId,
  proposals,
  exchanges,
}: ExchangesClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabKey>("incoming");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [counterTarget, setCounterTarget] = useState<HydratedProposal | null>(null);
  const [reviewTarget, setReviewTarget] = useState<HydratedExchange | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const incomingProposals = proposals.filter(
    (p) =>
      p.recipient_id === viewerId &&
      (p.status === "pending" || p.status === "counter_proposed")
  );
  const outgoingProposals = proposals.filter(
    (p) =>
      p.proposer_id === viewerId &&
      (p.status === "pending" || p.status === "counter_proposed")
  );
  const activeExchanges = exchanges.filter(
    (e) => e.status === "accepted" || e.status === "confirmed" || e.status === "in_progress"
  );
  const completedExchanges = exchanges.filter((e) => e.status === "completed");
  const closedItemsCount =
    proposals.filter((p) => p.status === "declined" || p.status === "cancelled").length +
    exchanges.filter((e) => e.status === "cancelled").length;

  async function runAction(
    id: string,
    body: Record<string, unknown>,
    successMessage: string,
    afterSuccess?: () => void
  ) {
    setBusyId(id);
    try {
      const res = await fetch("/api/exchanges/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Action failed");
      afterSuccess?.();
      toast.success(successMessage);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  function renderItemStrip(items: (ExchangeProposalItem & { item: ClothingItemWithRelations })[]) {
    return (
      <div className="space-y-2">
        {items.map((pi) => {
          const thumb = pi.item?.images?.[0];
          return (
            <Link
              key={pi.id}
              href={`/items/${pi.item_id}`}
              className="flex items-center gap-3 rounded-md border border-[#E4DDD1] bg-[#FAF7F2] p-2 hover:border-[#141210] transition-colors"
            >
              <div className="h-12 w-10 shrink-0 overflow-hidden rounded bg-[#F2EDE4]">
                {thumb && (
                  <img
                    src={thumb.public_url}
                    alt={pi.item.title}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#141210]">
                  {pi.item?.title ?? "Listing"}
                </p>
                <p className="text-xs text-[#787168]">Size {pi.item?.size}</p>
              </div>
            </Link>
          );
        })}
      </div>
    );
  }

  function renderTimeline(events: ExchangeEvent[]) {
    if (!events || events.length === 0) return null;
    return (
      <details className="rounded-md border border-[#F2EDE4] bg-[#FAF7F2]/60 px-3.5 py-2.5">
        <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-[#4E4942]">
          Activity Timeline ({events.length})
        </summary>
        <ul className="mt-3 space-y-2 border-l border-[#CFC5B4] pl-3">
          {events.map((ev) => (
            <li key={ev.id} className="text-xs text-[#4E4942]">
              <span className="font-medium text-[#141210]">{ev.summary}</span>
              <span className="ml-2 text-[#787168]">{formatDateTime(ev.created_at)}</span>
            </li>
          ))}
        </ul>
      </details>
    );
  }

  function renderProposalCard(proposal: HydratedProposal) {
    const meta = PROPOSAL_STATUS_META[proposal.status];
    const actions = getProposalActions(proposal, viewerId);
    const partner =
      proposal.proposer_id === viewerId ? proposal.recipient : proposal.proposer;
    const offered = proposal.items.filter((i) => i.side === "offered");
    const requested = proposal.items.filter((i) => i.side === "requested");

    return (
      <div
        key={proposal.id}
        className="rounded-lg border border-[#E4DDD1] bg-white p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F2EDE4] pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={meta.tone}>{meta.label}</Badge>
              <span className="text-xs text-[#787168]">
                Updated {formatRelativeDate(proposal.updated_at)}
              </span>
            </div>
            <p className="text-sm text-[#4E4942]">
              With{" "}
              <Link
                href={`/u/${partner.username}`}
                className="font-semibold text-[#141210] hover:text-[#D9381E]"
              >
                {partner.display_name} (@{partner.username})
              </Link>
              {" · "}
              {meta.description}
            </p>
          </div>

          {proposal.conversation_id && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/messages?c=${proposal.conversation_id}`}>
                <MessageSquare className="h-3.5 w-3.5" />
                Message
              </Link>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#787168]">
              {proposal.proposer_id === viewerId ? "You offer" : `${proposal.proposer.display_name} offers`}
            </p>
            {renderItemStrip(offered)}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#787168]">
              {proposal.recipient_id === viewerId ? "From your closet" : "You receive"}
            </p>
            {renderItemStrip(requested)}
          </div>
        </div>

        {(proposal.message || proposal.counter_message) && (
          <div className="rounded-md bg-[#FAF7F2] px-4 py-3 text-sm text-[#4E4942] space-y-1">
            {proposal.message && (
              <p>
                <span className="font-semibold text-[#141210]">Initial note:</span>{" "}
                {proposal.message}
              </p>
            )}
            {proposal.counter_message && (
              <p>
                <span className="font-semibold text-[#D9381E]">Counter note:</span>{" "}
                {proposal.counter_message}
              </p>
            )}
          </div>
        )}

        {renderTimeline(proposal.events)}

        {(actions.canAccept ||
          actions.canCounter ||
          actions.canDecline ||
          actions.canCancel ||
          actions.waitingOnPartner) && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F2EDE4] pt-4">
            <div className="text-xs text-[#787168]">
              {actions.waitingOnPartner && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  Waiting for @{partner.username} to respond
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {actions.canAccept && (
                <Button
                  type="button"
                  variant="accent"
                  size="sm"
                  disabled={busyId === proposal.id}
                  onClick={() =>
                    runAction(
                      proposal.id,
                      { action: "accept", proposalId: proposal.id },
                      "Proposal accepted! Items reserved.",
                      () => setActiveTab("active")
                    )
                  }
                >
                  <Check className="h-3.5 w-3.5" />
                  Accept proposal
                </Button>
              )}

              {actions.canCounter && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busyId === proposal.id}
                  onClick={() => setCounterTarget(proposal)}
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Counter-propose
                </Button>
              )}

              {actions.canDecline && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-[#9E1C1C]"
                  disabled={busyId === proposal.id}
                  onClick={() =>
                    setConfirmAction({
                      title: "Decline proposal?",
                      description: "This will close the proposal and notify the other member.",
                      onConfirm: async () => {
                        await runAction(
                          proposal.id,
                          { action: "decline", proposalId: proposal.id },
                          "Proposal declined"
                        );
                        setConfirmAction(null);
                      },
                    })
                  }
                >
                  <X className="h-3.5 w-3.5" />
                  Decline
                </Button>
              )}

              {actions.canCancel && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busyId === proposal.id}
                  onClick={() =>
                    setConfirmAction({
                      title: "Withdraw proposal?",
                      description: "Are you sure you want to cancel this exchange proposal?",
                      onConfirm: async () => {
                        await runAction(
                          proposal.id,
                          { action: "cancel_proposal", proposalId: proposal.id },
                          "Proposal cancelled"
                        );
                        setConfirmAction(null);
                      },
                    })
                  }
                >
                  Cancel proposal
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  function renderExchangeCard(ex: HydratedExchange) {
    const meta = EXCHANGE_STATUS_META[ex.status];
    const actions = getExchangeActions(ex, viewerId, ex.viewer_has_reviewed);
    const partner = ex.initiator_id === viewerId ? ex.recipient : ex.initiator;
    const offered = ex.proposal.items.filter((i) => i.side === "offered");
    const requested = ex.proposal.items.filter((i) => i.side === "requested");

    return (
      <div
        key={ex.id}
        className="rounded-lg border border-[#E4DDD1] bg-white p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F2EDE4] pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={meta.tone}>{meta.label}</Badge>
              <span className="text-xs text-[#787168]">
                Updated {formatRelativeDate(ex.updated_at)}
              </span>
            </div>
            <p className="text-sm text-[#4E4942]">
              Exchange with{" "}
              <Link
                href={`/u/${partner.username}`}
                className="font-semibold text-[#141210] hover:text-[#D9381E]"
              >
                {partner.display_name} (@{partner.username})
              </Link>
              {" · "}
              {meta.description}
            </p>
          </div>

          {ex.conversation_id && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/messages?c=${ex.conversation_id}`}>
                <MessageSquare className="h-3.5 w-3.5" />
                Open chat
              </Link>
            </Button>
          )}
        </div>

        {/* Dual confirmation progress */}
        <div className="grid grid-cols-1 gap-2 rounded-md border border-[#E4DDD1] bg-[#FAF7F2] p-3.5 text-xs sm:grid-cols-2">
          <div>
            <span className="font-semibold text-[#141210]">Agreement confirmation: </span>
            <span className="text-[#4E4942]">
              {ex.initiator_confirmed && ex.recipient_confirmed
                ? "Confirmed by both parties"
                : `${(ex.initiator_confirmed ? 1 : 0) + (ex.recipient_confirmed ? 1 : 0)}/2 confirmed`}
            </span>
          </div>
          <div>
            <span className="font-semibold text-[#141210]">Completion receipt: </span>
            <span className="text-[#4E4942]">
              {ex.initiator_completed && ex.recipient_completed
                ? "Completed by both parties"
                : `${(ex.initiator_completed ? 1 : 0) + (ex.recipient_completed ? 1 : 0)}/2 marked received`}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#787168]">
              {ex.initiator.display_name}&apos;s side
            </p>
            {renderItemStrip(offered)}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#787168]">
              {ex.recipient.display_name}&apos;s side
            </p>
            {renderItemStrip(requested)}
          </div>
        </div>

        {renderTimeline(ex.events)}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#F2EDE4] pt-4">
          {actions.canConfirm && (
            <Button
              type="button"
              variant="accent"
              size="sm"
              disabled={busyId === ex.id}
              onClick={() =>
                runAction(
                  ex.id,
                  { action: "confirm", exchangeId: ex.id },
                  "Exchange confirmed on your side"
                )
              }
            >
              Confirm exchange
            </Button>
          )}

          {actions.canStartHandover && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busyId === ex.id}
              onClick={() =>
                runAction(
                  ex.id,
                  { action: "start_handover", exchangeId: ex.id },
                  "Handover marked in progress"
                )
              }
            >
              Start handover
            </Button>
          )}

          {actions.canComplete && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={busyId === ex.id}
              onClick={() =>
                runAction(
                  ex.id,
                  { action: "complete", exchangeId: ex.id },
                  "Completion confirmed!"
                )
              }
            >
              <Check className="h-3.5 w-3.5" />
              Confirm receipt & complete
            </Button>
          )}

          {actions.canReview && (
            <Button
              type="button"
              variant="accent"
              size="sm"
              onClick={() => setReviewTarget(ex)}
            >
              <Star className="h-3.5 w-3.5" />
              Leave a review
            </Button>
          )}

          {actions.canCancel && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-[#9E1C1C]"
              disabled={busyId === ex.id}
              onClick={() =>
                setConfirmAction({
                  title: "Cancel exchange?",
                  description:
                    "Cancelling will release the reserved garments back to available status.",
                  onConfirm: async () => {
                    await runAction(
                      ex.id,
                      { action: "cancel_exchange", exchangeId: ex.id },
                      "Exchange cancelled and items released"
                    );
                    setConfirmAction(null);
                  },
                })
              }
            >
              Cancel exchange
            </Button>
          )}
        </div>
      </div>
    );
  }

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "incoming", label: "Incoming", count: incomingProposals.length },
    { key: "outgoing", label: "Outgoing", count: outgoingProposals.length },
    { key: "active", label: "Active swaps", count: activeExchanges.length },
    { key: "completed", label: "Completed", count: completedExchanges.length },
    { key: "closed", label: "Declined / Cancelled", count: closedItemsCount },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-[#E4DDD1] pb-4">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              activeTab === tab.key
                ? "border-[#141210] bg-[#141210] text-[#FAF7F2]"
                : "border-[#CFC5B4] bg-white text-[#4E4942] hover:border-[#141210]"
            )}
          >
            <span>{tab.label}</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                activeTab === tab.key
                  ? "bg-[#D9381E] text-white"
                  : "bg-[#F2EDE4] text-[#4E4942]"
              )}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {activeTab === "incoming" &&
        (incomingProposals.length === 0 ? (
          <EmptyBox
            title="No incoming proposals"
            body="When another member offers pieces for something in your closet, it will appear here."
          />
        ) : (
          <div className="space-y-4">{incomingProposals.map(renderProposalCard)}</div>
        ))}

      {activeTab === "outgoing" &&
        (outgoingProposals.length === 0 ? (
          <EmptyBox
            title="No outgoing proposals"
            body="Explore member closets and propose an exchange when a piece catches your eye."
            cta={{ href: "/explore", label: "Explore the closet" }}
          />
        ) : (
          <div className="space-y-4">{outgoingProposals.map(renderProposalCard)}</div>
        ))}

      {activeTab === "active" &&
        (activeExchanges.length === 0 ? (
          <EmptyBox
            title="No active exchanges"
            body="Accepted proposals move here while you confirm, coordinate handover, and complete the swap."
          />
        ) : (
          <div className="space-y-4">{activeExchanges.map(renderExchangeCard)}</div>
        ))}

      {activeTab === "completed" &&
        (completedExchanges.length === 0 ? (
          <EmptyBox
            title="No completed exchanges yet"
            body="Once both parties confirm receipt on an exchange, it will be recorded here."
          />
        ) : (
          <div className="space-y-4">{completedExchanges.map(renderExchangeCard)}</div>
        ))}

      {activeTab === "closed" &&
        (closedItemsCount === 0 ? (
          <EmptyBox
            title="No declined or cancelled history"
            body="Closed proposals and cancelled exchanges appear here for reference."
          />
        ) : (
          <div className="space-y-4">
            {proposals
              .filter((p) => p.status === "declined" || p.status === "cancelled")
              .map(renderProposalCard)}
            {exchanges
              .filter((e) => e.status === "cancelled")
              .map(renderExchangeCard)}
          </div>
        ))}

      {counterTarget && (
        <CounterProposalDialog
          key={counterTarget.id}
          open={Boolean(counterTarget)}
          onOpenChange={(open) => !open && setCounterTarget(null)}
          proposalId={counterTarget.id}
          proposerId={counterTarget.proposer_id}
          recipientId={counterTarget.recipient_id}
          initialOfferedIds={counterTarget.items
            .filter((i) => i.side === "offered")
            .map((i) => i.item_id)}
          initialRequestedIds={counterTarget.items
            .filter((i) => i.side === "requested")
            .map((i) => i.item_id)}
          onSuccess={() => router.refresh()}
        />
      )}

      {reviewTarget && (
        <ReviewDialog
          open={Boolean(reviewTarget)}
          onOpenChange={(open) => !open && setReviewTarget(null)}
          exchangeId={reviewTarget.id}
          reviewerId={viewerId}
          revieweeId={
            reviewTarget.initiator_id === viewerId
              ? reviewTarget.recipient_id
              : reviewTarget.initiator_id
          }
          partnerName={
            reviewTarget.initiator_id === viewerId
              ? reviewTarget.recipient.display_name
              : reviewTarget.initiator.display_name
          }
          onSuccess={() => router.refresh()}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title={confirmAction?.title ?? ""}
        description={confirmAction?.description ?? ""}
        loading={Boolean(busyId)}
        onConfirm={() => confirmAction?.onConfirm()}
      />
    </div>
  );
}

function EmptyBox({
  title,
  body,
  cta,
}: {
  title: string;
  body: string;
  cta?: { href: string; label: string };
}) {
  return (
    <div className="rounded-lg border border-[#E4DDD1] bg-white p-10 text-center space-y-3">
      <h2 className="font-editorial text-2xl text-[#141210]">{title}</h2>
      <p className="mx-auto max-w-md text-sm text-[#4E4942]">{body}</p>
      {cta && (
        <Button asChild variant="accent" size="sm" className="mt-2">
          <Link href={cta.href}>{cta.label}</Link>
        </Button>
      )}
    </div>
  );
}
