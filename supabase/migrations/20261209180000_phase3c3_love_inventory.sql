create table public.love_inventory_items (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  voucher_type text not null check (voucher_type in (
    'reconciliation_voucher',
    'mission_extension_voucher',
    'mission_retry_voucher',
    'date_invitation_voucher',
    'wish_invitation_voucher',
    'companion_invitation_voucher',
    'romantic_memorial_card',
    'decorative_collectible'
  )),
  quantity integer not null default 1 check (quantity between 1 and 100000),
  state text not null default 'available' check (state in (
    'available', 'used', 'expired', 'revoked'
  )),
  source_redemption_id uuid unique references public.reward_redemptions(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  details text not null default '' check (char_length(details) <= 2000),
  expires_at timestamptz,
  acquired_at timestamptz not null default now(),
  used_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.love_inventory_usage (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.love_inventory_items(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in (
    'activated', 'consumed', 'expired', 'revoked', 'effect_unavailable'
  )),
  related_task_id uuid,
  notes text not null default '' check (char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);

create index love_inventory_owner_state
  on public.love_inventory_items(owner_user_id, state, acquired_at desc);
create index love_inventory_usage_item
  on public.love_inventory_usage(item_id, created_at desc);

alter table public.love_inventory_items enable row level security;
alter table public.love_inventory_usage enable row level security;
revoke all on public.love_inventory_items, public.love_inventory_usage
  from public, anon, authenticated;
grant select on public.love_inventory_items, public.love_inventory_usage
  to authenticated;

create policy love_inventory_read on public.love_inventory_items
  for select to authenticated
  using (
    public.is_verified_account()
    and couple_id in (select id from public.my_couple())
  );

create policy love_inventory_usage_read on public.love_inventory_usage
  for select to authenticated
  using (
    public.is_verified_account()
    and couple_id in (select id from public.my_couple())
  );

create function private.touch_love_inventory_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger love_inventory_touch_updated_at
before update on public.love_inventory_items
for each row execute function private.touch_love_inventory_updated_at();

revoke all on function private.touch_love_inventory_updated_at()
  from public, anon, authenticated;

create function private.issue_love_voucher_from_redemption()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  reward public.couple_rewards%rowtype;
  voucher_type text;
  voucher_title text;
  voucher_details text;
begin
  if new.state <> 'fulfilled' or old.state = 'fulfilled' then
    return new;
  end if;

  select * into reward
  from public.couple_rewards r
  where r.id = new.reward_id
    and r.couple_id = new.couple_id;
  if not found then
    return new;
  end if;

  voucher_type := case
    when reward.category = 'relationship_repair' then 'reconciliation_voucher'
    when reward.category = 'game_vouchers' then 'mission_extension_voucher'
    when reward.category = 'romantic_activities' then 'date_invitation_voucher'
    when reward.category = 'entertainment' then 'wish_invitation_voucher'
    when reward.category = 'daily_affection' then 'companion_invitation_voucher'
    when reward.category = 'virtual_collectibles' then 'decorative_collectible'
    else 'wish_invitation_voucher'
  end;

  voucher_title := case voucher_type
    when 'reconciliation_voucher' then '和好纪念券'
    when 'mission_extension_voucher' then '任务延期券'
    when 'mission_retry_voucher' then '任务重试券'
    when 'date_invitation_voucher' then '约会邀请券'
    when 'wish_invitation_voucher' then '心愿邀请券'
    when 'companion_invitation_voucher' then '陪伴邀请券'
    when 'romantic_memorial_card' then '浪漫纪念卡'
    else 'Decorative collectible'
  end;

  voucher_details := new.snapshot_description;

  insert into public.love_inventory_items (
    couple_id, owner_user_id, voucher_type, quantity,
    source_redemption_id, title, details
  ) values (
    new.couple_id, new.requester_user_id, voucher_type, 1,
    new.id, voucher_title, voucher_details
  )
  on conflict (source_redemption_id) do nothing;

  return new;
end;
$$;

revoke all on function private.issue_love_voucher_from_redemption()
  from public, anon, authenticated;

create trigger issue_love_voucher_from_redemption
after update of state on public.reward_redemptions
for each row
when (new.state = 'fulfilled')
execute function private.issue_love_voucher_from_redemption();

create function public.expire_love_inventory()
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
  item record;
  count integer := 0;
begin
  select m.couple_id into couple
  from private.active_members m
  join public.couples c on c.id = m.couple_id and c.status = 'active'
  where m.user_id = actor;
  if couple is null then raise exception 'active couple required'; end if;

  for item in
    select i.id
    from public.love_inventory_items i
    where i.couple_id = couple
      and i.owner_user_id = actor
      and i.state = 'available'
      and i.expires_at is not null
      and i.expires_at <= now()
    for update
  loop
    update public.love_inventory_items
    set state = 'expired', used_at = now()
    where id = item.id;
    insert into public.love_inventory_usage(
      item_id, couple_id, actor_id, action, notes
    ) values (
      item.id, couple, actor, 'expired', 'Expired lazily.'
    );
    count := count + 1;
  end loop;
  return count;
end;
$$;

create function public.consume_love_inventory_item(
  p_item_id uuid,
  p_task_id uuid default null,
  p_proposed_due_on date default null,
  p_reason text default null
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  item public.love_inventory_items%rowtype;
begin
  if not public.is_verified_account() then
    raise exception 'verified account required';
  end if;
  select * into item
  from public.love_inventory_items i
  where i.id = p_item_id
  for update;
  if not found or item.owner_user_id <> actor
     or item.couple_id not in (select id from public.my_couple())
     or item.state <> 'available'
     or (item.expires_at is not null and item.expires_at <= now()) then
    raise exception 'inventory item is unavailable';
  end if;

  if item.voucher_type = 'mission_extension_voucher' then
    if p_task_id is null or p_proposed_due_on is null
       or char_length(btrim(coalesce(p_reason, ''))) not between 1 and 1000 then
      raise exception 'mission extension voucher requires task, due date, and reason';
    end if;
    perform public.transition_mission_task(
      p_task_id,
      'request_extension',
      jsonb_build_object(
        'proposed_due_on', p_proposed_due_on,
        'reason', btrim(p_reason)
      )
    );
  elsif item.voucher_type = 'mission_retry_voucher' then
    insert into public.love_inventory_usage(
      item_id, couple_id, actor_id, action, notes
    ) values (
      item.id, item.couple_id, actor, 'effect_unavailable',
      'Mission retry effect is intentionally not implemented.'
    );
    raise exception 'mission retry voucher effect is not available';
  elsif item.voucher_type in (
    'reconciliation_voucher',
    'date_invitation_voucher',
    'wish_invitation_voucher',
    'companion_invitation_voucher',
    'romantic_memorial_card',
    'decorative_collectible'
  ) then
    null;
  else
    raise exception 'inventory effect is not available';
  end if;

  update public.love_inventory_items
  set state = 'used', used_at = now()
  where id = item.id;

  insert into public.love_inventory_usage(
    item_id, couple_id, actor_id, action, related_task_id, notes
  ) values (
    item.id, item.couple_id, actor, 'consumed', p_task_id,
    case when p_reason is null then '' else btrim(p_reason) end
  );
end;
$$;

revoke all on function public.expire_love_inventory() from public, anon;
revoke all on function public.consume_love_inventory_item(uuid, uuid, date, text) from public, anon;
grant execute on function public.expire_love_inventory() to authenticated;
grant execute on function public.consume_love_inventory_item(uuid, uuid, date, text) to authenticated;
