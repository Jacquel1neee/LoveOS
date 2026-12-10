alter table public.repair_sessions
  add column if not exists issue_category text not null default 'custom'
  check (issue_category in (
    'arguments','cold_war','misunderstandings','emotional_distance',
    'communication','companionship','work_stress','trust','jealousy',
    'broken_promises','financial','loss_of_romance','long_distance',
    'different_expectations','personal_boundaries','intimacy',
    'relationship_maintenance','custom'
  ));

alter table public.repair_task_templates
  add column if not exists category text not null default 'communication'
  check (category in (
    'communication','reconciliation','trust','romance','long_distance','custom'
  )),
  add column if not exists day_number smallint not null default 1
  check (day_number between 1 and 30),
  add column if not exists duration_minutes smallint not null default 15
  check (duration_minutes between 1 and 180),
  add column if not exists reflection_prompt text not null default '';

create table public.repair_program_templates (
  id text primary key,
  name_i18n jsonb not null,
  description_i18n jsonb not null,
  goal_i18n jsonb not null,
  duration_days smallint not null check(duration_days between 1 and 30),
  enabled boolean not null default true,
  sort_order smallint not null unique
);

create table public.repair_program_instances (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.repair_sessions(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  template_id text references public.repair_program_templates(id) on delete set null,
  title text not null check(char_length(btrim(title)) between 1 and 120),
  description text not null default '' check(char_length(description)<=2000),
  goal text not null default '' check(char_length(goal)<=2000),
  start_date date not null,
  duration_days smallint not null check(duration_days between 1 and 30),
  state text not null check(state in ('proposed','active','paused','withdrawn','completed','declined')),
  progress_percent smallint not null default 0 check(progress_percent between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.repair_program_approvals (
  program_id uuid not null references public.repair_program_instances(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  approver_user_id uuid not null references auth.users(id) on delete cascade,
  state text not null check(state in ('approved','declined')),
  decided_at timestamptz not null default now(),
  primary key(program_id,approver_user_id)
);

create table public.repair_activities (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.repair_sessions(id) on delete cascade,
  program_id uuid references public.repair_program_instances(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  template_id text references public.repair_task_templates(id) on delete set null,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check(char_length(btrim(title)) between 1 and 120),
  description text not null default '' check(char_length(description)<=2000),
  day_number smallint not null check(day_number between 1 and 30),
  duration_minutes smallint not null check(duration_minutes between 1 and 180),
  reflection_prompt text not null default '' check(char_length(reflection_prompt)<=2000),
  state text not null check(state in ('proposed','active','completed','declined','withdrawn','paused')),
  mission_task_id uuid references public.mission_tasks(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.repair_activity_approvals (
  activity_id uuid not null references public.repair_activities(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  approver_user_id uuid not null references auth.users(id) on delete cascade,
  decided_at timestamptz not null default now(),
  primary key(activity_id,approver_user_id)
);

create table public.repair_reflections (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references public.repair_activities(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  reflection text not null check(char_length(btrim(reflection)) between 1 and 3000),
  shared boolean not null default false,
  created_at timestamptz not null default now(),
  unique(activity_id,author_user_id)
);

alter table public.repair_program_templates enable row level security;
alter table public.repair_program_instances enable row level security;
alter table public.repair_program_approvals enable row level security;
alter table public.repair_activities enable row level security;
alter table public.repair_activity_approvals enable row level security;
alter table public.repair_reflections enable row level security;

revoke all on public.repair_program_templates,public.repair_program_instances,
  public.repair_program_approvals,public.repair_activities,
  public.repair_activity_approvals,public.repair_reflections
  from public,anon,authenticated;
grant select on public.repair_program_templates,public.repair_program_instances,
  public.repair_program_approvals,public.repair_activities,
  public.repair_activity_approvals,public.repair_reflections
  to authenticated;

create policy repair_program_template_read on public.repair_program_templates
  for select to authenticated using(enabled and public.is_verified_account());
create policy repair_program_read on public.repair_program_instances
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()));
create policy repair_program_approval_read on public.repair_program_approvals
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()));
create policy repair_activity_read on public.repair_activities
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()));
create policy repair_activity_approval_read on public.repair_activity_approvals
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()));
create policy repair_reflection_read on public.repair_reflections
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()) and (author_user_id=auth.uid() or shared));

insert into public.repair_program_templates(
  id,name_i18n,description_i18n,goal_i18n,duration_days,sort_order
) values
('reconnect_3','{"zh-CN":"三天重连","en":"3-Day Reconnection","zh-TW":"三天重連","ms":"Sambung Semula 3 Hari"}','{"zh-CN":"三天温和地重新靠近。","en":"Reconnect gently across three flexible days.","zh-TW":"三天溫和地重新靠近。","ms":"Dekati semula dengan lembut selama tiga hari fleksibel."}','{"zh-CN":"恢复安全的日常沟通。","en":"Restore safe everyday communication.","zh-TW":"恢復安全的日常溝通。","ms":"Pulihkan komunikasi harian yang selamat."}',3,1),
('repair_7','{"zh-CN":"七天关系修复","en":"7-Day Relationship Repair","zh-TW":"七天關係修復","ms":"Pemulihan Hubungan 7 Hari"}','{"zh-CN":"七天反思并练习具体修复行为。","en":"Reflect and practice specific repair behavior across seven flexible days.","zh-TW":"七天反思並練習具體修復行為。","ms":"Renung dan amalkan tingkah laku pemulihan dalam tujuh hari fleksibel."}', '{"zh-CN":"建立可持续的修复节奏。","en":"Build a sustainable repair rhythm.","zh-TW":"建立可持續的修復節奏。","ms":"Bina rentak pemulihan yang mampan."}',7,2),
('trust_14','{"zh-CN":"十四天信任重建","en":"14-Day Trust Rebuilding","zh-TW":"十四天信任重建","ms":"Membina Semula Kepercayaan 14 Hari"}','{"zh-CN":"通过清晰承诺和边界重建信任。","en":"Rebuild trust through clear commitments and boundaries.","zh-TW":"透過清晰承諾和界線重建信任。","ms":"Bina semula kepercayaan melalui komitmen dan batas yang jelas."}','{"zh-CN":"把承诺变成可观察的行动。","en":"Turn promises into observable action.","zh-TW":"把承諾變成可觀察的行動。","ms":"Tukar janji kepada tindakan yang boleh diperhatikan."}',14,3),
('communication_21','{"zh-CN":"二十一天沟通改善","en":"21-Day Communication Improvement","zh-TW":"二十一天溝通改善","ms":"Peningkatan Komunikasi 21 Hari"}','{"zh-CN":"练习倾听、表达和澄清。","en":"Practice listening, expression, and clarification.","zh-TW":"練習傾聽、表達和澄清。","ms":"Berlatih mendengar, menyatakan dan menjelaskan."}','{"zh-CN":"减少误解并增加理解。","en":"Reduce misunderstanding and increase understanding.","zh-TW":"減少誤解並增加理解。","ms":"Kurangkan salah faham dan tingkatkan pemahaman."}',21,4),
('romance_30','{"zh-CN":"三十天浪漫挑战","en":"30-Day Romance Challenge","zh-TW":"三十天浪漫挑戰","ms":"Cabaran Romantik 30 Hari"}','{"zh-CN":"建立温柔、可选且无压力的浪漫习惯。","en":"Build gentle, optional, low-pressure romantic habits.","zh-TW":"建立溫柔、可選且無壓力的浪漫習慣。","ms":"Bina tabiat romantik yang lembut dan tanpa tekanan."}','{"zh-CN":"恢复日常欣赏和亲近。","en":"Restore everyday appreciation and closeness.","zh-TW":"恢復日常欣賞和親近。","ms":"Pulihkan penghargaan dan kedekatan harian."}',30,5),
('long_distance','{"zh-CN":"异地关系连接计划","en":"Long-Distance Connection Plan","zh-TW":"異地關係連接計畫","ms":"Pelan Hubungan Jarak Jauh"}','{"zh-CN":"建立远距离沟通和共同活动节奏。","en":"Build communication and shared-activity rhythms across distance.","zh-TW":"建立遠距離溝通和共同活動節奏。","ms":"Bina rentak komunikasi dan aktiviti bersama jarak jauh."}','{"zh-CN":"让距离不削弱日常连接。","en":"Keep everyday connection strong across distance.","zh-TW":"讓距離不削弱日常連接。","ms":"Pastikan hubungan harian kekal kukuh jarak jauh."}',14,6),
('custom_repair','{"zh-CN":"自定义修复计划","en":"Custom Repair Plan","zh-TW":"自訂修復計畫","ms":"Pelan Pemulihan Tersuai"}','{"zh-CN":"根据双方实际需要建立灵活计划。","en":"Build a flexible plan around actual mutual needs.","zh-TW":"根據雙方實際需要建立彈性計畫。","ms":"Bina pelan fleksibel berdasarkan keperluan bersama."}','{"zh-CN":"选择双方真正需要的修复步骤。","en":"Choose repair steps both partners genuinely need.","zh-TW":"選擇雙方真正需要的修復步驟。","ms":"Pilih langkah pemulihan yang benar-benar diperlukan bersama."}',7,7);

insert into public.repair_task_templates(
  id,title_i18n,description_i18n,category,day_number,duration_minutes,reflection_prompt,sort_order
)
select
 'repair_template_'||generate_series,
 jsonb_build_object(
  'zh-CN',(array[
   '十分钟无打断倾听','用感受描述问题','交换彼此视角','澄清误会',
   '讨论个人边界','约定沟通时间','复述对方需求','写下歉意',
   '提出可行改善','完成小承诺','回顾不舒服的经历','尊重独处时间',
   '安排一次共同活动','重温快乐记忆','表达感谢','讨论现实期待',
   '制作共享期待清单','计划线上晚餐','规划下一次见面','完成合作活动'
  ])[((generate_series-1)%20)+1],
  'en',(array[
   'Ten minutes of uninterrupted listening','Describe a feeling without blame','Exchange perspectives','Clarify a misunderstanding',
   'Discuss personal boundaries','Agree on communication time','Reflect back a partner need','Write an apology',
   'Propose a practical improvement','Complete a small promise','Review an uncomfortable moment','Respect alone time',
   'Plan a shared activity','Revisit a happy memory','Express gratitude','Discuss realistic expectations',
   'Create a shared hope list','Plan an online dinner','Plan the next meeting','Complete a cooperative activity'
  ])[((generate_series-1)%20)+1],
  'zh-TW',(array[
   '十分鐘無打斷傾聽','用感受描述問題','交換彼此觀點','澄清誤會',
   '討論個人界線','約定溝通時間','複述對方需求','寫下歉意',
   '提出可行改善','完成小承諾','回顧不舒服的經歷','尊重獨處時間',
   '安排一次共同活動','重溫快樂記憶','表達感謝','討論現實期待',
   '製作共享期待清單','規劃線上晚餐','規劃下一次見面','完成合作活動'
  ])[((generate_series-1)%20)+1],
  'ms',(array[
   'Dengar sepuluh minit tanpa gangguan','Huraikan perasaan tanpa menyalahkan','Tukar perspektif','Jelaskan salah faham',
   'Bincang batas peribadi','Tetapkan masa komunikasi','Rumuskan keperluan pasangan','Tulis permohonan maaf',
   'Cadangkan penambahbaikan praktikal','Tepati janji kecil','Tinjau saat tidak selesa','Hormati masa bersendirian',
   'Rancang aktiviti bersama','Imbas kembali kenangan gembira','Ungkapkan rasa terima kasih','Bincang jangkaan realistik',
   'Buat senarai harapan bersama','Rancang makan malam dalam talian','Rancang pertemuan seterusnya','Selesaikan aktiviti koperatif'
  ])[((generate_series-1)%20)+1]
 ),
 jsonb_build_object(
  'zh-CN','选择一个安全、可协商的练习并共同完成。',
  'en','Complete a safe, negotiable repair exercise together.',
  'zh-TW','選擇一個安全、可協商的練習並共同完成。',
  'ms','Selesaikan latihan pemulihan yang selamat dan boleh dirunding bersama.'
 ),
 (array['communication','reconciliation','trust','romance','long_distance','custom'])[((generate_series-1)%6)+1],
 ((generate_series-1)%30)+1,
 15+(((generate_series-1)%5)*5),
 'What felt safe or difficult, and what would you change next time?',
 generate_series
from generate_series(1,60)
on conflict (id) do update set
  title_i18n=excluded.title_i18n,
  description_i18n=excluded.description_i18n,
  category=excluded.category,
  day_number=excluded.day_number,
  duration_minutes=excluded.duration_minutes,
  reflection_prompt=excluded.reflection_prompt,
  sort_order=excluded.sort_order;

create function private.lock_repair_program_couple()
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); couple uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select c.id into couple
  from private.active_members m
  join public.couples c on c.id=m.couple_id and c.status='active'
  where m.user_id=actor;
  if couple is null then raise exception 'active couple required'; end if;
  return couple;
end;
$$;

revoke all on function private.lock_repair_program_couple() from public,anon,authenticated;

create function public.create_repair_program(
  p_session_id uuid,
  p_template_id text,
  p_title text,
  p_description text,
  p_goal text,
  p_start_date date,
  p_duration_days integer
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); couple uuid; session public.repair_sessions%rowtype; template public.repair_program_templates%rowtype; result uuid:=gen_random_uuid();
begin
  couple:=private.lock_repair_program_couple();
  select * into session from public.repair_sessions r where r.id=p_session_id for update;
  if not found or session.couple_id<>couple
     or session.state not in('accepted','active','need_more_time')
     or char_length(btrim(coalesce(p_title,'')))not between 1 and 120
     or char_length(coalesce(p_description,''))>2000
     or char_length(coalesce(p_goal,''))>2000
     or p_start_date is null or p_duration_days not between 1 and 30 then
    raise exception 'invalid repair program';
  end if;
  if p_template_id is not null then
    select * into template from public.repair_program_templates t where t.id=p_template_id and t.enabled;
    if not found then raise exception 'repair program template unavailable'; end if;
  end if;
  insert into public.repair_program_instances(
    id,session_id,couple_id,created_by,template_id,title,description,goal,
    start_date,duration_days,state
  ) values (
    result,p_session_id,couple,actor,p_template_id,btrim(p_title),coalesce(p_description,''),
    coalesce(p_goal,''),p_start_date,p_duration_days,'proposed'
  );
  return result;
end;
$$;

create function public.approve_repair_program(p_program_id uuid,p_decline boolean default false)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); program public.repair_program_instances%rowtype; approved integer;
begin
  select * into program from public.repair_program_instances p where p.id=p_program_id for update;
  if not found or program.couple_id not in(select id from public.my_couple())
     or program.state<> 'proposed' then raise exception 'repair program cannot be decided'; end if;
  insert into public.repair_program_approvals(program_id,couple_id,approver_user_id,state)
  values(p_program_id,program.couple_id,actor,case when p_decline then 'declined' else 'approved' end)
  on conflict(program_id,approver_user_id) do update set state=excluded.state,decided_at=now();
  if p_decline then
    update public.repair_program_instances set state='declined',updated_at=now() where id=program.id;
    return;
  end if;
  select count(*) into approved
  from public.repair_program_approvals a
  where a.program_id=program.id and a.state='approved';
  if approved>=2 then
    update public.repair_program_instances set state='active',progress_percent=0,updated_at=now()
    where id=program.id;
  end if;
end;
$$;

create function public.create_repair_activity(
  p_session_id uuid,
  p_program_id uuid,
  p_template_id text,
  p_title text,
  p_description text,
  p_day_number integer,
  p_duration_minutes integer,
  p_reflection_prompt text
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); couple uuid; session public.repair_sessions%rowtype; template public.repair_task_templates%rowtype; result uuid:=gen_random_uuid();
begin
  couple:=private.lock_repair_program_couple();
  select * into session from public.repair_sessions r where r.id=p_session_id and r.couple_id=couple;
  if not found or session.state not in('accepted','active','need_more_time')
     or char_length(btrim(coalesce(p_title,''))) not between 1 and 120
     or char_length(coalesce(p_description,''))>2000
     or p_day_number not between 1 and 30
     or p_duration_minutes not between 1 and 180 then raise exception 'invalid repair activity'; end if;
  if p_template_id is not null then
    select * into template from public.repair_task_templates t where t.id=p_template_id;
    if not found then raise exception 'repair task template unavailable'; end if;
  end if;
  insert into public.repair_activities(
    id,session_id,program_id,couple_id,template_id,created_by,title,description,
    day_number,duration_minutes,reflection_prompt,state
  ) values(
    result,p_session_id,p_program_id,couple,p_template_id,actor,btrim(p_title),
    coalesce(p_description,''),p_day_number,p_duration_minutes,coalesce(p_reflection_prompt,''),'proposed'
  );
  return result;
end;
$$;

create function public.approve_repair_activity(p_activity_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); activity public.repair_activities%rowtype; approved integer;
begin
  select * into activity from public.repair_activities a where a.id=p_activity_id for update;
  if not found or activity.couple_id not in(select id from public.my_couple())
     or activity.state<> 'proposed' then raise exception 'repair activity cannot be decided'; end if;
  insert into public.repair_activity_approvals(activity_id,couple_id,approver_user_id)
  values(p_activity_id,activity.couple_id,actor)
  on conflict(activity_id,approver_user_id) do nothing;
  select count(*) into approved
  from public.repair_activity_approvals a
  where a.activity_id=activity.id;
  if approved>=2 then
    update public.repair_activities set state='active',updated_at=now()
    where id=activity.id;
  end if;
end;
$$;

create function public.create_repair_activity_mission(p_activity_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); activity public.repair_activities%rowtype; approved integer; session public.repair_sessions%rowtype; partner uuid; mission_id uuid;
begin
  select * into activity from public.repair_activities a where a.id=p_activity_id for update;
  if not found or activity.couple_id not in(select id from public.my_couple())
     or activity.state<> 'active' or activity.mission_task_id is not null then
    raise exception 'repair activity cannot create mission';
  end if;
  select count(*) into approved
  from public.repair_activity_approvals a
  where a.activity_id=activity.id;
  if approved<2 then raise exception 'repair activity is not mutually approved'; end if;
  select * into session from public.repair_sessions r where r.id=activity.session_id;
  select case when c.first_user=actor then c.second_user else c.first_user end into partner
  from public.couples c where c.id=activity.couple_id;
  mission_id:=public.create_mission_task(
    partner,activity.title,activity.description,'relationship_improvement','easy',null,'normal',
    coalesce(session.created_at::date,current_date),
    current_date+30,0,0,activity.description,
    '[]'::jsonb,'[{"key":"completion","label":"Completion","weight":100}]'::jsonb
  );
  update public.repair_activities set mission_task_id=mission_id,updated_at=now()
  where id=activity.id;
  return mission_id;
end;
$$;

create function public.update_repair_activity_state(p_activity_id uuid,p_state text)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); activity public.repair_activities%rowtype;
begin
  if p_state not in('completed','paused','withdrawn','declined') then raise exception 'invalid repair activity state'; end if;
  select * into activity from public.repair_activities a where a.id=p_activity_id for update;
  if not found or activity.couple_id not in(select id from public.my_couple()) then raise exception 'repair activity unavailable'; end if;
  if p_state='completed' and activity.mission_task_id is not null then
    perform public.transition_mission_task(activity.mission_task_id,'complete','{}');
  end if;
  update public.repair_activities set state=p_state,updated_at=now()
  where id=activity.id;
end;
$$;

create function public.save_repair_reflection(p_activity_id uuid,p_reflection text,p_shared boolean)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); activity public.repair_activities%rowtype;
begin
  if char_length(btrim(coalesce(p_reflection,''))) not between 1 and 3000 then
    raise exception 'invalid repair reflection';
  end if;
  select * into activity from public.repair_activities a where a.id=p_activity_id;
  if not found or activity.couple_id not in(select id from public.my_couple()) then raise exception 'repair activity unavailable'; end if;
  insert into public.repair_reflections(activity_id,couple_id,author_user_id,reflection,shared)
  values(p_activity_id,activity.couple_id,actor,btrim(p_reflection),coalesce(p_shared,false))
  on conflict(activity_id,author_user_id) do update set reflection=excluded.reflection,shared=excluded.shared;
end;
$$;

create function public.withdraw_repair_perspective(p_session_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid();
begin
  update public.repair_perspectives
  set shared=false,withdrawn_at=now(),updated_at=now()
  where session_id=p_session_id and author_user_id=actor
    and couple_id in(select id from public.my_couple());
  if not found then raise exception 'repair perspective unavailable'; end if;
end;
$$;

create function public.delete_repair_perspective(p_session_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid();
begin
  delete from public.repair_perspectives
  where session_id=p_session_id and author_user_id=actor
    and couple_id in(select id from public.my_couple());
  if not found then raise exception 'repair perspective unavailable'; end if;
end;
$$;

revoke all on function public.create_repair_program(uuid,text,text,text,text,date,integer) from public,anon;
revoke all on function public.approve_repair_program(uuid,boolean) from public,anon;
revoke all on function public.create_repair_activity(uuid,uuid,text,text,text,integer,integer,text) from public,anon;
revoke all on function public.approve_repair_activity(uuid) from public,anon;
revoke all on function public.create_repair_activity_mission(uuid) from public,anon;
revoke all on function public.update_repair_activity_state(uuid,text) from public,anon;
revoke all on function public.save_repair_reflection(uuid,text,boolean) from public,anon;
revoke all on function public.withdraw_repair_perspective(uuid) from public,anon;
revoke all on function public.delete_repair_perspective(uuid) from public,anon;
grant execute on function public.create_repair_program(uuid,text,text,text,text,date,integer) to authenticated;
grant execute on function public.approve_repair_program(uuid,boolean) to authenticated;
grant execute on function public.create_repair_activity(uuid,uuid,text,text,text,integer,integer,text) to authenticated;
grant execute on function public.approve_repair_activity(uuid) to authenticated;
grant execute on function public.create_repair_activity_mission(uuid) to authenticated;
grant execute on function public.update_repair_activity_state(uuid,text) to authenticated;
grant execute on function public.save_repair_reflection(uuid,text,boolean) to authenticated;
grant execute on function public.withdraw_repair_perspective(uuid) to authenticated;
grant execute on function public.delete_repair_perspective(uuid) to authenticated;

create function public.create_repair_session(
  p_topic text,
  p_message text,
  p_proposed_time text,
  p_issue_category text
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); couple uuid; partner uuid; result uuid:=gen_random_uuid();
begin
  if char_length(btrim(coalesce(p_topic,''))) not between 1 and 120
     or char_length(coalesce(p_message,''))>2000
     or char_length(coalesce(p_proposed_time,''))>500
     or p_issue_category not in (
       'arguments','cold_war','misunderstandings','emotional_distance','communication',
       'companionship','work_stress','trust','jealousy','broken_promises','financial',
       'loss_of_romance','long_distance','different_expectations','personal_boundaries',
       'intimacy','relationship_maintenance','custom'
     ) then raise exception 'invalid repair invitation'; end if;
  couple:=private.lock_repair_couple();
  select case when c.first_user=actor then c.second_user else c.first_user end into partner
  from public.couples c where c.id=couple;
  insert into public.repair_sessions(
    id,couple_id,initiator_user_id,recipient_user_id,topic,message,proposed_time,
    issue_category,state,expires_at
  ) values(
    result,couple,actor,partner,btrim(p_topic),coalesce(p_message,''),
    coalesce(p_proposed_time,''),p_issue_category,'pending',now()+interval '30 days'
  );
  return result;
end;
$$;

revoke all on function public.create_repair_session(text,text,text,text) from public,anon;
grant execute on function public.create_repair_session(text,text,text,text) to authenticated;
