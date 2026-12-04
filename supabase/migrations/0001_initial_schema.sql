-- HANDMEOVER Initial Database Schema
-- Extensions
create extension if not exists "pgcrypto";

-- Helper trigger function for updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Profiles (public identity without sensitive auth data)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  bio text,
  avatar_url text,
  city text,
  region text,
  country text,
  onboarding_completed boolean not null default false,
  account_status text not null default 'active'
    check (account_status in ('active', 'suspended', 'deactivated')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,30}$'),
  constraint profiles_display_name_length check (char_length(trim(display_name)) between 1 and 60)
);

create index if not exists idx_profiles_username on public.profiles (username);
create index if not exists idx_profiles_city on public.profiles (lower(city));
create index if not exists idx_profiles_status on public.profiles (account_status);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 2. User Preferences (sizes and style preferences)
create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  size_tops text,
  size_bottoms text,
  size_dresses text,
  size_outerwear text,
  size_shoes text,
  preferred_categories text[] not null default '{}',
  preferred_styles text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- 3. Clothing Items
create table if not exists public.clothing_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null,
  category text not null
    check (category in ('tops', 'bottoms', 'dresses', 'outerwear', 'shoes', 'accessories')),
  size text not null,
  condition text not null
    check (condition in ('new_with_tags', 'like_new', 'gently_worn', 'well_loved', 'vintage_worn')),
  brand text,
  style_tags text[] not null default '{}',
  city text,
  region text,
  availability_status text not null default 'available'
    check (availability_status in ('available', 'reserved', 'exchanged', 'unavailable', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clothing_items_title_length check (char_length(trim(title)) between 2 and 100),
  constraint clothing_items_desc_length check (char_length(trim(description)) between 10 and 2000)
);

create index if not exists idx_clothing_items_owner on public.clothing_items (owner_id);
create index if not exists idx_clothing_items_status_created on public.clothing_items (availability_status, created_at desc);
create index if not exists idx_clothing_items_category_size on public.clothing_items (category, size);
create index if not exists idx_clothing_items_style_tags on public.clothing_items using gin (style_tags);
create index if not exists idx_clothing_items_city on public.clothing_items (lower(city));

create trigger trg_clothing_items_updated_at
  before update on public.clothing_items
  for each row execute function public.set_updated_at();

-- 4. Clothing Item Images
create table if not exists public.clothing_item_images (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.clothing_items(id) on delete cascade,
  storage_path text not null,
  public_url text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_clothing_item_images_item on public.clothing_item_images (item_id, sort_order);

-- 5. Wishlists
create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.clothing_items(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint wishlists_user_item_unique unique (user_id, item_id)
);

create index if not exists idx_wishlists_user on public.wishlists (user_id, created_at desc);

-- 6. Exchange Proposals
create table if not exists public.exchange_proposals (
  id uuid primary key default gen_random_uuid(),
  proposer_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  target_item_id uuid not null references public.clothing_items(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'counter_proposed', 'accepted', 'declined', 'cancelled')),
  last_actor_id uuid not null references public.profiles(id) on delete cascade,
  message text,
  counter_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exchange_proposals_distinct_users check (proposer_id <> recipient_id)
);

create index if not exists idx_exchange_proposals_proposer on public.exchange_proposals (proposer_id, status, updated_at desc);
create index if not exists idx_exchange_proposals_recipient on public.exchange_proposals (recipient_id, status, updated_at desc);
create index if not exists idx_exchange_proposals_target_item on public.exchange_proposals (target_item_id, status);

-- Prevent duplicate active proposals by the same proposer on the same target item
create unique index if not exists idx_unique_active_proposal_per_item
  on public.exchange_proposals (proposer_id, target_item_id)
  where status in ('pending', 'counter_proposed');

create trigger trg_exchange_proposals_updated_at
  before update on public.exchange_proposals
  for each row execute function public.set_updated_at();

-- 7. Exchange Proposal Items
create table if not exists public.exchange_proposal_items (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null references public.exchange_proposals(id) on delete cascade,
  item_id uuid not null references public.clothing_items(id) on delete cascade,
  side text not null check (side in ('offered', 'requested')),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint exchange_proposal_items_unique unique (proposal_id, item_id)
);

create index if not exists idx_proposal_items_proposal on public.exchange_proposal_items (proposal_id);
create index if not exists idx_proposal_items_item on public.exchange_proposal_items (item_id);

-- 8. Exchanges (created upon proposal acceptance)
create table if not exists public.exchanges (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null unique references public.exchange_proposals(id) on delete restrict,
  initiator_id uuid not null references public.profiles(id) on delete restrict,
  recipient_id uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'accepted'
    check (status in ('accepted', 'confirmed', 'in_progress', 'completed', 'cancelled')),
  initiator_confirmed boolean not null default false,
  recipient_confirmed boolean not null default false,
  initiator_completed boolean not null default false,
  recipient_completed boolean not null default false,
  handover_notes text,
  confirmed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exchanges_distinct_users check (initiator_id <> recipient_id)
);

create index if not exists idx_exchanges_initiator on public.exchanges (initiator_id, status, updated_at desc);
create index if not exists idx_exchanges_recipient on public.exchanges (recipient_id, status, updated_at desc);

create trigger trg_exchanges_updated_at
  before update on public.exchanges
  for each row execute function public.set_updated_at();

-- 9. Exchange Events (Audit Timeline)
create table if not exists public.exchange_events (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid references public.exchange_proposals(id) on delete cascade,
  exchange_id uuid references public.exchanges(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint exchange_events_parent_check check (proposal_id is not null or exchange_id is not null)
);

create index if not exists idx_exchange_events_proposal on public.exchange_events (proposal_id, created_at asc);
create index if not exists idx_exchange_events_exchange on public.exchange_events (exchange_id, created_at asc);

-- 10. Conversations (scoped strictly to an exchange proposal or exchange)
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid unique references public.exchange_proposals(id) on delete set null,
  exchange_id uuid unique references public.exchanges(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_conversations_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

-- 11. Conversation Participants
create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create index if not exists idx_conversation_participants_user on public.conversation_participants (user_id);

-- 12. Messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint messages_body_length check (char_length(trim(body)) between 1 and 2000)
);

create index if not exists idx_messages_conversation_created on public.messages (conversation_id, created_at asc);

-- 13. Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null,
  title text not null,
  body text not null,
  link_url text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_unread on public.notifications (user_id, is_read, created_at desc);

-- 14. Reviews
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references public.exchanges(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  reviewee_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  constraint reviews_one_per_user_per_exchange unique (exchange_id, reviewer_id),
  constraint reviews_distinct_users check (reviewer_id <> reviewee_id),
  constraint reviews_comment_length check (comment is null or char_length(comment) <= 1000)
);

create index if not exists idx_reviews_reviewee on public.reviews (reviewee_id, created_at desc);

-- 15. Reports
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('listing', 'user', 'message')),
  target_item_id uuid references public.clothing_items(id) on delete set null,
  target_user_id uuid references public.profiles(id) on delete set null,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  resolved_by uuid references public.profiles(id) on delete set null,
  resolution_note text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reports_target_present check (target_item_id is not null or target_user_id is not null)
);

create index if not exists idx_reports_status_created on public.reports (status, created_at desc);

create trigger trg_reports_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

-- 16. Admin Roles (server-verified authority table)
create table if not exists public.admin_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null default 'moderator' check (role in ('admin', 'moderator')),
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Enable Realtime on messages and notifications
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.notifications;
