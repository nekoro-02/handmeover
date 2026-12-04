import type { Exchange, ExchangeProposal, ExchangeStatus, ProposalStatus } from "@/types/database";

export interface StatusMeta {
  label: string;
  description: string;
  tone: "neutral" | "accent" | "success" | "warning" | "danger";
}

export const PROPOSAL_STATUS_META: Record<ProposalStatus, StatusMeta> = {
  pending: {
    label: "Pending",
    description: "Awaiting a response on the initial offer",
    tone: "warning",
  },
  counter_proposed: {
    label: "Counter-proposed",
    description: "Items were adjusted — awaiting response",
    tone: "accent",
  },
  accepted: {
    label: "Accepted",
    description: "Items are reserved and ready to confirm",
    tone: "success",
  },
  declined: {
    label: "Declined",
    description: "The proposal was declined",
    tone: "danger",
  },
  cancelled: {
    label: "Cancelled",
    description: "The proposal was withdrawn",
    tone: "neutral",
  },
};

export const EXCHANGE_STATUS_META: Record<ExchangeStatus, StatusMeta> = {
  accepted: {
    label: "Accepted",
    description: "Both parties need to confirm to lock in the exchange",
    tone: "warning",
  },
  confirmed: {
    label: "Confirmed",
    description: "Both parties confirmed — arrange handover details",
    tone: "accent",
  },
  in_progress: {
    label: "In progress",
    description: "Handover is underway",
    tone: "accent",
  },
  completed: {
    label: "Completed",
    description: "Both parties confirmed receipt",
    tone: "success",
  },
  cancelled: {
    label: "Cancelled",
    description: "Exchange cancelled; reserved pieces released",
    tone: "neutral",
  },
};

export interface ProposalActionSet {
  canAccept: boolean;
  canCounter: boolean;
  canDecline: boolean;
  canCancel: boolean;
  waitingOnPartner: boolean;
}

export function getProposalActions(
  proposal: Pick<ExchangeProposal, "status" | "proposer_id" | "recipient_id" | "last_actor_id">,
  viewerId: string
): ProposalActionSet {
  const isParticipant = viewerId === proposal.proposer_id || viewerId === proposal.recipient_id;
  if (!isParticipant || (proposal.status !== "pending" && proposal.status !== "counter_proposed")) {
    return {
      canAccept: false,
      canCounter: false,
      canDecline: false,
      canCancel: false,
      waitingOnPartner: false,
    };
  }

  const isMyTurn = proposal.last_actor_id !== viewerId;

  return {
    canAccept: isMyTurn,
    canCounter: isMyTurn,
    canDecline: isMyTurn,
    canCancel: proposal.last_actor_id === viewerId || proposal.proposer_id === viewerId,
    waitingOnPartner: !isMyTurn,
  };
}

export interface ExchangeActionSet {
  canConfirm: boolean;
  canStartHandover: boolean;
  canComplete: boolean;
  canCancel: boolean;
  canReview: boolean;
  viewerHasConfirmed: boolean;
  viewerHasCompleted: boolean;
}

export function getExchangeActions(
  exchange: Pick<
    Exchange,
    | "status"
    | "initiator_id"
    | "recipient_id"
    | "initiator_confirmed"
    | "recipient_confirmed"
    | "initiator_completed"
    | "recipient_completed"
  >,
  viewerId: string,
  hasAlreadyReviewed = false
): ExchangeActionSet {
  const isInitiator = viewerId === exchange.initiator_id;
  const isRecipient = viewerId === exchange.recipient_id;
  if (!isInitiator && !isRecipient) {
    return {
      canConfirm: false,
      canStartHandover: false,
      canComplete: false,
      canCancel: false,
      canReview: false,
      viewerHasConfirmed: false,
      viewerHasCompleted: false,
    };
  }

  const viewerHasConfirmed = isInitiator
    ? exchange.initiator_confirmed
    : exchange.recipient_confirmed;
  const viewerHasCompleted = isInitiator
    ? exchange.initiator_completed
    : exchange.recipient_completed;

  return {
    canConfirm: exchange.status === "accepted" && !viewerHasConfirmed,
    canStartHandover: exchange.status === "confirmed",
    canComplete:
      (exchange.status === "confirmed" || exchange.status === "in_progress") &&
      !viewerHasCompleted,
    canCancel:
      exchange.status === "accepted" ||
      exchange.status === "confirmed" ||
      exchange.status === "in_progress",
    canReview: exchange.status === "completed" && !hasAlreadyReviewed,
    viewerHasConfirmed,
    viewerHasCompleted,
  };
}
