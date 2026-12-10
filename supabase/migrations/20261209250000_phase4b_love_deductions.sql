create table public.love_violation_reports (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  agreement_id uuid not null references public.love_agreements(id) on delete restrict,
  rule_id uuid not null references public.love_agreement_rules(id) on delete restrict,
  reporter_user_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key uuid not null,
  event_date date not null,
  description text not null check (char_length(btrim(description)) between 1 and 2000),
  proposed_deduction_lc integer not null check (proposed_deduction_lc between 0 and 10000),
  explanation text not null default '' check (char_length(explanation) <= 2000),
  appeal_text text not null default '' check (char_length(appeal_text) <= 2000),
  final_deduction_lc integer,
  confirmation_ids uuid[] not null default array[]::uuid[],
  state text not null check (state in (
    'reported','awaiting_response','explanation_submitted','disputed',
    'appeal_submitted','confirmed','deducted','rejected','cancelled',
    'expired','reversed'
  )),
  requested_at timestamptz not null default now(),
  expires_at timestamptz not null,
  resolved_at timestamptz,
  updated_at timestamptz not null default now(),
  check (reporter_user_id <> reported_user_id),
  unique (reporter_user_id, idempotency_key)
);

create table public.love_deduction_records (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  report_id uuid not null unique references public.love_violation_reports(id) on delete restrict,
  wallet_id uuid not null,
  deducted_user_id uuid not null references auth.users(id) on delete cascade,
  amount_lc integer not null check (amount_lc between 1 and 10000),
  transaction_group_id uuid not null,
  reversed_at timestamptz,
  reversed_group_id uuid,
  created_at timestamptz not null default now(),
  foreign key (wallet_id, couple_id) references public.wallets(id,couple_id) on delete restrict
);

create index love_violation_reports_couple_state
  on public.love_violation_reports(couple_id,state,requested_at desc);
create index love_deduction_records_couple
  on public.love_deduction_records(couple_id,created_at desc);

alter table public.love_violation_reports enable row level security;
alter table public.love_deduction_records enable row level security;
revoke all on public.love_violation_reports, public.love_deduction_records
  from public,anon,authenticated;
grant select on public.love_violation_reports, public.love_deduction_records
  to authenticated;

create policy love_violation_read on public.love_violation_reports
  for select to authenticated using (
    public.is_verified_account()
    and couple_id in (select id from public.my_couple())
  );
create policy love_deduction_record_read on public.love_deduction_records
  for select to authenticated using (
    public.is_verified_account()
    and couple_id in (select id from public.my_couple())
  );

create function private.lock_love_violation_couple()
returns uuid language plpgsql security definer set search_path = ''
as $$
declare actor uuid:=auth.uid(); couple uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select c.id into couple
  from private.active_members m
  join public.couples c on c.id=m.couple_id and c.status='active'
  where m.user_id=actor
  for update of c;
  if couple is null then raise exception 'active couple required'; end if;
  if not public.can_perform_couple_action('rule.propose') then
    raise exception 'violation operation is not permitted';
  end if;
  return couple;
end;
$$;

revoke all on function private.lock_love_violation_couple()
  from public,anon,authenticated;

create function public.create_love_violation_report(
  p_agreement_id uuid,
  p_rule_id uuid,
  p_reported_user_id uuid,
  p_event_date date,
  p_description text,
  p_proposed_deduction_lc integer,
  p_idempotency_key uuid
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid:=auth.uid();
  couple uuid;
  agreement public.love_agreements%rowtype;
  rule public.love_agreement_rules%rowtype;
  existing public.love_violation_reports%rowtype;
  partner uuid;
  amount integer;
  result uuid:=gen_random_uuid();
begin
  if p_idempotency_key is null
     or p_event_date is null
     or char_length(btrim(coalesce(p_description,''))) not between 1 and 2000
     or p_proposed_deduction_lc not between 0 and 10000
     or p_reported_user_id is null or p_reported_user_id=actor then
    raise exception 'invalid violation report';
  end if;
  couple:=private.lock_love_violation_couple();
  select case when c.first_user=actor then c.second_user else c.first_user end into partner
  from public.couples c where c.id=couple;
  if p_reported_user_id<>partner then raise exception 'invalid reported participant'; end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor::text || p_idempotency_key::text,0)
  );
  select * into existing
  from public.love_violation_reports r
  where r.reporter_user_id=actor and r.idempotency_key=p_idempotency_key;
  if found then
    if existing.couple_id<>couple or existing.agreement_id<>p_agreement_id
       or existing.rule_id<>p_rule_id or existing.reported_user_id<>p_reported_user_id
       or existing.event_date<>p_event_date
       or existing.description<>btrim(p_description)
       or existing.proposed_deduction_lc<>p_proposed_deduction_lc then
      raise exception 'idempotency key already used for a different request';
    end if;
    return existing.id;
  end if;

  select * into agreement
  from public.love_agreements a
  where a.id=p_agreement_id
    and a.couple_id=couple
    and a.status='active'
  for update;
  if not found then raise exception 'active agreement unavailable'; end if;
  select * into rule
  from public.love_agreement_rules r
  where r.id=p_rule_id
    and r.agreement_id=agreement.id
    and r.couple_id=couple
    and r.status='active'
  for update;
  if not found then raise exception 'active agreement rule unavailable'; end if;
  if p_event_date < coalesce(rule.effective_start,agreement.effective_date,current_date)
     or (rule.effective_end is not null and p_event_date>rule.effective_end)
     or (agreement.expiration_date is not null and p_event_date>agreement.expiration_date) then
    raise exception 'violation event is outside approved rule period';
  end if;
  amount:=p_proposed_deduction_lc;
  if amount>rule.deduction_lc
     or amount>agreement.maximum_deduction_per_event then
    raise exception 'deduction exceeds approved rule limits';
  end if;
  insert into public.love_violation_reports(
    id,couple_id,agreement_id,rule_id,reporter_user_id,reported_user_id,
    idempotency_key,event_date,description,proposed_deduction_lc,
    final_deduction_lc,state,expires_at
  ) values (
    result,couple,agreement.id,rule.id,actor,p_reported_user_id,
    p_idempotency_key,p_event_date,btrim(p_description),amount,
    amount,'awaiting_response',now()+interval '30 days'
  );
  return result;
end;
$$;

create function public.submit_love_violation_explanation(p_report_id uuid,p_explanation text)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); report public.love_violation_reports%rowtype;
begin
  if char_length(btrim(coalesce(p_explanation,''))) not between 1 and 2000 then
    raise exception 'invalid violation explanation';
  end if;
  select * into report
  from public.love_violation_reports r
  where r.id=p_report_id
  for update;
  if not found or report.couple_id not in (select id from public.my_couple())
     or report.reported_user_id<>actor
     or report.state not in ('reported','awaiting_response','disputed') then
    raise exception 'violation explanation cannot be submitted';
  end if;
  update public.love_violation_reports
  set explanation=btrim(p_explanation),
      state='explanation_submitted',
      updated_at=now()
  where id=report.id;
end;
$$;

create function public.dispute_love_violation(p_report_id uuid,p_appeal text)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); report public.love_violation_reports%rowtype;
begin
  if char_length(btrim(coalesce(p_appeal,''))) not between 1 and 2000 then
    raise exception 'invalid violation appeal';
  end if;
  select * into report
  from public.love_violation_reports r
  where r.id=p_report_id
  for update;
  if not found or report.couple_id not in (select id from public.my_couple())
     or report.reported_user_id<>actor
     or report.state not in ('awaiting_response','explanation_submitted','disputed','confirmed') then
    raise exception 'violation cannot be disputed';
  end if;
  update public.love_violation_reports
  set appeal_text=btrim(p_appeal),
      state='appeal_submitted',
      updated_at=now()
  where id=report.id;
end;
$$;

create function public.cancel_love_violation(p_report_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); report public.love_violation_reports%rowtype;
begin
  select * into report
  from public.love_violation_reports r
  where r.id=p_report_id
  for update;
  if not found or report.couple_id not in (select id from public.my_couple())
     or actor not in (report.reporter_user_id,report.reported_user_id)
     or report.state not in ('awaiting_response','explanation_submitted','disputed','appeal_submitted') then
    raise exception 'violation cannot be cancelled';
  end if;
  update public.love_violation_reports
  set state='cancelled',resolved_at=now(),updated_at=now()
  where id=report.id;
end;
$$;

create function public.reject_love_violation(p_report_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); report public.love_violation_reports%rowtype;
begin
  select * into report
  from public.love_violation_reports r
  where r.id=p_report_id
  for update;
  if not found or report.couple_id not in (select id from public.my_couple())
     or actor<>report.reported_user_id
     or report.state not in ('awaiting_response','explanation_submitted','disputed','appeal_submitted') then
    raise exception 'violation cannot be rejected';
  end if;
  update public.love_violation_reports
  set state='rejected',resolved_at=now(),updated_at=now()
  where id=report.id;
end;
$$;

create function public.confirm_love_violation_deduction(
  p_report_id uuid,
  p_final_deduction_lc integer
)
returns void language plpgsql security definer set search_path=''
as $$
declare
  actor uuid:=auth.uid();
  report public.love_violation_reports%rowtype;
  agreement public.love_agreements%rowtype;
  rule public.love_agreement_rules%rowtype;
  wallet public.wallets%rowtype;
  record_id uuid:=gen_random_uuid();
  group_id uuid:=gen_random_uuid();
  daily_used integer;
  weekly_used integer;
  monthly_used integer;
  final_amount integer;
begin
  select * into report
  from public.love_violation_reports r
  where r.id=p_report_id
  for update;
  if not found or report.couple_id not in (select id from public.my_couple())
     or actor not in (report.reporter_user_id,report.reported_user_id)
     or report.state not in ('awaiting_response','explanation_submitted','disputed','appeal_submitted','confirmed') then
    raise exception 'deduction cannot be confirmed';
  end if;
  if p_final_deduction_lc is null or p_final_deduction_lc not between 0 and 10000 then
    raise exception 'invalid final deduction';
  end if;
  final_amount:=p_final_deduction_lc;
  select * into agreement
  from public.love_agreements a
  where a.id=report.agreement_id and a.status='active'
  for update;
  if not found or agreement.couple_id<>report.couple_id then
    raise exception 'approved agreement unavailable';
  end if;
  select * into rule
  from public.love_agreement_rules r
  where r.id=report.rule_id and r.status='active';
  if not found or final_amount>rule.deduction_lc
     or final_amount>agreement.maximum_deduction_per_event then
    raise exception 'deduction exceeds approved rule limits';
  end if;

  if actor=any(report.confirmation_ids) then
    return;
  end if;
  update public.love_violation_reports
  set confirmation_ids=array_append(confirmation_ids,actor),
      final_deduction_lc=final_amount,
      state='confirmed',
      updated_at=now()
  where id=report.id;

  if 2 <> (
    select count(*) from unnest(
      (select array_append(report.confirmation_ids,actor))
    )
  ) then
    return;
  end if;

  if final_amount=0 then
    update public.love_violation_reports
    set state='deducted',resolved_at=now(),updated_at=now()
    where id=report.id;
    return;
  end if;

  select * into wallet
  from public.wallets w
  where w.couple_id=report.couple_id
    and w.owner_user_id=report.reported_user_id
    and w.wallet_type='personal'
  for update;
  if not found then raise exception 'wallet not found'; end if;
  if wallet.available_balance<final_amount then raise exception 'insufficient funds'; end if;

  select coalesce(sum(amount_lc),0) into daily_used
  from public.love_deduction_records d
  where d.deducted_user_id=report.reported_user_id
    and d.reversed_at is null
    and d.created_at>=date_trunc('day',now());
  select coalesce(sum(amount_lc),0) into weekly_used
  from public.love_deduction_records d
  where d.deducted_user_id=report.reported_user_id
    and d.reversed_at is null
    and d.created_at>=date_trunc('week',now());
  select coalesce(sum(amount_lc),0) into monthly_used
  from public.love_deduction_records d
  where d.deducted_user_id=report.reported_user_id
    and d.reversed_at is null
    and d.created_at>=date_trunc('month',now());
  if agreement.daily_deduction_limit>0
     and daily_used+final_amount>agreement.daily_deduction_limit then
    raise exception 'daily deduction limit exceeded';
  end if;
  if agreement.weekly_deduction_limit>0
     and weekly_used+final_amount>agreement.weekly_deduction_limit then
    raise exception 'weekly deduction limit exceeded';
  end if;
  if agreement.monthly_deduction_limit>0
     and monthly_used+final_amount>agreement.monthly_deduction_limit then
    raise exception 'monthly deduction limit exceeded';
  end if;

  update public.wallets
  set available_balance=available_balance-final_amount,
      total_spent=total_spent+final_amount
  where id=wallet.id;
  insert into public.love_deduction_records(
    id,couple_id,report_id,wallet_id,deducted_user_id,
    amount_lc,transaction_group_id
  ) values (
    record_id,report.couple_id,report.id,wallet.id,report.reported_user_id,
    final_amount,group_id
  );
  insert into public.wallet_transactions(
    wallet_id,couple_id,transaction_type,amount,
    related_record_id,source_type,source_id,actor_id,
    idempotency_key,group_id
  ) values (
    wallet.id,report.couple_id,'rule_deduction',-final_amount,
    report.id,'violation',report.id,actor,
    report.idempotency_key,group_id
  );
  update public.love_violation_reports
  set state='deducted',resolved_at=now(),updated_at=now()
  where id=report.id;
end;
$$;

create function public.reverse_love_violation_deduction(p_report_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare
  actor uuid:=auth.uid();
  report public.love_violation_reports%rowtype;
  deduction public.love_deduction_records%rowtype;
  wallet public.wallets%rowtype;
  reversal uuid:=gen_random_uuid();
begin
  select * into report
  from public.love_violation_reports r
  where r.id=p_report_id
  for update;
  if not found or report.couple_id not in (select id from public.my_couple())
     or actor not in (report.reporter_user_id,report.reported_user_id)
     or report.state<> 'deducted' then
    raise exception 'deduction cannot be reversed';
  end if;
  select * into deduction
  from public.love_deduction_records d
  where d.report_id=report.id
  for update;
  if not found or deduction.reversed_at is not null then
    raise exception 'deduction already reversed';
  end if;
  select * into wallet
  from public.wallets w
  where w.id=deduction.wallet_id
  for update;
  if not found or wallet.available_balance+deduction.amount_lc>1000000000 then
    raise exception 'deduction reversal balance limit exceeded';
  end if;
  update public.wallets
  set available_balance=available_balance+deduction.amount_lc,
      total_spent=greatest(total_spent-deduction.amount_lc,0)
  where id=wallet.id;
  insert into public.wallet_transactions(
    wallet_id,couple_id,transaction_type,amount,
    related_record_id,source_type,source_id,actor_id,
    idempotency_key,group_id
  ) values (
    wallet.id,report.couple_id,'deduction_reversal',deduction.amount_lc,
    report.id,'deduction_reversal',report.id,actor,
    report.idempotency_key,reversal
  );
  update public.love_deduction_records
  set reversed_at=now(),reversed_group_id=reversal
  where id=deduction.id;
  update public.love_violation_reports
  set state='reversed',resolved_at=now(),updated_at=now()
  where id=report.id;
end;
$$;

create function public.expire_love_violation_reports()
returns integer language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); couple uuid; report record; count integer:=0;
begin
  select m.couple_id into couple
  from private.active_members m
  where m.user_id=actor;
  if couple is null then raise exception 'active couple required'; end if;
  for report in
    select r.id
    from public.love_violation_reports r
    where r.couple_id=couple
      and r.state in ('reported','awaiting_response','explanation_submitted','disputed','appeal_submitted','confirmed')
      and r.expires_at<=now()
    for update
  loop
    update public.love_violation_reports
    set state='expired',resolved_at=now(),updated_at=now()
    where id=report.id;
    count:=count+1;
  end loop;
  return count;
end;
$$;

revoke all on function public.create_love_violation_report(uuid,uuid,uuid,date,text,integer,uuid) from public,anon;
revoke all on function public.submit_love_violation_explanation(uuid,text) from public,anon;
revoke all on function public.dispute_love_violation(uuid,text) from public,anon;
revoke all on function public.cancel_love_violation(uuid) from public,anon;
revoke all on function public.reject_love_violation(uuid) from public,anon;
revoke all on function public.confirm_love_violation_deduction(uuid,integer) from public,anon;
revoke all on function public.reverse_love_violation_deduction(uuid) from public,anon;
revoke all on function public.expire_love_violation_reports() from public,anon;
grant execute on function public.create_love_violation_report(uuid,uuid,uuid,date,text,integer,uuid) to authenticated;
grant execute on function public.submit_love_violation_explanation(uuid,text) to authenticated;
grant execute on function public.dispute_love_violation(uuid,text) to authenticated;
grant execute on function public.cancel_love_violation(uuid) to authenticated;
grant execute on function public.reject_love_violation(uuid) to authenticated;
grant execute on function public.confirm_love_violation_deduction(uuid,integer) to authenticated;
grant execute on function public.reverse_love_violation_deduction(uuid) to authenticated;
grant execute on function public.expire_love_violation_reports() to authenticated;
