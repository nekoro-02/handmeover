import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/queries";
import {
  MessagesClient,
  type ConversationThread,
} from "@/components/messages/messages-client";
import type { Message, Profile } from "@/types/database";

export const metadata = {
  title: "Messages",
};

async function MessagesContent({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const params = await searchParams;
  const viewer = await getViewerContext();
  if (!viewer.userId) redirect("/login?next=/messages");

  const supabase = await createClient();
  if (!supabase) return null;

  const { data: myParts } = await supabase
    .from("conversation_participants")
    .select("conversation_id, last_read_at")
    .eq("user_id", viewer.userId);

  const convIds = (myParts ?? []).map((p) => p.conversation_id);
  let threads: ConversationThread[] = [];
  let initialMessages: Message[] = [];
  let selectedId: string | null = null;

  if (convIds.length > 0) {
    const [convsRes, allPartsRes, allMsgsRes] = await Promise.all([
      supabase
        .from("conversations")
        .select("*")
        .in("id", convIds)
        .order("updated_at", { ascending: false }),
      supabase
        .from("conversation_participants")
        .select(
          "conversation_id, user_id, last_read_at, profile:profiles!conversation_participants_user_id_fkey(id, username, display_name, avatar_url)"
        )
        .in("conversation_id", convIds),
      supabase
        .from("messages")
        .select("*")
        .in("conversation_id", convIds)
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

    const myReadMap = new Map(
      (myParts ?? []).map((p) => [p.conversation_id, p.last_read_at])
    );

    const partnerByConv = new Map<
      string,
      Pick<Profile, "id" | "username" | "display_name" | "avatar_url">
    >();
    for (const part of allPartsRes.data ?? []) {
      const row = part as unknown as {
        conversation_id: string;
        user_id: string;
        profile: Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
      };
      if (row.user_id !== viewer.userId && row.profile) {
        partnerByConv.set(row.conversation_id, row.profile);
      }
    }

    const latestByConv = new Map<string, Message>();
    for (const msg of (allMsgsRes.data ?? []) as Message[]) {
      if (!latestByConv.has(msg.conversation_id)) {
        latestByConv.set(msg.conversation_id, msg);
      }
    }

    threads = (convsRes.data ?? [])
      .map((conv) => {
        const partner = partnerByConv.get(conv.id);
        if (!partner) return null;
        const lastMsg = latestByConv.get(conv.id) ?? null;
        const lastRead = myReadMap.get(conv.id) ?? conv.created_at;
        const unread = Boolean(
          lastMsg &&
            lastMsg.sender_id !== viewer.userId &&
            new Date(lastMsg.created_at) > new Date(lastRead)
        );
        return {
          id: conv.id,
          proposal_id: conv.proposal_id,
          exchange_id: conv.exchange_id,
          updated_at: conv.updated_at,
          partner,
          last_read_at: lastRead,
          last_message: lastMsg,
          unread,
        } satisfies ConversationThread;
      })
      .filter((t): t is ConversationThread => Boolean(t));

    selectedId =
      params.c && threads.some((t) => t.id === params.c)
        ? params.c
        : (threads[0]?.id ?? null);

    if (selectedId) {
      const { data: threadMsgs } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", selectedId)
        .order("created_at", { ascending: true });
      initialMessages = (threadMsgs ?? []) as Message[];

      await supabase
        .from("conversation_participants")
        .update({ last_read_at: new Date().toISOString() })
        .eq("conversation_id", selectedId)
        .eq("user_id", viewer.userId);

      threads = threads.map((t) =>
        t.id === selectedId ? { ...t, unread: false } : t
      );
    }
  }

  return (
    <MessagesClient
      viewerId={viewer.userId}
      initialThreads={threads}
      initialSelectedId={selectedId}
      initialMessages={initialMessages}
    />
  );
}

export default function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="border-b border-[#E4DDD1] pb-5 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
          Exchange Chat
        </p>
        <h1 className="font-editorial text-4xl text-[#141210]">Messages</h1>
      </div>

      <Suspense fallback={<div className="py-12 text-sm text-[#4E4942]">Loading messages...</div>}>
        <MessagesContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
