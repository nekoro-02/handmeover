export type AccountStatus = "active" | "suspended" | "deactivated";

export type ClothingCategory =
  | "tops"
  | "bottoms"
  | "dresses"
  | "outerwear"
  | "shoes"
  | "accessories";

export type ClothingCondition =
  | "new_with_tags"
  | "like_new"
  | "gently_worn"
  | "well_loved"
  | "vintage_worn";

export type AvailabilityStatus =
  | "available"
  | "reserved"
  | "exchanged"
  | "unavailable"
  | "removed";

export type ProposalStatus =
  | "pending"
  | "counter_proposed"
  | "accepted"
  | "declined"
  | "cancelled";

export type ExchangeStatus =
  | "accepted"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled";

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  onboarding_completed: boolean;
  account_status: AccountStatus;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  user_id: string;
  size_tops: string | null;
  size_bottoms: string | null;
  size_dresses: string | null;
  size_outerwear: string | null;
  size_shoes: string | null;
  preferred_categories: string[];
  preferred_styles: string[];
  created_at: string;
  updated_at: string;
}

export interface ClothingItemImage {
  id: string;
  item_id: string;
  storage_path: string;
  public_url: string;
  sort_order: number;
  created_at: string;
}

export interface ClothingItem {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  category: ClothingCategory;
  size: string;
  condition: ClothingCondition;
  brand: string | null;
  style_tags: string[];
  city: string | null;
  region: string | null;
  availability_status: AvailabilityStatus;
  created_at: string;
  updated_at: string;
}

export interface ClothingItemWithRelations extends ClothingItem {
  images: ClothingItemImage[];
  owner?: Pick<
    Profile,
    "id" | "username" | "display_name" | "avatar_url" | "city" | "region" | "account_status"
  >;
  is_wishlisted?: boolean;
}

export interface ExchangeProposalItem {
  id: string;
  proposal_id: string;
  item_id: string;
  side: "offered" | "requested";
  owner_id: string;
  item?: ClothingItemWithRelations;
}

export interface ExchangeProposal {
  id: string;
  proposer_id: string;
  recipient_id: string;
  target_item_id: string;
  status: ProposalStatus;
  last_actor_id: string;
  message: string | null;
  counter_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface Exchange {
  id: string;
  proposal_id: string;
  initiator_id: string;
  recipient_id: string;
  status: ExchangeStatus;
  initiator_confirmed: boolean;
  recipient_confirmed: boolean;
  initiator_completed: boolean;
  recipient_completed: boolean;
  handover_notes: string | null;
  confirmed_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExchangeEvent {
  id: string;
  proposal_id: string | null;
  exchange_id: string | null;
  actor_id: string | null;
  event_type: string;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Conversation {
  id: string;
  proposal_id: string | null;
  exchange_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  actor_id: string | null;
  type: string;
  title: string;
  body: string;
  link_url: string | null;
  is_read: boolean;
  created_at: string;
}

export interface Review {
  id: string;
  exchange_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer?: Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;
}

export interface Report {
  id: string;
  reporter_id: string;
  target_type: "listing" | "user" | "message";
  target_item_id: string | null;
  target_user_id: string | null;
  reason: string;
  details: string | null;
  status: "open" | "reviewing" | "resolved" | "dismissed";
  resolved_by: string | null;
  resolution_note: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}
