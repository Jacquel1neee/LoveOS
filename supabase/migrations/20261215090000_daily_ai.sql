-- Separate daily assistant quota. No message content stored here.
create table private.loveos_daily_ai_global (
 day date primary key, used integer not null check (used between 0 and 10)
);
create table private.loveos_daily_ai_user (
 day date not null, user_id uuid not null references auth.users(id) on delete cascade,
 used integer not null check(used between 0 and 3), primary key(day,user_id)
);
alter table private.loveos_daily_ai_global enable row level security;
alter table private.loveos_daily_ai_user enable row level security;
revoke all on private.loveos_daily_ai_global,private.loveos_daily_ai_user from public,anon,authenticated;
create function public.reserve_loveos_daily_ai() returns boolean
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); today date:=(now() at time zone 'UTC')::date; g integer; u integer;
begin
 if actor is null or not coalesce(public.is_verified_account(),false) then raise exception 'verified account required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('loveos-daily-ai-quota',0));
 delete from private.loveos_daily_ai_global where day<today-7;
 delete from private.loveos_daily_ai_user where day<today-7;
 select used into g from private.loveos_daily_ai_global where day=today;
 select used into u from private.loveos_daily_ai_user where day=today and user_id=actor;
 if coalesce(g,0)>=10 or coalesce(u,0)>=3 then return false; end if;
 insert into private.loveos_daily_ai_global(day,used) values(today,1) on conflict(day) do update set used=private.loveos_daily_ai_global.used+1;
 insert into private.loveos_daily_ai_user(day,user_id,used) values(today,actor,1) on conflict(day,user_id) do update set used=private.loveos_daily_ai_user.used+1;
 return true;
end $$;
revoke all on function public.reserve_loveos_daily_ai() from public,anon,authenticated;
grant execute on function public.reserve_loveos_daily_ai() to authenticated;
