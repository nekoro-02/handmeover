import { NextResponse } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return NextResponse.json({
      ok: true,
      configured: false,
      databaseReady: false,
      message: "Supabase environment variables are not configured yet.",
    });
  }

  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({
      ok: false,
      configured: false,
      databaseReady: false,
    });
  }

  const { error } = await supabase
    .from("clothing_items")
    .select("id", { count: "exact", head: true })
    .limit(1);

  return NextResponse.json({
    ok: !error,
    configured: true,
    databaseReady: !error,
    message: error ? error.message : "Connected to Supabase PostgreSQL",
  });
}
