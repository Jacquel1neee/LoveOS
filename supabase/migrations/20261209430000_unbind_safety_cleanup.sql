create function private.cleanup_unbound_couple()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  redemption_id uuid;
begin
  for redemption_id in
    select r.id from public.reward_redemptions r
    where r.couple_id = new.id
      and r.state in ('requested', 'accepted', 'fulfillment_submitted')
    order by r.id
  loop
    perform private.release_reward_reservation(redemption_id);
    update public.reward_redemptions
    set state = 'cancelled', cancelled_at = now()
    where id = redemption_id;
  end loop;

  update public.ai_mediation_consents c
  set withdrawn_at = coalesce(c.withdrawn_at, now())
  where c.request_id in (
    select r.id from public.ai_mediation_requests r
    where r.couple_id = new.id
  );
  update public.ai_mediation_requests r
  set state = case when r.state = 'cancelled' then 'cancelled' else 'consent_withdrawn' end,
      consent_withdrawn_at = coalesce(r.consent_withdrawn_at, now()),
      canonical_content = '{}'::jsonb,
      result = null,
      updated_at = now()
  where r.couple_id = new.id;
  return new;
end;
$$;

revoke all on function private.cleanup_unbound_couple() from public, anon, authenticated;

create trigger cleanup_unbound_couple
after update of status on public.couples
for each row
when (old.status = 'active' and new.status = 'unbound')
execute function private.cleanup_unbound_couple();
