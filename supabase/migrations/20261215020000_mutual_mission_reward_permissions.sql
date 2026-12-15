-- Mutual mission and reward capabilities are independent of the selected role.
-- Keep verified accounts, active membership, approved modes and pause guards.
-- Resource-specific ownership, consent, settlement and RLS checks remain unchanged.
-- CREATE OR REPLACE preserves the existing function owner and grants.
CREATE OR REPLACE FUNCTION public.can_perform_couple_action(action text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid := auth.uid();
  couple uuid;
  actor_paused boolean;
  partner_paused boolean;
  modes text[];
begin
  if not public.is_verified_account() then return false; end if;
  select m.couple_id into couple
  from private.active_members m
  join public.couples c on c.id = m.couple_id and c.status = 'active'
  where m.user_id = actor;
  if couple is null then return false; end if;
  if action is null or action not in (
    'mission.create', 'mission.assign', 'mission.publish', 'mission.accept',
    'mission.decline', 'mission.start', 'mission.checklist', 'mission.submit',
    'mission.review', 'mission.rate', 'mission.complete', 'mission.cancel',
    'mission.pause', 'mission.resume', 'mission.extension', 'mission.dispute',
    'mission.expire', 'reward.create', 'reward.manage', 'reward.redeem',
    'rule.propose', 'violation.report', 'punishment.propose', 'repair.initiate',
    'wallet.gift', 'wallet.contribute'
  ) then return false; end if;

  select c.active_modes into modes
  from public.couples c where c.id = couple;
  if (action like 'mission.%' or action like 'reward.%' or action like 'wallet.%')
      and not ('mission' = any(modes) or 'rpg' = any(modes)) then
    return false;
  end if;

  select m.game_paused into actor_paused
  from private.active_members m where m.user_id = actor;
  select coalesce(bool_or(m.game_paused), false) into partner_paused
  from private.active_members m where m.couple_id = couple and m.user_id <> actor;
  if (actor_paused or partner_paused)
      and action not in ('mission.decline', 'mission.cancel', 'mission.submit', 'mission.expire') then
    return false;
  end if;
  if action = 'repair.initiate' then return 'repair' = any(modes); end if;
  return true;
end;
$function$;
