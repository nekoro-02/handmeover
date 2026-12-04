import { createClient } from "@/lib/supabase/server";
import type { Profile, UserPreferences } from "@/types/database";

export interface ViewerContext {
  userId: string | null;
  email: string | null;
  authProvider: string | null;
  emailConfirmed: boolean;
  authMetadata: {
    fullName: string | null;
    avatarUrl: string | null;
  };
  profile: Profile | null;
  preferences: UserPreferences | null;
  isAdmin: boolean;
  unreadNotifications: number;
  unreadMessages: number;
}

export async function getViewerContext(): Promise<ViewerContext> {
  const supabase = await createClient();
  if (!supabase) {
    return {
      userId: null,
      email: null,
      authProvider: null,
      emailConfirmed: false,
      authMetadata: { fullName: null, avatarUrl: null },
      profile: null,
      preferences: null,
      isAdmin: false,
      unreadNotifications: 0,
      unreadMessages: 0,
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      userId: null,
      email: null,
      authProvider: null,
      emailConfirmed: false,
      authMetadata: { fullName: null, avatarUrl: null },
      profile: null,
      preferences: null,
      isAdmin: false,
      unreadNotifications: 0,
      unreadMessages: 0,
    };
  }

  const [profileRes, prefsRes, adminRes, notifRes, participantRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("user_preferences").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_read", false),
    supabase
      .from("conversation_participants")
      .select("conversation_id, last_read_at")
      .eq("user_id", user.id),
  ]);

  let unreadMessages = 0;
  const participants = participantRes.data ?? [];
  if (participants.length > 0) {
    const convIds = participants.map((p) => p.conversation_id);
    const readMap = new Map(participants.map((p) => [p.conversation_id, p.last_read_at]));
    const { data: recentMsgs } = await supabase
      .from("messages")
      .select("conversation_id, sender_id, created_at")
      .in("conversation_id", convIds)
      .neq("sender_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (recentMsgs) {
      for (const msg of recentMsgs) {
        const lastRead = readMap.get(msg.conversation_id);
        if (!lastRead || new Date(msg.created_at) > new Date(lastRead)) {
          unreadMessages += 1;
        }
      }
    }
  }

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName =
    typeof meta.full_name === "string"
      ? meta.full_name
      : typeof meta.name === "string"
        ? meta.name
        : null;
  const avatarUrl =
    typeof meta.avatar_url === "string"
      ? meta.avatar_url
      : typeof meta.picture === "string"
        ? meta.picture
        : null;

  return {
    userId: user.id,
    email: user.email ?? null,
    authProvider:
      typeof user.app_metadata?.provider === "string"
        ? user.app_metadata.provider
        : "email",
    emailConfirmed: Boolean(user.email_confirmed_at),
    authMetadata: { fullName, avatarUrl },
    profile: (profileRes.data as Profile | null) ?? null,
    preferences: (prefsRes.data as UserPreferences | null) ?? null,
    isAdmin: Boolean(adminRes.data),
    unreadNotifications: notifRes.count ?? 0,
    unreadMessages,
  };
}
