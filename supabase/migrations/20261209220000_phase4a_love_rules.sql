create table public.love_agreement_rule_templates (
  id text primary key,
  name_i18n jsonb not null,
  description_i18n jsonb not null,
  category text not null check (category in (
    'honesty','communication','promises','punctuality','household',
    'respect','shared_plans','shared_spending','privacy',
    'personal_boundaries','relationship_maintenance','custom'
  )),
  deduction_lc integer not null check (deduction_lc between 0 and 1000),
  severity text not null check (severity in ('minor','moderate','serious','custom')),
  challenge_recommendation text not null default '',
  enabled boolean not null default true,
  sort_order smallint not null unique
);

create table public.love_agreements (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  version integer not null check (version >= 1),
  creator_user_id uuid not null references auth.users(id) on delete cascade,
  effective_date date,
  expiration_date date,
  status text not null check (status in (
    'draft','pending_approval','active','rejected','cancelled',
    'suspended','expired','superseded','archived'
  )),
  daily_deduction_limit integer not null default 0 check (daily_deduction_limit between 0 and 100000),
  weekly_deduction_limit integer not null default 0 check (weekly_deduction_limit between 0 and 100000),
  monthly_deduction_limit integer not null default 0 check (monthly_deduction_limit between 0 and 100000),
  maximum_deduction_per_event integer not null default 0 check (maximum_deduction_per_event between 0 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (couple_id, version),
  check (expiration_date is null or effective_date is null or expiration_date >= effective_date)
);

create unique index love_agreements_active_unique
  on public.love_agreements(couple_id)
  where status = 'active';

create table public.love_agreement_rules (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.love_agreements(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  template_id text references public.love_agreement_rule_templates(id) on delete set null,
  category text not null check (category in (
    'honesty','communication','promises','punctuality','household',
    'respect','shared_plans','shared_spending','privacy',
    'personal_boundaries','relationship_maintenance','custom'
  )),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  applicable_participants text[] not null default array['both']::text[],
  deduction_lc integer not null check (deduction_lc between 0 and 10000),
  challenge_recommendation text not null default '' check (char_length(challenge_recommendation) <= 500),
  severity text not null check (severity in ('minor','moderate','serious','custom')),
  effective_start date,
  effective_end date,
  status text not null default 'draft' check (status in ('draft','active','suspended','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (effective_end is null or effective_start is null or effective_end >= effective_start),
  check (applicable_participants <@ array['both','creator','partner']::text[])
);

create table public.love_agreement_approvals (
  agreement_id uuid not null references public.love_agreements(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  approver_user_id uuid not null references auth.users(id) on delete cascade,
  state text not null check (state in ('approved','rejected')),
  decided_at timestamptz not null default now(),
  primary key (agreement_id, approver_user_id)
);

create table private.love_agreement_requests (
  actor_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key uuid not null,
  agreement_id uuid not null references public.love_agreements(id) on delete cascade,
  primary key (actor_id, idempotency_key)
);

alter table public.love_agreement_rule_templates enable row level security;
alter table public.love_agreements enable row level security;
alter table public.love_agreement_rules enable row level security;
alter table public.love_agreement_approvals enable row level security;

revoke all on public.love_agreement_rule_templates,
  public.love_agreements,
  public.love_agreement_rules,
  public.love_agreement_approvals
  from public, anon, authenticated;

grant select on public.love_agreement_rule_templates,
  public.love_agreements,
  public.love_agreement_rules,
  public.love_agreement_approvals
  to authenticated;

create policy love_rule_template_read on public.love_agreement_rule_templates
  for select to authenticated using (
    enabled and public.is_verified_account()
  );
create policy love_agreement_read on public.love_agreements
  for select to authenticated using (
    public.is_verified_account()
    and couple_id in (select id from public.my_couple())
  );
create policy love_agreement_rule_read on public.love_agreement_rules
  for select to authenticated using (
    public.is_verified_account()
    and couple_id in (select id from public.my_couple())
  );
create policy love_agreement_approval_read on public.love_agreement_approvals
  for select to authenticated using (
    public.is_verified_account()
    and couple_id in (select id from public.my_couple())
  );

insert into public.love_agreement_rule_templates (
  id,name_i18n,description_i18n,category,deduction_lc,severity,challenge_recommendation,sort_order
) values
('forget_small_request','{"zh-CN":"忘记答应的小事情","en":"Forgot a small agreed request","zh-TW":"忘記答應的小事情","ms":"Terlepas permintaan kecil yang dipersetujui"}','{"zh-CN":"忘记了一项双方已经记住并同意的小事。","en":"Forgot one small matter that both partners agreed to remember.","zh-TW":"忘記了一項雙方已記住並同意的小事。","ms":"Terlepas satu perkara kecil yang kedua-duanya sudah ingat dan setuju."}','promises',10,'minor','A simple reminder or appreciation note.',1),
('forget_shared_task','{"zh-CN":"忘记双方约定的小任务","en":"Forgot a shared task","zh-TW":"忘記雙方約定的小任務","ms":"Terlepas tugasan kecil bersama"}','{"zh-CN":"忘记完成双方约定的小任务。","en":"Forgot a small task mutually agreed together.","zh-TW":"忘記完成雙方約定的小任務","ms":"Terlepas tugasan kecil yang dipersetujui bersama."}','promises',10,'minor','Complete the task within a mutually agreed time.',2),
('forget_agreed_purchase','{"zh-CN":"忘记购买约定物品","en":"Forgot an agreed purchase","zh-TW":"忘記購買約定物品","ms":"Terlepas pembelian yang dipersetujui"}','{"zh-CN":"忘记购买双方约定的日常物品。","en":"Forgot to purchase an item mutually agreed for the household.","zh-TW":"忘記購買雙方約定的日常用品","ms":"Terlepas membeli barang yang dipersetujui untuk rumah."}','shared_plans',20,'minor','Take responsibility for the next agreed purchase.',3),
('task_overdue_no_extension','{"zh-CN":"任务超时且未申请延期","en":"Task overdue without extension","zh-TW":"任務逾期且未申請延期","ms":"Tugasan lewat tanpa permintaan lanjutan"}','{"zh-CN":"已接受任务逾期且未申请合理延期。","en":"An accepted task became overdue without requesting an extension.","zh-TW":"已接受任務逾期且未申請合理延期","ms":"Tugasan diterima menjadi lewat tanpa meminta lanjutan."}','promises',20,'moderate','Complete a short voluntary improvement task.',4),
('unfinished_housework','{"zh-CN":"未完成约定家务","en":"Unfinished agreed household work","zh-TW":"未完成約定家務","ms":"Kerja rumah yang dipersetujui tidak selesai"}','{"zh-CN":"未完成双方明确约定的家务分工。","en":"Did not complete household work clearly agreed by both partners.","zh-TW":"未完成雙方明確約定的家務分工","ms":"Tidak menyelesaikan kerja rumah yang jelas dipersetujui."}','household',30,'moderate','Complete or renegotiate the household task.',5),
('late_no_notice','{"zh-CN":"约会迟到且未提前通知","en":"Late for a date without notice","zh-TW":"約會遲到且未提前通知","ms":"Lewat temu janji tanpa pemberitahuan"}','{"zh-CN":"约会迟到且没有提前沟通原因。","en":"Arrived late without prior communication.","zh-TW":"約會遲到且沒有提前溝通原因","ms":"Lewat tanpa komunikasi awal."}','punctuality',30,'moderate','Offer a sincere explanation and a make-up plan.',6),
('cancel_confirmed_activity','{"zh-CN":"取消双方确认的活动且无沟通","en":"Cancel confirmed activity without notice","zh-TW":"取消雙方確認的活動且無溝通","ms":"Batalkan aktiviti disahkan tanpa pemberitahuan"}','{"zh-CN":"未经沟通取消双方已经确认的共同活动。","en":"Cancelled an agreed activity without communication.","zh-TW":"未經溝通取消雙方已確認的共同活動","ms":"Membatalkan aktiviti disahkan tanpa komunikasi."}','shared_plans',50,'moderate','Reschedule together and handle changes respectfully.',7),
('forget_confirmed_plan','{"zh-CN":"忘记已经确认的重要安排","en":"Forgot a confirmed plan","zh-TW":"忘記已確認的重要安排","ms":"Terlepas rancangan penting yang disahkan"}','{"zh-CN":"忘记双方已经确认的重要计划或预约。","en":"Forgot a plan or appointment already confirmed together.","zh-TW":"忘記雙方已確認的重要計畫或預約","ms":"Terlepas rancangan atau temujanji yang sudah disahkan."}','punctuality',50,'moderate','Review plans together and add a shared reminder.',8),
('forget_anniversary','{"zh-CN":"忘记重要纪念日","en":"Forgot an important anniversary","zh-TW":"忘記重要紀念日","ms":"Terlepas ulang tahun penting"}','{"zh-CN":"忘记双方认可的重要纪念日。","en":"Forgot an anniversary recognized by both partners.","zh-TW":"忘記雙方認可的重要紀念日","ms":"Terlepas ulang tahun yang diiktiraf kedua-duanya."}','relationship_maintenance',100,'serious','Plan a thoughtful low-pressure make-up moment.',9),
('hurtful_words','{"zh-CN":"故意说伤人的话","en":"Used intentionally hurtful words","zh-TW":"故意說傷人的話","ms":"Menggunakan kata-kata sengaja menyakitkan"}','{"zh-CN":"故意使用伤害对方感受的语言。","en":"Used language intentionally intended to hurt feelings.","zh-TW":"故意使用傷害對方感受的語言","ms":"Menggunakan bahasa yang sengaja menyakiti."}','respect',80,'serious','Apologize clearly and practice respectful communication.',10),
('insult','{"zh-CN":"故意辱骂对方","en":"Intentional insult","zh-TW":"故意辱罵對方","ms":"Penghinaan sengaja"}','{"zh-CN":"故意以辱骂方式贬低对方。","en":"Used an intentional insult to demean the partner.","zh-TW":"故意以辱罵方式貶低對方","ms":"Menggunakan penghinaan sengaja untuk merendahkan pasangan."}','respect',100,'serious','Create a repair plan and use respectful language.',11),
('privacy_shared','{"zh-CN":"未经同意公开私人信息","en":"Shared private information without consent","zh-TW":"未經同意公開私人資訊","ms":"Kongsi maklumat peribadi tanpa persetujuan"}','{"zh-CN":"未经同意公开双方认为私人或敏感的信息。","en":"Shared private or sensitive information without consent.","zh-TW":"未經同意公開雙方認為私人或敏感的資訊","ms":"Mendedahkan maklumat sensitif tanpa persetujuan."}','privacy',150,'serious','Remove or limit disclosure and rebuild privacy boundaries.',12),
('broken_promise','{"zh-CN":"未履行双方认可的承诺","en":"Did not keep an agreed promise","zh-TW":"未履行雙方認可的承諾","ms":"Tidak menepati janji yang dipersetujui"}','{"zh-CN":"未履行双方都认可的重要承诺。","en":"Did not keep an important promise both partners approved.","zh-TW":"未履行雙方都認可的重要承諾","ms":"Tidak menepati janji penting yang dipersetujui."}','promises',50,'moderate','Explain the change and negotiate a realistic replacement.',13),
('repeat_problem','{"zh-CN":"承诺改善后再次发生","en":"Repeated a promised improvement issue","zh-TW":"承諾改善後再次發生","ms":"Isu yang dijanjikan baiki berlaku semula"}','{"zh-CN":"承诺改善后，同一问题再次发生。","en":"The same agreed improvement issue occurred again after a promise to change.","zh-TW":"承諾改善後，同一問題再次發生","ms":"Isu penambahbaikan yang sama berlaku lagi selepas janji berubah."}','relationship_maintenance',100,'serious','Review triggers and create a measurable improvement plan.',14),
('dishonesty','{"zh-CN":"故意欺骗对方","en":"Intentional dishonesty","zh-TW":"故意欺騙對方","ms":"Kepalsuan sengaja"}','{"zh-CN":"故意隐瞒重要事实或提供误导性信息。","en":"Intentionally concealed important facts or provided misleading information.","zh-TW":"故意隱瞞重要事實或提供誤導性資訊","ms":"Sengaja menyembunyikan fakta penting atau memberi maklumat mengelirukan."}','honesty',300,'serious','Disclose honestly, repair trust, and accept no forced reconciliation.',15);

insert into public.love_agreement_rule_templates (
  id,name_i18n,description_i18n,category,deduction_lc,severity,challenge_recommendation,sort_order
)
select
  'starter_' || generate_series,
  jsonb_build_object(
    'zh-CN','共同规则模板 '||generate_series,
    'en','Shared rule template '||generate_series,
    'zh-TW','共同規則範本 '||generate_series,
    'ms','Templat peraturan bersama '||generate_series
  ),
  jsonb_build_object(
    'zh-CN','由双方共同编辑和批准的关系游戏规则。',
    'en','A relationship game rule to edit and approve together.',
    'zh-TW','由雙方共同編輯和批准的關係遊戲規則。',
    'ms','Peraturan permainan hubungan untuk diedit dan diluluskan bersama.'
  ),
  (array['honesty','communication','promises','punctuality','household','respect','shared_plans','shared_spending','privacy','personal_boundaries','relationship_maintenance','custom'])[((generate_series-16)%12)+1],
  ((generate_series*10)%100)+10,
  (array['minor','moderate','serious','custom'])[((generate_series-16)%4)+1],
  'Discuss and edit this rule together before activation.',
  generate_series
from generate_series(16,60);

create function private.lock_love_agreement_couple()
returns uuid language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); couple uuid;
begin
  if not public.is_verified_account() then raise exception 'verified account required'; end if;
  select c.id into couple
  from private.active_members m
  join public.couples c on c.id = m.couple_id and c.status = 'active'
  where m.user_id = actor
  for update of c;
  if couple is null then raise exception 'active couple required'; end if;
  return couple;
end;
$$;

revoke all on function private.lock_love_agreement_couple()
  from public, anon, authenticated;

create function public.create_love_agreement(
  p_idempotency_key uuid,
  p_title text,
  p_description text,
  p_effective_date date,
  p_expiration_date date,
  p_daily_limit integer,
  p_weekly_limit integer,
  p_monthly_limit integer,
  p_max_event integer,
  p_rules jsonb
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
  agreement_id uuid := gen_random_uuid();
  request private.love_agreement_requests%rowtype;
  rule jsonb;
  category text;
  severity text;
  deduction integer;
  participant text;
  participant_count integer;
begin
  if p_idempotency_key is null
     or char_length(btrim(coalesce(p_title,''))) not between 1 and 120
     or char_length(coalesce(p_description,'')) > 2000
     or p_rules is null or jsonb_typeof(p_rules) <> 'array'
     or jsonb_array_length(p_rules) not between 1 and 100
     or p_daily_limit not between 0 and 100000
     or p_weekly_limit not between 0 and 100000
     or p_monthly_limit not between 0 and 100000
     or p_max_event not between 0 and 10000
     or (p_expiration_date is not null and p_effective_date is not null and p_expiration_date < p_effective_date) then
    raise exception 'invalid love agreement';
  end if;
  couple := private.lock_love_agreement_couple();
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor::text || p_idempotency_key::text, 0)
  );
  select * into request
  from private.love_agreement_requests r
  where r.actor_id = actor and r.idempotency_key = p_idempotency_key;
  if found then return request.agreement_id; end if;

  insert into public.love_agreements (
    id,couple_id,title,description,version,creator_user_id,effective_date,
    expiration_date,status,daily_deduction_limit,weekly_deduction_limit,
    monthly_deduction_limit,maximum_deduction_per_event
  ) values (
    agreement_id,couple,btrim(p_title),coalesce(p_description,''),1,actor,
    p_effective_date,p_expiration_date,'draft',p_daily_limit,p_weekly_limit,
    p_monthly_limit,p_max_event
  );

  for rule in select value from jsonb_array_elements(p_rules)
  loop
    category := rule->>'category';
    severity := rule->>'severity';
    deduction := nullif(rule->>'deduction_lc','')::integer;
    if category not in (
      'honesty','communication','promises','punctuality','household','respect',
      'shared_plans','shared_spending','privacy','personal_boundaries',
      'relationship_maintenance','custom'
    ) or severity not in ('minor','moderate','serious','custom')
       or char_length(btrim(coalesce(rule->>'name',''))) not between 1 and 120
       or char_length(coalesce(rule->>'description','')) > 2000
       or deduction is null or deduction not between 0 and 10000
       or char_length(coalesce(rule->>'challenge_recommendation','')) > 500
       or jsonb_typeof(rule->'applicable_participants') <> 'array' then
      raise exception 'invalid agreement rule';
    end if;
    participant_count := 0;
    for participant in select value::text from jsonb_array_elements_text(rule->'applicable_participants')
    loop
      participant_count := participant_count + 1;
      if participant not in ('both','creator','partner') then
        raise exception 'invalid agreement participant';
      end if;
    end loop;
    if participant_count = 0 then raise exception 'invalid agreement participant'; end if;
    insert into public.love_agreement_rules (
      agreement_id,couple_id,template_id,category,name,description,
      applicable_participants,deduction_lc,challenge_recommendation,
      severity,effective_start,effective_end,status
    ) values (
      agreement_id,couple,nullif(rule->>'template_id',''),
      category,btrim(rule->>'name'),coalesce(rule->>'description',''),
      array(select value::text from jsonb_array_elements_text(rule->'applicable_participants')),
      deduction,coalesce(rule->>'challenge_recommendation',''),severity,
      nullif(rule->>'effective_start','')::date,
      nullif(rule->>'effective_end','')::date,'draft'
    );
  end loop;

  insert into private.love_agreement_requests(actor_id,idempotency_key,agreement_id)
  values (actor,p_idempotency_key,agreement_id);
  return agreement_id;
end;
$$;

create function public.submit_love_agreement(p_agreement_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); agreement public.love_agreements%rowtype;
begin
  select * into agreement
  from public.love_agreements a
  where a.id = p_agreement_id
  for update;
  if not found or agreement.couple_id not in (select id from public.my_couple())
     or agreement.creator_user_id <> actor
     or agreement.status <> 'draft'
     or not exists (select 1 from public.love_agreement_rules r where r.agreement_id = agreement.id) then
    raise exception 'agreement cannot be submitted';
  end if;
  update public.love_agreements
  set status='pending_approval',updated_at=now()
  where id=agreement.id;
  insert into public.love_agreement_approvals(
    agreement_id,couple_id,approver_user_id,state
  ) values (
    agreement.id,agreement.couple_id,agreement.creator_user_id,'approved'
  )
  on conflict (agreement_id,approver_user_id) do update
  set state='approved',decided_at=now();
end;
$$;

create function public.decide_love_agreement(p_agreement_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  agreement public.love_agreements%rowtype;
  partner uuid;
  approvals integer;
begin
  select * into agreement
  from public.love_agreements a
  where a.id=p_agreement_id
  for update;
  if not found or agreement.couple_id not in (select id from public.my_couple())
     or agreement.status <> 'pending_approval'
     or agreement.creator_user_id=actor then
    raise exception 'agreement cannot be decided';
  end if;
  select case when c.first_user=actor then c.second_user else c.first_user end into partner
  from public.couples c where c.id=agreement.couple_id;
  if partner is null or partner = actor then raise exception 'agreement cannot be decided'; end if;

  insert into public.love_agreement_approvals(
    agreement_id,couple_id,approver_user_id,state
  ) values (
    agreement.id,agreement.couple_id,actor,case when p_approve then 'approved' else 'rejected' end
  )
  on conflict (agreement_id,approver_user_id) do update
  set state=excluded.state,decided_at=now();

  if not p_approve then
    update public.love_agreements set status='rejected',updated_at=now() where id=agreement.id;
    return;
  end if;
  select count(*) into approvals
  from public.love_agreement_approvals ap
  where ap.agreement_id=agreement.id and ap.state='approved';
  if approvals >= 2 then
    update public.love_agreements set status='superseded',updated_at=now()
      where couple_id=agreement.couple_id and status='active' and id<>agreement.id;
    update public.love_agreements set status='active',updated_at=now()
      where id=agreement.id;
    update public.love_agreement_rules set status='active',updated_at=now()
      where agreement_id=agreement.id;
  end if;
end;
$$;

create function public.suspend_love_agreement(p_agreement_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := auth.uid(); agreement public.love_agreements%rowtype;
begin
  select * into agreement
  from public.love_agreements a
  where a.id=p_agreement_id
  for update;
  if not found or agreement.couple_id not in (select id from public.my_couple())
     or agreement.status <> 'active' then
    raise exception 'agreement cannot be suspended';
  end if;
  update public.love_agreements set status='suspended',updated_at=now() where id=agreement.id;
  update public.love_agreement_rules set status='suspended',updated_at=now()
    where agreement_id=agreement.id;
end;
$$;

create function public.amend_love_agreement(
  p_agreement_id uuid,
  p_title text,
  p_description text,
  p_effective_date date,
  p_expiration_date date,
  p_daily_limit integer,
  p_weekly_limit integer,
  p_monthly_limit integer,
  p_max_event integer
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  source public.love_agreements%rowtype;
  new_id uuid := gen_random_uuid();
  next_version integer;
begin
  select * into source
  from public.love_agreements a
  where a.id=p_agreement_id
  for update;
  if not found or source.couple_id not in (select id from public.my_couple())
     or source.status not in ('active','suspended')
     or char_length(btrim(coalesce(p_title,''))) not between 1 and 120
     or char_length(coalesce(p_description,'')) > 2000
     or p_daily_limit not between 0 and 100000
     or p_weekly_limit not between 0 and 100000
     or p_monthly_limit not between 0 and 100000
     or p_max_event not between 0 and 10000 then
    raise exception 'agreement cannot be amended';
  end if;
  select coalesce(max(a.version),0)+1 into next_version
  from public.love_agreements a
  where a.couple_id=source.couple_id;
  insert into public.love_agreements (
    id,couple_id,title,description,version,creator_user_id,effective_date,
    expiration_date,status,daily_deduction_limit,weekly_deduction_limit,
    monthly_deduction_limit,maximum_deduction_per_event
  ) values (
    new_id,source.couple_id,btrim(p_title),coalesce(p_description,''),next_version,
    actor,p_effective_date,p_expiration_date,'draft',p_daily_limit,p_weekly_limit,
    p_monthly_limit,p_max_event
  );
  insert into public.love_agreement_rules (
    agreement_id,couple_id,template_id,category,name,description,
    applicable_participants,deduction_lc,challenge_recommendation,severity,
    effective_start,effective_end,status
  )
  select new_id,couple_id,template_id,category,name,description,
    applicable_participants,deduction_lc,challenge_recommendation,severity,
    effective_start,effective_end,'draft'
  from public.love_agreement_rules
  where agreement_id=source.id;
  return new_id;
end;
$$;

create function public.update_love_agreement_rule(
  p_rule_id uuid,
  p_name text,
  p_description text,
  p_deduction_lc integer,
  p_challenge_recommendation text,
  p_status text
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  rule public.love_agreement_rules%rowtype;
  agreement public.love_agreements%rowtype;
begin
  select r.* into rule
  from public.love_agreement_rules r
  where r.id=p_rule_id
  for update;
  if not found then raise exception 'agreement rule unavailable'; end if;
  select * into agreement
  from public.love_agreements a
  where a.id=rule.agreement_id
  for update;
  if not found or agreement.couple_id not in (select id from public.my_couple())
     or agreement.creator_user_id<>auth.uid()
     or agreement.status<> 'draft'
     or char_length(btrim(coalesce(p_name,''))) not between 1 and 120
     or char_length(coalesce(p_description,''))>2000
     or p_deduction_lc not between 0 and 10000
     or char_length(coalesce(p_challenge_recommendation,''))>500
     or p_status not in ('draft','suspended','active','archived') then
    raise exception 'agreement rule cannot be updated';
  end if;
  update public.love_agreement_rules set
    name=btrim(p_name),description=coalesce(p_description,''),
    deduction_lc=p_deduction_lc,
    challenge_recommendation=coalesce(p_challenge_recommendation,''),
    status=p_status,updated_at=now()
  where id=rule.id;
end;
$$;

create function public.remove_love_agreement_rule(p_rule_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare rule public.love_agreement_rules%rowtype; agreement public.love_agreements%rowtype;
begin
  select r.* into rule from public.love_agreement_rules r where r.id=p_rule_id for update;
  if not found then raise exception 'agreement rule unavailable'; end if;
  select * into agreement from public.love_agreements a where a.id=rule.agreement_id for update;
  if not found or agreement.couple_id not in (select id from public.my_couple())
     or agreement.creator_user_id<>auth.uid() or agreement.status<> 'draft' then
    raise exception 'agreement rule cannot be removed';
  end if;
  delete from public.love_agreement_rules where id=rule.id;
end;
$$;

create function public.expire_love_agreements()
returns integer language plpgsql security definer set search_path = ''
as $$
declare actor uuid:=auth.uid(); couple uuid; agreement record; count integer:=0;
begin
  select m.couple_id into couple
  from private.active_members m
  where m.user_id=actor;
  if couple is null then raise exception 'active couple required'; end if;
  for agreement in
    select a.id from public.love_agreements a
    where a.couple_id=couple and a.status='active'
      and a.expiration_date is not null and a.expiration_date<current_date
    for update
  loop
    update public.love_agreements set status='expired',updated_at=now()
      where id=agreement.id;
    update public.love_agreement_rules set status='archived',updated_at=now()
      where agreement_id=agreement.id;
    count:=count+1;
  end loop;
  return count;
end;
$$;

revoke all on function public.amend_love_agreement(uuid,text,text,date,date,integer,integer,integer,integer) from public,anon;
revoke all on function public.update_love_agreement_rule(uuid,text,text,integer,text,text) from public,anon;
revoke all on function public.remove_love_agreement_rule(uuid) from public,anon;
revoke all on function public.expire_love_agreements() from public,anon;
grant execute on function public.amend_love_agreement(uuid,text,text,date,date,integer,integer,integer,integer) to authenticated;
grant execute on function public.update_love_agreement_rule(uuid,text,text,integer,text,text) to authenticated;
grant execute on function public.remove_love_agreement_rule(uuid) to authenticated;
grant execute on function public.expire_love_agreements() to authenticated;

revoke all on function public.create_love_agreement(uuid,text,text,date,date,integer,integer,integer,integer,jsonb) from public,anon;
revoke all on function public.submit_love_agreement(uuid) from public,anon;
revoke all on function public.decide_love_agreement(uuid,boolean) from public,anon;
revoke all on function public.suspend_love_agreement(uuid) from public,anon;
grant execute on function public.create_love_agreement(uuid,text,text,date,date,integer,integer,integer,integer,jsonb) to authenticated;
grant execute on function public.submit_love_agreement(uuid) to authenticated;
grant execute on function public.decide_love_agreement(uuid,boolean) to authenticated;
grant execute on function public.suspend_love_agreement(uuid) to authenticated;
