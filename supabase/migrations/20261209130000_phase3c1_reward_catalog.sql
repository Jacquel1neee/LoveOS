create or replace function public.can_perform_couple_action(action text)
returns boolean language plpgsql stable security definer set search_path = ''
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
    'rule.propose', 'violation.report', 'punishment.propose', 'repair.initiate',
    'wallet.gift', 'wallet.contribute'
  ) then return false; end if;

  select c.active_modes, c.permission_lead into modes, lead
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
  if action in (
    'mission.create', 'mission.assign', 'mission.publish',
    'mission.review', 'mission.rate', 'mission.complete',
    'reward.create', 'reward.manage'
  ) and lead is not null then
    return lead = actor;
  end if;
  if action = 'repair.initiate' then return 'repair' = any(modes); end if;
  return true;
end;
$$;

create table public.reward_templates (
  id text primary key,
  name_i18n jsonb not null check (jsonb_typeof(name_i18n) = 'object'),
  description_i18n jsonb not null check (jsonb_typeof(description_i18n) = 'object'),
  consent_requirements_i18n jsonb not null check (jsonb_typeof(consent_requirements_i18n) = 'object'),
  category text not null check (category in (
    'daily_affection', 'romantic_activities', 'special_privileges',
    'household_rewards', 'entertainment', 'relationship_repair',
    'game_vouchers', 'virtual_collectibles', 'lifestyle', 'custom_rewards'
  )),
  icon text not null check (icon in (
    'heart', 'coffee', 'book', 'sparkles', 'flower', 'meal', 'film',
    'home', 'calendar', 'gift', 'star', 'camera', 'music', 'message'
  )),
  price_lc integer not null check (price_lc between 1 and 1000000),
  rarity text not null check (rarity in (
    'common', 'uncommon', 'rare', 'epic', 'legendary', 'seasonal', 'limited'
  )),
  requires_consent boolean not null default true,
  enabled boolean not null default true,
  sort_order smallint not null unique
);

create table public.couple_rewards (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  responsible_user_id uuid not null references auth.users(id) on delete cascade,
  source_template_id text references public.reward_templates(id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 1000),
  category text not null check (category in (
    'daily_affection', 'romantic_activities', 'special_privileges',
    'household_rewards', 'entertainment', 'relationship_repair',
    'game_vouchers', 'virtual_collectibles', 'lifestyle', 'custom_rewards'
  )),
  icon text not null check (icon in (
    'heart', 'coffee', 'book', 'sparkles', 'flower', 'meal', 'film',
    'home', 'calendar', 'gift', 'star', 'camera', 'music', 'message'
  )),
  price_lc integer not null check (price_lc between 1 and 1000000),
  stock_quantity integer,
  unlimited_stock boolean not null default true,
  rarity text not null check (rarity in (
    'common', 'uncommon', 'rare', 'epic', 'legendary', 'seasonal', 'limited'
  )),
  is_enabled boolean not null default false,
  starts_on date,
  expires_on date,
  redemption_instructions text not null default '' check (char_length(redemption_instructions) <= 2000),
  fulfillment_requirements text not null default '' check (char_length(fulfillment_requirements) <= 1000),
  requires_consent boolean not null default true,
  consent_requirements text not null default '' check (char_length(consent_requirements) <= 1000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (unlimited_stock and stock_quantity is null)
    or (not unlimited_stock and stock_quantity is not null and stock_quantity between 0 and 1000000)
  ),
  check (expires_on is null or starts_on is null or expires_on >= starts_on),
  check (not requires_consent or char_length(btrim(consent_requirements)) > 0)
);

create index couple_rewards_listing_idx
  on public.couple_rewards(couple_id, archived_at, category, created_at desc);

alter table public.reward_templates enable row level security;
alter table public.couple_rewards enable row level security;
revoke all on public.reward_templates, public.couple_rewards from public, anon, authenticated;
grant select on public.reward_templates, public.couple_rewards to authenticated;

create policy reward_templates_read on public.reward_templates
  for select to authenticated using (enabled and public.is_verified_account());
create policy couple_rewards_read on public.couple_rewards
  for select to authenticated using (
    public.is_verified_account()
    and couple_id in (select id from public.my_couple())
  );

insert into public.reward_templates (
  id, name_i18n, description_i18n, consent_requirements_i18n,
  category, icon, price_lc, rarity, requires_consent, sort_order
)
values
  ('hug_invite', '{"zh-CN":"抱抱邀请券","en":"Hug invitation","zh-TW":"抱抱邀請券","ms":"Jemputan pelukan"}',
   '{"zh-CN":"一张温柔的拥抱邀请，由双方自行决定是否接受。","en":"A gentle hug invitation that either partner may freely accept or decline.","zh-TW":"一張溫柔的擁抱邀請，由雙方自行決定是否接受。","ms":"Jemputan pelukan mesra yang boleh diterima atau ditolak dengan bebas."}',
   '{"zh-CN":"亲密互动完全自愿，任何一方都可以拒绝或随时停止。","en":"Affection is always voluntary; either partner may decline or stop at any time.","zh-TW":"親密互動完全自願，任何一方都可以拒絕或隨時停止。","ms":"Kemesraan sentiasa sukarela; sesiapa boleh menolak atau berhenti pada bila-bila masa."}',
   'daily_affection','heart',50,'common',true,1),
  ('kiss_invite', '{"zh-CN":"亲亲邀请券","en":"Kiss invitation","zh-TW":"親親邀請券","ms":"Jemputan ciuman"}',
   '{"zh-CN":"一份亲吻邀请，不代表对方有接受义务。","en":"A kiss invitation with no obligation to accept.","zh-TW":"一份親吻邀請，不代表對方有接受義務。","ms":"Jemputan ciuman tanpa kewajipan untuk menerimanya."}',
   '{"zh-CN":"亲密互动完全自愿，任何一方都可以拒绝或随时停止。","en":"Affection is always voluntary; either partner may decline or stop at any time.","zh-TW":"親密互動完全自願，任何一方都可以拒絕或隨時停止。","ms":"Kemesraan sentiasa sukarela; sesiapa boleh menolak atau berhenti pada bila-bila masa."}',
   'daily_affection','heart',80,'common',true,2),
  ('head_pat_invite', '{"zh-CN":"摸头邀请券","en":"Head-pat invitation","zh-TW":"摸頭邀請券","ms":"Jemputan usapan kepala"}',
   '{"zh-CN":"一份温柔互动邀请，先确认彼此都舒服。","en":"A gentle invitation; check that you both feel comfortable first.","zh-TW":"一份溫柔互動邀請，先確認彼此都舒服。","ms":"Jemputan mesra; pastikan kedua-duanya selesa dahulu."}',
   '{"zh-CN":"身体接触完全自愿，任何一方都可以拒绝或停止。","en":"Physical contact is voluntary; either partner may decline or stop.","zh-TW":"身體接觸完全自願，任何一方都可以拒絕或停止。","ms":"Sentuhan fizikal adalah sukarela; sesiapa boleh menolak atau berhenti."}',
   'daily_affection','heart',100,'common',true,3),
  ('love_voice_note', '{"zh-CN":"专属撒娇语音","en":"Sweet voice note","zh-TW":"專屬撒嬌語音","ms":"Mesej suara manja"}',
   '{"zh-CN":"录制一段暖心语音，也可以改成文字。","en":"Record a warm voice note, or choose a written message instead.","zh-TW":"錄製一段暖心語音，也可以改成文字。","ms":"Rakam pesanan suara yang mesra, atau pilih mesej bertulis."}',
   '{"zh-CN":"双方可以自由选择形式或拒绝，不需解释。","en":"Either partner may choose another format or decline without explanation.","zh-TW":"雙方可以自由選擇形式或拒絕，不需解釋。","ms":"Sesiapa boleh memilih cara lain atau menolak tanpa perlu memberi alasan."}',
   'daily_affection','music',100,'common',true,4),
  ('bedtime_story', '{"zh-CN":"睡前故事","en":"Bedtime story","zh-TW":"睡前故事","ms":"Cerita sebelum tidur"}',
   '{"zh-CN":"一起选一个轻松的小故事，时间和方式由双方商量。","en":"Choose a calming short story together at a mutually comfortable time.","zh-TW":"一起選一個輕鬆的小故事，時間和方式由雙方商量。","ms":"Pilih cerita ringkas yang menenangkan bersama pada masa yang dipersetujui."}',
   '{"zh-CN":"任何一方都可以改约或拒绝，不影响关系或积分。","en":"Either partner may reschedule or decline without relationship or point consequences.","zh-TW":"任何一方都可以改約或拒絕，不影響關係或點數。","ms":"Sesiapa boleh menjadual semula atau menolak tanpa akibat kepada hubungan atau mata."}',
   'daily_affection','book',150,'common',true,5),
  ('massage_invite', '{"zh-CN":"按摩邀请券","en":"Massage invitation","zh-TW":"按摩邀請券","ms":"Jemputan urutan"}',
   '{"zh-CN":"一份按摩邀请，先讨论时长、力度和界限。","en":"A massage invitation; agree on duration, pressure, and boundaries first.","zh-TW":"一份按摩邀請，先討論時長、力道和界限。","ms":"Jemputan urutan; persetujui tempoh, tekanan dan batas terlebih dahulu."}',
   '{"zh-CN":"身体接触完全自愿，任何一方都可以拒绝或停止。","en":"Physical contact is voluntary; either partner may decline or stop.","zh-TW":"身體接觸完全自願，任何一方都可以拒絕或停止。","ms":"Sentuhan fizikal adalah sukarela; sesiapa boleh menolak atau berhenti."}',
   'daily_affection','heart',200,'uncommon',true,6),
  ('milk_tea_treat', '{"zh-CN":"爱心奶茶","en":"Milk tea treat","zh-TW":"愛心奶茶","ms":"Hidangan teh susu"}',
   '{"zh-CN":"一起选一杯饮品；口味、预算和购买方式先商量。","en":"Pick a drink together and agree on flavor, budget, and who will get it.","zh-TW":"一起選一杯飲品；口味、預算和購買方式先商量。","ms":"Pilih minuman bersama dan persetujui rasa, bajet serta cara mendapatkannya."}',
   '{"zh-CN":"饮品可按双方意愿替换或取消。","en":"The treat may be changed or cancelled by mutual agreement.","zh-TW":"飲品可按雙方意願替換或取消。","ms":"Hidangan boleh ditukar atau dibatalkan dengan persetujuan bersama."}',
   'daily_affection','coffee',300,'uncommon',true,7),
  ('handwritten_letter', '{"zh-CN":"手写情书","en":"Handwritten love letter","zh-TW":"手寫情書","ms":"Surat cinta tulisan tangan"}',
   '{"zh-CN":"写一封真诚的小信，也可以选择电子文字。","en":"Write a thoughtful letter, with a digital note as an equally welcome option.","zh-TW":"寫一封真誠的小信，也可以選擇電子文字。","ms":"Tulis surat yang ikhlas; nota digital juga pilihan yang sama baik."}',
   '{"zh-CN":"内容和分享方式由双方自行决定。","en":"Both partners choose the content and how it is shared.","zh-TW":"內容和分享方式由雙方自行決定。","ms":"Kedua-duanya menentukan kandungan dan cara berkongsi."}',
   'daily_affection','message',300,'uncommon',true,8),
  ('love_breakfast', '{"zh-CN":"爱心早餐","en":"Breakfast together","zh-TW":"愛心早餐","ms":"Sarapan bersama"}',
   '{"zh-CN":"一起准备或选择早餐，考虑饮食偏好与时间安排。","en":"Prepare or choose breakfast together, considering dietary preferences and schedules.","zh-TW":"一起準備或選擇早餐，考慮飲食偏好與時間安排。","ms":"Sediakan atau pilih sarapan bersama dengan mengambil kira pilihan makanan dan jadual."}',
   '{"zh-CN":"安排可随时协商调整，不构成义务。","en":"Plans may be changed together and are not an obligation.","zh-TW":"安排可隨時協商調整，不構成義務。","ms":"Rancangan boleh diubah bersama dan bukan satu kewajipan."}',
   'daily_affection','meal',400,'uncommon',true,9),
  ('love_dinner', '{"zh-CN":"爱心晚餐","en":"Dinner together","zh-TW":"愛心晚餐","ms":"Makan malam bersama"}',
   '{"zh-CN":"一起计划一顿晚餐，菜单、地点与预算都可以商量。","en":"Plan dinner together; menu, location, and budget are open to discussion.","zh-TW":"一起規劃一頓晚餐，菜單、地點與預算都可以商量。","ms":"Rancang makan malam bersama; menu, tempat dan bajet boleh dibincangkan."}',
   '{"zh-CN":"双方可协商改期、换方案或取消。","en":"Either partner may suggest rescheduling, an alternative, or cancellation.","zh-TW":"雙方可協商改期、換方案或取消。","ms":"Sesiapa boleh mencadangkan penjadualan semula, pilihan lain atau pembatalan."}',
   'daily_affection','meal',500,'rare',true,10),
  ('little_surprise', '{"zh-CN":"小惊喜","en":"Small surprise","zh-TW":"小驚喜","ms":"Kejutan kecil"}',
   '{"zh-CN":"准备一份不超出预算、符合对方偏好的小惊喜。","en":"Plan a small, budget-conscious surprise that respects stated preferences.","zh-TW":"準備一份不超出預算、符合對方偏好的小驚喜。","ms":"Rancang kejutan kecil yang mengikut bajet dan menghormati pilihan pasangan."}',
   '{"zh-CN":"惊喜内容先尊重对方的界限与偏好。","en":"Keep the surprise within stated boundaries and preferences.","zh-TW":"驚喜內容先尊重對方的界限與偏好。","ms":"Pastikan kejutan menghormati batas dan pilihan pasangan."}',
   'daily_affection','gift',500,'rare',true,11),
  ('bouquet_invitation', '{"zh-CN":"花束赠礼邀请","en":"Flower bouquet invitation","zh-TW":"花束贈禮邀請","ms":"Jemputan hadiah jambangan bunga"}',
   '{"zh-CN":"讨论是否想收到花、花材偏好和可接受预算。","en":"Ask whether flowers are wanted and agree on preferences and a comfortable budget.","zh-TW":"討論是否想收到花、花材偏好和可接受預算。","ms":"Tanya sama ada bunga diingini dan persetujui pilihan serta bajet yang selesa."}',
   '{"zh-CN":"礼物完全自愿，可拒绝、替换或取消。","en":"Gifts are voluntary and may be declined, changed, or cancelled.","zh-TW":"禮物完全自願，可拒絕、替換或取消。","ms":"Hadiah adalah sukarela dan boleh ditolak, ditukar atau dibatalkan."}',
   'daily_affection','flower',800,'rare',true,12),
  ('date_walk', '{"zh-CN":"散步约会邀请","en":"Walk date invitation","zh-TW":"散步約會邀請","ms":"Jemputan temu janji berjalan"}',
   '{"zh-CN":"邀请一起散步，路线、时长和时间由双方决定。","en":"Invite your partner for a walk; choose route, duration, and time together.","zh-TW":"邀請一起散步，路線、時長和時間由雙方決定。","ms":"Jemput pasangan berjalan; pilih laluan, tempoh dan masa bersama."}',
   '{"zh-CN":"参加完全自愿，任何一方都可以改约或拒绝。","en":"Participation is voluntary; either partner may reschedule or decline.","zh-TW":"參加完全自願，任何一方都可以改約或拒絕。","ms":"Penyertaan adalah sukarela; sesiapa boleh menjadual semula atau menolak."}',
   'romantic_activities','calendar',500,'common',true,13),
  ('romantic_picnic', '{"zh-CN":"浪漫野餐邀请","en":"Picnic invitation","zh-TW":"浪漫野餐邀請","ms":"Jemputan berkelah"}',
   '{"zh-CN":"共同决定地点、食物、天气备用方案和预算。","en":"Choose the place, food, weather backup, and budget together.","zh-TW":"共同決定地點、食物、天氣備案和預算。","ms":"Pilih tempat, makanan, pelan cuaca dan bajet bersama."}',
   '{"zh-CN":"活动可随时调整或取消，不构成义务。","en":"The activity may be changed or cancelled and creates no obligation.","zh-TW":"活動可隨時調整或取消，不構成義務。","ms":"Aktiviti boleh diubah atau dibatalkan dan tidak mewujudkan kewajipan."}',
   'romantic_activities','meal',800,'uncommon',true,14),
  ('date_location_choice', '{"zh-CN":"约会地点选择权","en":"Choose our date location","zh-TW":"約會地點選擇權","ms":"Pilihan tempat temu janji"}',
   '{"zh-CN":"提出一个双方都方便且符合预算的约会地点。","en":"Suggest a date location that works for both partners and the agreed budget.","zh-TW":"提出一個雙方都方便且符合預算的約會地點。","ms":"Cadangkan tempat temu janji yang sesuai untuk kedua-duanya dan bajet bersama."}',
   '{"zh-CN":"双方共同确认地点、预算与安排。","en":"Both partners agree on the location, budget, and plan.","zh-TW":"雙方共同確認地點、預算與安排。","ms":"Kedua-duanya bersetuju tentang tempat, bajet dan rancangan."}',
   'romantic_activities','calendar',1000,'rare',true,15),
  ('stargazing_evening', '{"zh-CN":"星空夜谈","en":"Stargazing evening","zh-TW":"星空夜談","ms":"Malam melihat bintang"}',
   '{"zh-CN":"一起安排轻松的观星或夜间聊天，照顾安全与天气。","en":"Plan a relaxed stargazing or evening chat, considering safety and weather.","zh-TW":"一起安排輕鬆的觀星或夜間聊天，留意安全與天氣。","ms":"Rancang aktiviti melihat bintang atau berbual malam dengan mengambil kira keselamatan dan cuaca."}',
   '{"zh-CN":"双方都觉得舒适时再参加。","en":"Join only when both partners feel comfortable.","zh-TW":"雙方都覺得舒服時再參加。","ms":"Sertai hanya apabila kedua-duanya berasa selesa."}',
   'romantic_activities','star',800,'uncommon',true,16),
  ('couple_photo_walk', '{"zh-CN":"共同拍照散步","en":"Photo walk together","zh-TW":"一起拍照散步","ms":"Jalan-jalan dan bergambar bersama"}',
   '{"zh-CN":"一起拍摄喜欢的风景；分享照片前先征求同意。","en":"Take photos of places you enjoy and ask before sharing any image.","zh-TW":"一起拍攝喜歡的風景；分享照片前先徵求同意。","ms":"Ambil gambar tempat yang disukai dan minta izin sebelum berkongsi."}',
   '{"zh-CN":"拍摄和分享都需要双方同意。","en":"Both taking and sharing photos require mutual consent.","zh-TW":"拍攝和分享都需要雙方同意。","ms":"Mengambil dan berkongsi gambar memerlukan persetujuan bersama."}',
   'romantic_activities','camera',500,'common',true,17),
  ('memory_album_time', '{"zh-CN":"共同回忆相册","en":"Make a memory album","zh-TW":"共同回憶相簿","ms":"Bina album kenangan"}',
   '{"zh-CN":"共同挑选愿意保存的回忆；每个人都可以跳过任何内容。","en":"Choose memories to keep together; either partner may skip any item.","zh-TW":"共同挑選願意保存的回憶；每個人都可以略過任何內容。","ms":"Pilih kenangan untuk disimpan bersama; sesiapa boleh melangkau mana-mana item."}',
   '{"zh-CN":"仅保存双方都同意的内容。","en":"Keep only content both partners agree to include.","zh-TW":"僅保存雙方都同意的內容。","ms":"Simpan hanya kandungan yang dipersetujui kedua-duanya."}',
   'romantic_activities','camera',1000,'rare',true,18),
  ('dinner_choice', '{"zh-CN":"晚餐选择权","en":"Choose dinner","zh-TW":"晚餐選擇權","ms":"Pilih makan malam"}',
   '{"zh-CN":"提出晚餐想法，食物偏好、过敏和预算优先考虑。","en":"Suggest dinner while respecting dietary preferences, allergies, and budget.","zh-TW":"提出晚餐想法，優先考慮飲食偏好、過敏和預算。","ms":"Cadangkan makan malam sambil menghormati pilihan makanan, alahan dan bajet."}',
   '{"zh-CN":"最终安排需要双方同意。","en":"Both partners must agree on the final plan.","zh-TW":"最終安排仍需雙方同意。","ms":"Rancangan akhir tetap memerlukan persetujuan kedua-duanya."}',
   'special_privileges','meal',500,'common',true,19),
  ('movie_choice', '{"zh-CN":"电影选择权","en":"Choose a movie","zh-TW":"電影選擇權","ms":"Pilih filem"}',
   '{"zh-CN":"提出一部电影或节目，双方可一起选择观看方式。","en":"Suggest a movie or show and choose together how to watch it.","zh-TW":"提出一部電影或節目，雙方可一起選擇觀看方式。","ms":"Cadangkan filem atau rancangan dan pilih cara menontonnya bersama."}',
   '{"zh-CN":"双方可改选其他内容或时间。","en":"Either partner may suggest a different title or time.","zh-TW":"雙方可改選其他內容或時間。","ms":"Sesiapa boleh mencadangkan tajuk atau masa lain."}',
   'special_privileges','film',600,'common',true,20),
  ('game_time_invite', '{"zh-CN":"游戏时间邀请","en":"Game time invitation","zh-TW":"遊戲時間邀請","ms":"Jemputan masa bermain"}',
   '{"zh-CN":"一起商量一个双方都愿意的游戏与时长。","en":"Agree on a game and duration that both partners enjoy.","zh-TW":"一起商量一款雙方都願意玩的遊戲與時長。","ms":"Persetujui permainan dan tempoh yang kedua-duanya suka."}',
   '{"zh-CN":"游戏和时长均需双方同意，可随时停止。","en":"The game and duration require mutual agreement; either partner may stop.","zh-TW":"遊戲和時長均需雙方同意，可隨時停止。","ms":"Permainan dan tempoh memerlukan persetujuan bersama; sesiapa boleh berhenti."}',
   'special_privileges','star',500,'common',true,21),
  ('housework_swap_invite', '{"zh-CN":"家务互换邀请","en":"Household task swap","zh-TW":"家務互換邀請","ms":"Jemputan bertukar tugas rumah"}',
   '{"zh-CN":"讨论一次双方认可且公平的家务互换。","en":"Discuss a fair household task swap that both partners agree to.","zh-TW":"討論一次雙方認可且公平的家務互換。","ms":"Bincangkan pertukaran tugas rumah yang adil dan dipersetujui bersama."}',
   '{"zh-CN":"任何人都可以拒绝或提出替代方案，不产生惩罚。","en":"Either partner may decline or suggest an alternative without penalty.","zh-TW":"任何人都可以拒絕或提出替代方案，不產生懲罰。","ms":"Sesiapa boleh menolak atau mencadangkan pilihan lain tanpa penalti."}',
   'special_privileges','home',600,'uncommon',true,22),
  ('weekend_activity_choice', '{"zh-CN":"周末活动选择权","en":"Choose a weekend activity","zh-TW":"週末活動選擇權","ms":"Pilih aktiviti hujung minggu"}',
   '{"zh-CN":"提出一个适合双方时间、精力与预算的周末活动。","en":"Suggest a weekend activity that fits available schedules, energy, and budget.","zh-TW":"提出一個適合雙方時間、精力與預算的週末活動。","ms":"Cadangkan aktiviti hujung minggu yang sesuai dengan masa, tenaga dan bajet kedua-duanya."}',
   '{"zh-CN":"双方共同决定是否参加以及活动安排。","en":"Both partners decide whether to join and how to plan it.","zh-TW":"雙方共同決定是否參加以及活動安排。","ms":"Kedua-duanya menentukan sama ada mahu menyertai dan cara merancangnya."}',
   'special_privileges','calendar',800,'uncommon',true,23),
  ('one_day_care_plan', '{"zh-CN":"一日宠爱计划","en":"A day of thoughtful care","zh-TW":"一日寵愛計畫","ms":"Sehari penuh perhatian"}',
   '{"zh-CN":"共同设计一天轻松、贴合偏好的关怀安排。","en":"Plan a relaxed day of care around the preferences you both share.","zh-TW":"共同設計一天輕鬆、符合偏好的關懷安排。","ms":"Rancang hari yang santai dan penuh perhatian berdasarkan pilihan bersama."}',
   '{"zh-CN":"安排必须尊重休息、隐私和个人界限。","en":"Plans must respect rest, privacy, and personal boundaries.","zh-TW":"安排必須尊重休息、隱私和個人界限。","ms":"Rancangan mesti menghormati rehat, privasi dan batas peribadi."}',
   'special_privileges','heart',1500,'rare',true,24),
  ('mystery_wish_invite', '{"zh-CN":"神秘愿望邀请","en":"Mystery wish invitation","zh-TW":"神祕願望邀請","ms":"Jemputan hajat misteri"}',
   '{"zh-CN":"先确认愿望主题与边界，再由双方决定是否继续。","en":"Agree on a wish theme and boundaries before deciding together whether to continue.","zh-TW":"先確認願望主題與界限，再由雙方決定是否繼續。","ms":"Persetujui tema dan batas hajat sebelum memutuskan bersama untuk meneruskan."}',
   '{"zh-CN":"不包含任何默认承诺；任何一方都可以拒绝。","en":"There is no implied promise; either partner may decline.","zh-TW":"不包含任何預設承諾；任何一方都可以拒絕。","ms":"Tiada janji tersirat; sesiapa boleh menolak."}',
   'special_privileges','gift',2000,'epic',true,25),
  ('romantic_surprise_invite', '{"zh-CN":"浪漫惊喜邀请","en":"Romantic surprise invitation","zh-TW":"浪漫驚喜邀請","ms":"Jemputan kejutan romantik"}',
   '{"zh-CN":"一起协商惊喜范围、偏好与预算，再决定是否安排。","en":"Discuss the surprise, preferences, and budget together before making plans.","zh-TW":"一起協商驚喜範圍、偏好與預算，再決定是否安排。","ms":"Bincangkan kejutan, pilihan dan bajet bersama sebelum membuat rancangan."}',
   '{"zh-CN":"惊喜必须尊重个人界限，双方可以随时更改安排。","en":"The surprise must respect personal boundaries and may be changed at any time.","zh-TW":"驚喜必須尊重個人界限，雙方可以隨時更改安排。","ms":"Kejutan mesti menghormati batas peribadi dan boleh diubah pada bila-bila masa."}',
   'special_privileges','sparkles',3000,'legendary',true,26),
  ('tidy_workspace_help', '{"zh-CN":"整理空间陪伴","en":"Tidy-up support","zh-TW":"整理空間陪伴","ms":"Teman mengemas ruang"}',
   '{"zh-CN":"一起整理一个双方同意的空间，不翻看私人内容。","en":"Tidy a mutually chosen space together without opening private belongings.","zh-TW":"一起整理一個雙方同意的空間，不翻看私人內容。","ms":"Kemas ruang yang dipersetujui bersama tanpa melihat barang peribadi."}',
   '{"zh-CN":"范围和参与方式由双方事先同意。","en":"Both partners agree on the scope and participation beforehand.","zh-TW":"範圍和參與方式由雙方事先同意。","ms":"Kedua-duanya bersetuju tentang skop dan cara penyertaan terlebih dahulu."}',
   'household_rewards','home',300,'common',true,27),
  ('plant_care_together', '{"zh-CN":"一起照顾植物","en":"Care for a plant together","zh-TW":"一起照顧植物","ms":"Jaga tanaman bersama"}',
   '{"zh-CN":"选一株双方都喜欢的植物，一起照料或了解养护方法。","en":"Choose a plant you both like and care for it or learn about it together.","zh-TW":"選一株雙方都喜歡的植物，一起照料或了解養護方法。","ms":"Pilih tanaman yang disukai bersama dan jaga atau pelajari cara menjaganya."}',
   '{"zh-CN":"照料计划可协商调整，不转化为强制家务。","en":"The care plan is adjustable and does not create a forced chore.","zh-TW":"照料計畫可協商調整，不轉化為強制家務。","ms":"Rancangan penjagaan boleh diubah dan bukan tugas paksa."}',
   'household_rewards','flower',300,'common',true,28),
  ('shared_meal_prep', '{"zh-CN":"共同准备一餐","en":"Prepare a meal together","zh-TW":"共同準備一餐","ms":"Sediakan hidangan bersama"}',
   '{"zh-CN":"一起准备简单的一餐，照顾饮食需求与时间。","en":"Prepare a simple meal together while respecting dietary needs and time.","zh-TW":"一起準備簡單的一餐，照顧飲食需求與時間。","ms":"Sediakan hidangan ringkas bersama sambil menghormati keperluan makanan dan masa."}',
   '{"zh-CN":"双方可以调整分工或改选其他安排。","en":"Either partner may adjust tasks or choose another plan.","zh-TW":"雙方可以調整分工或改選其他安排。","ms":"Sesiapa boleh mengubah tugas atau memilih rancangan lain."}',
   'household_rewards','meal',400,'uncommon',true,29),
  ('home_comfort_refresh', '{"zh-CN":"居家舒适小改造","en":"Small home comfort refresh","zh-TW":"居家舒適小改造","ms":"Sentuhan keselesaan rumah"}',
   '{"zh-CN":"挑选一个低成本的小改变，让共同空间更舒适。","en":"Choose one low-cost change to make a shared space more comfortable.","zh-TW":"挑選一個低成本的小改變，讓共同空間更舒適。","ms":"Pilih satu perubahan kos rendah untuk menjadikan ruang bersama lebih selesa."}',
   '{"zh-CN":"采购与布置决定需双方同意。","en":"Both partners agree before buying or rearranging anything.","zh-TW":"採購與布置決定需雙方同意。","ms":"Kedua-duanya bersetuju sebelum membeli atau mengubah susun atur."}',
   'household_rewards','home',700,'uncommon',true,30),
  ('household_task_planning', '{"zh-CN":"家务计划共创","en":"Plan household tasks together","zh-TW":"家務計畫共創","ms":"Rancang tugas rumah bersama"}',
   '{"zh-CN":"共同整理家务清单并公平分配，避免单方面增加责任。","en":"Create a fair household list together without assigning extra work unilaterally.","zh-TW":"共同整理家務清單並公平分配，避免單方面增加責任。","ms":"Bina senarai tugas rumah yang adil bersama tanpa menambah beban sebelah pihak."}',
   '{"zh-CN":"分工必须由双方自愿同意并可重新讨论。","en":"Any task split must be voluntary and open to renegotiation.","zh-TW":"分工必須由雙方自願同意並可重新討論。","ms":"Pembahagian tugas mestilah sukarela dan boleh dibincangkan semula."}',
   'household_rewards','calendar',500,'uncommon',true,31),
  ('shared_playlist', '{"zh-CN":"共同歌单时光","en":"Make a shared playlist","zh-TW":"共同歌單時光","ms":"Bina senarai lagu bersama"}',
   '{"zh-CN":"各自挑选喜欢的歌曲，分享范围由双方决定。","en":"Choose songs you enjoy and decide together how the playlist is shared.","zh-TW":"各自挑選喜歡的歌曲，分享範圍由雙方決定。","ms":"Pilih lagu yang disukai dan tentukan bersama cara berkongsi senarai."}',
   '{"zh-CN":"分享内容由双方选择，不需公开个人账号。","en":"Sharing is optional; personal accounts never need to be made public.","zh-TW":"分享內容由雙方選擇，不需公開個人帳號。","ms":"Perkongsian adalah pilihan; akaun peribadi tidak perlu didedahkan."}',
   'entertainment','music',250,'common',false,32),
  ('movie_night', '{"zh-CN":"家庭电影院","en":"Home movie night","zh-TW":"家庭電影院","ms":"Malam wayang di rumah"}',
   '{"zh-CN":"共同选一部影片和合适的观看时间。","en":"Choose a movie and a comfortable time to watch together.","zh-TW":"共同選一部影片和合適的觀看時間。","ms":"Pilih filem dan masa yang selesa untuk ditonton bersama."}',
   '{"zh-CN":"双方都可以改选影片或时间。","en":"Either partner may suggest another movie or time.","zh-TW":"雙方都可以改選影片或時間。","ms":"Sesiapa boleh mencadangkan filem atau masa lain."}',
   'entertainment','film',500,'common',true,33),
  ('board_game_evening', '{"zh-CN":"双人桌游之夜","en":"Two-player game night","zh-TW":"雙人桌遊之夜","ms":"Malam permainan berdua"}',
   '{"zh-CN":"选择一款双方都感兴趣的桌游或轻松小游戏。","en":"Pick a board or casual game that both partners are interested in.","zh-TW":"選擇一款雙方都感興趣的桌遊或輕鬆小遊戲。","ms":"Pilih permainan papan atau santai yang diminati kedua-duanya."}',
   '{"zh-CN":"游戏过程保持轻松，任何一方都可停止。","en":"Keep it relaxed; either partner may stop at any time.","zh-TW":"遊戲過程保持輕鬆，任何一方都可停止。","ms":"Pastikan suasana santai; sesiapa boleh berhenti pada bila-bila masa."}',
   'entertainment','star',500,'common',true,34),
  ('karaoke_invite', '{"zh-CN":"一起唱歌邀请","en":"Karaoke invitation","zh-TW":"一起唱歌邀請","ms":"Jemputan karaoke"}',
   '{"zh-CN":"一起选几首喜欢的歌，唱歌或只听歌都可以。","en":"Choose a few favorite songs; singing or simply listening are both welcome.","zh-TW":"一起選幾首喜歡的歌，唱歌或只聽歌都可以。","ms":"Pilih beberapa lagu kegemaran; menyanyi atau mendengar sahaja pun boleh."}',
   '{"zh-CN":"不想唱歌时可以只听或改做其他活动。","en":"Anyone may listen instead or choose another activity.","zh-TW":"不想唱歌時可以只聽或改做其他活動。","ms":"Sesiapa boleh mendengar sahaja atau memilih aktiviti lain."}',
   'entertainment','music',600,'uncommon',true,35),
  ('cooperative_game_invite', '{"zh-CN":"双人合作游戏","en":"Co-op game invitation","zh-TW":"雙人合作遊戲","ms":"Jemputan permainan koperatif"}',
   '{"zh-CN":"选一款适合双方时间与设备的合作游戏。","en":"Choose a cooperative game that fits the available time and devices.","zh-TW":"選一款適合雙方時間與設備的合作遊戲。","ms":"Pilih permainan kerjasama yang sesuai dengan masa dan peranti kedua-duanya."}',
   '{"zh-CN":"双方可以随时退出或换成其他活动。","en":"Either partner may stop or switch to another activity at any time.","zh-TW":"雙方可以隨時退出或換成其他活動。","ms":"Sesiapa boleh berhenti atau beralih kepada aktiviti lain pada bila-bila masa."}',
   'entertainment','star',500,'common',true,36),
  ('dessert_tasting', '{"zh-CN":"甜点分享时光","en":"Dessert tasting","zh-TW":"甜點分享時光","ms":"Masa merasa pencuci mulut"}',
   '{"zh-CN":"一起挑选适合双方口味与饮食需求的甜点。","en":"Choose a dessert that suits both tastes and dietary needs.","zh-TW":"一起挑選適合雙方口味與飲食需求的甜點。","ms":"Pilih pencuci mulut yang sesuai dengan cita rasa dan keperluan makanan kedua-duanya."}',
   '{"zh-CN":"甜点和预算都可协商替换。","en":"Dessert and budget may be changed together.","zh-TW":"甜點和預算都可協商替換。","ms":"Pencuci mulut dan bajet boleh diubah bersama."}',
   'entertainment','coffee',700,'uncommon',true,37),
  ('apology_theme_card', '{"zh-CN":"道歉主题卡","en":"Apology reflection card","zh-TW":"道歉主題卡","ms":"Kad refleksi permohonan maaf"}',
   '{"zh-CN":"用一张卡片表达自己的感受与承担，不要求对方原谅。","en":"Use a card to express feelings and accountability without asking for forgiveness.","zh-TW":"用一張卡片表達自己的感受與承擔，不要求對方原諒。","ms":"Gunakan kad untuk menyatakan perasaan dan tanggungjawab tanpa meminta kemaafan."}',
   '{"zh-CN":"对方无需回应、接受道歉或原谅。","en":"The recipient owes no response, acceptance, or forgiveness.","zh-TW":"對方無需回應、接受道歉或原諒。","ms":"Penerima tidak perlu membalas, menerima atau memaafkan."}',
   'relationship_repair','message',300,'common',true,38),
  ('ceasefire_memory_card', '{"zh-CN":"停战纪念卡","en":"Pause and reconnect card","zh-TW":"停戰紀念卡","ms":"Kad berhenti seketika"}',
   '{"zh-CN":"提出一起暂停争论、照顾情绪并在双方准备好时再沟通。","en":"Invite a pause and a later conversation when both partners feel ready.","zh-TW":"提出一起暫停爭論、照顧情緒並在雙方準備好時再溝通。","ms":"Jemput untuk berehat dan berbual semula apabila kedua-duanya bersedia."}',
   '{"zh-CN":"任何一方都可以选择休息或不继续谈话。","en":"Either partner may rest or choose not to continue the conversation.","zh-TW":"任何一方都可以選擇休息或不繼續談話。","ms":"Sesiapa boleh berehat atau memilih untuk tidak meneruskan perbualan."}',
   'relationship_repair','heart',300,'common',true,39),
  ('listening_invite', '{"zh-CN":"倾听主题卡","en":"Listening invitation","zh-TW":"傾聽主題卡","ms":"Jemputan untuk mendengar"}',
   '{"zh-CN":"邀请一段以倾听为主的交流，不要求立即解决问题。","en":"Invite a listening-focused conversation without requiring an immediate solution.","zh-TW":"邀請一段以傾聽為主的交流，不要求立即解決問題。","ms":"Jemput perbualan yang mengutamakan mendengar tanpa memaksa penyelesaian segera."}',
   '{"zh-CN":"分享与回应的范围由双方决定。","en":"Both partners decide what to share and how to respond.","zh-TW":"分享與回應的範圍由雙方決定。","ms":"Kedua-duanya menentukan perkara yang dikongsi dan cara memberi respons."}',
   'relationship_repair','message',300,'common',true,40),
  ('comfort_note', '{"zh-CN":"安慰主题卡","en":"Comfort note","zh-TW":"安慰主題卡","ms":"Nota sokongan"}',
   '{"zh-CN":"写下温柔支持的话，也可以先询问对方需要哪种支持。","en":"Share a kind note or first ask what kind of support would feel helpful.","zh-TW":"寫下溫柔支持的話，也可以先詢問對方需要哪種支持。","ms":"Kongsi nota yang baik atau tanya dahulu bentuk sokongan yang diperlukan."}',
   '{"zh-CN":"先询问对方是否愿意收到建议、陪伴或空间。","en":"Ask whether advice, company, or space would be welcome.","zh-TW":"先詢問對方是否願意收到建議、陪伴或空間。","ms":"Tanya sama ada nasihat, teman atau ruang peribadi dialu-alukan."}',
   'relationship_repair','heart',200,'common',true,41),
  ('reconnect_date_invite', '{"zh-CN":"重新约会邀请","en":"Reconnect date invitation","zh-TW":"重新約會邀請","ms":"Jemputan temu janji semula"}',
   '{"zh-CN":"邀请一次轻松的共同活动，重点是舒服相处而非解决争执。","en":"Invite a relaxed activity focused on comfortable company, not resolving a dispute.","zh-TW":"邀請一次輕鬆的共同活動，重點是舒服相處而非解決爭執。","ms":"Jemput aktiviti santai yang mengutamakan kebersamaan, bukan menyelesaikan pertikaian."}',
   '{"zh-CN":"是否参加、谈什么和何时结束由双方决定。","en":"Both partners decide whether to join, what to discuss, and when to stop.","zh-TW":"是否參加、談什麼和何時結束由雙方決定。","ms":"Kedua-duanya menentukan sama ada mahu menyertai, topik dan bila hendak berhenti."}',
   'relationship_repair','calendar',1000,'rare',true,42),
  ('shared_growth_card', '{"zh-CN":"共同成长纪念卡","en":"Shared growth card","zh-TW":"共同成長紀念卡","ms":"Kad perkembangan bersama"}',
   '{"zh-CN":"记录一件双方愿意认可的小小进步。","en":"Celebrate one small step forward that both partners are comfortable recognizing.","zh-TW":"記錄一件雙方願意肯定的小小進步。","ms":"Raikan satu kemajuan kecil yang selesa diakui bersama."}',
   '{"zh-CN":"不比较、不打分，也不要求任何人承诺改变。","en":"No ranking, scoring, or demand for a promise to change.","zh-TW":"不比較、不打分，也不要求任何人承諾改變。","ms":"Tiada perbandingan, markah atau tuntutan janji untuk berubah."}',
   'relationship_repair','star',500,'uncommon',true,43),
  ('memory_card', '{"zh-CN":"回忆纪念卡","en":"Memory card","zh-TW":"回憶紀念卡","ms":"Kad kenangan"}',
   '{"zh-CN":"选一段双方都愿意回想的美好回忆。","en":"Recall a positive memory that both partners want to revisit.","zh-TW":"選一段雙方都願意回想的美好回憶。","ms":"Kenang semula memori positif yang ingin dikongsi bersama."}',
   '{"zh-CN":"任何回忆都可以跳过，不需要分享私人资料。","en":"Either partner may skip any memory; no private data needs to be shared.","zh-TW":"任何回憶都可以略過，不需要分享私人資料。","ms":"Sesiapa boleh melangkau mana-mana kenangan; tiada data peribadi perlu dikongsi."}',
   'relationship_repair','heart',500,'uncommon',true,44),
  ('relationship_repair_invite', '{"zh-CN":"共同成长邀请","en":"Grow together invitation","zh-TW":"共同成長邀請","ms":"Jemputan berkembang bersama"}',
   '{"zh-CN":"邀请一起挑选一个轻松、具体且双方认可的小目标。","en":"Choose one gentle, practical goal that both partners agree feels worthwhile.","zh-TW":"邀請一起挑選一個輕鬆、具體且雙方認可的小目標。","ms":"Pilih matlamat kecil yang praktikal dan dipersetujui kedua-duanya."}',
   '{"zh-CN":"目标必须自愿、可调整，不作为惩罚或评判依据。","en":"Goals are voluntary and adjustable, never punishments or judgments.","zh-TW":"目標必須自願、可調整，不作為懲罰或評判依據。","ms":"Matlamat adalah sukarela dan boleh diubah, bukan hukuman atau penilaian."}',
   'relationship_repair','sparkles',800,'rare',true,45),
  ('extension_request_voucher', '{"zh-CN":"任务延期申请券","en":"Task extension request","zh-TW":"任務延期申請券","ms":"Permohonan lanjutan tugas"}',
   '{"zh-CN":"用于提出延期请求；仍须按照任务规则获得伴侣批准。","en":"A prompt to request an extension; existing partner approval rules still apply.","zh-TW":"用於提出延期請求；仍須依照任務規則取得伴侶批准。","ms":"Untuk memohon lanjutan; kelulusan pasangan tetap diperlukan."}',
   '{"zh-CN":"不自动更改截止日期，也不绕过伴侣批准。","en":"Does not change a deadline automatically or bypass partner approval.","zh-TW":"不會自動更改截止日期，也不會繞過伴侶批准。","ms":"Tidak mengubah tarikh akhir secara automatik atau memintas kelulusan pasangan."}',
   'game_vouchers','calendar',400,'uncommon',true,46),
  ('retry_request_voucher', '{"zh-CN":"任务重试申请券","en":"Task retry request","zh-TW":"任務重試申請券","ms":"Permohonan cuba semula tugas"}',
   '{"zh-CN":"表达重新尝试的请求；不会恢复已完成任务或重复发放奖励。","en":"Request another attempt; this does not reopen completed tasks or repeat rewards.","zh-TW":"表達重新嘗試的請求；不會恢復已完成任務或重複發放獎勵。","ms":"Memohon percubaan lain; tugas siap tidak dibuka semula dan ganjaran tidak digandakan."}',
   '{"zh-CN":"是否接受请求由双方按照实际任务规则决定。","en":"Any request remains subject to the existing task rules and partner agreement.","zh-TW":"是否接受請求由雙方依照實際任務規則決定。","ms":"Permohonan tertakluk pada peraturan tugas dan persetujuan pasangan."}',
   'game_vouchers','sparkles',400,'uncommon',true,47),
  ('game_pause_request', '{"zh-CN":"休息时间提议","en":"Suggest a game break","zh-TW":"休息時間提議","ms":"Cadangan rehat permainan"}',
   '{"zh-CN":"提出一起暂停游戏活动的建议，尊重双方需要。","en":"Suggest a pause from game activities while respecting different needs.","zh-TW":"提出一起暫停遊戲活動的建議，尊重雙方需要。","ms":"Cadangkan rehat daripada aktiviti permainan sambil menghormati keperluan bersama."}',
   '{"zh-CN":"任何一方都可以独立暂停，不必使用或购买此奖励。","en":"Either partner may pause independently; this reward is never needed to take a break.","zh-TW":"任何一方都可以獨立暫停，不必使用或購買此獎勵。","ms":"Sesiapa boleh berehat sendiri; ganjaran ini tidak diperlukan untuk berhenti seketika."}',
   'game_vouchers','heart',300,'common',true,48),
  ('mission_cooperation_invite', '{"zh-CN":"任务协作邀请","en":"Mission co-op invitation","zh-TW":"任務協作邀請","ms":"Jemputan bekerjasama dalam misi"}',
   '{"zh-CN":"邀请伴侣一起讨论一个任务的可行协作方式。","en":"Invite your partner to discuss a practical way to collaborate on a task.","zh-TW":"邀請伴侶一起討論任務可行的協作方式。","ms":"Jemput pasangan berbincang cara praktikal untuk bekerjasama dalam tugas."}',
   '{"zh-CN":"任务分工和接受与否仍遵循现有授权与同意规则。","en":"Task assignment and participation remain subject to existing permissions and consent.","zh-TW":"任務分工和是否參與仍遵循現有授權與同意規則。","ms":"Pembahagian dan penyertaan tugas tetap tertakluk pada kebenaran dan persetujuan sedia ada."}',
   'game_vouchers','message',500,'uncommon',true,49),
  ('virtual_sticker_pack', '{"zh-CN":"装饰贴纸包","en":"Decorative sticker pack","zh-TW":"裝飾貼紙包","ms":"Pek pelekat hiasan"}',
   '{"zh-CN":"一组仅供界面装饰的虚拟贴纸，不代表真实物品。","en":"A virtual decorative sticker set with no physical value.","zh-TW":"一組僅供介面裝飾的虛擬貼紙，不代表真實物品。","ms":"Set pelekat maya hiasan tanpa nilai fizikal."}',
   '{"zh-CN":"不包含个人资料或照片。","en":"Does not include personal data or photographs.","zh-TW":"不包含個人資料或照片。","ms":"Tidak mengandungi data peribadi atau foto."}',
   'virtual_collectibles','sparkles',150,'common',false,50),
  ('virtual_flowers', '{"zh-CN":"虚拟花束","en":"Virtual flowers","zh-TW":"虛擬花束","ms":"Bunga maya"}',
   '{"zh-CN":"一束纯数字装饰花，不代表可以兑换的实物。","en":"A digital decorative bouquet with no physical redemption value.","zh-TW":"一束純數位裝飾花，不代表可兌換的實物。","ms":"Jambangan hiasan digital tanpa nilai penebusan fizikal."}',
   '{"zh-CN":"仅为虚拟装饰，不涉及现实礼物义务。","en":"Decorative only; it creates no obligation to provide a real gift.","zh-TW":"僅為虛擬裝飾，不涉及現實禮物義務。","ms":"Hiasan sahaja; tidak mewujudkan kewajipan memberi hadiah sebenar."}',
   'virtual_collectibles','flower',300,'common',false,51),
  ('profile_decoration', '{"zh-CN":"个人资料装饰","en":"Profile decoration","zh-TW":"個人資料裝飾","ms":"Hiasan profil"}',
   '{"zh-CN":"用于个人资料页面的虚拟装饰主题。","en":"A virtual decorative accent for a profile page.","zh-TW":"用於個人資料頁面的虛擬裝飾主題。","ms":"Aksen hiasan maya untuk halaman profil."}',
   '{"zh-CN":"装饰不会改变隐私或账户权限。","en":"Decoration does not change privacy or account permissions.","zh-TW":"裝飾不會改變隱私或帳戶權限。","ms":"Hiasan tidak mengubah privasi atau kebenaran akaun."}',
   'virtual_collectibles','star',500,'uncommon',false,52),
  ('couple_theme', '{"zh-CN":"情侣空间主题","en":"Couple space theme","zh-TW":"情侶空間主題","ms":"Tema ruang pasangan"}',
   '{"zh-CN":"为共享空间选择一个双方都喜欢的虚拟外观。","en":"Choose a shared visual theme that both partners enjoy.","zh-TW":"為共享空間選擇一個雙方都喜歡的虛擬外觀。","ms":"Pilih tema visual ruang bersama yang disukai kedua-duanya."}',
   '{"zh-CN":"双方都可以随时恢复原来的主题。","en":"Either partner may return to the previous theme at any time.","zh-TW":"雙方都可以隨時恢復原本的主題。","ms":"Sesiapa boleh kembali kepada tema sebelumnya pada bila-bila masa."}',
   'virtual_collectibles','sparkles',1200,'rare',false,53),
  ('seasonal_collectible', '{"zh-CN":"季节限定收藏","en":"Seasonal collectible","zh-TW":"季節限定收藏","ms":"Koleksi bermusim"}',
   '{"zh-CN":"仅供数字展示的季节性收藏，不具现实或现金价值。","en":"A seasonal digital display collectible with no cash or physical value.","zh-TW":"僅供數位展示的季節收藏，不具現實或現金價值。","ms":"Koleksi paparan digital bermusim tanpa nilai tunai atau fizikal."}',
   '{"zh-CN":"仅为装饰，不影响账户权益。","en":"Decorative only and does not affect account entitlements.","zh-TW":"僅為裝飾，不影響帳戶權益。","ms":"Hiasan sahaja dan tidak menjejaskan hak akaun."}',
   'virtual_collectibles','star',800,'seasonal',false,54),
  ('matching_avatar_frame', '{"zh-CN":"配对头像边框","en":"Matching avatar frames","zh-TW":"配對頭像邊框","ms":"Bingkai avatar sepadan"}',
   '{"zh-CN":"一组可选的虚拟头像边框；无需上传照片。","en":"Optional virtual avatar frames; no photo upload is required.","zh-TW":"一組可選的虛擬頭像邊框；無需上傳照片。","ms":"Bingkai avatar maya pilihan; tiada muat naik foto diperlukan."}',
   '{"zh-CN":"头像与个人资料保持私密，由用户自行选择。","en":"Profiles remain private and each user chooses their own display.","zh-TW":"頭像和個人資料保持私密，由使用者自行選擇。","ms":"Profil kekal peribadi dan setiap pengguna memilih paparannya sendiri."}',
   'virtual_collectibles','heart',600,'uncommon',false,55),
  ('food_exploration', '{"zh-CN":"美食探索","en":"Explore a new food spot","zh-TW":"美食探索","ms":"Teroka tempat makan baharu"}',
   '{"zh-CN":"一起选一家符合饮食需求、距离和预算的新店。","en":"Choose a new place that fits dietary needs, distance, and budget.","zh-TW":"一起選一家符合飲食需求、距離和預算的新店。","ms":"Pilih tempat baharu yang sesuai dengan keperluan makanan, jarak dan bajet."}',
   '{"zh-CN":"双方都可以提出替代选择或取消。","en":"Either partner may suggest an alternative or cancel.","zh-TW":"雙方都可以提出替代選擇或取消。","ms":"Sesiapa boleh mencadangkan pilihan lain atau membatalkan."}',
   'lifestyle','meal',800,'uncommon',true,56),
  ('shopping_companion', '{"zh-CN":"购物陪伴","en":"Shopping companion","zh-TW":"購物陪伴","ms":"Teman membeli-belah"}',
   '{"zh-CN":"邀请伴侣陪同购物或线上挑选，消费由各自决定。","en":"Invite your partner to accompany or browse together; each person controls their own spending.","zh-TW":"邀請伴侶陪同購物或線上挑選，消費由各自決定。","ms":"Jemput pasangan menemani atau memilih dalam talian; setiap orang mengawal perbelanjaan sendiri."}',
   '{"zh-CN":"陪伴不代表代付或购买义务。","en":"Company does not imply payment or purchase obligations.","zh-TW":"陪伴不代表代付或購買義務。","ms":"Teman tidak bermaksud kewajipan membayar atau membeli."}',
   'lifestyle','gift',800,'uncommon',true,57),
  ('travel_planning', '{"zh-CN":"共同旅行规划","en":"Plan a trip together","zh-TW":"共同旅行規劃","ms":"Rancang perjalanan bersama"}',
   '{"zh-CN":"一起讨论目的地、时间与预算，不产生出行承诺。","en":"Discuss destination, timing, and budget without creating a travel commitment.","zh-TW":"一起討論目的地、時間與預算，不構成出行承諾。","ms":"Bincangkan destinasi, masa dan bajet tanpa mewujudkan komitmen perjalanan."}',
   '{"zh-CN":"预订和出行前需另行取得双方同意。","en":"Any booking or travel requires separate mutual agreement.","zh-TW":"預訂和出行前需另行取得雙方同意。","ms":"Sebarang tempahan atau perjalanan memerlukan persetujuan bersama yang berasingan."}',
   'lifestyle','calendar',1200,'rare',true,58),
  ('restful_evening', '{"zh-CN":"轻松休息之夜","en":"Restful evening","zh-TW":"輕鬆休息之夜","ms":"Malam berehat"}',
   '{"zh-CN":"安排一个没有任务要求的轻松夜晚，尊重各自休息方式。","en":"Plan an obligation-free restful evening that respects individual needs.","zh-TW":"安排一個沒有任務要求的輕鬆夜晚，尊重各自休息方式。","ms":"Rancang malam rehat tanpa kewajipan dan hormati keperluan masing-masing."}',
   '{"zh-CN":"休息、独处或更改安排都无需兑换或解释。","en":"Rest, alone time, or changing plans never requires redemption or explanation.","zh-TW":"休息、獨處或更改安排都無需兌換或解釋。","ms":"Rehat, masa bersendirian atau perubahan rancangan tidak memerlukan penebusan atau penjelasan."}',
   'lifestyle','heart',400,'common',false,59),
  ('custom_reward_invitation', '{"zh-CN":"自定义奖励邀请","en":"Custom reward invitation","zh-TW":"自訂獎勵邀請","ms":"Jemputan ganjaran tersuai"}',
   '{"zh-CN":"由双方共同填写一项具体、可选且有边界的奖励邀请。","en":"Describe a specific, optional reward invitation with clear boundaries together.","zh-TW":"由雙方共同填寫一項具體、可選且有界限的獎勵邀請。","ms":"Huraikan jemputan ganjaran yang khusus, pilihan dan mempunyai batas bersama."}',
   '{"zh-CN":"内容需双方同意，拒绝或撤回都不会受到惩罚。","en":"Both partners agree to the terms; declining or withdrawing has no penalty.","zh-TW":"內容需雙方同意，拒絕或撤回都不會受到懲罰。","ms":"Kandungan memerlukan persetujuan bersama; menolak atau menarik diri tiada penalti."}',
   'custom_rewards','sparkles',500,'common',true,60);

create function private.lock_reward_manager_couple(p_action text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
begin
  if not public.is_verified_account() then
    raise exception 'verified account required';
  end if;
  select c.id into couple
  from private.active_members m
  join public.couples c on c.id = m.couple_id and c.status = 'active'
  where m.user_id = actor
  for update of c;
  if couple is null then raise exception 'active couple required'; end if;
  if not public.can_perform_couple_action(p_action) then
    raise exception 'reward operation is not permitted';
  end if;
  return couple;
end;
$$;

create function private.validate_reward_fields(
  p_name text,
  p_description text,
  p_category text,
  p_icon text,
  p_price_lc integer,
  p_stock_quantity integer,
  p_unlimited_stock boolean,
  p_rarity text,
  p_starts_on date,
  p_expires_on date,
  p_redemption_instructions text,
  p_fulfillment_requirements text,
  p_requires_consent boolean,
  p_consent_requirements text,
  p_responsible_user_id uuid,
  p_couple_id uuid
)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80
      or p_description is null or char_length(p_description) > 1000
      or p_price_lc is null or p_price_lc not between 1 and 1000000
      or p_unlimited_stock is null
      or (p_unlimited_stock and p_stock_quantity is not null)
      or (not p_unlimited_stock and (p_stock_quantity is null or p_stock_quantity not between 0 and 1000000))
      or (p_expires_on is not null and p_starts_on is not null and p_expires_on < p_starts_on)
      or p_redemption_instructions is null or char_length(p_redemption_instructions) > 2000
      or p_fulfillment_requirements is null or char_length(p_fulfillment_requirements) > 1000
      or p_requires_consent is null or p_consent_requirements is null
      or char_length(p_consent_requirements) > 1000
      or (p_requires_consent and char_length(btrim(p_consent_requirements)) = 0)
      or p_category not in (
        'daily_affection', 'romantic_activities', 'special_privileges',
        'household_rewards', 'entertainment', 'relationship_repair',
        'game_vouchers', 'virtual_collectibles', 'lifestyle', 'custom_rewards'
      )
      or p_icon not in (
        'heart', 'coffee', 'book', 'sparkles', 'flower', 'meal', 'film',
        'home', 'calendar', 'gift', 'star', 'camera', 'music', 'message'
      )
      or p_rarity not in ('common', 'uncommon', 'rare', 'epic', 'legendary', 'seasonal', 'limited')
      or p_responsible_user_id is null
      or not exists (
        select 1 from private.active_members m
        where m.couple_id = p_couple_id and m.user_id = p_responsible_user_id
      )
  then
    raise exception 'invalid reward details';
  end if;
end;
$$;

create function private.touch_reward_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger couple_rewards_touch_updated_at
before update on public.couple_rewards
for each row execute function private.touch_reward_updated_at();

create function public.create_couple_reward(
  p_template_id text,
  p_name text,
  p_description text,
  p_category text,
  p_icon text,
  p_price_lc integer,
  p_stock_quantity integer,
  p_unlimited_stock boolean,
  p_rarity text,
  p_starts_on date,
  p_expires_on date,
  p_redemption_instructions text,
  p_fulfillment_requirements text,
  p_requires_consent boolean,
  p_consent_requirements text,
  p_responsible_user_id uuid
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
  result uuid := gen_random_uuid();
begin
  couple := private.lock_reward_manager_couple('reward.create');
  if p_template_id is not null and not exists (
    select 1 from public.reward_templates t where t.id = p_template_id and t.enabled
  ) then raise exception 'reward template unavailable'; end if;
  perform private.validate_reward_fields(
    p_name, p_description, p_category, p_icon, p_price_lc, p_stock_quantity,
    p_unlimited_stock, p_rarity, p_starts_on, p_expires_on,
    p_redemption_instructions, p_fulfillment_requirements,
    p_requires_consent, p_consent_requirements, p_responsible_user_id, couple
  );
  insert into public.couple_rewards (
    id, couple_id, created_by, responsible_user_id, source_template_id,
    name, description, category, icon, price_lc, stock_quantity,
    unlimited_stock, rarity, starts_on, expires_on, redemption_instructions,
    fulfillment_requirements, requires_consent, consent_requirements, is_enabled
  ) values (
    result, couple, actor, p_responsible_user_id, p_template_id,
    btrim(p_name), p_description, p_category, p_icon, p_price_lc, p_stock_quantity,
    p_unlimited_stock, p_rarity, p_starts_on, p_expires_on, p_redemption_instructions,
    p_fulfillment_requirements, p_requires_consent, p_consent_requirements, false
  );
  return result;
end;
$$;

create function public.update_couple_reward(
  p_reward_id uuid,
  p_name text,
  p_description text,
  p_category text,
  p_icon text,
  p_price_lc integer,
  p_stock_quantity integer,
  p_unlimited_stock boolean,
  p_rarity text,
  p_starts_on date,
  p_expires_on date,
  p_redemption_instructions text,
  p_fulfillment_requirements text,
  p_requires_consent boolean,
  p_consent_requirements text,
  p_responsible_user_id uuid
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  couple uuid;
  current_reward public.couple_rewards%rowtype;
begin
  couple := private.lock_reward_manager_couple('reward.manage');
  select * into current_reward
  from public.couple_rewards r
  where r.id = p_reward_id and r.couple_id = couple
  for update;
  if not found or current_reward.archived_at is not null then
    raise exception 'reward unavailable';
  end if;
  perform private.validate_reward_fields(
    p_name, p_description, p_category, p_icon, p_price_lc, p_stock_quantity,
    p_unlimited_stock, p_rarity, p_starts_on, p_expires_on,
    p_redemption_instructions, p_fulfillment_requirements,
    p_requires_consent, p_consent_requirements, p_responsible_user_id, couple
  );
  update public.couple_rewards r set
    responsible_user_id = p_responsible_user_id,
    name = btrim(p_name),
    description = p_description,
    category = p_category,
    icon = p_icon,
    price_lc = p_price_lc,
    stock_quantity = p_stock_quantity,
    unlimited_stock = p_unlimited_stock,
    rarity = p_rarity,
    starts_on = p_starts_on,
    expires_on = p_expires_on,
    redemption_instructions = p_redemption_instructions,
    fulfillment_requirements = p_fulfillment_requirements,
    requires_consent = p_requires_consent,
    consent_requirements = p_consent_requirements
  where r.id = p_reward_id and r.couple_id = couple;
end;
$$;

create function public.import_reward_template(
  p_template_id text,
  p_locale text,
  p_responsible_user_id uuid
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
  template public.reward_templates%rowtype;
  result uuid := gen_random_uuid();
  reward_name text;
  reward_description text;
  default_consent text;
begin
  couple := private.lock_reward_manager_couple('reward.create');
  if p_locale not in ('zh-CN', 'en', 'zh-TW', 'ms') then
    raise exception 'unsupported reward locale';
  end if;
  select * into template
  from public.reward_templates t
  where t.id = p_template_id and t.enabled;
  if not found then raise exception 'reward template unavailable'; end if;
  reward_name := coalesce(template.name_i18n->>p_locale, template.name_i18n->>'en');
  reward_description := coalesce(template.description_i18n->>p_locale, template.description_i18n->>'en');
  default_consent := coalesce(template.consent_requirements_i18n->>p_locale, template.consent_requirements_i18n->>'en', '');
  perform private.validate_reward_fields(
    reward_name, reward_description, template.category, template.icon, template.price_lc,
    null, true, template.rarity, null, null, '', '', template.requires_consent,
    case when template.requires_consent then default_consent else '' end,
    p_responsible_user_id, couple
  );
  insert into public.couple_rewards (
    id, couple_id, created_by, responsible_user_id, source_template_id,
    name, description, category, icon, price_lc, stock_quantity,
    unlimited_stock, rarity, requires_consent, consent_requirements, is_enabled
  ) values (
    result, couple, actor, p_responsible_user_id, template.id,
    reward_name, reward_description, template.category, template.icon,
    template.price_lc, null, true, template.rarity, template.requires_consent,
    case when template.requires_consent then default_consent else '' end, false
  );
  return result;
end;
$$;

create function public.duplicate_couple_reward(p_reward_id uuid, p_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  couple uuid;
  original public.couple_rewards%rowtype;
  result uuid := gen_random_uuid();
begin
  couple := private.lock_reward_manager_couple('reward.create');
  select * into original
  from public.couple_rewards r
  where r.id = p_reward_id and r.couple_id = couple and r.archived_at is null
  for update;
  if not found then raise exception 'reward unavailable'; end if;
  perform private.validate_reward_fields(
    p_name, original.description, original.category, original.icon, original.price_lc,
    original.stock_quantity, original.unlimited_stock, original.rarity,
    original.starts_on, original.expires_on, original.redemption_instructions,
    original.fulfillment_requirements, original.requires_consent,
    original.consent_requirements, original.responsible_user_id, couple
  );
  insert into public.couple_rewards (
    id, couple_id, created_by, responsible_user_id, source_template_id,
    name, description, category, icon, price_lc, stock_quantity, unlimited_stock,
    rarity, starts_on, expires_on, redemption_instructions, fulfillment_requirements,
    requires_consent, consent_requirements, is_enabled
  ) values (
    result, couple, actor, original.responsible_user_id, original.source_template_id,
    btrim(p_name), original.description, original.category, original.icon, original.price_lc,
    original.stock_quantity, original.unlimited_stock, original.rarity,
    original.starts_on, original.expires_on, original.redemption_instructions,
    original.fulfillment_requirements, original.requires_consent,
    original.consent_requirements, false
  );
  return result;
end;
$$;

create function public.set_couple_reward_enabled(p_reward_id uuid, p_enabled boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  couple uuid;
begin
  couple := private.lock_reward_manager_couple('reward.manage');
  update public.couple_rewards r
  set is_enabled = p_enabled
  where r.id = p_reward_id and r.couple_id = couple and r.archived_at is null;
  if not found then raise exception 'reward unavailable'; end if;
end;
$$;

create function public.archive_couple_reward(p_reward_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  couple uuid;
begin
  couple := private.lock_reward_manager_couple('reward.manage');
  update public.couple_rewards r
  set is_enabled = false, archived_at = now()
  where r.id = p_reward_id and r.couple_id = couple and r.archived_at is null;
  if not found then raise exception 'reward unavailable'; end if;
end;
$$;

revoke all on function private.lock_reward_manager_couple(text) from public, anon, authenticated;
revoke all on function private.validate_reward_fields(text, text, text, text, integer, integer, boolean, text, date, date, text, text, boolean, text, uuid, uuid)
  from public, anon, authenticated;
revoke all on function private.touch_reward_updated_at() from public, anon, authenticated;
revoke all on function public.create_couple_reward(text, text, text, text, text, integer, integer, boolean, text, date, date, text, text, boolean, text, uuid)
  from public, anon;
revoke all on function public.update_couple_reward(uuid, text, text, text, text, integer, integer, boolean, text, date, date, text, text, boolean, text, uuid)
  from public, anon;
revoke all on function public.import_reward_template(text, text, uuid) from public, anon;
revoke all on function public.duplicate_couple_reward(uuid, text) from public, anon;
revoke all on function public.set_couple_reward_enabled(uuid, boolean) from public, anon;
revoke all on function public.archive_couple_reward(uuid) from public, anon;
grant execute on function public.create_couple_reward(text, text, text, text, text, integer, integer, boolean, text, date, date, text, text, boolean, text, uuid)
  to authenticated;
grant execute on function public.update_couple_reward(uuid, text, text, text, text, integer, integer, boolean, text, date, date, text, text, boolean, text, uuid)
  to authenticated;
grant execute on function public.import_reward_template(text, text, uuid) to authenticated;
grant execute on function public.duplicate_couple_reward(uuid, text) to authenticated;
grant execute on function public.set_couple_reward_enabled(uuid, boolean) to authenticated;
grant execute on function public.archive_couple_reward(uuid) to authenticated;
