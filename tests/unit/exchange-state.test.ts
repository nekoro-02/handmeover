import { describe, expect, it } from "vitest";
import { getExchangeActions, getProposalActions } from "@/lib/exchange-state";

describe("Exchange proposal turn-based state machine", () => {
  const proposer = "user-a";
  const recipient = "user-b";

  it("allows recipient (not proposer) to accept, counter, or decline a pending proposal", () => {
    const proposal = {
      status: "pending" as const,
      proposer_id: proposer,
      recipient_id: recipient,
      last_actor_id: proposer,
    };

    const recipientActions = getProposalActions(proposal, recipient);
    expect(recipientActions.canAccept).toBe(true);
    expect(recipientActions.canCounter).toBe(true);
    expect(recipientActions.canDecline).toBe(true);
    expect(recipientActions.waitingOnPartner).toBe(false);

    const proposerActions = getProposalActions(proposal, proposer);
    expect(proposerActions.canAccept).toBe(false);
    expect(proposerActions.canCounter).toBe(false);
    expect(proposerActions.canCancel).toBe(true);
    expect(proposerActions.waitingOnPartner).toBe(true);
  });

  it("flips turn back to proposer after recipient sends a counter-proposal", () => {
    const counterProposal = {
      status: "counter_proposed" as const,
      proposer_id: proposer,
      recipient_id: recipient,
      last_actor_id: recipient,
    };

    const proposerActions = getProposalActions(counterProposal, proposer);
    expect(proposerActions.canAccept).toBe(true);
    expect(proposerActions.canCounter).toBe(true);
    expect(proposerActions.canDecline).toBe(true);

    const recipientActions = getProposalActions(counterProposal, recipient);
    expect(recipientActions.canAccept).toBe(false);
    expect(recipientActions.waitingOnPartner).toBe(true);
  });

  it("blocks all actions for third-party users (ownership restriction)", () => {
    const proposal = {
      status: "pending" as const,
      proposer_id: proposer,
      recipient_id: recipient,
      last_actor_id: proposer,
    };

    const outsider = getProposalActions(proposal, "user-c");
    expect(outsider).toEqual({
      canAccept: false,
      canCounter: false,
      canDecline: false,
      canCancel: false,
      waitingOnPartner: false,
    });
  });
});

describe("Exchange lifecycle and review eligibility", () => {
  const init = "user-a";
  const recip = "user-b";

  it("requires confirmation before completion and unlocks review only after completed", () => {
    const accepted = {
      status: "accepted" as const,
      initiator_id: init,
      recipient_id: recip,
      initiator_confirmed: true,
      recipient_confirmed: false,
      initiator_completed: false,
      recipient_completed: false,
    };

    expect(getExchangeActions(accepted, init).canConfirm).toBe(false);
    expect(getExchangeActions(accepted, recip).canConfirm).toBe(true);
    expect(getExchangeActions(accepted, recip).canComplete).toBe(false);
    expect(getExchangeActions(accepted, recip).canReview).toBe(false);

    const confirmed = {
      ...accepted,
      status: "confirmed" as const,
      recipient_confirmed: true,
    };
    expect(getExchangeActions(confirmed, init).canStartHandover).toBe(true);
    expect(getExchangeActions(confirmed, init).canComplete).toBe(true);

    const completed = {
      ...confirmed,
      status: "completed" as const,
      initiator_completed: true,
      recipient_completed: true,
    };
    expect(getExchangeActions(completed, init, false).canReview).toBe(true);
    expect(getExchangeActions(completed, init, true).canReview).toBe(false);
    expect(getExchangeActions(completed, init, false).canCancel).toBe(false);
  });
});
