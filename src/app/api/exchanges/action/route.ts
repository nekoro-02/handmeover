import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("accept"),
    proposalId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("counter"),
    proposalId: z.string().uuid(),
    offeredItemIds: z.array(z.string().uuid()).min(1).max(6),
    requestedItemIds: z.array(z.string().uuid()).min(1).max(6),
    counterMessage: z.string().trim().max(800).optional(),
  }),
  z.object({
    action: z.literal("decline"),
    proposalId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("cancel_proposal"),
    proposalId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("confirm"),
    exchangeId: z.string().uuid(),
    handoverNotes: z.string().trim().max(1000).optional(),
  }),
  z.object({
    action: z.literal("start_handover"),
    exchangeId: z.string().uuid(),
    handoverNotes: z.string().trim().max(1000).optional(),
  }),
  z.object({
    action: z.literal("complete"),
    exchangeId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("cancel_exchange"),
    exchangeId: z.string().uuid(),
  }),
]);

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const rl = checkRateLimit(`exchange_action:${user.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid action payload" },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  let errorMsg: string | null = null;

  switch (payload.action) {
    case "accept": {
      const { error } = await supabase.rpc("accept_exchange_proposal", {
        p_proposal_id: payload.proposalId,
      });
      errorMsg = error?.message ?? null;
      break;
    }
    case "counter": {
      const { error } = await supabase.rpc("counter_exchange_proposal", {
        p_proposal_id: payload.proposalId,
        p_offered_item_ids: payload.offeredItemIds,
        p_requested_item_ids: payload.requestedItemIds,
        p_counter_message: payload.counterMessage || null,
      });
      errorMsg = error?.message ?? null;
      break;
    }
    case "decline": {
      const { error } = await supabase.rpc("decline_or_cancel_proposal", {
        p_proposal_id: payload.proposalId,
        p_action: "decline",
      });
      errorMsg = error?.message ?? null;
      break;
    }
    case "cancel_proposal": {
      const { error } = await supabase.rpc("decline_or_cancel_proposal", {
        p_proposal_id: payload.proposalId,
        p_action: "cancel",
      });
      errorMsg = error?.message ?? null;
      break;
    }
    case "confirm": {
      const { error } = await supabase.rpc("confirm_exchange", {
        p_exchange_id: payload.exchangeId,
        p_handover_notes: payload.handoverNotes || null,
      });
      errorMsg = error?.message ?? null;
      break;
    }
    case "start_handover": {
      const { error } = await supabase.rpc("start_exchange_handover", {
        p_exchange_id: payload.exchangeId,
        p_handover_notes: payload.handoverNotes || null,
      });
      errorMsg = error?.message ?? null;
      break;
    }
    case "complete": {
      const { error } = await supabase.rpc("complete_exchange", {
        p_exchange_id: payload.exchangeId,
      });
      errorMsg = error?.message ?? null;
      break;
    }
    case "cancel_exchange": {
      const { error } = await supabase.rpc("cancel_exchange", {
        p_exchange_id: payload.exchangeId,
      });
      errorMsg = error?.message ?? null;
      break;
    }
  }

  if (errorMsg) {
    return NextResponse.json({ error: errorMsg }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
