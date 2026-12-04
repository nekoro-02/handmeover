"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { cn, formatRelativeDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { Notification } from "@/types/database";

export function NotificationsClient({
  viewerId,
  initialNotifications,
}: {
  viewerId: string;
  initialNotifications: Notification[];
}) {
  const router = useRouter();
  const [items, setItems] = useState<Notification[]>(initialNotifications);
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    if (!getSupabaseConfig().isConfigured) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`notifications-${viewerId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${viewerId}`,
        },
        (payload) => {
          const n = payload.new as Notification;
          setItems((prev) => (prev.some((x) => x.id === n.id) ? prev : [n, ...prev]));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [viewerId]);

  const unreadCount = items.filter((n) => !n.is_read).length;

  async function markRead(id: string) {
    if (!getSupabaseConfig().isConfigured) return;
    const supabase = createClient();
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id)
      .eq("user_id", viewerId);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    router.refresh();
  }

  async function markAllRead() {
    if (!getSupabaseConfig().isConfigured) return;
    setMarkingAll(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("user_id", viewerId)
        .eq("is_read", false);
      if (error) throw error;
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      toast.success("All notifications marked read");
      router.refresh();
    } catch {
      toast.error("Could not update notifications");
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wider text-[#787168]">
          {unreadCount} unread
        </p>
        {unreadCount > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={markAllRead}
            disabled={markingAll}
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all as read
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-[#E4DDD1] bg-white p-12 text-center space-y-2">
          <Bell className="mx-auto h-8 w-8 text-[#787168]" />
          <h2 className="font-editorial text-2xl text-[#141210]">All caught up</h2>
          <p className="text-sm text-[#4E4942]">
            Exchange proposals, counter-offers, and new messages appear here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E4DDD1] overflow-hidden rounded-lg border border-[#E4DDD1] bg-white">
          {items.map((n) => (
            <div
              key={n.id}
              className={cn(
                "flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center",
                !n.is_read && "bg-[#FCEBDF]/30"
              )}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.is_read && (
                    <span className="h-2 w-2 rounded-full bg-[#D9381E]" aria-hidden="true" />
                  )}
                  <p className="text-sm font-semibold text-[#141210]">{n.title}</p>
                  <span className="text-xs text-[#787168]">
                    {formatRelativeDate(n.created_at)}
                  </span>
                </div>
                <p className="text-sm text-[#4E4942]">{n.body}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.link_url && (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    onClick={() => !n.is_read && markRead(n.id)}
                  >
                    <Link href={n.link_url}>View</Link>
                  </Button>
                )}
                {!n.is_read && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => markRead(n.id)}
                  >
                    Mark read
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
