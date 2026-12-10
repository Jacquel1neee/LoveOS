create table public.love_gift_budgets (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  monthly_limit_cents integer not null check (monthly_limit_cents between 0 and 5000000),
  updated_at timestamptz not null default now(),
  primary key (couple_id, user_id)
);

alter table public.love_gift_budgets enable row level security;
revoke all on public.love_gift_budgets from public, anon, authenticated;
grant select on public.love_gift_budgets to authenticated;

create policy love_gift_budget_read on public.love_gift_budgets
  for select to authenticated
  using (
    public.is_verified_account()
    and couple_id in (select id from public.my_couple())
  );

create function public.set_love_gift_monthly_budget(p_limit_cents integer)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid;
begin
  if p_limit_cents is null or p_limit_cents not between 0 and 5000000 then
    raise exception 'invalid monthly gift budget';
  end if;
  select c.id into couple
  from private.active_members m
  join public.couples c on c.id = m.couple_id and c.status = 'active'
  where m.user_id = actor;
  if couple is null then raise exception 'active couple required'; end if;
  insert into public.love_gift_budgets(couple_id, user_id, monthly_limit_cents)
  values (couple, actor, p_limit_cents)
  on conflict (couple_id, user_id)
  do update set monthly_limit_cents = excluded.monthly_limit_cents, updated_at = now();
end;
$$;

create function public.get_love_gift_budget_summary()
returns table (
  monthly_limit_cents integer,
  month_spent_cents bigint,
  remaining_cents bigint,
  warning boolean
) language sql stable security definer set search_path = ''
as $$
  select
    coalesce(b.monthly_limit_cents, 0)::integer,
    coalesce(sum(g.amount_cents) filter (
      where g.payer_user_id = auth.uid()
        and g.state in ('sender_marked_paid', 'recipient_acknowledged')
        and g.requested_at >= date_trunc('month', now())
    ), 0)::bigint,
    greatest(coalesce(b.monthly_limit_cents, 0)::bigint -
      coalesce(sum(g.amount_cents) filter (
        where g.payer_user_id = auth.uid()
          and g.state in ('sender_marked_paid', 'recipient_acknowledged')
          and g.requested_at >= date_trunc('month', now())
      ), 0)::bigint, 0),
    coalesce(b.monthly_limit_cents, 0) > 0
      and coalesce(sum(g.amount_cents) filter (
        where g.payer_user_id = auth.uid()
          and g.state in ('sender_marked_paid', 'recipient_acknowledged')
          and g.requested_at >= date_trunc('month', now())
      ), 0) >= coalesce(b.monthly_limit_cents, 0)
  from public.love_gift_budgets b
  left join public.love_gift_requests g
    on g.couple_id = b.couple_id
  where b.couple_id in (select id from public.my_couple())
    and b.user_id = auth.uid()
  group by b.monthly_limit_cents;
$$;

revoke all on function public.set_love_gift_monthly_budget(integer) from public, anon;
revoke all on function public.get_love_gift_budget_summary() from public, anon;
grant execute on function public.set_love_gift_monthly_budget(integer) to authenticated;
grant execute on function public.get_love_gift_budget_summary() to authenticated;
