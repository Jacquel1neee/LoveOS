create table public.mission_templates (
  id text primary key check (id ~ '^[a-z0-9_]{3,48}$'),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null check (char_length(btrim(description)) between 1 and 1000),
  category text not null check (category in (
    'daily', 'weekly', 'monthly', 'one_time', 'household', 'romantic',
    'care', 'date', 'surprise', 'limited_time_challenge', 'couple',
    'personal', 'wish', 'relationship_improvement', 'fun', 'custom'
  )),
  difficulty text not null default 'normal'
    check (difficulty in ('easy', 'normal', 'hard', 'epic', 'legendary', 'custom')),
  base_reward integer not null default 0 check (base_reward between 0 and 10000),
  enabled boolean not null default true
);

insert into public.mission_templates (id, title, description, category, base_reward) values
  ('good_morning', '给另一半发送早安', '用一句真诚的问候开启今天。', 'daily', 5),
  ('share_mood', '分享今天的心情', '分享此刻的感受，也留时间倾听对方。', 'daily', 5),
  ('express_care', '主动表达一次关心', '询问对方今天需要什么样的支持。', 'care', 5),
  ('favorite_drink', '准备一杯喜欢的饮料', '在方便时为对方准备喜欢的饮料。', 'care', 8),
  ('listen_ten', '认真倾听对方十分钟', '放下干扰，认真听对方分享。', 'relationship_improvement', 10),
  ('evening_checkin', '睡前互相问候', '用几分钟聊聊今天值得记住的事。', 'daily', 5),
  ('small_surprise', '准备一次小惊喜', '选择对方会喜欢、且不造成压力的小心意。', 'surprise', 12),
  ('love_letter', '写一封情书', '写下具体、真诚的欣赏与感谢。', 'romantic', 15),
  ('plan_date', '安排一次约会', '共同确认时间、预算和双方都喜欢的活动。', 'date', 15),
  ('first_date_memory', '重温第一次约会', '回忆当时的感受，也可以选择新的共同活动。', 'romantic', 15),
  ('memory_album', '制作共同回忆相册', '挑选双方愿意分享的照片并写下回忆。', 'couple', 18),
  ('shared_playlist', '制作一份共同歌单', '各自选几首歌并分享选择原因。', 'romantic', 10),
  ('prepare_breakfast', '准备早餐', '确认饮食偏好后，一起准备或分享早餐。', 'household', 10),
  ('tidy_shared_space', '整理共同空间', '选择一处双方同意整理的共同区域。', 'household', 10),
  ('agreed_chore', '完成约定的家务', '完成一项事先协商好的家务。', 'household', 10),
  ('weekend_plan', '规划周末活动', '分别提出想法，再选一个双方都接受的安排。', 'weekly', 10),
  ('try_restaurant', '一起尝试新的餐厅', '共同选择符合预算和饮食需求的地点。', 'date', 12),
  ('shared_shopping_list', '整理共同购物清单', '核对需要补充的物品并共同确认清单。', 'household', 8),
  ('three_things', '分享三个希望被理解的事情', '轮流分享，不争辩；任何一方都可以暂停。', 'relationship_improvement', 12),
  ('thank_you', '感谢对方做过的一件事', '说清楚那件事是什么，以及它对你的意义。', 'care', 6),
  ('keep_a_promise', '履行一个已经答应的承诺', '确认承诺仍然合适；如有变化，先坦诚沟通。', 'relationship_improvement', 12),
  ('negotiate_time', '共同协商陪伴时间', '讨论双方可接受的安排，不要求任何一方放弃边界。', 'relationship_improvement', 10),
  ('phone_free_chat', '安排一次无手机干扰的聊天', '共同选择时长；任何一方都可以调整或结束。', 'couple', 10),
  ('listen_and_reflect', '复述并确认彼此的理解', '一方分享后，另一方先复述理解，再确认是否准确。', 'relationship_improvement', 12),
  ('sing_a_song', '唱一首歌给对方', '选择双方都觉得舒服的方式分享一首歌。', 'fun', 8),
  ('fun_voice_note', '录制有趣的语音', '录一段轻松的语音；分享前先确认对方愿意接收。', 'fun', 8),
  ('childhood_story', '分享一个童年故事', '分享一个自己愿意讲述的回忆。', 'couple', 10),
  ('photo_challenge', '完成共同拍照挑战', '一起选主题；拍摄和保存前确认双方同意。', 'limited_time_challenge', 10),
  ('two_player_game', '一起玩一次双人游戏', '共同选择游戏和时长，尊重任何一方的休息需要。', 'fun', 10),
  ('fulfill_a_wish', '一起讨论并完成一个小心愿', '先确认心愿、成本和时间都适合双方。', 'wish', 15);

alter table public.mission_templates enable row level security;
revoke all on public.mission_templates from public, anon, authenticated;
grant select on public.mission_templates to authenticated;
create policy "verified members can read mission templates"
  on public.mission_templates for select to authenticated
  using (enabled and public.is_verified_account());

create table public.mission_tasks (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  assigned_to uuid not null references auth.users(id),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  category text not null check (category in (
    'daily', 'weekly', 'monthly', 'one_time', 'household', 'romantic',
    'care', 'date', 'surprise', 'limited_time_challenge', 'couple',
    'personal', 'wish', 'relationship_improvement', 'fun', 'custom'
  )),
  difficulty text not null check (difficulty in ('easy', 'normal', 'hard', 'epic', 'legendary', 'custom')),
  custom_difficulty text check (
    custom_difficulty is null or char_length(btrim(custom_difficulty)) between 1 and 40
  ),
  priority text not null check (priority in ('low', 'normal', 'high', 'urgent')),
  starts_on date not null default current_date,
  due_on date not null,
  base_reward integer not null default 0 check (base_reward between 0 and 10000),
  bonus_reward integer not null default 0 check (bonus_reward between 0 and 10000),
  completion_requirements text not null default '' check (char_length(completion_requirements) <= 2000),
  rating_criteria jsonb not null,
  status text not null default 'draft' check (status in (
    'draft', 'published', 'accepted', 'in_progress', 'submitted', 'reviewed',
    'completed', 'declined', 'cancelled', 'expired', 'paused',
    'extension_requested', 'revision_requested', 'disputed'
  )),
  resume_status text check (resume_status in (
    'draft', 'published', 'accepted', 'in_progress', 'submitted', 'reviewed',
    'revision_requested'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  unique (id, couple_id),
  check (created_by <> assigned_to),
  check (starts_on <= due_on),
  check ((difficulty = 'custom') = (custom_difficulty is not null)),
  check ((status = 'paused') = (resume_status is not null))
);

create table public.mission_checklist_items (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  couple_id uuid not null,
  label text not null check (char_length(btrim(label)) between 1 and 160),
  position smallint not null check (position between 0 and 29),
  is_complete boolean not null default false,
  completed_by uuid references auth.users(id),
  completed_at timestamptz,
  foreign key (task_id, couple_id) references public.mission_tasks(id, couple_id) on delete cascade,
  unique (task_id, position),
  check ((is_complete and completed_by is not null and completed_at is not null)
    or (not is_complete and completed_by is null and completed_at is null))
);

create table public.mission_task_submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  couple_id uuid not null,
  submitted_by uuid not null references auth.users(id),
  submission_number smallint not null check (submission_number > 0),
  notes text not null check (char_length(btrim(notes)) between 1 and 4000),
  explanation text check (explanation is null or char_length(explanation) <= 2000),
  created_at timestamptz not null default now(),
  foreign key (task_id, couple_id) references public.mission_tasks(id, couple_id) on delete cascade,
  unique (task_id, submission_number),
  unique (id, task_id, couple_id)
);

create table public.mission_task_reviews (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  couple_id uuid not null,
  submission_id uuid not null,
  reviewer_id uuid not null references auth.users(id),
  decision text not null check (decision in ('approve', 'request_revision')),
  feedback text check (feedback is null or char_length(feedback) <= 2000),
  scores jsonb,
  overall_score smallint check (overall_score between 0 and 100),
  grade text check (grade in ('D', 'C', 'B', 'A', 'S', 'SS')),
  bonus_awarded integer not null default 0 check (bonus_awarded between 0 and 10000),
  created_at timestamptz not null default now(),
  foreign key (task_id, couple_id) references public.mission_tasks(id, couple_id) on delete cascade,
  foreign key (submission_id, task_id, couple_id)
    references public.mission_task_submissions(id, task_id, couple_id) on delete cascade,
  unique (submission_id),
  check (
    (decision = 'approve' and scores is not null and overall_score is not null and grade is not null)
    or (decision = 'request_revision' and scores is null and overall_score is null and grade is null and bonus_awarded = 0)
  )
);

create table public.mission_task_extensions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  couple_id uuid not null,
  requested_by uuid not null references auth.users(id),
  previous_status text not null check (previous_status in ('accepted', 'in_progress')),
  proposed_due_on date not null,
  reason text not null check (char_length(btrim(reason)) between 1 and 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  foreign key (task_id, couple_id) references public.mission_tasks(id, couple_id) on delete cascade
);
create unique index mission_task_one_pending_extension
  on public.mission_task_extensions(task_id) where status = 'pending';

create table public.mission_task_disputes (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  couple_id uuid not null,
  opened_by uuid not null references auth.users(id),
  review_id uuid not null references public.mission_task_reviews(id),
  reason text not null check (char_length(btrim(reason)) between 1 and 2000),
  state text not null default 'open' check (state in ('open', 'resolved_upheld', 'resolved_revision')),
  resolution text check (resolution is null or char_length(resolution) <= 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  foreign key (task_id, couple_id) references public.mission_tasks(id, couple_id) on delete cascade
);
create unique index mission_task_one_open_dispute
  on public.mission_task_disputes(task_id) where state = 'open';

create table public.mission_task_history (
  id bigint generated always as identity primary key,
  task_id uuid not null,
  couple_id uuid not null,
  actor_id uuid not null references auth.users(id),
  action text not null,
  from_status text,
  to_status text not null,
  details jsonb not null default '{}'::jsonb
    check (char_length(coalesce(details ->> 'reason', '')) <= 2000),
  created_at timestamptz not null default now(),
  foreign key (task_id, couple_id) references public.mission_tasks(id, couple_id) on delete cascade
);

create index mission_tasks_couple_status_due
  on public.mission_tasks(couple_id, status, due_on);
create index mission_tasks_assignee_status
  on public.mission_tasks(assigned_to, status, due_on);
create index mission_task_history_task_created
  on public.mission_task_history(task_id, created_at);
create index mission_task_submissions_task_number
  on public.mission_task_submissions(task_id, submission_number);

alter table public.mission_tasks enable row level security;
alter table public.mission_checklist_items enable row level security;
alter table public.mission_task_submissions enable row level security;
alter table public.mission_task_reviews enable row level security;
alter table public.mission_task_extensions enable row level security;
alter table public.mission_task_disputes enable row level security;
alter table public.mission_task_history enable row level security;

revoke all on public.mission_tasks, public.mission_checklist_items,
  public.mission_task_submissions, public.mission_task_reviews,
  public.mission_task_extensions, public.mission_task_disputes,
  public.mission_task_history from public, anon, authenticated;
grant select on public.mission_tasks, public.mission_checklist_items,
  public.mission_task_submissions, public.mission_task_reviews,
  public.mission_task_extensions, public.mission_task_disputes,
  public.mission_task_history to authenticated;

create policy "active couple members can read published missions"
  on public.mission_tasks for select to authenticated
  using (
    couple_id in (select id from public.my_couple())
    and (status <> 'draft' or created_by = (select auth.uid()))
  );

create policy "participants can read mission checklist"
  on public.mission_checklist_items for select to authenticated
  using (exists (
    select 1 from public.mission_tasks t
    where t.id = task_id and t.couple_id = couple_id
  ));

create policy "participants can read mission submissions"
  on public.mission_task_submissions for select to authenticated
  using (exists (
    select 1 from public.mission_tasks t
    where t.id = task_id and t.couple_id = couple_id
  ));

create policy "participants can read mission reviews"
  on public.mission_task_reviews for select to authenticated
  using (exists (
    select 1 from public.mission_tasks t
    where t.id = task_id and t.couple_id = couple_id
  ));

create policy "participants can read mission extensions"
  on public.mission_task_extensions for select to authenticated
  using (exists (
    select 1 from public.mission_tasks t
    where t.id = task_id and t.couple_id = couple_id
  ));

create policy "participants can read mission disputes"
  on public.mission_task_disputes for select to authenticated
  using (exists (
    select 1 from public.mission_tasks t
    where t.id = task_id and t.couple_id = couple_id
  ));

create policy "participants can read mission history"
  on public.mission_task_history for select to authenticated
  using (exists (
    select 1 from public.mission_tasks t
    where t.id = task_id and t.couple_id = couple_id
  ));

create function private.record_mission_task_status(
  p_task_id uuid,
  p_couple_id uuid,
  p_actor_id uuid,
  p_action text,
  p_from_status text,
  p_to_status text,
  p_details jsonb default '{}'::jsonb
)
returns void
language sql
set search_path = ''
as $$
  insert into public.mission_task_history(
    task_id, couple_id, actor_id, action, from_status, to_status, details
  ) values (
    p_task_id, p_couple_id, p_actor_id, p_action, p_from_status, p_to_status, p_details
  );
$$;
revoke all on function private.record_mission_task_status(uuid, uuid, uuid, text, text, text, jsonb)
  from public, anon, authenticated;

create or replace function public.can_perform_couple_action(action text)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
  actor_paused boolean;
  partner_paused boolean;
  modes text[];
  lead uuid;
begin
  if not public.is_verified_account() then return false; end if;
  select m.couple_id into couple
    from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor;
  if couple is null then return false; end if;

  if action not in (
    'mission.create', 'mission.assign', 'mission.publish', 'mission.accept',
    'mission.decline', 'mission.start', 'mission.checklist', 'mission.submit',
    'mission.review', 'mission.rate', 'mission.complete', 'mission.cancel',
    'mission.pause', 'mission.resume', 'mission.extension', 'mission.dispute',
    'mission.expire', 'reward.create', 'reward.manage', 'reward.redeem',
    'rule.propose', 'violation.report', 'punishment.propose', 'repair.initiate'
  ) then return false; end if;

  select c.active_modes, c.permission_lead into modes, lead
    from public.couples c where c.id = couple;
  if action like 'mission.%' and not ('mission' = any(modes) or 'rpg' = any(modes)) then
    return false;
  end if;
  if action like 'reward.%' and not ('mission' = any(modes) or 'rpg' = any(modes)) then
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

  if action in (
      'mission.create', 'mission.assign', 'mission.publish',
      'mission.review', 'mission.rate', 'mission.complete'
    ) and lead is not null then
    return lead = actor;
  end if;
  if action = 'repair.initiate' then return 'repair' = any(modes); end if;
  return true;
end;
$$;
revoke all on function public.can_perform_couple_action(text) from public, anon;
grant execute on function public.can_perform_couple_action(text) to authenticated;

create function public.create_mission_task(
  p_assigned_user uuid,
  p_title text,
  p_description text,
  p_category text,
  p_difficulty text,
  p_custom_difficulty text,
  p_priority text,
  p_starts_on date,
  p_due_on date,
  p_base_reward integer,
  p_bonus_reward integer,
  p_completion_requirements text,
  p_checklist jsonb,
  p_rating_criteria jsonb
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
  new_task uuid;
  item jsonb;
  criterion jsonb;
  weight_total integer := 0;
  checklist_position integer := 0;
  criterion_keys text[] := array[]::text[];
  criterion_key text;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select c.id into couple
    from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor for update of c;
  if couple is null then raise exception 'active couple required'; end if;
  if not public.can_perform_couple_action('mission.create')
      or not public.can_perform_couple_action('mission.assign') then
    raise exception 'mission creation is not permitted';
  end if;
  if p_assigned_user is null or p_assigned_user = actor or not exists (
    select 1 from private.active_members m
      where m.couple_id = couple and m.user_id = p_assigned_user
  ) then raise exception 'assignee must be the other active couple member'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120
      or char_length(coalesce(p_description, '')) > 2000
      or p_category not in (
        'daily', 'weekly', 'monthly', 'one_time', 'household', 'romantic',
        'care', 'date', 'surprise', 'limited_time_challenge', 'couple',
        'personal', 'wish', 'relationship_improvement', 'fun', 'custom'
      )
      or p_difficulty not in ('easy', 'normal', 'hard', 'epic', 'legendary', 'custom')
      or ((p_difficulty = 'custom') <> (p_custom_difficulty is not null))
      or (p_custom_difficulty is not null and char_length(btrim(p_custom_difficulty)) not between 1 and 40)
      or p_priority not in ('low', 'normal', 'high', 'urgent')
      or p_starts_on is null or p_due_on is null or p_starts_on > p_due_on
      or p_due_on < current_date or p_due_on > current_date + 730
      or p_base_reward is null or p_base_reward not between 0 and 10000
      or p_bonus_reward is null or p_bonus_reward not between 0 and 10000
      or char_length(coalesce(p_completion_requirements, '')) > 2000 then
    raise exception 'invalid mission task';
  end if;
  if p_checklist is null or jsonb_typeof(p_checklist) <> 'array'
      or jsonb_array_length(p_checklist) > 30 then
    raise exception 'invalid mission checklist';
  end if;
  for item in select value from jsonb_array_elements(p_checklist) loop
    if jsonb_typeof(item) <> 'string'
        or char_length(btrim(item #>> '{}')) not between 1 and 160 then
      raise exception 'invalid mission checklist item';
    end if;
  end loop;
  if p_rating_criteria is null or jsonb_typeof(p_rating_criteria) <> 'array'
      or jsonb_array_length(p_rating_criteria) not between 1 and 10 then
    raise exception 'invalid mission rating criteria';
  end if;
  for criterion in select value from jsonb_array_elements(p_rating_criteria) loop
    criterion_key := criterion ->> 'key';
    if jsonb_typeof(criterion) <> 'object'
        or criterion_key is null or criterion_key !~ '^[a-z][a-z0-9_]{1,39}$'
        or criterion_key = any(criterion_keys)
        or char_length(btrim(coalesce(criterion ->> 'label', ''))) not between 1 and 80
        or jsonb_typeof(criterion -> 'weight') <> 'number'
        or (criterion ->> 'weight') !~ '^[0-9]{1,3}$'
        or (criterion ->> 'weight')::integer not between 0 and 100 then
      raise exception 'invalid mission rating criteria';
    end if;
    criterion_keys := array_append(criterion_keys, criterion_key);
    weight_total := weight_total + (criterion ->> 'weight')::integer;
  end loop;
  if weight_total <> 100 then raise exception 'rating weights must total 100'; end if;

  insert into public.mission_tasks (
    couple_id, created_by, assigned_to, title, description, category,
    difficulty, custom_difficulty, priority, starts_on, due_on,
    base_reward, bonus_reward, completion_requirements, rating_criteria
  ) values (
    couple, actor, p_assigned_user, btrim(p_title), coalesce(btrim(p_description), ''),
    p_category, p_difficulty, nullif(btrim(p_custom_difficulty), ''), p_priority,
    p_starts_on, p_due_on, p_base_reward, p_bonus_reward,
    coalesce(btrim(p_completion_requirements), ''), p_rating_criteria
  ) returning id into new_task;

  for item in select value from jsonb_array_elements(p_checklist) loop
    insert into public.mission_checklist_items(task_id, couple_id, label, position)
      values (new_task, couple, btrim(item #>> '{}'), checklist_position);
    checklist_position := checklist_position + 1;
  end loop;
  perform private.record_mission_task_status(
    new_task, couple, actor, 'create', null, 'draft', '{}'::jsonb
  );
  return new_task;
end;
$$;

create function public.expire_overdue_mission_tasks()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid; item record; expired_count integer := 0;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select c.id into couple
    from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor for update of c;
  if couple is null then return 0; end if;
  if not public.can_perform_couple_action('mission.expire') then
    raise exception 'mission expiration is not permitted';
  end if;
  for item in
    update public.mission_tasks t set status = 'expired', updated_at = now()
      where t.couple_id = couple and t.status = 'published' and t.due_on < current_date
      returning t.id, t.couple_id
  loop
    perform private.record_mission_task_status(
      item.id, item.couple_id, actor, 'expire', 'published', 'expired', '{}'::jsonb
    );
    expired_count := expired_count + 1;
  end loop;
  return expired_count;
end;
$$;

create function public.set_mission_checklist_item(
  p_task_id uuid, p_item_id uuid, p_complete boolean
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid; task public.mission_tasks%rowtype;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select c.id into couple from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor for update of c;
  if couple is null then raise exception 'active couple required'; end if;
  select * into task from public.mission_tasks t
    where t.id = p_task_id and t.couple_id = couple for update;
  if not found or task.assigned_to <> actor
      or task.status not in ('in_progress', 'revision_requested')
      or not public.can_perform_couple_action('mission.checklist') then
    raise exception 'checklist update is not permitted';
  end if;
  update public.mission_checklist_items set
    is_complete = p_complete,
    completed_by = case when p_complete then actor else null end,
    completed_at = case when p_complete then now() else null end
    where id = p_item_id and task_id = p_task_id and couple_id = couple;
  if not found then raise exception 'mission checklist item not found'; end if;
  update public.mission_tasks set status = 'in_progress', updated_at = now()
    where id = p_task_id and status = 'revision_requested';
  if task.status = 'revision_requested' then
    perform private.record_mission_task_status(
      task.id, couple, actor, 'resume_revision', 'revision_requested', 'in_progress', '{}'::jsonb
    );
  end if;
end;
$$;

create function private.jsonb_object_length(value jsonb)
returns integer
language sql immutable set search_path = ''
as $$
  select count(*)::integer from pg_catalog.jsonb_object_keys(value);
$$;
revoke all on function private.jsonb_object_length(jsonb) from public, anon, authenticated;

create function public.transition_mission_task(
  p_task_id uuid, p_action text, p_payload jsonb default '{}'::jsonb
)
returns void
language plpgsql security definer set search_path = 'private'
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
  task public.mission_tasks%rowtype;
  extension_request public.mission_task_extensions%rowtype;
  dispute public.mission_task_disputes%rowtype;
  previous_status text;
  next_status text;
  decision text;
  feedback text;
  notes text;
  explanation text;
  reason text;
  proposed_due date;
  score_map jsonb;
  criterion jsonb;
  criterion_key text;
  total_score numeric := 0;
  overall smallint;
  grade_value text;
  bonus_value integer := 0;
  new_submission uuid;
  submission_number smallint;
  review_id uuid;
  dispute_resolution text;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select c.id into couple
    from private.active_members m
    join public.couples c on c.id = m.couple_id and c.status = 'active'
    where m.user_id = actor for update of c;
  if couple is null then raise exception 'active couple required'; end if;
  select * into task from public.mission_tasks t
    where t.id = p_task_id and t.couple_id = couple for update;
  if not found then raise exception 'mission task not found'; end if;
  if jsonb_typeof(coalesce(p_payload, '{}'::jsonb)) <> 'object' then
    raise exception 'invalid mission action';
  end if;
  previous_status := task.status;

  case p_action
    when 'publish' then
      if task.created_by <> actor or task.status <> 'draft'
          or task.due_on < current_date
          or not public.can_perform_couple_action('mission.publish') then
        raise exception 'mission cannot be published';
      end if;
      next_status := 'published';
    when 'accept' then
      if task.assigned_to <> actor or task.status <> 'published'
          or task.due_on < current_date
          or not public.can_perform_couple_action('mission.accept') then
        raise exception 'mission cannot be accepted';
      end if;
      next_status := 'accepted';
    when 'decline' then
      if task.assigned_to <> actor or task.status <> 'published'
          or not public.can_perform_couple_action('mission.decline') then
        raise exception 'mission cannot be declined';
      end if;
      next_status := 'declined';
    when 'start' then
      if task.assigned_to <> actor or task.status <> 'accepted'
          or not public.can_perform_couple_action('mission.start') then
        raise exception 'mission cannot be started';
      end if;
      next_status := 'in_progress';
    when 'submit', 'resubmit' then
      if task.assigned_to <> actor
          or (p_action = 'submit' and task.status <> 'in_progress')
          or (p_action = 'resubmit' and task.status not in ('in_progress', 'revision_requested'))
          or not public.can_perform_couple_action('mission.submit') then
        raise exception 'mission cannot be submitted';
      end if;
      if exists (
        select 1 from public.mission_checklist_items i
        where i.task_id = task.id and not i.is_complete
      ) then raise exception 'complete every checklist item before submitting'; end if;
      notes := p_payload ->> 'notes';
      explanation := p_payload ->> 'explanation';
      if notes is null or char_length(btrim(notes)) not between 1 and 4000
          or char_length(coalesce(explanation, '')) > 2000 then
        raise exception 'invalid mission submission';
      end if;
      select (coalesce(max(s.submission_number), 0) + 1)::smallint into submission_number
        from public.mission_task_submissions s where s.task_id = task.id;
      insert into public.mission_task_submissions(
        task_id, couple_id, submitted_by, submission_number, notes, explanation
      ) values (
        task.id, couple, actor, submission_number, btrim(notes), nullif(btrim(explanation), '')
      ) returning id into new_submission;
      next_status := 'submitted';
    when 'review' then
      if task.created_by <> actor or task.status <> 'submitted'
          or not public.can_perform_couple_action('mission.review') then
        raise exception 'mission cannot be reviewed';
      end if;
      decision := p_payload ->> 'decision';
      feedback := p_payload ->> 'feedback';
      select s.id into new_submission from public.mission_task_submissions s
        where s.task_id = task.id order by s.submission_number desc limit 1;
      if new_submission is null then raise exception 'mission submission not found'; end if;
      if decision = 'request_revision' then
        if char_length(btrim(coalesce(feedback, ''))) not between 1 and 2000 then
          raise exception 'revision feedback is required';
        end if;
        insert into public.mission_task_reviews(
          task_id, couple_id, submission_id, reviewer_id, decision, feedback
        ) values (task.id, couple, new_submission, actor, decision, btrim(feedback));
        next_status := 'revision_requested';
      elsif decision = 'approve' then
        score_map := p_payload -> 'scores';
        if jsonb_typeof(score_map) <> 'object'
            or jsonb_object_length(score_map) <> jsonb_array_length(task.rating_criteria)
            or char_length(coalesce(feedback, '')) > 2000 then
          raise exception 'invalid mission rating';
        end if;
        for criterion in select value from jsonb_array_elements(task.rating_criteria) loop
          criterion_key := criterion ->> 'key';
          if not score_map ? criterion_key
              or jsonb_typeof(score_map -> criterion_key) <> 'number'
              or (score_map ->> criterion_key) !~ '^(100|[0-9]{1,2})$' then
            raise exception 'invalid mission rating score';
          end if;
          total_score := total_score
            + ((score_map ->> criterion_key)::numeric * (criterion ->> 'weight')::numeric / 100);
        end loop;
        overall := round(total_score)::smallint;
        grade_value := case
          when overall >= 95 then 'SS'
          when overall >= 90 then 'S'
          when overall >= 80 then 'A'
          when overall >= 70 then 'B'
          when overall >= 60 then 'C'
          else 'D'
        end;
        bonus_value := coalesce((p_payload ->> 'bonus_awarded')::integer, 0);
        if bonus_value not between 0 and task.bonus_reward then
          raise exception 'bonus exceeds configured reward';
        end if;
        insert into public.mission_task_reviews(
          task_id, couple_id, submission_id, reviewer_id, decision, feedback,
          scores, overall_score, grade, bonus_awarded
        ) values (
          task.id, couple, new_submission, actor, decision,
          nullif(btrim(feedback), ''), score_map, overall, grade_value, bonus_value
        ) returning id into review_id;
        next_status := 'reviewed';
      else
        raise exception 'invalid mission review decision';
      end if;
    when 'complete' then
      if task.created_by <> actor or task.status <> 'reviewed'
          or not public.can_perform_couple_action('mission.complete') then
        raise exception 'mission cannot be completed';
      end if;
      next_status := 'completed';
    when 'cancel' then
      if task.created_by <> actor
          or task.status not in ('draft', 'published', 'accepted', 'in_progress', 'submitted', 'reviewed')
          or not public.can_perform_couple_action('mission.cancel') then
        raise exception 'mission cannot be cancelled';
      end if;
      next_status := 'cancelled';
    when 'pause' then
      if task.created_by <> actor
          or task.status not in ('draft', 'published', 'accepted', 'in_progress', 'submitted', 'reviewed', 'revision_requested')
          or not public.can_perform_couple_action('mission.pause') then
        raise exception 'mission cannot be paused';
      end if;
      next_status := 'paused';
    when 'resume' then
      if task.created_by <> actor or task.status <> 'paused'
          or not public.can_perform_couple_action('mission.resume') then
        raise exception 'mission cannot be resumed';
      end if;
      next_status := task.resume_status;
      if next_status = 'published' and task.due_on < current_date then
        next_status := 'expired';
      end if;
    when 'request_extension' then
      if task.assigned_to <> actor or task.status not in ('accepted', 'in_progress')
          or not public.can_perform_couple_action('mission.extension') then
        raise exception 'mission extension cannot be requested';
      end if;
      proposed_due := (p_payload ->> 'proposed_due_on')::date;
      reason := p_payload ->> 'reason';
      if proposed_due is null or proposed_due <= task.due_on
          or proposed_due > current_date + 730
          or char_length(btrim(coalesce(reason, ''))) not between 1 and 1000 then
        raise exception 'invalid mission extension';
      end if;
      insert into public.mission_task_extensions(
        task_id, couple_id, requested_by, previous_status, proposed_due_on, reason
      ) values (task.id, couple, actor, task.status, proposed_due, btrim(reason));
      next_status := 'extension_requested';
    when 'approve_extension', 'reject_extension' then
      if task.created_by <> actor or task.status <> 'extension_requested'
          or not public.can_perform_couple_action('mission.extension') then
        raise exception 'mission extension cannot be decided';
      end if;
      select * into extension_request from public.mission_task_extensions e
        where e.task_id = task.id and e.status = 'pending' for update;
      if not found then raise exception 'pending mission extension not found'; end if;
      if p_action = 'approve_extension' then
        update public.mission_tasks set due_on = extension_request.proposed_due_on
          where id = task.id;
        update public.mission_task_extensions set status = 'approved', decided_at = now()
          where id = extension_request.id;
      else
        update public.mission_task_extensions set status = 'rejected', decided_at = now()
          where id = extension_request.id;
      end if;
      next_status := extension_request.previous_status;
    when 'cancel_extension' then
      if task.status <> 'extension_requested'
          or not public.can_perform_couple_action('mission.extension') then
        raise exception 'mission extension cannot be cancelled';
      end if;
      select * into extension_request from public.mission_task_extensions e
        where e.task_id = task.id and e.status = 'pending' and e.requested_by = actor
        for update;
      if not found then raise exception 'pending mission extension not found'; end if;
      update public.mission_task_extensions set status = 'cancelled', decided_at = now()
        where id = extension_request.id;
      next_status := extension_request.previous_status;
    when 'dispute' then
      if task.assigned_to <> actor or task.status <> 'reviewed'
          or not public.can_perform_couple_action('mission.dispute') then
        raise exception 'mission review cannot be disputed';
      end if;
      select r.id into review_id from public.mission_task_reviews r
        where r.task_id = task.id and r.decision = 'approve'
        order by r.created_at desc limit 1;
      reason := p_payload ->> 'reason';
      if review_id is null or char_length(btrim(coalesce(reason, ''))) not between 1 and 2000 then
        raise exception 'invalid mission dispute';
      end if;
      insert into public.mission_task_disputes(
        task_id, couple_id, opened_by, review_id, reason
      ) values (task.id, couple, actor, review_id, btrim(reason));
      next_status := 'disputed';
    when 'resolve_dispute' then
      if task.created_by <> actor or task.status <> 'disputed'
          or not public.can_perform_couple_action('mission.review') then
        raise exception 'mission dispute cannot be resolved';
      end if;
      select * into dispute from public.mission_task_disputes d
        where d.task_id = task.id and d.state = 'open' for update;
      if not found then raise exception 'open mission dispute not found'; end if;
      decision := p_payload ->> 'decision';
      dispute_resolution := p_payload ->> 'resolution';
      if decision not in ('uphold', 'request_revision')
          or char_length(btrim(coalesce(dispute_resolution, ''))) not between 1 and 2000 then
        raise exception 'invalid mission dispute resolution';
      end if;
      update public.mission_task_disputes set
        state = case when decision = 'uphold' then 'resolved_upheld' else 'resolved_revision' end,
        resolution = btrim(dispute_resolution),
        resolved_at = now()
        where id = dispute.id;
      next_status := case when decision = 'uphold' then 'reviewed' else 'revision_requested' end;
    else
      raise exception 'unsupported mission action';
  end case;

  update public.mission_tasks set
    status = next_status,
    resume_status = case when p_action = 'pause' then previous_status else null end,
    started_at = case when p_action = 'start' then now() else started_at end,
    completed_at = case when next_status = 'completed' then now() else completed_at end,
    updated_at = now()
    where id = task.id;
  perform private.record_mission_task_status(
    task.id, couple, actor, p_action, previous_status, next_status,
    case
      when p_action in ('decline', 'cancel') then jsonb_build_object('reason', nullif(btrim(p_payload ->> 'reason'), ''))
      when p_action in ('review', 'resolve_dispute') then jsonb_build_object('decision', decision, 'review_id', review_id)
      when p_action in ('request_extension', 'approve_extension') then jsonb_build_object('proposed_due_on', proposed_due)
      else '{}'::jsonb
    end
  );
end;
$$;

revoke all on function public.create_mission_task(uuid, text, text, text, text, text, text, date, date, integer, integer, text, jsonb, jsonb)
  from public, anon;
revoke all on function public.expire_overdue_mission_tasks() from public, anon;
revoke all on function public.set_mission_checklist_item(uuid, uuid, boolean) from public, anon;
revoke all on function public.transition_mission_task(uuid, text, jsonb) from public, anon;
grant execute on function public.create_mission_task(uuid, text, text, text, text, text, text, date, date, integer, integer, text, jsonb, jsonb)
  to authenticated;
grant execute on function public.expire_overdue_mission_tasks() to authenticated;
grant execute on function public.set_mission_checklist_item(uuid, uuid, boolean) to authenticated;
grant execute on function public.transition_mission_task(uuid, text, jsonb) to authenticated;
