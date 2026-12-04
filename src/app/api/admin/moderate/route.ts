import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";

const moderateSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("resolve_report"),
    reportId: z.string().uuid(),
    status: z.enum(["reviewing", "resolved", "dismissed"]),
    resolutionNote: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("remove_listing"),
    itemId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("restore_listing"),
    itemId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("set_user_status"),
    targetUserId: z.string().uuid(),
    status: z.enum(["active", "suspended"]),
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

  // Strictly verify admin authority from server-controlled admin_roles table
  const { data: adminRole } = await supabase
    .from("admin_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!adminRole) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rl = checkRateLimit(`admin:${user.id}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = moderateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
      { status: 400 }
    );
  }

  const payload = parsed.data;

  if (payload.action === "resolve_report") {
    const { error } = await supabase
      .from("reports")
      .update({
        status: payload.status,
        resolved_by: user.id,
        resolution_note: payload.resolutionNote || null,
        resolved_at:
          payload.status === "resolved" || payload.status === "dismissed"
            ? new Date().toISOString()
            : null,
      })
      .eq("id", payload.reportId);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (payload.action === "remove_listing") {
    const { error } = await supabase
      .from("clothing_items")
      .update({ availability_status: "removed" })
      .eq("id", payload.itemId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (payload.action === "restore_listing") {
    const { error } = await supabase
      .from("clothing_items")
      .update({ availability_status: "available" })
      .eq("id", payload.itemId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (payload.action === "set_user_status") {
    if (payload.targetUserId === user.id) {
      return NextResponse.json(
        { error: "You cannot suspend your own admin account" },
        { status: 400 }
      );
    }
    const { error } = await supabase
      .from("profiles")
      .update({ account_status: payload.status })
      .eq("id", payload.targetUserId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
