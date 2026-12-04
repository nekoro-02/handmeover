import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/queries";
import { NotificationsClient } from "@/components/notifications/notifications-client";
import type { Notification } from "@/types/database";

export const metadata = {
  title: "Notifications",
};

async function NotificationsContent() {
  const viewer = await getViewerContext();
  if (!viewer.userId) redirect("/login?next=/notifications");

  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", viewer.userId)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <NotificationsClient
      viewerId={viewer.userId}
      initialNotifications={(data ?? []) as Notification[]}
    />
  );
}

export default function NotificationsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-8">
      <div className="border-b border-[#E4DDD1] pb-5 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
          Activity
        </p>
        <h1 className="font-editorial text-4xl text-[#141210]">Notifications</h1>
      </div>

      <Suspense fallback={<div className="py-12 text-sm text-[#4E4942]">Loading notifications...</div>}>
        <NotificationsContent />
      </Suspense>
    </div>
  );
}
