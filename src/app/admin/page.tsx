import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getViewerContext } from "@/lib/queries";
import { AdminClient } from "@/components/admin/admin-client";
import type { ClothingItem, Profile, Report } from "@/types/database";

export const metadata = {
  title: "Admin Moderation",
};

async function AdminContent() {
  const viewer = await getViewerContext();
  if (!viewer.userId) redirect("/login?next=/admin");
  if (!viewer.isAdmin) notFound();

  const supabase = await createClient();
  if (!supabase) return null;

  const [reportsRes, usersRes, listingsRes] = await Promise.all([
    supabase.from("reports").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(100),
    supabase
      .from("clothing_items")
      .select(
        "*, owner:profiles!clothing_items_owner_id_fkey(username, display_name)"
      )
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <AdminClient
      reports={(reportsRes.data ?? []) as Report[]}
      users={(usersRes.data ?? []) as Profile[]}
      listings={
        (listingsRes.data ?? []) as unknown as (ClothingItem & {
          owner?: Pick<Profile, "username" | "display_name">;
        })[]
      }
    />
  );
}

export default function AdminPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="border-b border-[#E4DDD1] pb-5 space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9381E]">
          Protected Operations
        </p>
        <h1 className="font-editorial text-4xl text-[#141210]">
          Moderation & Safety Console
        </h1>
      </div>

      <Suspense fallback={<div className="py-12 text-sm text-[#4E4942]">Loading console...</div>}>
        <AdminContent />
      </Suspense>
    </div>
  );
}
