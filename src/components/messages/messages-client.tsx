"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { messageSchema } from "@/lib/validation";
import { cn, formatDateTime, formatRelativeDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import type { Message, Profile } from "@/types/database";

export interface ConversationThread {
  id: string;
  proposal_id: string | null;
  exchange_id: string | null;
  updated_at: string;
  partner: Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
  last_read_at: string;
  last_message: Message | null;
  unread: boolean;
}

interface MessagesClientProps {
  viewerId: string;
  initialThreads: ConversationThread[];
  initialSelectedId: string | null;
  initialMessages: Message[];
}

export function MessagesClient({
  viewerId,
  initialThreads,
  initialSelectedId,
  initialMessages,
}: MessagesClientProps) {
  const [threads, setThreads] = useState<ConversationThread[]>(initialThreads);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [loadingThread, setLoadingThread] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeThread = threads.find((t) => t.id === selectedId) ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedId]);

  useEffect(() => {
    if (!selectedId || !getSupabaseConfig().isConfigured) return;

    const supabase = createClient();
    const channel = supabase
      .channel(`conv-messages-${selectedId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${selectedId}`,
        },
        async (payload) => {
          const incoming = payload.new as Message;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
          setThreads((prev) =>
            prev.map((t) =>
              t.id === selectedId
                ? { ...t, last_message: incoming, updated_at: incoming.created_at, unread: false }
                : t
            )
          );
          if (incoming.sender_id !== viewerId) {
            await supabase
              .from("conversation_participants")
              .update({ last_read_at: new Date().toISOString() })
              .eq("conversation_id", selectedId)
              .eq("user_id", viewerId);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedId, viewerId]);

  async function selectThread(threadId: string) {
    setSelectedId(threadId);
    if (!getSupabaseConfig().isConfigured) return;

    setLoadingThread(true);
    try {
      const supabase = createClient();
      const [{ data }] = await Promise.all([
        supabase
          .from("messages")
          .select("*")
          .eq("conversation_id", threadId)
          .order("created_at", { ascending: true }),
        supabase
          .from("conversation_participants")
          .update({ last_read_at: new Date().toISOString() })
          .eq("conversation_id", threadId)
          .eq("user_id", viewerId),
      ]);

      setMessages((data ?? []) as Message[]);
      setThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, unread: false } : t))
      );
    } finally {
      setLoadingThread(false);
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;

    const parsed = messageSchema.safeParse({
      conversationId: selectedId,
      body: draft,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Enter a message");
      return;
    }

    setSending(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("messages")
        .insert({
          conversation_id: parsed.data.conversationId,
          sender_id: viewerId,
          body: parsed.data.body,
        })
        .select("*")
        .single();

      if (error) throw error;

      const sent = data as Message;
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      setThreads((prev) =>
        prev.map((t) =>
          t.id === selectedId
            ? { ...t, last_message: sent, updated_at: sent.created_at, unread: false }
            : t
        )
      );
      setDraft("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send message");
    } finally {
      setSending(false);
    }
  }

  if (threads.length === 0) {
    return (
      <div className="rounded-lg border border-[#E4DDD1] bg-white p-12 text-center space-y-3">
        <MessageSquare className="mx-auto h-9 w-9 text-[#787168]" />
        <h2 className="font-editorial text-2xl text-[#141210]">No conversations yet</h2>
        <p className="mx-auto max-w-md text-sm text-[#4E4942]">
          Messaging opens automatically when you propose or receive an exchange, keeping
          your inbox free of unsolicited spam.
        </p>
        <Button asChild variant="accent" size="sm" className="mt-2">
          <Link href="/explore">Explore garments</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-lg border border-[#E4DDD1] bg-white md:grid-cols-12 min-h-[540px]">
      {/* Thread list */}
      <aside className="border-b border-[#E4DDD1] md:col-span-4 md:border-b-0 md:border-r">
        <div className="border-b border-[#F2EDE4] px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[#787168]">
          Exchange Threads ({threads.length})
        </div>
        <div className="divide-y divide-[#F2EDE4] max-h-[480px] overflow-y-auto">
          {threads.map((thread) => {
            const active = thread.id === selectedId;
            return (
              <button
                key={thread.id}
                type="button"
                onClick={() => selectThread(thread.id)}
                className={cn(
                  "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer",
                  active ? "bg-[#F2EDE4]" : "hover:bg-[#FAF7F2]"
                )}
              >
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#CFC5B4] bg-[#FAF7F2]">
                  {thread.partner.avatar_url ? (
                    <img
                      src={thread.partner.avatar_url}
                      alt={thread.partner.display_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-editorial text-sm text-[#4E4942]">
                      {thread.partner.display_name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-[#141210]">
                      {thread.partner.display_name}
                    </p>
                    {thread.unread && (
                      <span
                        aria-label="Unread messages"
                        className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#D9381E]"
                      />
                    )}
                  </div>
                  <p className="truncate text-xs text-[#787168]">
                    {thread.last_message?.body ?? "No messages yet — say hello"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#8E877D]">
                    {formatRelativeDate(thread.updated_at)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Active chat */}
      <section className="flex flex-col md:col-span-8">
        {activeThread ? (
          <>
            <div className="flex items-center justify-between border-b border-[#E4DDD1] px-5 py-3.5">
              <div>
                <Link
                  href={`/u/${activeThread.partner.username}`}
                  className="font-semibold text-[#141210] hover:text-[#D9381E]"
                >
                  {activeThread.partner.display_name}
                </Link>
                <p className="text-xs text-[#787168]">@{activeThread.partner.username}</p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href="/exchanges">View exchange</Link>
              </Button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAF7F2]/50 p-5 max-h-[420px]">
              {loadingThread ? (
                <p className="text-center text-sm text-[#787168] py-8">
                  Loading conversation...
                </p>
              ) : messages.length === 0 ? (
                <p className="text-center text-sm text-[#787168] py-12">
                  No messages yet. Coordinate meetup spots, measurements, or postal
                  details here.
                </p>
              ) : (
                messages.map((msg) => {
                  const mine = msg.sender_id === viewerId;
                  return (
                    <div
                      key={msg.id}
                      className={cn("flex flex-col", mine ? "items-end" : "items-start")}
                    >
                      <div
                        className={cn(
                          "max-w-[78%] rounded-lg px-4 py-2.5 text-sm leading-relaxed",
                          mine
                            ? "bg-[#141210] text-[#FAF7F2]"
                            : "border border-[#E4DDD1] bg-white text-[#141210]"
                        )}
                      >
                        {msg.body}
                      </div>
                      <span className="mt-1 text-[11px] text-[#787168]">
                        {formatDateTime(msg.created_at)}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-[#E4DDD1] bg-white p-3.5"
            >
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message about handover or sizing..."
                maxLength={2000}
                aria-label="Message input"
              />
              <Button type="submit" variant="accent" disabled={sending || !draft.trim()}>
                <Send className="h-4 w-4" />
                <span className="sr-only sm:not-sr-only">Send</span>
              </Button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-[#787168]">
            Select a conversation to begin messaging.
          </div>
        )}
      </section>
    </div>
  );
}
