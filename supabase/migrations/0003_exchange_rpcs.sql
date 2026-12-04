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
