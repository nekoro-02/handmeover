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
