create table public.punishment_templates (
  id text primary key,
  name_i18n jsonb not null,
  description_i18n jsonb not null,
  category text not null check (category in (
    'household','funny','romantic','creative','game','communication','improvement','custom'
  )),
  difficulty text not null check (difficulty in ('easy','normal','hard','epic','custom')),
  estimated_duration text not null default '',
  enabled boolean not null default true,
  sort_order smallint not null unique
);

create table public.punishment_challenges (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  creator_user_id uuid not null references auth.users(id) on delete cascade,
  invited_user_id uuid not null references auth.users(id) on delete cascade,
  template_id text references public.punishment_templates(id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text not null default '' check (char_length(description)<=2000),
  category text not null check (category in (
    'household','funny','romantic','creative','game','communication','improvement','custom'
  )),
  difficulty text not null check (difficulty in ('easy','normal','hard','epic','custom')),
  estimated_duration text not null default '' check (char_length(estimated_duration)<=120),
  start_date date,
  deadline date,
  completion_requirements text not null default '' check (char_length(completion_requirements)<=2000),
  state text not null check (state in (
    'proposed','accepted','in_progress','submitted','reviewed','completed',
    'declined','cancelled','withdrawn','paused','expired','revision_requested'
  )),
  accepted_at timestamptz,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  completed_at timestamptz,
  submission_text text not null default '' check (char_length(submission_text)<=2000),
  review_text text not null default '' check (char_length(review_text)<=2000),
  idempotency_key uuid,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (creator_user_id<>invited_user_id),
  check (deadline is null or start_date is null or deadline>=start_date)
);

create unique index punishment_challenge_idempotency
  on public.punishment_challenges(creator_user_id,idempotency_key)
  where idempotency_key is not null;

create table public.challenge_wheels (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  creator_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.challenge_wheel_entries (
  id uuid primary key default gen_random_uuid(),
  wheel_id uuid not null references public.challenge_wheels(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  template_id text references public.punishment_templates(id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  weight integer not null default 1 check(weight between 1 and 100),
  enabled boolean not null default true
);

create table public.challenge_wheel_spins (
  id uuid primary key default gen_random_uuid(),
  wheel_id uuid not null references public.challenge_wheels(id) on delete cascade,
  couple_id uuid not null references public.couples(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  entry_id uuid not null references public.challenge_wheel_entries(id) on delete restrict,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  unique(actor_id,idempotency_key)
);

alter table public.punishment_templates enable row level security;
alter table public.punishment_challenges enable row level security;
alter table public.challenge_wheels enable row level security;
alter table public.challenge_wheel_entries enable row level security;
alter table public.challenge_wheel_spins enable row level security;

revoke all on public.punishment_templates,public.punishment_challenges,
  public.challenge_wheels,public.challenge_wheel_entries,public.challenge_wheel_spins
  from public,anon,authenticated;
grant select on public.punishment_templates,public.punishment_challenges,
  public.challenge_wheels,public.challenge_wheel_entries,public.challenge_wheel_spins
  to authenticated;

create policy punishment_template_read on public.punishment_templates
  for select to authenticated using(enabled and public.is_verified_account());
create policy punishment_challenge_read on public.punishment_challenges
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()));
create policy challenge_wheel_read on public.challenge_wheels
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()));
create policy challenge_wheel_entry_read on public.challenge_wheel_entries
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()));
create policy challenge_wheel_spin_read on public.challenge_wheel_spins
  for select to authenticated using(public.is_verified_account() and couple_id in(select id from public.my_couple()));

insert into public.punishment_templates(
 id,name_i18n,description_i18n,category,difficulty,estimated_duration,sort_order
) values
('do_dishes','{"zh-CN":"洗碗","en":"Wash the dishes","zh-TW":"洗碗","ms":"Basuh pinggan"}','{"zh-CN":"完成一次温和的家务挑战。","en":"Complete one gentle household challenge.","zh-TW":"完成一次溫和的家務挑戰。","ms":"Selesaikan satu cabaran rumah yang ringan."}','household','easy','30 minutes',1),
('tidy_room','{"zh-CN":"整理房间","en":"Tidy a room","zh-TW":"整理房間","ms":"Kemaskan bilik"}','{"zh-CN":"整理一个双方同意的共同空间。","en":"Tidy one mutually agreed shared space.","zh-TW":"整理一個雙方同意的共同空間。","ms":"Kemaskan satu ruang bersama yang dipersetujui."}','household','easy','30 minutes',2),
('prepare_breakfast','{"zh-CN":"准备早餐","en":"Prepare breakfast","zh-TW":"準備早餐","ms":"Sediakan sarapan"}','{"zh-CN":"准备一份适合双方饮食偏好的早餐。","en":"Prepare breakfast within agreed dietary preferences.","zh-TW":"準備一份適合雙方飲食偏好的早餐。","ms":"Sediakan sarapan mengikut pilihan makanan bersama."}','household','normal','45 minutes',3),
('clean_shared_space','{"zh-CN":"清洁共同空间","en":"Clean the shared space","zh-TW":"清潔共同空間","ms":"Bersihkan ruang bersama"}','{"zh-CN":"共同决定范围并完成清洁。","en":"Agree on scope and complete the shared-space cleaning.","zh-TW":"共同決定範圍並完成清潔。","ms":"Tetapkan skop bersama dan bersihkan ruang."}','household','normal','60 minutes',4),
('fold_clothes','{"zh-CN":"整理衣物","en":"Fold clothes","zh-TW":"整理衣物","ms":"Lipat pakaian"}','{"zh-CN":"整理并存放双方同意的衣物。","en":"Fold and store clothes within the agreed scope.","zh-TW":"整理並存放雙方同意的衣物。","ms":"Lipat dan susun pakaian dalam skop dipersetujui."}','household','easy','30 minutes',5),
('plan_next_date','{"zh-CN":"规划下一次约会","en":"Plan the next date","zh-TW":"規劃下一次約會","ms":"Rancang temu janji seterusnya"}','{"zh-CN":"提出预算内、符合双方时间的约会方案。","en":"Offer a budget-conscious date that fits both schedules.","zh-TW":"提出預算內、符合雙方時間的約會方案。","ms":"Cadangkan temu janji mengikut bajet dan jadual bersama."}','romantic','normal','30 minutes',6),
('sing_song','{"zh-CN":"唱一首歌","en":"Sing a song","zh-TW":"唱一首歌","ms":"Nyanyi lagu"}','{"zh-CN":"选择一首轻松的歌给对方听。","en":"Choose a lighthearted song to share.","zh-TW":"選擇一首輕鬆的歌給對方聽。","ms":"Pilih lagu ringan untuk dikongsi."}','funny','easy','15 minutes',7),
('record_voice','{"zh-CN":"录制搞怪语音","en":"Record a playful voice note","zh-TW":"錄製搞怪語音","ms":"Rakam nota suara lucu"}','{"zh-CN":"录制一段双方都认可的搞怪语音。","en":"Record a playful voice note both partners find comfortable.","zh-TW":"錄製一段雙方都認可的搞怪語音。","ms":"Rakam nota suara lucu yang selesa untuk kedua-duanya."}','funny','easy','10 minutes',8),
('dance','{"zh-CN":"跳一段舞","en":"Dance for a moment","zh-TW":"跳一段舞","ms":"Menari sebentar"}','{"zh-CN":"完成一段自愿的轻松舞蹈。","en":"Complete a voluntary lighthearted dance.","zh-TW":"完成一段自願的輕鬆舞蹈。","ms":"Selesaikan tarian ringan secara sukarela."}','funny','easy','10 minutes',9),
('ten_sweet_lines','{"zh-CN":"说十句温柔的话","en":"Say ten kind lines","zh-TW":"說十句溫柔的話","ms":"Katakan sepuluh kata baik"}','{"zh-CN":"真诚表达十句让对方感受到肯定的话。","en":"Share ten sincere affirmations with your partner.","zh-TW":"真誠表達十句讓對方感受到肯定的話。","ms":"Kongsi sepuluh pujian ikhlas kepada pasangan."}','romantic','easy','15 minutes',10),
('write_letter','{"zh-CN":"写一封情书","en":"Write a love letter","zh-TW":"寫一封情書","ms":"Tulis surat cinta"}','{"zh-CN":"写一封真诚的短信。","en":"Write a sincere short letter.","zh-TW":"寫一封真誠的短信。","ms":"Tulis surat pendek yang ikhlas."}','romantic','normal','30 minutes',11),
('make_memory_album','{"zh-CN":"制作回忆相册","en":"Make a memory album","zh-TW":"製作回憶相冊","ms":"Buat album kenangan"}','{"zh-CN":"整理双方共同认可的回忆。","en":"Arrange memories both partners agree to share.","zh-TW":"整理雙方共同認可的回憶。","ms":"Susun kenangan yang dipersetujui bersama."}','romantic','normal','60 minutes',12),
('make_card','{"zh-CN":"设计一张情侣卡片","en":"Design a couple card","zh-TW":"設計一張情侶卡片","ms":"Reka kad pasangan"}','{"zh-CN":"制作一张温柔的数字卡片或纸卡。","en":"Create a gentle digital or paper card.","zh-TW":"製作一張溫柔的數位卡片或紙卡。","ms":"Cipta kad digital atau kertas yang mesra."}','creative','easy','30 minutes',13),
('make_wallpaper','{"zh-CN":"制作专属手机壁纸","en":"Make a phone wallpaper","zh-TW":"製作專屬手機桌布","ms":"Buat kertas dinding telefon"}','{"zh-CN":"制作双方都接受的手机壁纸草图。","en":"Create a wallpaper sketch both partners approve.","zh-TW":"製作雙方都接受的手機桌布草圖。","ms":"Cipta lakaran kertas dinding yang dipersetujui."}','creative','normal','45 minutes',14),
('write_poem','{"zh-CN":"编写一首小诗","en":"Write a short poem","zh-TW":"編寫一首小詩","ms":"Tulis puisi pendek"}','{"zh-CN":"用温和方式表达一点感受。","en":"Express a feeling gently in a short poem.","zh-TW":"用溫和方式表達一點感受。","ms":"Nyatakan perasaan secara lembut dalam puisi pendek."}','creative','easy','20 minutes',15),
('listen_ten_minutes','{"zh-CN":"认真倾听对方十分钟","en":"Listen attentively for ten minutes","zh-TW":"認真傾聽對方十分鐘","ms":"Dengar dengan teliti selama sepuluh minit"}','{"zh-CN":"不打断地认真倾听并复述理解。","en":"Listen without interruption and reflect understanding.","zh-TW":"不打斷地認真傾聽並複述理解。","ms":"Dengar tanpa memotong dan ringkaskan pemahaman."}','communication','normal','10 minutes',16),
('practice_if_statement','{"zh-CN":"练习非指责式表达","en":"Practice non-blaming language","zh-TW":"練習非指責式表達","ms":"Berlatih bahasa tanpa menyalahkan"}','{"zh-CN":"用感受和需求表达一个实际问题。","en":"Express a real issue using feelings and needs without blame.","zh-TW":"用感受和需求表達一個實際問題。","ms":"Nyatakan isu sebenar menggunakan perasaan dan keperluan tanpa menyalahkan."}','communication','normal','20 minutes',17),
('write_feelings','{"zh-CN":"写下自己的感受","en":"Write personal feelings","zh-TW":"寫下自己的感受","ms":"Tulis perasaan sendiri"}','{"zh-CN":"用私密或共享方式记录感受，完全由作者决定。","en":"Record feelings privately or share by choice.","zh-TW":"用私密或共享方式記錄感受，由作者決定。","ms":"Catat perasaan secara peribadi atau kongsi atas pilihan."}','improvement','normal','20 minutes',18),
('share_need','{"zh-CN":"分享希望被理解的事情","en":"Share something to be understood","zh-TW":"分享希望被理解的事情","ms":"Kongsi perkara yang ingin difahami"}','{"zh-CN":"温和分享一个希望对方理解的需要。","en":"Gently share one need you hope your partner understands.","zh-TW":"溫和分享一個希望對方理解的需要。","ms":"Dengan lembut kongsi satu keperluan yang anda ingin pasangan fahami."}','improvement','normal','20 minutes',19),
('improvement_plan','{"zh-CN":"主动提出改善方案","en":"Propose an improvement plan","zh-TW":"主動提出改善方案","ms":"Cadangkan pelan penambahbaikan"}','{"zh-CN":"提出一个双方可协商的实际改善方案。","en":"Propose a practical improvement plan open to negotiation.","zh-TW":"提出一個雙方可協商的實際改善方案。","ms":"Cadangkan pelan penambahbaikan yang boleh dirunding bersama."}','improvement','normal','30 minutes',20);

insert into public.punishment_templates(
 id,name_i18n,description_i18n,category,difficulty,estimated_duration,sort_order
)
select
 'safe_challenge_'||generate_series,
 jsonb_build_object('zh-CN','安全挑战 '||generate_series,'en','Safe challenge '||generate_series,'zh-TW','安全挑戰 '||generate_series,'ms','Cabaran selamat '||generate_series),
 jsonb_build_object('zh-CN','可编辑、可拒绝且不造成身体、金钱或隐私伤害的挑战。','en','An editable, voluntary challenge with no physical, financial or privacy harm.','zh-TW','可編輯、可拒絕且不造成身體、金錢或隱私傷害的挑戰。','ms','Cabaran sukarela yang boleh diedit dan ditolak tanpa bahaya fizikal, kewangan atau privasi.'),
 (array['household','funny','romantic','creative','game','communication','improvement','custom'])[((generate_series-21)%8)+1],
 (array['easy','normal','hard','epic','custom'])[((generate_series-21)%5)+1],
 '30 minutes',
 generate_series
from generate_series(21,80);

create function private.lock_punishment_couple()
returns uuid language plpgsql security definer set search_path=''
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
  return couple;
end;
$$;

revoke all on function private.lock_punishment_couple() from public,anon,authenticated;

create function public.create_punishment_challenge(
  p_template_id text,
  p_name text,
  p_description text,
  p_category text,
  p_difficulty text,
  p_duration text,
  p_start_date date,
  p_deadline date,
  p_completion_requirements text,
  p_idempotency_key uuid
)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); couple uuid; partner uuid; existing public.punishment_challenges%rowtype; result uuid:=gen_random_uuid();
begin
  if char_length(btrim(coalesce(p_name,''))) not between 1 and 120
     or char_length(coalesce(p_description,''))>2000
     or char_length(coalesce(p_duration,''))>120
     or char_length(coalesce(p_completion_requirements,''))>2000
     or p_category not in ('household','funny','romantic','creative','game','communication','improvement','custom')
     or p_difficulty not in ('easy','normal','hard','epic','custom')
     or p_idempotency_key is null
     or (p_deadline is not null and p_start_date is not null and p_deadline<p_start_date) then
    raise exception 'invalid punishment challenge';
  end if;
  couple:=private.lock_punishment_couple();
  select case when c.first_user=actor then c.second_user else c.first_user end into partner
  from public.couples c where c.id=couple;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||p_idempotency_key::text,0));
  select * into existing
  from public.punishment_challenges c
  where c.creator_user_id=actor and c.idempotency_key=p_idempotency_key;
  if found then
    if existing.couple_id<>couple or existing.name<>btrim(p_name)
       or existing.description<>coalesce(p_description,'')
       or existing.category<>p_category or existing.difficulty<>p_difficulty
       or existing.estimated_duration<>coalesce(p_duration,'') then
      raise exception 'idempotency key already used for a different request';
    end if;
    return existing.id;
  end if;
  insert into public.punishment_challenges(
    id,couple_id,creator_user_id,invited_user_id,template_id,name,description,
    category,difficulty,estimated_duration,start_date,deadline,
    completion_requirements,state,idempotency_key,expires_at
  ) values (
    result,couple,actor,partner,p_template_id,btrim(p_name),coalesce(p_description,''),
    p_category,p_difficulty,coalesce(p_duration,''),p_start_date,p_deadline,
    coalesce(p_completion_requirements,''),'proposed',p_idempotency_key,now()+interval '30 days'
  );
  return result;
end;
$$;

create function public.accept_punishment_challenge(p_challenge_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); challenge public.punishment_challenges%rowtype;
begin
  select * into challenge from public.punishment_challenges c where c.id=p_challenge_id for update;
  if not found or challenge.couple_id not in(select id from public.my_couple())
     or challenge.invited_user_id<>actor or challenge.state<> 'proposed'
     or challenge.expires_at is not null and challenge.expires_at<=now() then
    raise exception 'challenge cannot be accepted';
  end if;
  update public.punishment_challenges set state='accepted',accepted_at=now(),updated_at=now()
    where id=challenge.id;
  update public.punishment_challenges set state='in_progress',start_date=coalesce(start_date,current_date),updated_at=now()
    where id=challenge.id;
end;
$$;

create function public.decline_punishment_challenge(p_challenge_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); challenge public.punishment_challenges%rowtype;
begin
  select * into challenge from public.punishment_challenges c where c.id=p_challenge_id for update;
  if not found or challenge.couple_id not in(select id from public.my_couple())
     or challenge.invited_user_id<>actor or challenge.state<> 'proposed' then
    raise exception 'challenge cannot be declined';
  end if;
  update public.punishment_challenges set state='declined',updated_at=now() where id=challenge.id;
end;
$$;

create function public.submit_punishment_challenge(p_challenge_id uuid,p_text text)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); challenge public.punishment_challenges%rowtype;
begin
  if char_length(btrim(coalesce(p_text,''))) not between 1 and 2000 then
    raise exception 'invalid challenge submission';
  end if;
  select * into challenge from public.punishment_challenges c where c.id=p_challenge_id for update;
  if not found or challenge.couple_id not in(select id from public.my_couple())
     or challenge.invited_user_id<>actor or challenge.state not in('accepted','in_progress','revision_requested') then
    raise exception 'challenge cannot be submitted';
  end if;
  update public.punishment_challenges
  set state='submitted',submission_text=btrim(p_text),submitted_at=now(),updated_at=now()
  where id=challenge.id;
end;
$$;

create function public.complete_punishment_challenge(p_challenge_id uuid,p_review text)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); challenge public.punishment_challenges%rowtype;
begin
  select * into challenge from public.punishment_challenges c where c.id=p_challenge_id for update;
  if not found or challenge.couple_id not in(select id from public.my_couple())
     or challenge.creator_user_id<>actor or challenge.state<> 'submitted' then
    raise exception 'challenge cannot be completed';
  end if;
  update public.punishment_challenges
  set state='completed',review_text=btrim(coalesce(p_review,'')),reviewed_at=now(),completed_at=now(),updated_at=now()
  where id=challenge.id;
end;
$$;

create function public.withdraw_punishment_challenge(p_challenge_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); challenge public.punishment_challenges%rowtype;
begin
  select * into challenge from public.punishment_challenges c where c.id=p_challenge_id for update;
  if not found or challenge.couple_id not in(select id from public.my_couple())
     or actor not in(challenge.creator_user_id,challenge.invited_user_id)
     or challenge.state not in('proposed','accepted','in_progress','submitted') then
    raise exception 'challenge cannot be withdrawn';
  end if;
  update public.punishment_challenges set state='withdrawn',updated_at=now() where id=challenge.id;
end;
$$;

create function public.spin_challenge_wheel(p_wheel_id uuid,p_idempotency_key uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare actor uuid:=auth.uid(); wheel public.challenge_wheels%rowtype; entry public.challenge_wheel_entries%rowtype; prior public.challenge_wheel_spins%rowtype; total integer;
begin
  if p_idempotency_key is null then raise exception 'invalid wheel spin'; end if;
  select * into wheel from public.challenge_wheels w where w.id=p_wheel_id for update;
  if not found or wheel.couple_id not in(select id from public.my_couple()) or not wheel.enabled then
    raise exception 'challenge wheel unavailable';
  end if;
  select * into prior from public.challenge_wheel_spins s
    where s.actor_id=actor and s.idempotency_key=p_idempotency_key;
  if found then return prior.entry_id; end if;
  select sum(weight) into total
  from public.challenge_wheel_entries e
  where e.wheel_id=wheel.id and e.couple_id=wheel.couple_id and e.enabled;
  if coalesce(total,0)=0 then raise exception 'challenge wheel is empty'; end if;
  select * into entry
  from public.challenge_wheel_entries e
  where e.wheel_id=wheel.id and e.couple_id=wheel.couple_id and e.enabled
  order by (random()*1000000)::integer+e.weight desc
  limit 1;
  insert into public.challenge_wheel_spins(wheel_id,couple_id,actor_id,entry_id,idempotency_key)
  values(wheel.id,wheel.couple_id,actor,entry.id,p_idempotency_key);
  return entry.id;
end;
$$;

revoke all on function public.create_punishment_challenge(text,text,text,text,text,text,date,date,text,uuid) from public,anon;
revoke all on function public.accept_punishment_challenge(uuid) from public,anon;
revoke all on function public.decline_punishment_challenge(uuid) from public,anon;
revoke all on function public.submit_punishment_challenge(uuid,text) from public,anon;
revoke all on function public.complete_punishment_challenge(uuid,text) from public,anon;
revoke all on function public.withdraw_punishment_challenge(uuid) from public,anon;
revoke all on function public.spin_challenge_wheel(uuid,uuid) from public,anon;
grant execute on function public.create_punishment_challenge(text,text,text,text,text,text,date,date,text,uuid) to authenticated;
grant execute on function public.accept_punishment_challenge(uuid) to authenticated;
grant execute on function public.decline_punishment_challenge(uuid) to authenticated;
grant execute on function public.submit_punishment_challenge(uuid,text) to authenticated;
grant execute on function public.complete_punishment_challenge(uuid,text) to authenticated;
grant execute on function public.withdraw_punishment_challenge(uuid) to authenticated;
grant execute on function public.spin_challenge_wheel(uuid,uuid) to authenticated;
