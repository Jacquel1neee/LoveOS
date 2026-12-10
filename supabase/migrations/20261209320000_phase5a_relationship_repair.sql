create table public.repair_sessions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  initiator_user_id uuid not null references auth.users(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  topic text not null check(char_length(btrim(topic)) between 1 and 120),
  message text not null default '' check(char_length(message)<=2000),
  proposed_time text not null default '' check(char_length(proposed_time)<=500),
  state text not null check(state in (
    'pending','accepted','active','completed','need_more_time','declined','paused','withdrawn'
  )),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check(initiator_user_id<>recipient_user_id)
);

create table public.repair_perspectives (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.repair_sessions(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  what_happened text not null default '' check(char_length(what_happened)<=3000),
  feelings text not null default '' check(char_length(feelings)<=2000),
  perspective text not null default '' check(char_length(perspective)<=3000),
  needs text not null default '' check(char_length(needs)<=2000),
  hope_understood text not null default '' check(char_length(hope_understood)<=2000),
  willing_to_change text not null default '' check(char_length(willing_to_change)<=2000),
  preferred_next_step text not null default '' check(char_length(preferred_next_step)<=2000),
  shared boolean not null default false,
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(session_id,author_user_id)
);

create table public.repair_tasks (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.repair_sessions(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check(char_length(btrim(title)) between 1 and 120),
  description text not null default '' check(char_length(description)<=2000),
  state text not null check(state in ('proposed','accepted','active','completed','declined','withdrawn','paused')),
  mission_task_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.repair_task_templates (
  id text primary key,
  title_i18n jsonb not null,
  description_i18n jsonb not null,
  sort_order smallint not null unique
);

alter table public.repair_sessions enable row level security;
alter table public.repair_perspectives enable row level security;
alter table public.repair_tasks enable row level security;
alter table public.repair_task_templates enable row level security;

revoke all on public.repair_sessions,public.repair_perspectives,public.repair_tasks,public.repair_task_templates
  from public,anon,authenticated;
grant select on public.repair_sessions,public.repair_perspectives,public.repair_tasks,public.repair_task_templates
  to authenticated;

create policy repair_session_read on public.repair_sessions for select to authenticated
 using(public.is_verified_account() and couple_id in(select id from public.my_couple()));
create policy repair_perspective_read on public.repair_perspectives for select to authenticated
 using(public.is_verified_account() and couple_id in(select id from public.my_couple())
   and (author_user_id=auth.uid() or shared));
create policy repair_task_read on public.repair_tasks for select to authenticated
 using(public.is_verified_account() and couple_id in(select id from public.my_couple()));
create policy repair_template_read on public.repair_task_templates for select to authenticated
 using(public.is_verified_account());

insert into public.repair_task_templates(id,title_i18n,description_i18n,sort_order)
select
 'repair_template_'||generate_series,
 jsonb_build_object('zh-CN','修复练习 '||generate_series,'en','Repair exercise '||generate_series,'zh-TW','修復練習 '||generate_series,'ms','Latihan pemulihan '||generate_series),
 jsonb_build_object('zh-CN','用非指责、可协商的方式进行一次关系修复练习。','en','Complete one non-blaming, negotiable relationship repair exercise.','zh-TW','用非指責、可協商的方式進行一次關係修復練習。','ms','Laksanakan satu latihan pemulihan hubungan tanpa menyalahkan dan boleh dirunding.'),
 generate_series
from generate_series(1,60);

create function private.lock_repair_couple()
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid();couple uuid;
begin
 if not public.is_verified_account() then raise exception 'verified account required';end if;
 select c.id into couple from private.active_members m join public.couples c on c.id=m.couple_id and c.status='active' where m.user_id=actor;
 if couple is null then raise exception 'active couple required';end if;
 return couple;
end;
$$;
revoke all on function private.lock_repair_couple() from public,anon,authenticated;

create function public.create_repair_session(p_topic text,p_message text,p_proposed_time text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid();couple uuid;partner uuid;result uuid:=gen_random_uuid();
begin
 if char_length(btrim(coalesce(p_topic,'')))not between 1 and 120
 or char_length(coalesce(p_message,''))>2000
 or char_length(coalesce(p_proposed_time,''))>500 then raise exception 'invalid repair invitation';end if;
 couple:=private.lock_repair_couple();
 select case when c.first_user=actor then c.second_user else c.first_user end into partner from public.couples c where c.id=couple;
 insert into public.repair_sessions(id,couple_id,initiator_user_id,recipient_user_id,topic,message,proposed_time,state,expires_at)
 values(result,couple,actor,partner,btrim(p_topic),coalesce(p_message,''),coalesce(p_proposed_time,''),'pending',now()+interval '30 days');
 return result;
end;
$$;

create function public.decide_repair_session(p_session_id uuid,p_decision text)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid();session public.repair_sessions%rowtype;
begin
 if p_decision not in('accepted','declined','need_more_time','withdrawn') then raise exception 'invalid repair decision';end if;
 select * into session from public.repair_sessions r where r.id=p_session_id for update;
 if not found or session.couple_id not in(select id from public.my_couple()) then raise exception 'repair session unavailable';end if;
 if p_decision='withdrawn' then
   if session.initiator_user_id<>actor or session.state not in('pending','accepted','active','need_more_time','paused') then raise exception 'repair session cannot be withdrawn';end if;
 elsif session.recipient_user_id<>actor or session.state not in('pending','need_more_time') then
   raise exception 'repair session cannot be decided';
 end if;
 update public.repair_sessions set state=
  case when p_decision='accepted' then 'active' else p_decision end,
  updated_at=now() where id=session.id;
end;
$$;

create function public.save_repair_perspective(
 p_session_id uuid,p_what text,p_feelings text,p_perspective text,p_needs text,p_hope text,p_willing text,p_next text,p_shared boolean
) returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid();session public.repair_sessions%rowtype;
begin
 select * into session from public.repair_sessions r where r.id=p_session_id for update;
 if not found or session.couple_id not in(select id from public.my_couple())
  or actor not in(session.initiator_user_id,session.recipient_user_id)
  or session.state not in('accepted','active','need_more_time') then raise exception 'repair perspective unavailable';end if;
 insert into public.repair_perspectives(session_id,couple_id,author_user_id,what_happened,feelings,perspective,needs,hope_understood,willing_to_change,preferred_next_step,shared)
 values(p_session_id,session.couple_id,actor,coalesce(p_what,''),coalesce(p_feelings,''),coalesce(p_perspective,''),coalesce(p_needs,''),coalesce(p_hope,''),coalesce(p_willing,''),coalesce(p_next,''),coalesce(p_shared,false))
 on conflict(session_id,author_user_id) do update set
  what_happened=excluded.what_happened,feelings=excluded.feelings,perspective=excluded.perspective,
  needs=excluded.needs,hope_understood=excluded.hope_understood,willing_to_change=excluded.willing_to_change,
  preferred_next_step=excluded.preferred_next_step,shared=excluded.shared,withdrawn_at=null,updated_at=now();
end;
$$;

create function public.complete_repair_session(p_session_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid();session public.repair_sessions%rowtype;
begin
 select * into session from public.repair_sessions r where r.id=p_session_id for update;
 if not found or session.couple_id not in(select id from public.my_couple())
  or actor not in(session.initiator_user_id,session.recipient_user_id)
  or session.state not in('accepted','active') then raise exception 'repair session cannot be completed';end if;
 update public.repair_sessions set state='completed',updated_at=now() where id=session.id;
end;
$$;

revoke all on function public.create_repair_session(text,text,text) from public,anon;
revoke all on function public.decide_repair_session(uuid,text) from public,anon;
revoke all on function public.save_repair_perspective(uuid,text,text,text,text,text,text,text,boolean) from public,anon;
revoke all on function public.complete_repair_session(uuid) from public,anon;
grant execute on function public.create_repair_session(text,text,text) to authenticated;
grant execute on function public.decide_repair_session(uuid,text) to authenticated;
grant execute on function public.save_repair_perspective(uuid,text,text,text,text,text,text,text,boolean) to authenticated;
grant execute on function public.complete_repair_session(uuid) to authenticated;
