create or replace function public.confirm_love_violation_deduction(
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
     or report.state not in ('awaiting_response','explanation_submitted','disputed','appeal_submitted','confirmed')
     or report.expires_at<=now() then
    raise exception 'deduction cannot be confirmed';
  end if;
  if p_final_deduction_lc is null or p_final_deduction_lc not between 0 and 10000 then
    raise exception 'invalid final deduction';
  end if;
  if report.final_deduction_lc is not null
     and p_final_deduction_lc<>report.final_deduction_lc then
    raise exception 'mutual deduction amount disagreement';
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
     or (agreement.maximum_deduction_per_event>0
         and final_amount>agreement.maximum_deduction_per_event) then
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
    select count(*) from unnest(array_append(report.confirmation_ids,actor))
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

revoke all on function public.confirm_love_violation_deduction(uuid,integer) from public,anon;
grant execute on function public.confirm_love_violation_deduction(uuid,integer) to authenticated;
