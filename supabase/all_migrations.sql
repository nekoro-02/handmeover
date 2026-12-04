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
-- HANDMEOVER Row Level Security, Guards, and Storage Policies

-- Helper security functions (search_path locked to public)
create or replace function public.is_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_roles ar
    where ar.user_id = uid
  );
$$;

create or replace function public.is_active_user(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = uid and p.account_status = 'active'
  );
$$;

create or replace function public.is_conversation_participant(cid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_participants cp
    where cp.conversation_id = cid and cp.user_id = uid
  );
$$;

-- Safe public style summary (exposes style/category tags on public profiles without exposing sizes)
create or replace function public.get_public_style_summary(target_user_id uuid)
returns table (
  preferred_categories text[],
  preferred_styles text[]
)
language sql
stable
security definer
set search_path = public
as $$
  select up.preferred_categories, up.preferred_styles
  from public.user_preferences up
  join public.profiles p on p.id = up.user_id
  where up.user_id = target_user_id
    and p.account_status = 'active';
$$;

-- Prevent regular users from tampering with account_status
create or replace function public.guard_profile_account_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.account_status is distinct from old.account_status then
    if not public.is_admin(auth.uid()) and current_setting('app.bypass_profile_guard', true) is distinct from 'on' then
      raise exception 'Only administrators may modify account_status';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_account_status on public.profiles;
create trigger trg_guard_profile_account_status
  before update on public.profiles
  for each row execute function public.guard_profile_account_status();

-- Prevent users from forging reserved/exchanged/removed status directly
create or replace function public.guard_clothing_item_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('app.bypass_item_status_guard', true) = 'on' or public.is_admin(auth.uid()) then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.availability_status not in ('available', 'unavailable') then
      raise exception 'New items may only be created as available or unavailable';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' and new.availability_status is distinct from old.availability_status then
    if old.availability_status in ('reserved', 'exchanged', 'removed') then
      raise exception 'Cannot manually change status of a reserved, exchanged, or removed item';
    end if;
    if new.availability_status not in ('available', 'unavailable') then
      raise exception 'Owners may only toggle items between available and unavailable';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_clothing_item_status on public.clothing_items;
create trigger trg_guard_clothing_item_status
  before insert or update on public.clothing_items
  for each row execute function public.guard_clothing_item_status();

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.clothing_items enable row level security;
alter table public.clothing_item_images enable row level security;
alter table public.wishlists enable row level security;
alter table public.exchange_proposals enable row level security;
alter table public.exchange_proposal_items enable row level security;
alter table public.exchanges enable row level security;
alter table public.exchange_events enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.reviews enable row level security;
alter table public.reports enable row level security;
alter table public.admin_roles enable row level security;

-- PROFILES
create policy "profiles_select_public_active_or_self_or_admin"
  on public.profiles for select
  using (
    account_status = 'active'
    or auth.uid() = id
    or public.is_admin(auth.uid())
  );

create policy "profiles_insert_self"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_self_or_admin"
  on public.profiles for update
  using (auth.uid() = id or public.is_admin(auth.uid()))
  with check (auth.uid() = id or public.is_admin(auth.uid()));

-- USER PREFERENCES (strictly private to owner)
create policy "user_preferences_select_self"
  on public.user_preferences for select
  using (auth.uid() = user_id);

create policy "user_preferences_insert_self"
  on public.user_preferences for insert
  with check (auth.uid() = user_id);

create policy "user_preferences_update_self"
  on public.user_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- CLOTHING ITEMS
create policy "clothing_items_select_visible"
  on public.clothing_items for select
  using (
    (
      availability_status <> 'removed'
      and exists (
        select 1 from public.profiles p
        where p.id = owner_id and p.account_status = 'active'
      )
    )
    or owner_id = auth.uid()
    or public.is_admin(auth.uid())
  );

create policy "clothing_items_insert_owner_active"
  on public.clothing_items for insert
  with check (
    auth.uid() = owner_id
    and public.is_active_user(auth.uid())
  );

create policy "clothing_items_update_owner_or_admin"
  on public.clothing_items for update
  using (
    (auth.uid() = owner_id and public.is_active_user(auth.uid()))
    or public.is_admin(auth.uid())
  )
  with check (
    (auth.uid() = owner_id and public.is_active_user(auth.uid()))
    or public.is_admin(auth.uid())
  );

create policy "clothing_items_delete_owner_non_locked"
  on public.clothing_items for delete
  using (
    (
      auth.uid() = owner_id
      and availability_status in ('available', 'unavailable')
    )
    or public.is_admin(auth.uid())
  );

-- CLOTHING ITEM IMAGES
create policy "clothing_item_images_select_visible"
  on public.clothing_item_images for select
  using (
    exists (
      select 1 from public.clothing_items ci
      where ci.id = item_id
        and (
          ci.availability_status <> 'removed'
          or ci.owner_id = auth.uid()
          or public.is_admin(auth.uid())
        )
    )
  );

create policy "clothing_item_images_insert_owner"
  on public.clothing_item_images for insert
  with check (
    exists (
      select 1 from public.clothing_items ci
      where ci.id = item_id
        and ci.owner_id = auth.uid()
        and public.is_active_user(auth.uid())
    )
  );

create policy "clothing_item_images_delete_owner"
  on public.clothing_item_images for delete
  using (
    exists (
      select 1 from public.clothing_items ci
      where ci.id = item_id
        and (ci.owner_id = auth.uid() or public.is_admin(auth.uid()))
    )
  );

-- WISHLISTS
create policy "wishlists_select_self"
  on public.wishlists for select
  using (auth.uid() = user_id);

create policy "wishlists_insert_self"
  on public.wishlists for insert
  with check (auth.uid() = user_id and public.is_active_user(auth.uid()));

create policy "wishlists_delete_self"
  on public.wishlists for delete
  using (auth.uid() = user_id);

-- EXCHANGE PROPOSALS (read-only for participants; mutations go through RPCs)
create policy "exchange_proposals_select_participants_or_admin"
  on public.exchange_proposals for select
  using (
    auth.uid() = proposer_id
    or auth.uid() = recipient_id
    or public.is_admin(auth.uid())
  );

create policy "exchange_proposal_items_select_participants_or_admin"
  on public.exchange_proposal_items for select
  using (
    exists (
      select 1 from public.exchange_proposals ep
      where ep.id = proposal_id
        and (
          ep.proposer_id = auth.uid()
          or ep.recipient_id = auth.uid()
          or public.is_admin(auth.uid())
        )
    )
  );

-- EXCHANGES & EVENTS (read-only for participants; mutations go through RPCs)
create policy "exchanges_select_participants_or_admin"
  on public.exchanges for select
  using (
    auth.uid() = initiator_id
    or auth.uid() = recipient_id
    or public.is_admin(auth.uid())
  );

create policy "exchange_events_select_participants_or_admin"
  on public.exchange_events for select
  using (
    (
      proposal_id is not null and exists (
        select 1 from public.exchange_proposals ep
        where ep.id = proposal_id
          and (ep.proposer_id = auth.uid() or ep.recipient_id = auth.uid())
      )
    )
    or (
      exchange_id is not null and exists (
        select 1 from public.exchanges ex
        where ex.id = exchange_id
          and (ex.initiator_id = auth.uid() or ex.recipient_id = auth.uid())
      )
    )
    or public.is_admin(auth.uid())
  );

-- CONVERSATIONS, PARTICIPANTS & MESSAGES
create policy "conversations_select_participant"
  on public.conversations for select
  using (public.is_conversation_participant(id, auth.uid()));

create policy "conversation_participants_select_participant"
  on public.conversation_participants for select
  using (public.is_conversation_participant(conversation_id, auth.uid()));

create policy "conversation_participants_update_self_read"
  on public.conversation_participants for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "messages_select_participant"
  on public.messages for select
  using (public.is_conversation_participant(conversation_id, auth.uid()));

create policy "messages_insert_participant"
  on public.messages for insert
  with check (
    auth.uid() = sender_id
    and public.is_active_user(auth.uid())
    and public.is_conversation_participant(conversation_id, auth.uid())
  );

-- NOTIFICATIONS
create policy "notifications_select_self"
  on public.notifications for select
  using (auth.uid() = user_id);

create policy "notifications_update_self"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- REVIEWS
create policy "reviews_select_public"
  on public.reviews for select
  using (true);

create policy "reviews_insert_completed_exchange_participant"
  on public.reviews for insert
  with check (
    auth.uid() = reviewer_id
    and exists (
      select 1 from public.exchanges ex
      where ex.id = exchange_id
        and ex.status = 'completed'
        and (
          (ex.initiator_id = auth.uid() and ex.recipient_id = reviewee_id)
          or (ex.recipient_id = auth.uid() and ex.initiator_id = reviewee_id)
        )
    )
  );

-- REPORTS
create policy "reports_insert_authenticated"
  on public.reports for insert
  with check (auth.uid() = reporter_id and public.is_active_user(auth.uid()));

create policy "reports_select_self_or_admin"
  on public.reports for select
  using (auth.uid() = reporter_id or public.is_admin(auth.uid()));

create policy "reports_update_admin"
  on public.reports for update
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- ADMIN ROLES
create policy "admin_roles_select_self_or_admin"
  on public.admin_roles for select
  using (auth.uid() = user_id or public.is_admin(auth.uid()));

-- STORAGE BUCKETS & POLICIES
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('clothing-images', 'clothing-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS for clothing-images
create policy "clothing_images_public_read"
  on storage.objects for select
  using (bucket_id = 'clothing-images');

create policy "clothing_images_owner_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'clothing-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "clothing_images_owner_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'clothing-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "clothing_images_owner_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'clothing-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Storage RLS for avatars
create policy "avatars_public_read"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "avatars_owner_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_owner_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_owner_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
-- HANDMEOVER Transactional Exchange RPCs & Notification Triggers
-- All exchange state transitions run inside PostgreSQL transactions with row locking (FOR UPDATE)
-- to guarantee no double-booking, invalid transitions, or spoofed completions.

-- 1. Create Exchange Proposal
create or replace function public.create_exchange_proposal(
  p_target_item_id uuid,
  p_offered_item_ids uuid[],
  p_message text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_target_item public.clothing_items%rowtype;
  v_offered_item public.clothing_items%rowtype;
  v_offered_id uuid;
  v_proposal_id uuid;
  v_conversation_id uuid;
  v_actor_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_active_user(v_user_id) then
    raise exception 'Your account is not active';
  end if;

  if p_offered_item_ids is null or array_length(p_offered_item_ids, 1) is null or array_length(p_offered_item_ids, 1) = 0 then
    raise exception 'You must offer at least one item from your closet';
  end if;

  -- Lock target item
  select * into v_target_item
  from public.clothing_items
  where id = p_target_item_id
  for update;

  if not found then
    raise exception 'Target item not found';
  end if;

  if v_target_item.owner_id = v_user_id then
    raise exception 'You cannot propose an exchange for your own listing';
  end if;

  if v_target_item.availability_status <> 'available' then
    raise exception 'This item is no longer available for exchange';
  end if;

  if not public.is_active_user(v_target_item.owner_id) then
    raise exception 'The owner of this listing is not currently active';
  end if;

  -- Prevent duplicate active proposal on the same item by the same proposer
  if exists (
    select 1 from public.exchange_proposals
    where proposer_id = v_user_id
      and target_item_id = p_target_item_id
      and status in ('pending', 'counter_proposed')
  ) then
    raise exception 'You already have an active proposal for this item';
  end if;

  select display_name into v_actor_name from public.profiles where id = v_user_id;

  insert into public.exchange_proposals (
    proposer_id,
    recipient_id,
    target_item_id,
    status,
    last_actor_id,
    message
  )
  values (
    v_user_id,
    v_target_item.owner_id,
    p_target_item_id,
    'pending',
    v_user_id,
    nullif(trim(coalesce(p_message, '')), '')
  )
  returning id into v_proposal_id;

  -- Requested item
  insert into public.exchange_proposal_items (proposal_id, item_id, side, owner_id)
  values (v_proposal_id, v_target_item.id, 'requested', v_target_item.owner_id);

  -- Validate and insert offered items (must belong to v_user_id and be available)
  foreach v_offered_id in array p_offered_item_ids loop
    select * into v_offered_item
    from public.clothing_items
    where id = v_offered_id
    for update;

    if not found then
      raise exception 'Offered item not found';
    end if;

    if v_offered_item.owner_id <> v_user_id then
      raise exception 'You can only offer items from your own closet';
    end if;

    if v_offered_item.availability_status <> 'available' then
      raise exception 'One of your selected items is not available';
    end if;

    insert into public.exchange_proposal_items (proposal_id, item_id, side, owner_id)
    values (v_proposal_id, v_offered_item.id, 'offered', v_user_id)
    on conflict (proposal_id, item_id) do nothing;
  end loop;

  -- Create private conversation for the two parties
  insert into public.conversations (proposal_id)
  values (v_proposal_id)
  returning id into v_conversation_id;

  insert into public.conversation_participants (conversation_id, user_id)
  values
    (v_conversation_id, v_user_id),
    (v_conversation_id, v_target_item.owner_id);

  -- Log timeline event
  insert into public.exchange_events (proposal_id, actor_id, event_type, summary)
  values (
    v_proposal_id,
    v_user_id,
    'proposal_created',
    coalesce(v_actor_name, 'A member') || ' proposed an exchange for "' || v_target_item.title || '"'
  );

  -- Notify recipient
  insert into public.notifications (user_id, actor_id, type, title, body, link_url)
  values (
    v_target_item.owner_id,
    v_user_id,
    'proposal_received',
    'New exchange proposal',
    coalesce(v_actor_name, 'Someone') || ' proposed a swap for "' || v_target_item.title || '".',
    '/exchanges'
  );

  return v_proposal_id;
end;
$$;

-- 2. Counter-Propose (either party can counter when it is their turn to respond)
create or replace function public.counter_exchange_proposal(
  p_proposal_id uuid,
  p_offered_item_ids uuid[],
  p_requested_item_ids uuid[],
  p_counter_message text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_proposal public.exchange_proposals%rowtype;
  v_other_user_id uuid;
  v_item public.clothing_items%rowtype;
  v_id uuid;
  v_actor_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_proposal
  from public.exchange_proposals
  where id = p_proposal_id
  for update;

  if not found then
    raise exception 'Proposal not found';
  end if;

  if v_user_id not in (v_proposal.proposer_id, v_proposal.recipient_id) then
    raise exception 'Not authorized to modify this proposal';
  end if;

  if v_proposal.status not in ('pending', 'counter_proposed') then
    raise exception 'Only pending or counter-proposed offers can be countered';
  end if;

  if v_proposal.last_actor_id = v_user_id then
    raise exception 'Waiting for the other party to respond before countering again';
  end if;

  if p_offered_item_ids is null or array_length(p_offered_item_ids, 1) is null or array_length(p_offered_item_ids, 1) = 0 then
    raise exception 'At least one item from the proposer side is required';
  end if;

  if p_requested_item_ids is null or array_length(p_requested_item_ids, 1) is null or array_length(p_requested_item_ids, 1) = 0 then
    raise exception 'At least one item from the recipient side is required';
  end if;

  v_other_user_id := case when v_user_id = v_proposal.proposer_id then v_proposal.recipient_id else v_proposal.proposer_id end;
  select display_name into v_actor_name from public.profiles where id = v_user_id;

  -- Replace proposal items after locking & validating ownership and availability
  delete from public.exchange_proposal_items where proposal_id = p_proposal_id;

  foreach v_id in array p_offered_item_ids loop
    select * into v_item from public.clothing_items where id = v_id for update;
    if not found or v_item.owner_id <> v_proposal.proposer_id or v_item.availability_status <> 'available' then
      raise exception 'Invalid or unavailable offered item in counter-proposal';
    end if;
    insert into public.exchange_proposal_items (proposal_id, item_id, side, owner_id)
    values (p_proposal_id, v_item.id, 'offered', v_proposal.proposer_id)
    on conflict (proposal_id, item_id) do nothing;
  end loop;

  foreach v_id in array p_requested_item_ids loop
    select * into v_item from public.clothing_items where id = v_id for update;
    if not found or v_item.owner_id <> v_proposal.recipient_id or v_item.availability_status <> 'available' then
      raise exception 'Invalid or unavailable requested item in counter-proposal';
    end if;
    insert into public.exchange_proposal_items (proposal_id, item_id, side, owner_id)
    values (p_proposal_id, v_item.id, 'requested', v_proposal.recipient_id)
    on conflict (proposal_id, item_id) do nothing;
  end loop;

  update public.exchange_proposals
  set status = 'counter_proposed',
      last_actor_id = v_user_id,
      counter_message = nullif(trim(coalesce(p_counter_message, '')), '')
  where id = p_proposal_id;

  insert into public.exchange_events (proposal_id, actor_id, event_type, summary)
  values (
    p_proposal_id,
    v_user_id,
    'proposal_countered',
    coalesce(v_actor_name, 'A member') || ' sent a counter-proposal'
  );

  insert into public.notifications (user_id, actor_id, type, title, body, link_url)
  values (
    v_other_user_id,
    v_user_id,
    'proposal_countered',
    'Counter-proposal received',
    coalesce(v_actor_name, 'Your exchange partner') || ' adjusted the proposed items.',
    '/exchanges'
  );

  return p_proposal_id;
end;
$$;

-- 3. Accept Proposal -> Reserves items atomically & creates Exchange
create or replace function public.accept_exchange_proposal(p_proposal_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_proposal public.exchange_proposals%rowtype;
  v_other_user_id uuid;
  v_exchange_id uuid;
  v_item_record record;
  v_actor_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_proposal
  from public.exchange_proposals
  where id = p_proposal_id
  for update;

  if not found then
    raise exception 'Proposal not found';
  end if;

  if v_user_id not in (v_proposal.proposer_id, v_proposal.recipient_id) then
    raise exception 'Not authorized to accept this proposal';
  end if;

  if v_proposal.status not in ('pending', 'counter_proposed') then
    raise exception 'This proposal can no longer be accepted';
  end if;

  if v_proposal.last_actor_id = v_user_id then
    raise exception 'You cannot accept your own pending offer; wait for the other party';
  end if;

  v_other_user_id := case when v_user_id = v_proposal.proposer_id then v_proposal.recipient_id else v_proposal.proposer_id end;
  select display_name into v_actor_name from public.profiles where id = v_user_id;

  -- Bypass status guard within this transaction while reserving items
  perform set_config('app.bypass_item_status_guard', 'on', true);

  -- Lock every item in the proposal and verify availability
  for v_item_record in
    select ci.*
    from public.exchange_proposal_items epi
    join public.clothing_items ci on ci.id = epi.item_id
    where epi.proposal_id = p_proposal_id
    order by ci.id
    for update of ci
  loop
    if v_item_record.availability_status <> 'available' then
      raise exception 'Item "%" is no longer available', v_item_record.title;
    end if;

    update public.clothing_items
    set availability_status = 'reserved'
    where id = v_item_record.id;
  end loop;

  update public.exchange_proposals
  set status = 'accepted',
      last_actor_id = v_user_id
  where id = p_proposal_id;

  insert into public.exchanges (
    proposal_id,
    initiator_id,
    recipient_id,
    status
  )
  values (
    p_proposal_id,
    v_proposal.proposer_id,
    v_proposal.recipient_id,
    'accepted'
  )
  returning id into v_exchange_id;

  -- Link existing conversation to the exchange
  update public.conversations
  set exchange_id = v_exchange_id
  where proposal_id = p_proposal_id;

  insert into public.exchange_events (proposal_id, exchange_id, actor_id, event_type, summary)
  values (
    p_proposal_id,
    v_exchange_id,
    v_user_id,
    'proposal_accepted',
    coalesce(v_actor_name, 'A member') || ' accepted the proposal. Items are now reserved.'
  );

  insert into public.notifications (user_id, actor_id, type, title, body, link_url)
  values (
    v_other_user_id,
    v_user_id,
    'proposal_accepted',
    'Exchange proposal accepted',
    coalesce(v_actor_name, 'Your partner') || ' accepted your exchange proposal! Confirm to lock in the swap.',
    '/exchanges'
  );

  -- Decline any other competing pending/counter_proposed proposals referencing those now-reserved items
  update public.exchange_proposals ep
  set status = 'declined'
  where ep.id <> p_proposal_id
    and ep.status in ('pending', 'counter_proposed')
    and exists (
      select 1 from public.exchange_proposal_items epi
      where epi.proposal_id = ep.id
        and epi.item_id in (
          select item_id from public.exchange_proposal_items where proposal_id = p_proposal_id
        )
    );

  return v_exchange_id;
end;
$$;

-- 4. Decline or Cancel Proposal
create or replace function public.decline_or_cancel_proposal(
  p_proposal_id uuid,
  p_action text -- 'decline' or 'cancel'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_proposal public.exchange_proposals%rowtype;
  v_other_user_id uuid;
  v_new_status text;
  v_actor_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_action not in ('decline', 'cancel') then
    raise exception 'Invalid action';
  end if;

  select * into v_proposal
  from public.exchange_proposals
  where id = p_proposal_id
  for update;

  if not found then
    raise exception 'Proposal not found';
  end if;

  if v_user_id not in (v_proposal.proposer_id, v_proposal.recipient_id) then
    raise exception 'Not authorized';
  end if;

  if v_proposal.status not in ('pending', 'counter_proposed') then
    raise exception 'This proposal is already closed';
  end if;

  if p_action = 'cancel' and v_proposal.last_actor_id <> v_user_id and v_user_id <> v_proposal.proposer_id then
    raise exception 'Only the proposer or last sender can cancel';
  end if;

  v_new_status := case when p_action = 'decline' then 'declined' else 'cancelled' end;
  v_other_user_id := case when v_user_id = v_proposal.proposer_id then v_proposal.recipient_id else v_proposal.proposer_id end;
  select display_name into v_actor_name from public.profiles where id = v_user_id;

  update public.exchange_proposals
  set status = v_new_status,
      last_actor_id = v_user_id
  where id = p_proposal_id;

  insert into public.exchange_events (proposal_id, actor_id, event_type, summary)
  values (
    p_proposal_id,
    v_user_id,
    'proposal_' || v_new_status,
    coalesce(v_actor_name, 'A member') || ' ' || v_new_status || ' the proposal'
  );

  insert into public.notifications (user_id, actor_id, type, title, body, link_url)
  values (
    v_other_user_id,
    v_user_id,
    'proposal_' || v_new_status,
    case when v_new_status = 'declined' then 'Proposal declined' else 'Proposal cancelled' end,
    coalesce(v_actor_name, 'Your exchange partner') || ' ' || v_new_status || ' the exchange proposal.',
    '/exchanges'
  );

  return p_proposal_id;
end;
$$;

-- 5. Confirm Exchange (both parties must confirm -> 'confirmed')
create or replace function public.confirm_exchange(
  p_exchange_id uuid,
  p_handover_notes text default null
)
returns public.exchanges
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_ex public.exchanges%rowtype;
  v_other_user_id uuid;
  v_actor_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_ex from public.exchanges where id = p_exchange_id for update;
  if not found then
    raise exception 'Exchange not found';
  end if;

  if v_user_id not in (v_ex.initiator_id, v_ex.recipient_id) then
    raise exception 'Not authorized';
  end if;

  if v_ex.status not in ('accepted', 'confirmed') then
    raise exception 'Exchange cannot be confirmed in its current state';
  end if;

  if v_user_id = v_ex.initiator_id then
    v_ex.initiator_confirmed := true;
    v_other_user_id := v_ex.recipient_id;
  else
    v_ex.recipient_confirmed := true;
    v_other_user_id := v_ex.initiator_id;
  end if;

  if v_ex.initiator_confirmed and v_ex.recipient_confirmed then
    v_ex.status := 'confirmed';
    v_ex.confirmed_at := coalesce(v_ex.confirmed_at, now());
  end if;

  update public.exchanges
  set initiator_confirmed = v_ex.initiator_confirmed,
      recipient_confirmed = v_ex.recipient_confirmed,
      status = v_ex.status,
      confirmed_at = v_ex.confirmed_at,
      handover_notes = coalesce(nullif(trim(coalesce(p_handover_notes, '')), ''), handover_notes)
  where id = p_exchange_id
  returning * into v_ex;

  select display_name into v_actor_name from public.profiles where id = v_user_id;

  insert into public.exchange_events (proposal_id, exchange_id, actor_id, event_type, summary)
  values (
    v_ex.proposal_id,
    v_ex.id,
    v_user_id,
    case when v_ex.status = 'confirmed' then 'exchange_confirmed' else 'exchange_party_confirmed' end,
    case
      when v_ex.status = 'confirmed' then 'Both parties confirmed the exchange.'
      else coalesce(v_actor_name, 'A member') || ' confirmed the exchange.'
    end
  );

  insert into public.notifications (user_id, actor_id, type, title, body, link_url)
  values (
    v_other_user_id,
    v_user_id,
    case when v_ex.status = 'confirmed' then 'exchange_confirmed' else 'exchange_party_confirmed' end,
    case when v_ex.status = 'confirmed' then 'Exchange confirmed!' else 'Partner confirmed exchange' end,
    case
      when v_ex.status = 'confirmed' then 'Both of you confirmed. Coordinate handover in Messages.'
      else coalesce(v_actor_name, 'Your partner') || ' confirmed the swap. Confirm on your end to proceed.'
    end,
    '/exchanges'
  );

  return v_ex;
end;
$$;

-- 6. Start Handover (confirmed -> in_progress)
create or replace function public.start_exchange_handover(
  p_exchange_id uuid,
  p_handover_notes text default null
)
returns public.exchanges
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_ex public.exchanges%rowtype;
  v_other_user_id uuid;
  v_actor_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_ex from public.exchanges where id = p_exchange_id for update;
  if not found then
    raise exception 'Exchange not found';
  end if;

  if v_user_id not in (v_ex.initiator_id, v_ex.recipient_id) then
    raise exception 'Not authorized';
  end if;

  if v_ex.status <> 'confirmed' then
    raise exception 'Exchange must be confirmed by both parties before starting handover';
  end if;

  v_other_user_id := case when v_user_id = v_ex.initiator_id then v_ex.recipient_id else v_ex.initiator_id end;
  select display_name into v_actor_name from public.profiles where id = v_user_id;

  update public.exchanges
  set status = 'in_progress',
      handover_notes = coalesce(nullif(trim(coalesce(p_handover_notes, '')), ''), handover_notes)
  where id = p_exchange_id
  returning * into v_ex;

  insert into public.exchange_events (proposal_id, exchange_id, actor_id, event_type, summary)
  values (
    v_ex.proposal_id,
    v_ex.id,
    v_user_id,
    'handover_started',
    coalesce(v_actor_name, 'A member') || ' marked the handover as in progress.'
  );

  insert into public.notifications (user_id, actor_id, type, title, body, link_url)
  values (
    v_other_user_id,
    v_user_id,
    'handover_started',
    'Handover in progress',
    coalesce(v_actor_name, 'Your partner') || ' marked the exchange handover in progress.',
    '/exchanges'
  );

  return v_ex;
end;
$$;

-- 7. Complete Exchange (requires BOTH initiator_completed and recipient_completed)
create or replace function public.complete_exchange(p_exchange_id uuid)
returns public.exchanges
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_ex public.exchanges%rowtype;
  v_other_user_id uuid;
  v_actor_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_ex from public.exchanges where id = p_exchange_id for update;
  if not found then
    raise exception 'Exchange not found';
  end if;

  if v_user_id not in (v_ex.initiator_id, v_ex.recipient_id) then
    raise exception 'Not authorized';
  end if;

  if v_ex.status not in ('confirmed', 'in_progress') then
    raise exception 'Both parties must confirm the exchange before marking it complete';
  end if;

  if v_user_id = v_ex.initiator_id then
    v_ex.initiator_completed := true;
    v_other_user_id := v_ex.recipient_id;
  else
    v_ex.recipient_completed := true;
    v_other_user_id := v_ex.initiator_id;
  end if;

  if v_ex.initiator_completed and v_ex.recipient_completed then
    v_ex.status := 'completed';
    v_ex.completed_at := now();

    perform set_config('app.bypass_item_status_guard', 'on', true);
    update public.clothing_items
    set availability_status = 'exchanged'
    where id in (
      select item_id from public.exchange_proposal_items where proposal_id = v_ex.proposal_id
    );
  end if;

  update public.exchanges
  set initiator_completed = v_ex.initiator_completed,
      recipient_completed = v_ex.recipient_completed,
      status = v_ex.status,
      completed_at = v_ex.completed_at
  where id = p_exchange_id
  returning * into v_ex;

  select display_name into v_actor_name from public.profiles where id = v_user_id;

  insert into public.exchange_events (proposal_id, exchange_id, actor_id, event_type, summary)
  values (
    v_ex.proposal_id,
    v_ex.id,
    v_user_id,
    case when v_ex.status = 'completed' then 'exchange_completed' else 'exchange_party_completed' end,
    case
      when v_ex.status = 'completed' then 'Both parties confirmed receipt. Exchange completed!'
      else coalesce(v_actor_name, 'A member') || ' marked the exchange as received.'
    end
  );

  insert into public.notifications (user_id, actor_id, type, title, body, link_url)
  values (
    v_other_user_id,
    v_user_id,
    case when v_ex.status = 'completed' then 'exchange_completed' else 'exchange_party_completed' end,
    case when v_ex.status = 'completed' then 'Exchange completed!' else 'Partner confirmed receipt' end,
    case
      when v_ex.status = 'completed' then 'Your swap is complete! You can now leave a review.'
      else coalesce(v_actor_name, 'Your partner') || ' marked their item received. Confirm completion on your side.'
    end,
    '/exchanges'
  );

  return v_ex;
end;
$$;

-- 8. Cancel Exchange (before completion -> reverts reserved items to available)
create or replace function public.cancel_exchange(p_exchange_id uuid)
returns public.exchanges
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_ex public.exchanges%rowtype;
  v_other_user_id uuid;
  v_actor_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_ex from public.exchanges where id = p_exchange_id for update;
  if not found then
    raise exception 'Exchange not found';
  end if;

  if v_user_id not in (v_ex.initiator_id, v_ex.recipient_id) then
    raise exception 'Not authorized';
  end if;

  if v_ex.status in ('completed', 'cancelled') then
    raise exception 'Completed or already cancelled exchanges cannot be cancelled';
  end if;

  v_other_user_id := case when v_user_id = v_ex.initiator_id then v_ex.recipient_id else v_ex.initiator_id end;
  select display_name into v_actor_name from public.profiles where id = v_user_id;

  perform set_config('app.bypass_item_status_guard', 'on', true);
  update public.clothing_items
  set availability_status = 'available'
  where id in (
    select item_id from public.exchange_proposal_items where proposal_id = v_ex.proposal_id
  )
  and availability_status = 'reserved';

  update public.exchanges
  set status = 'cancelled'
  where id = p_exchange_id
  returning * into v_ex;

  insert into public.exchange_events (proposal_id, exchange_id, actor_id, event_type, summary)
  values (
    v_ex.proposal_id,
    v_ex.id,
    v_user_id,
    'exchange_cancelled',
    coalesce(v_actor_name, 'A member') || ' cancelled the exchange. Reserved items are available again.'
  );

  insert into public.notifications (user_id, actor_id, type, title, body, link_url)
  values (
    v_other_user_id,
    v_user_id,
    'exchange_cancelled',
    'Exchange cancelled',
    coalesce(v_actor_name, 'Your exchange partner') || ' cancelled the exchange.',
    '/exchanges'
  );

  return v_ex;
end;
$$;

-- 9. Trigger: notify recipient when a new chat message is inserted
create or replace function public.notify_on_new_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sender_name text;
  v_participant record;
begin
  select display_name into v_sender_name from public.profiles where id = new.sender_id;

  update public.conversations
  set updated_at = now()
  where id = new.conversation_id;

  for v_participant in
    select user_id from public.conversation_participants
    where conversation_id = new.conversation_id
      and user_id <> new.sender_id
  loop
    insert into public.notifications (user_id, actor_id, type, title, body, link_url)
    values (
      v_participant.user_id,
      new.sender_id,
      'new_message',
      'New message from ' || coalesce(v_sender_name, 'a member'),
      left(new.body, 120),
      '/messages?c=' || new.conversation_id::text
    );
  end loop;

  return new;
end;
$$;

drop trigger if exists trg_notify_on_new_message on public.messages;
create trigger trg_notify_on_new_message
  after insert on public.messages
  for each row execute function public.notify_on_new_message();
