import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export type PolicyKind = 'privacy' | 'terms' | 'ai' | 'retention'
type Locale = 'zh-CN' | 'zh-TW' | 'en' | 'ms'
type Policy = { title: string; paragraphs: string[] }
type LegalCopy = {
  title: string
  notice: string
  contact: string
  back: string
  language: string
  policies: Record<PolicyKind, Policy>
}
const contact = 'loveos3628@gmail.com'
const kinds: PolicyKind[] = ['privacy', 'terms', 'ai', 'retention']

export function legalLocale(language: string | undefined): Locale {
  const value = (language ?? '').toLowerCase().replace(/_/g, '-')
  if (/^zh-(tw|hk|mo|hant)(-|$)/.test(value)) return 'zh-TW'
  if (value === 'zh' || value.startsWith('zh-')) return 'zh-CN'
  if (value === 'ms' || value.startsWith('ms-')) return 'ms'
  return 'en'
}

export const legalCopy: Record<Locale, LegalCopy> = {
  'zh-CN': {
    title: '关于 LoveOS',
    notice: 'Beta 政策草稿 · 2026-12-15。普通非露骨功能不要求 18 岁声明。法律及运营审核仍需完成，以下不是完整法律保证。',
    contact: '客服及隐私联系', back: '返回政策目录', language: '简体中文',
    policies: {
      privacy: { title: '隐私政策', paragraphs: [
        'LoveOS 由独立个人开发者运营，普通功能不要求 18 岁声明。已提交的年龄声明保存时间与版本，不收集生日或身份证；游戏及共同宠物进度作为共享情侣资料保存。共享留言、心情、愿望和约会记录保存在服务器，可由当前绑定双方查看；作者可删除自己的记录。记录不是端到端加密，账号删除及解绑遵循现有数据政策。普通照片经浏览器压缩并在确认后保存在服务器，当前绑定双方可读，作者可删除；账号删除及解绑遵循上述政策。不是端到端加密，不允许裸露或私密照片，不会发送给 AI。成人亲密边界功能另行记录成年自我声明时间、本人选择与授权，只在双方同意后显示共同选择，可撤回；不提供露骨内容。 线下心动游戏的抽卡及回答不上传服务器，不影响积分。 日常 AI 助手在本人同意后将本次对话文字发送至 Cloudflare Workers AI；不读取其他情侣资料或照片。对话仅保留在当前页面，服务端另记录账号及每日请求次数以限制用量。请勿提交敏感或可识别个人身份的信息。运营者法律身份、适用法律及用户权利流程仍待审核。',
        '我们处理账号邮箱、个人资料、伴侣绑定、共享活动、虚拟积分、外部礼物及支出记录、用户输入的私密或共享修复观点，以及举报。认证由 Supabase 管理；浏览器同源脚本可访问会话凭据。应用不处理实际资金或支付凭据。',
        'Supabase 数据库位于新加坡；Cloudflare 提供网站及 Worker 托管，Google 提供 OAuth 和 Gmail 邮件服务。AI 启用后才按单独授权处理选定共享观点。服务商的处理地区、日志、备份、跨境传输及删除限制仍需审核。',
        '伴侣可访问有意共享的记录。解绑结束当前共享访问，但部分历史记录仍可能保留。删除任一方账号会移除涉及该用户的当前及历史情侣关系和双方共享记录；举报可能继续保留。服务商及备份的全面删除尚未验证。',
        '举报可由获授权的管理人员查看，不向被举报人展示；目前没有专职审核或紧急响应服务。有关访问、更正、删除或投诉，请联系下方邮箱。不要通过邮件发送密码、验证码或不必要的私密资料。',
      ] },
      terms: { title: '服务条款', paragraphs: [
        'Beta 免费且自愿。普通非露骨功能无需 18 岁声明，用户仍须符合适用的最低年龄及服务资格。成人露骨内容目前不可用，未来如开放须独立审核及年龄保障。功能可能变更或暂时不可用。',
        '尊重双方的隐私和界限。不得骚扰、胁迫、冒充他人或提交违法内容。任何一方均可拒绝任务、撤回同意、解绑、拉黑或离开。拒绝或撤回不得成为惩罚理由。',
        'Love Coins 是虚拟游戏积分，不能兑换现金。外部礼物和金额记录不代表实际支付、转账或银行服务。非露骨成人互动仅在双方独立声明成年并授权后使用；公开社区仍关闭。',
        '删除账号会同时删除相关双方的共享情侣记录。举报并非紧急求助渠道，也没有保证的处理时限。AI 可能出错，不是专业咨询、治疗或紧急援助。',
        '正式服务条款、运营者身份、适用管辖及支持流程仍需审核；本草稿不限制依法享有的权利。',
      ] },
      ai: { title: 'AI 数据处理声明', paragraphs: [
        'AI 功能启用时使用 Cloudflare Workers AI 的 Llama 3.3 70B（@cf/meta/llama-3.3-70b-instruct-fp8-fast，JSON Mode）。四语言合成测试已通过，但不保证每次输出准确或安全。',
        '感情调解仅处理明确共享的修复观点。日常助手在本人同意后处理本次对话文字，不读取相册或其他情侣资料。每次请求必须由双方查看并批准确切内容版本、服务商、模型和输出语言；未共享的观点不应进入该快照。LoveOS 保存通过验证的结果及共享修复记录。',
        '任一方可撤回同意。系统会遮除已存储的请求快照和结果，并在观察到撤回后阻止后续发布。已传给服务商的内容无法保证追回；之前创建的独立建议和任务不会自动删除。',
        '即使服务商将模型标记为零数据保留，也不等于 LoveOS 不保存结果或所有日志、元数据、备份均不存在。处理地区、例外及服务商条款仍待审核。',
        'AI 可能不准确、有偏见或不安全，不是裁判、心理治疗师或紧急响应服务。请勿用于施压或强迫和好，可选择非 AI 修复功能。',
      ] },
      retention: { title: '数据保留与删除', paragraphs: [
        '以下为当前实现及拟议保留规则。删除账号须重新验证身份；一次云端测试已验证账号、会话、个人资料、白名单和删除挑战的清理，但不代表所有资料均已彻底删除。',
        '解绑取消未结算奖励预留并结束当前伴侣访问；其他历史记录可能保留。账号删除移除相关双方共享情侣记录。撤回 AI 同意遮除快照及结果，独立建议和任务可能保留。',
        '已解决的举报满 90 天才符合清理条件；待处理举报不会自动删除，可能在账号删除后仍含识别信息。过期删除挑战可清理。超过 5 分钟仍处于处理中的云端 AI 请求可标记超时，每次最多 100 条；之前 UTC 日期的 AI 额度记录可删除，当天记录保留。',
        '定时清理 Worker 已部署，每天计划于马来西亚时间 11:15 运行，但执行开关仍关闭。清理 RPC 权限和空库 API 已验证；实际定时执行与监控仍待验收。',
        '不承诺立即清除服务商资料、备份、Storage 或所有 AI 衍生内容。个人资料请求请联系下方邮箱。',
      ] },
    },
  },
  'zh-TW': {
    title: '關於 LoveOS',
    notice: 'Beta 政策草稿 · 2026-12-15。一般非露骨功能不要求 18 歲聲明。法律及營運審查仍需完成，以下不是完整法律保證。',
    contact: '客服及隱私聯絡', back: '返回政策目錄', language: '繁體中文',
    policies: {
      privacy: { title: '隱私權政策', paragraphs: [
        'LoveOS 由獨立個人開發者營運，一般功能不要求 18 歲聲明。已提交的年齡聲明儲存時間與版本，不收集生日或身分證；遊戲及共同寵物進度作為共享伴侶資料儲存。共享留言、心情、願望和約會紀錄儲存在伺服器，可由目前綁定雙方查看；作者可刪除自己的紀錄。紀錄不是端對端加密，帳號刪除及解綁遵循現有資料政策。一般照片經瀏覽器壓縮並在確認後儲存於伺服器，目前綁定雙方可讀，作者可刪除；帳號刪除及解綁遵循上述政策。非端對端加密，不允許裸露或私密照片，不會傳送給 AI。成人親密界線功能另行記錄成年自我聲明時間、本人選擇與授權，只在雙方同意後顯示共同選擇，可撤回；不提供露骨內容。 線下心動遊戲的抽卡及回答不上傳伺服器，不影響積分。 日常 AI 助手在本人同意後將本次對話文字傳送至 Cloudflare Workers AI；不讀取其他伴侶資料或照片。對話僅保留在目前頁面，伺服器另記錄帳號及每日請求次數以限制用量。請勿提交敏感或可識別個人身分的資訊。營運者法律身分、適用法律及使用者權利流程仍待審查。',
        '我們處理帳號電子郵件、個人資料、伴侶綁定、共享活動、虛擬點數、外部禮物及支出紀錄、使用者輸入的私密或共享修復觀點，以及檢舉。認證由 Supabase 管理；瀏覽器同源指令碼可存取工作階段憑證。本應用程式不處理實際資金或付款憑證。',
        'Supabase 資料庫位於新加坡；Cloudflare 提供網站及 Worker 託管，Google 提供 OAuth 及 Gmail 郵件服務。AI 啟用後才依個別授權處理選定共享觀點。服務商處理地區、日誌、備份、跨境傳輸及刪除限制仍需審查。',
        '伴侶可存取有意共享的紀錄。解除綁定會終止目前共享存取，但部分歷史紀錄仍可能保留。刪除任一方帳號會移除涉及該使用者的目前及歷史伴侶關係和雙方共享紀錄；檢舉可能繼續保留。服務商及備份的完整刪除尚未驗證。',
        '檢舉可由獲授權的管理人員查看，不向被檢舉人展示；目前沒有專職審核或緊急應變服務。關於存取、更正、刪除或申訴，請聯絡下方信箱。請勿透過郵件傳送密碼、驗證碼或不必要的私密資料。',
      ] },
      terms: { title: '服務條款', paragraphs: [
        'Beta 免費且自願。一般非露骨功能無需 18 歲聲明，使用者仍須符合適用的最低年齡及服務資格。成人露骨內容目前不可用，未來如開放須獨立審查及年齡保障。功能可能變更或暫時無法使用。',
        '尊重雙方的隱私及界限。不得騷擾、脅迫、冒充他人或提交違法內容。任一方均可拒絕任務、撤回同意、解除綁定、封鎖或離開。拒絕或撤回不得成為處罰理由。',
        'Love Coins 是虛擬遊戲點數，不能兌換現金。外部禮物及金額紀錄不代表實際付款、轉帳或銀行服務。非露骨成人互動僅在雙方獨立聲明成年並授權後使用；公開社群仍關閉。',
        '刪除帳號會同時刪除相關雙方的共享伴侶紀錄。檢舉並非緊急求助管道，也沒有保證的處理期限。AI 可能出錯，並非專業諮詢、治療或緊急援助。',
        '正式服務條款、營運者身分、適用管轄及支援流程仍需審查；本草稿不限制依法享有的權利。',
      ] },
      ai: { title: 'AI 資料處理聲明', paragraphs: [
        'AI 功能啟用時使用 Cloudflare Workers AI 的 Llama 3.3 70B（@cf/meta/llama-3.3-70b-instruct-fp8-fast，JSON Mode）。四語言合成測試已通過，但不保證每次輸出準確或安全。',
        '感情調解僅處理明確共享的修復觀點。日常助手在本人同意後處理本次對話文字，不讀取相簿或其他伴侶資料。每次請求須由雙方查看並批准確切內容版本、服務商、模型及輸出語言；未共享觀點不應納入該快照。LoveOS 儲存通過驗證的結果及共享修復紀錄。',
        '任一方可撤回同意。系統會遮蔽已儲存的請求快照及結果，並在觀察到撤回後阻止後續發布。已傳給服務商的內容無法保證取回；之前建立的獨立建議及任務不會自動刪除。',
        '即使服務商將模型標示為零資料保留，也不等於 LoveOS 不儲存結果或所有日誌、中繼資料及備份均不存在。處理地區、例外及服務商條款仍待審查。',
        'AI 可能不準確、有偏見或不安全，並非裁判、心理治療師或緊急應變服務。請勿用於施壓或強迫和好，可選擇非 AI 修復功能。',
      ] },
      retention: { title: '資料保留與刪除', paragraphs: [
        '以下為目前實作及擬議保留規則。刪除帳號須重新驗證身分；一次雲端測試已驗證帳號、工作階段、個人資料、白名單及刪除挑戰的清理，但不代表所有資料均已完整刪除。',
        '解除綁定會取消未結算獎勵預留並終止目前伴侶存取；其他歷史紀錄可能保留。帳號刪除移除相關雙方共享伴侶紀錄。撤回 AI 同意會遮蔽快照及結果，獨立建議及任務可能保留。',
        '已解決的檢舉滿 90 天才符合清理條件；待處理檢舉不會自動刪除，可能在帳號刪除後仍含識別資訊。過期刪除挑戰可清理。超過 5 分鐘仍在處理的雲端 AI 請求可標記逾時，每次最多 100 筆；之前 UTC 日期的 AI 額度紀錄可刪除，當天紀錄保留。',
        '定時清理 Worker 已部署，每天計畫於馬來西亞時間 11:15 執行，但執行開關仍關閉。清理 RPC 權限及空資料庫 API 已驗證；實際定時執行及監控仍待驗收。',
        '不承諾立即清除服務商資料、備份、Storage 或所有 AI 衍生內容。個人資料請求請聯絡下方信箱。',
      ] },
    },
  },
  en: {
    title: 'About LoveOS',
    notice: 'Beta policy draft · 15 December 2026. Ordinary non-explicit features do not require an 18+ declaration. Legal and operational review remains necessary; this is not a comprehensive legal guarantee.',
    contact: 'Support and privacy contact', back: 'Back to policies', language: 'English',
    policies: {
      privacy: { title: 'Privacy Policy', paragraphs: [
        'LoveOS is operated by an independent individual developer. Ordinary features do not require an 18+ declaration. If already submitted, declaration time and version are retained, not a birth date or identity document. Game and shared-pet progress are shared couple records. Shared messages, moods, wishes and dates are stored on the server and readable by the current linked couple. Authors can delete their own entries. These entries are not end-to-end encrypted; existing account deletion and unbinding policies apply. Ordinary photos are compressed in the browser and stored on the server after confirmation, readable by the current linked couple and removable by the author. Existing account deletion and unbinding policies apply. No end-to-end encryption, nude or intimate photos, or photo transfer to AI. The adult boundaries feature separately stores self-declaration time, personal choices and opt-in; common choices are shown after mutual opt-in. Consent is revocable. No explicit content is offered. In-person couple game draws and answers are not uploaded and do not affect points. The daily AI assistant sends conversation text to Cloudflare Workers AI only after the user agrees; it does not read other couple records or photos. Chat is kept in the current page, while account identifiers and daily request counters are stored for quotas. Do not submit sensitive or identifying details. Legal operator identity, applicable laws and user-rights procedures still require review.',
        'We process account email, profile details, partner links, shared activity, virtual points, external gift and expense records, private or shared repair perspectives entered by users, and reports. Supabase manages authentication; same-origin browser scripts can access session credentials. LoveOS does not process real funds or payment credentials.',
        'The Supabase database is in Singapore. Cloudflare provides web and Worker hosting; Google provides OAuth and Gmail delivery. If AI is enabled, selected shared perspectives are processed with separate consent. Provider locations, logs, backups, international transfers and erasure limitations require review.',
        'Active partners can access records intended to be shared. Unbinding ends active shared access, but some history may remain. Deleting either account removes current and historical couples involving that user and their shared records for both partners. Reports may remain. Comprehensive provider and backup erasure is unverified.',
        'Reports may be viewed by authorized administrators, not by the reported person. There is no dedicated moderator or emergency response service. Contact the email below for access, correction, deletion or complaints. Do not email passwords, verification codes or unnecessary private details.',
      ] },
      terms: { title: 'Terms of Service', paragraphs: [
        'The beta is free and voluntary. Ordinary non-explicit features do not require an 18+ declaration; users must still meet applicable minimum age and service eligibility requirements. Explicit adult content is unavailable; any future availability requires separate review and age safeguards. Features may change or be unavailable.',
        'Respect privacy, consent and boundaries. Do not harass, coerce, impersonate or submit unlawful content. Either participant may refuse tasks, withdraw consent, unbind, block or leave. Refusal or withdrawal must not be penalized.',
        'Love Coins are virtual game points, not cash or redeemable money. External gift and amount records do not provide payment, transfer or banking services. Non-explicit adult interactions require both partners’ adult self-declarations and opt-in; public community remains disabled.',
        'Account deletion removes associated shared relationship records for both participants. Reporting is not an emergency channel and no response time is guaranteed. AI may be wrong and is not professional advice, therapy or emergency assistance.',
        'Final terms, legal operator identity, applicable jurisdiction and support procedures require review. This draft does not restrict rights provided by applicable law.',
      ] },
      ai: { title: 'AI Processing Notice', paragraphs: [
        'When enabled, AI features use Cloudflare Workers AI Llama 3.3 70B (@cf/meta/llama-3.3-70b-instruct-fp8-fast, JSON Mode). Synthetic tests passed in four locales; accuracy and safety are not guaranteed for every result.',
        'For mediation, only explicitly shared repair perspectives are selected. The daily assistant processes conversation text with the user’s consent, not photos or other couple records. Both partners must review and approve the exact content version, provider, model and output locale for each request. Unshared perspectives are not intended to enter the snapshot. LoveOS stores validated output with the shared repair record.',
        'Either partner can withdraw consent. The system redacts stored snapshots and results and blocks subsequent publication when withdrawal is observed. Content already transmitted to the provider cannot reliably be recalled. Previously created separate suggestions and missions are not automatically deleted.',
        'A provider zero-data-retention designation does not mean LoveOS stores no results or that all logs, metadata and backups are absent. Processing locations, exceptions and provider terms remain subject to review.',
        'AI may be inaccurate, biased or unsafe. It is not a judge, therapist or emergency response service. Do not use it to pressure a partner or force reconciliation. Non-AI repair options are available.',
      ] },
      retention: { title: 'Data Retention and Deletion', paragraphs: [
        'These are current implementation details and proposed retention rules. Account deletion requires reauthentication. One hosted test verified removal of the account, sessions, profile, allowlist entry and deletion challenges; this does not establish comprehensive erasure.',
        'Unbinding cancels unsettled reward reservations and ends active partner access; other history may remain. Account deletion removes associated shared relationship records for both partners. AI consent withdrawal redacts snapshots and results, but separate suggestions and missions may remain.',
        'Resolved reports are eligible for cleanup after 90 days. Pending reports are not automatically deleted and may remain identifying after account deletion. Expired deletion challenges are eligible for cleanup. Cloud AI requests still processing after five minutes may be marked timed out, up to 100 per invocation. Previous UTC-day AI quota records are eligible for deletion; current-day records remain.',
        'The retention Worker is deployed and scheduled for 11:15 Malaysia time daily, but cleanup execution is disabled. Cleanup RPC permissions and empty-database API calls were verified; actual scheduled execution and monitoring remain unverified.',
        'Immediate erasure of provider data, backups, Storage or all AI-derived content is not promised. Contact the email below for personal-data requests.',
      ] },
    },
  },
  ms: {
    title: 'Tentang LoveOS',
    notice: 'Draf dasar Beta · 15 Disember 2026. Ciri biasa yang tidak eksplisit tidak memerlukan pengisytiharan 18+. Semakan undang-undang dan operasi masih diperlukan; ini bukan jaminan undang-undang yang menyeluruh.',
    contact: 'Hubungan sokongan dan privasi', back: 'Kembali ke senarai dasar', language: 'Bahasa Melayu',
    policies: {
      privacy: { title: 'Dasar Privasi', paragraphs: [
        'LoveOS dikendalikan oleh pembangun individu bebas. Ciri biasa tidak memerlukan pengisytiharan 18+. Jika telah dihantar, masa dan versi pengisytiharan disimpan, bukan tarikh lahir atau dokumen identiti. Kemajuan permainan dan haiwan peliharaan bersama ialah rekod pasangan. Mesej, emosi, hasrat dan tarikh bersama disimpan pada pelayan dan boleh dibaca oleh pasangan yang sedang dipautkan. Pengarang boleh memadam catatan sendiri. Catatan ini bukan penyulitan hujung ke hujung; dasar pemadaman akaun dan nyahpaut sedia ada terpakai. Foto harian dimampatkan dalam pelayar dan disimpan di pelayan selepas pengesahan, boleh dibaca oleh pasangan yang sedang dipautkan dan dipadam oleh pengarang. Dasar pemadaman akaun dan nyahpaut terpakai. Bukan penyulitan hujung ke hujung; tiada foto bogel atau intim, dan foto tidak dihantar kepada AI. Ciri batas dewasa menyimpan masa pengisytiharan kendiri, pilihan dan persetujuan berasingan; pilihan bersama ditunjukkan selepas persetujuan kedua-duanya. Persetujuan boleh ditarik balik. Tiada kandungan eksplisit. Cabutan dan jawapan permainan pasangan bersemuka tidak dimuat naik dan tidak menjejaskan mata. Pembantu AI harian menghantar teks perbualan ke Cloudflare Workers AI selepas pengguna bersetuju; ia tidak membaca rekod pasangan lain atau foto. Perbualan kekal pada halaman semasa, manakala pengecam akaun dan bilangan permintaan harian disimpan untuk kuota. Jangan hantar maklumat sensitif atau pengenalan diri. Identiti sah pengendali, undang-undang terpakai dan prosedur hak pengguna masih perlu disemak.',
        'Kami memproses e-mel akaun, butiran profil, hubungan pasangan, aktiviti bersama, mata maya, rekod hadiah luar dan perbelanjaan, pandangan pemulihan hubungan yang peribadi atau dikongsi, serta laporan. Supabase mengurus pengesahan; skrip pelayar daripada origin yang sama boleh mengakses kelayakan sesi. LoveOS tidak memproses wang sebenar atau kelayakan pembayaran.',
        'Pangkalan data Supabase berada di Singapura. Cloudflare menyediakan pengehosan web dan Worker; Google menyediakan OAuth dan penghantaran Gmail. Jika AI diaktifkan, pandangan bersama terpilih diproses dengan persetujuan berasingan. Lokasi pemprosesan, log, sandaran, pemindahan antarabangsa dan had pemadaman penyedia masih perlu disemak.',
        'Pasangan aktif boleh mengakses rekod yang dimaksudkan untuk perkongsian. Pemutusan pautan menamatkan akses bersama aktif, tetapi sebahagian sejarah mungkin kekal. Pemadaman salah satu akaun membuang hubungan semasa dan lampau yang melibatkan pengguna itu serta rekod bersama kedua-dua pasangan. Laporan mungkin kekal. Pemadaman menyeluruh data penyedia dan sandaran belum disahkan.',
        'Laporan boleh dilihat oleh pentadbir yang diberi kuasa, bukan orang yang dilaporkan. Tiada moderator khusus atau perkhidmatan tindak balas kecemasan. Hubungi e-mel di bawah untuk akses, pembetulan, pemadaman atau aduan. Jangan e-mel kata laluan, kod pengesahan atau butiran peribadi yang tidak diperlukan.',
      ] },
      terms: { title: 'Terma Perkhidmatan', paragraphs: [
        'Beta adalah percuma dan sukarela. Ciri biasa yang tidak eksplisit tidak memerlukan pengisytiharan 18+; pengguna masih perlu memenuhi umur minimum dan kelayakan perkhidmatan yang terpakai. Kandungan dewasa eksplisit tidak tersedia; sebarang pembukaan pada masa hadapan memerlukan semakan dan perlindungan umur berasingan. Ciri mungkin berubah atau tidak tersedia.',
        'Hormati privasi, persetujuan dan batasan. Jangan mengganggu, memaksa, menyamar atau menghantar kandungan yang menyalahi undang-undang. Mana-mana pasangan boleh menolak tugas, menarik balik persetujuan, memutuskan pautan, menyekat atau meninggalkan perkhidmatan. Penolakan atau penarikan persetujuan tidak boleh dihukum.',
        'Love Coins ialah mata permainan maya, bukan wang tunai dan tidak boleh ditebus kepada wang. Rekod hadiah luar dan amaun bukan perkhidmatan pembayaran, pemindahan wang atau perbankan. Interaksi dewasa tidak eksplisit memerlukan pengisytiharan dewasa dan persetujuan kedua-dua pasangan; komuniti awam kekal dinyahaktifkan.',
        'Pemadaman akaun membuang rekod hubungan bersama berkaitan untuk kedua-dua pasangan. Pelaporan bukan saluran kecemasan dan masa tindak balas tidak dijamin. AI boleh tersilap dan bukan nasihat profesional, terapi atau bantuan kecemasan.',
        'Terma akhir, identiti sah pengendali, bidang kuasa terpakai dan prosedur sokongan masih perlu disemak. Draf ini tidak mengehadkan hak di bawah undang-undang terpakai.',
      ] },
      ai: { title: 'Notis Pemprosesan AI', paragraphs: [
        'Apabila diaktifkan, ciri AI menggunakan Cloudflare Workers AI Llama 3.3 70B (@cf/meta/llama-3.3-70b-instruct-fp8-fast, JSON Mode). Ujian sintetik dalam empat bahasa telah lulus, tetapi ketepatan dan keselamatan setiap hasil tidak dijamin.',
        'Untuk mediasi, hanya pandangan pemulihan yang dikongsi secara jelas dipilih. Pembantu harian memproses teks perbualan selepas persetujuan pengguna, bukan foto atau rekod pasangan lain. Kedua-dua pasangan mesti menyemak dan meluluskan versi kandungan, penyedia, model dan bahasa output yang tepat untuk setiap permintaan. Pandangan yang tidak dikongsi tidak sepatutnya dimasukkan. LoveOS menyimpan hasil yang disahkan bersama rekod pemulihan bersama.',
        'Mana-mana pasangan boleh menarik balik persetujuan. Sistem menyunting keluar kandungan salinan permintaan dan hasil yang disimpan, serta menghalang penerbitan seterusnya apabila penarikan dikesan. Kandungan yang telah dihantar kepada penyedia tidak boleh dijamin dapat ditarik semula. Cadangan dan tugas berasingan yang telah diwujudkan tidak dipadam secara automatik.',
        'Penetapan sifar pengekalan data oleh penyedia tidak bermakna LoveOS tidak menyimpan hasil atau semua log, metadata dan sandaran tidak wujud. Lokasi pemprosesan, pengecualian dan terma penyedia masih perlu disemak.',
        'AI mungkin tidak tepat, berat sebelah atau tidak selamat. Ia bukan hakim, ahli terapi atau perkhidmatan kecemasan. Jangan gunakannya untuk menekan pasangan atau memaksa perdamaian. Pilihan pemulihan tanpa AI tersedia.',
      ] },
      retention: { title: 'Pengekalan dan Pemadaman Data', paragraphs: [
        'Ini ialah butiran pelaksanaan semasa dan peraturan pengekalan yang dicadangkan. Pemadaman akaun memerlukan pengesahan semula. Satu ujian awan mengesahkan penyingkiran akaun, sesi, profil, entri senarai dibenarkan dan cabaran pemadaman; ini bukan bukti pemadaman menyeluruh.',
        'Pemutusan pautan membatalkan tempahan ganjaran yang belum diselesaikan dan menamatkan akses pasangan aktif; sejarah lain mungkin kekal. Pemadaman akaun membuang rekod hubungan bersama berkaitan bagi kedua-dua pasangan. Penarikan persetujuan AI menyunting keluar salinan dan hasil, tetapi cadangan dan tugas berasingan mungkin kekal.',
        'Laporan yang telah diselesaikan layak dibersihkan selepas 90 hari. Laporan tertunda tidak dipadam secara automatik dan mungkin masih mengandungi maklumat pengenalan selepas pemadaman akaun. Cabaran pemadaman tamat tempoh layak dibersihkan. Permintaan AI awan yang masih diproses selepas lima minit boleh ditanda tamat masa, maksimum 100 setiap pelaksanaan. Rekod kuota AI hari UTC sebelumnya layak dipadam; rekod hari semasa dikekalkan.',
        'Worker pengekalan telah dikerahkan dan dijadualkan setiap hari pada 11:15 waktu Malaysia, tetapi pelaksanaan pembersihan dinyahaktifkan. Kebenaran RPC dan panggilan API pada pangkalan data kosong telah disahkan; pelaksanaan berjadual sebenar dan pemantauan belum disahkan.',
        'Pemadaman segera data penyedia, sandaran, Storage atau semua kandungan terbitan AI tidak dijanjikan. Hubungi e-mel di bawah untuk permintaan data peribadi.',
      ] },
    },
  },
}

function useLegalCopy() {
  const { i18n } = useTranslation()
  const locale = legalLocale(i18n.resolvedLanguage || i18n.language)
  return { locale, copy: legalCopy[locale] }
}

export function LegalLinks() {
  const { locale, copy } = useLegalCopy()
  return (
    <nav className="settings-card legal-link-card" lang={locale} aria-label={copy.title}>
      <h2><Link className="text-link" to="/legal">{copy.title}</Link></h2>
      <div className="legal-link-grid">
        {kinds.map((kind) => (
          <Link key={kind} className="text-link" to={`/legal/${kind}`}>
            {copy.policies[kind].title}
          </Link>
        ))}
      </div>
      <p className="legal-contact">{copy.contact}: <a className="text-link" href={`mailto:${contact}`}>{contact}</a></p>
    </nav>
  )
}

export function LegalPage({ kind }: { kind?: PolicyKind }) {
  const { locale, copy } = useLegalCopy()
  const policy = kind ? copy.policies[kind] : undefined
  return (
    <div className="page-stack" lang={locale}>
      <p className="eyebrow">LOVEOS · {copy.language}</p>
      <h1>{policy?.title ?? copy.title}</h1>
      <p className="page-intro">{copy.notice}</p>
      {policy ? (
        <>
          <article className="settings-card">
            {policy.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            <p>{copy.contact}: <a className="text-link" href={`mailto:${contact}`}>{contact}</a></p>
          </article>
          <Link className="text-link" to="/legal">{copy.back}</Link>
        </>
      ) : <LegalLinks />}
    </div>
  )
}
