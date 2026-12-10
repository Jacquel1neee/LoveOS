import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { authResources } from './auth'
import { coupleResources } from './couple'
import { coupleModeResources } from './coupleModes'
import { coupleSettingsResources } from './coupleSettings'
import { missionResources } from './missions'
import { rewardResources } from './rewards'
import { walletResources } from './wallet'
import { inventoryResources } from './inventory'
import { giftResources } from './gifts'
import { deductionResources } from './deductions'
import { challengeResources } from './challenges'
import { repairCenterResources } from './repairCenter'
import { ruleResources } from './rules'

const resources = {
  'zh-CN': {
    translation: {
      navigation: {
        primary: '主导航',
        yourSpace: '你们的空间',
        home: '首页',
        missions: '任务',
        connect: '互动',
        repair: '修复',
        profile: '我的',
      },
      shell: {
        topbar: '让相爱这件事，简单一点。',
        sidebarNote: '用自己的节奏，一起创造更好的日常。',
        foundationReady: '基础体验已就绪',
        updateAvailable: '新版本已准备好。请先保存未提交的内容，再更新。',
        updateNow: '更新应用',
        updateError: '无法检查或应用更新，请稍后重试。',
      },
      language: {
        short: '简',
        'zh-CN': '简体中文',
        en: 'English',
        'zh-TW': '繁體中文',
        ms: 'Bahasa Melayu',
      },
      settings: {
        cycleTheme: '切换外观',
        language: '语言',
        appearance: '外观',
        appearanceDescription: '选择 LoveOS 在此设备上的显示方式。',
        theme: '主题',
        themeSystem: '跟随系统',
        themeLight: '浅色',
        themeDark: '深色',
      },
      home: {
        eyebrow: '两个人，一段共同的旅程',
        title: '你好，欢迎来到 LoveOS',
        intro: '把陪伴、理解和一起成长，慢慢变成日常。',
        heroKicker: 'OUR LOVE. OUR RULES. OUR WORLD.',
        heroTitle: '让爱，慢慢生长。',
        heroDescription:
          '一个为两个人设计的温柔空间。一起建立你们喜欢的生活节奏。',
        nextChapter: '从这里开始',
        spaceTitle: '为共同生活留一处空间',
        phaseOne: '第 1 阶段 · 基础体验',
        foundationTitle: 'LoveOS 基础功能',
        cardOneLabel: '共同成长',
        cardOneTitle: '把小小的心意，变成共同的日常。',
        cardOneDescription: '与伴侣绑定并共同开启任务模式后，即可创建和完成共同任务。',
        exploreMissions: '了解共同任务',
        cardTwoLabel: '温柔沟通',
        cardTwoTitle: '给理解彼此，多一点空间。',
        cardTwoDescription:
          '关系修复体验正在设计中，隐私与双方同意将优先考虑。',
        discoverRepair: '了解关系修复',
        noAccountNote:
          '当前为基础体验。尚未连接账户，也不会展示虚构的伴侣或任务数据。',
      },
      feature: {
        notAvailableTitle: '这段旅程即将开启',
        notAvailableDescription:
          '此功能尚未启用；账户和数据服务就绪后才会开放。',
        phaseTwo: '计划于第 2 阶段',
        phaseThree: '计划于第 3 阶段',
        phaseFive: '计划于第 5 阶段',
      },
      missions: {
        eyebrow: '共同成长',
        title: '共同任务',
        description: '把想做的事变成一起完成的小小约定。',
      },
      connect: {
        eyebrow: '保持靠近',
        title: '互动时光',
        description: '用日常的小互动，让彼此感受到被惦记。',
      },
      repair: {
        eyebrow: '照顾彼此',
        title: '关系修复',
        description: '在需要的时候，给倾听、理解和重新靠近留出空间。',
      },
      profile: {
        eyebrow: '为你们而设',
        title: '我的空间',
        description: '管理应用外观与语言偏好。',
        statusTitle: '基础体验已就绪',
        statusDescription:
          '安全账户和伴侣绑定将在下一阶段开发，不会在此保存个人资料。',
      },
    },
  },
  en: {
    translation: {
      navigation: {
        primary: 'Primary navigation',
        yourSpace: 'YOUR SPACE',
        home: 'Home',
        missions: 'Missions',
        connect: 'Connect',
        repair: 'Repair',
        profile: 'Profile',
      },
      shell: {
        topbar: 'Make loving each other a little simpler.',
        sidebarNote: 'Make a better everyday, at your own pace.',
        foundationReady: 'Foundation ready',
        updateAvailable: 'An update is ready. Save unfinished work before updating.',
        updateNow: 'Update app',
        updateError: 'The update could not be checked or applied. Try again later.',
      },
      language: {
        short: 'EN',
        'zh-CN': '简体中文',
        en: 'English',
        'zh-TW': '繁體中文',
        ms: 'Bahasa Melayu',
      },
      settings: {
        cycleTheme: 'Change appearance',
        language: 'Language',
        appearance: 'Appearance',
        appearanceDescription: 'Choose how LoveOS looks on this device.',
        theme: 'Theme',
        themeSystem: 'System',
        themeLight: 'Light',
        themeDark: 'Dark',
      },
      home: {
        eyebrow: 'Two people, one shared journey',
        title: 'Welcome to LoveOS',
        intro:
          'Turn care, understanding, and growing together into everyday life.',
        heroKicker: 'OUR LOVE. OUR RULES. OUR WORLD.',
        heroTitle: 'Let love grow, gently.',
        heroDescription:
          'A thoughtful space made for two. Build a rhythm of life that feels like yours.',
        nextChapter: 'A place to begin',
        spaceTitle: 'Make room for your life together',
        phaseOne: 'PHASE 01 · FOUNDATION',
        foundationTitle: 'LoveOS foundations',
        cardOneLabel: 'GROW TOGETHER',
        cardOneTitle: 'Turn little acts of care into everyday rituals.',
        cardOneDescription:
          'Link with your partner and mutually enable Mission mode to create and complete shared missions.',
        exploreMissions: 'Discover missions',
        cardTwoLabel: 'CARE FOR EACH OTHER',
        cardTwoTitle: 'Make a little more room for understanding.',
        cardTwoDescription:
          'Relationship repair is in design, with privacy and mutual consent at its heart.',
        discoverRepair: 'Discover repair',
        noAccountNote:
          'Foundation preview. No account is connected, and no partner or mission data is fabricated.',
      },
      feature: {
        notAvailableTitle: 'This part of the journey is on its way',
        notAvailableDescription:
          'This feature is not enabled yet. It will open when account and data services are ready.',
        phaseTwo: 'PLANNED · PHASE 02',
        phaseThree: 'PLANNED · PHASE 03',
        phaseFive: 'PLANNED · PHASE 05',
      },
      missions: {
        eyebrow: 'GROW TOGETHER',
        title: 'Shared missions',
        description:
          'Turn the things you want to do into little promises you keep together.',
      },
      connect: {
        eyebrow: 'STAY CLOSE',
        title: 'Moments together',
        description:
          'Small, everyday interactions that remind you you are on each other’s mind.',
      },
      repair: {
        eyebrow: 'CARE FOR EACH OTHER',
        title: 'Relationship repair',
        description:
          'Make space for listening, understanding, and finding your way back to each other.',
      },
      profile: {
        eyebrow: 'MADE FOR YOU',
        title: 'Your space',
        description: 'Manage your appearance and language preferences.',
        statusTitle: 'Foundation ready',
        statusDescription:
          'Secure accounts and partner linking are planned for the next phase. No profile data is stored here.',
      },
    },
  },
  'zh-TW': {
    translation: {
      navigation: {
        primary: '主導覽',
        yourSpace: '你們的空間',
        home: '首頁',
        missions: '任務',
        connect: '互動',
        repair: '修復',
        profile: '我的',
      },
      shell: {
        topbar: '讓相愛這件事，簡單一點。',
        sidebarNote: '按照自己的步調，一起創造更好的日常。',
        foundationReady: '基礎體驗已就緒',
        updateAvailable: '新版本已準備好。請先儲存未提交的內容，再更新。',
        updateNow: '更新應用程式',
        updateError: '無法檢查或套用更新，請稍後再試。',
      },
      language: {
        short: '繁',
        'zh-CN': '简体中文',
        en: 'English',
        'zh-TW': '繁體中文',
        ms: 'Bahasa Melayu',
      },
      settings: {
        cycleTheme: '切換外觀',
        language: '語言',
        appearance: '外觀',
        appearanceDescription: '選擇 LoveOS 在此裝置上的顯示方式。',
        theme: '主題',
        themeSystem: '跟隨系統',
        themeLight: '淺色',
        themeDark: '深色',
      },
      home: {
        eyebrow: '兩個人，一段共同的旅程',
        title: '你好，歡迎來到 LoveOS',
        intro: '把陪伴、理解和一起成長，慢慢變成日常。',
        heroKicker: 'OUR LOVE. OUR RULES. OUR WORLD.',
        heroTitle: '讓愛，慢慢生長。',
        heroDescription:
          '一個為兩個人設計的溫柔空間。一起建立你們喜歡的生活節奏。',
        nextChapter: '從這裡開始',
        spaceTitle: '為共同生活留一處空間',
        phaseOne: '第 1 階段 · 基礎體驗',
        foundationTitle: 'LoveOS 基礎功能',
        cardOneLabel: '共同成長',
        cardOneTitle: '把小小的心意，變成共同的日常。',
        cardOneDescription: '與伴侶連結並共同開啟任務模式後，即可建立和完成共同任務。',
        exploreMissions: '了解共同任務',
        cardTwoLabel: '溫柔溝通',
        cardTwoTitle: '給理解彼此，多一點空間。',
        cardTwoDescription:
          '關係修復體驗正在設計中，隱私與雙方同意將優先考慮。',
        discoverRepair: '了解關係修復',
        noAccountNote:
          '目前為基礎體驗。尚未連結帳戶，也不會展示虛構的伴侶或任務資料。',
      },
      feature: {
        notAvailableTitle: '這段旅程即將開啟',
        notAvailableDescription:
          '此功能尚未啟用；帳戶和資料服務就緒後才會開放。',
        phaseTwo: '規劃於第 2 階段',
        phaseThree: '規劃於第 3 階段',
        phaseFive: '規劃於第 5 階段',
      },
      missions: {
        eyebrow: '共同成長',
        title: '共同任務',
        description: '把想做的事變成一起完成的小小約定。',
      },
      connect: {
        eyebrow: '保持靠近',
        title: '互動時光',
        description: '用日常的小互動，讓彼此感受到被惦記。',
      },
      repair: {
        eyebrow: '照顧彼此',
        title: '關係修復',
        description: '在需要的時候，為傾聽、理解和重新靠近留出空間。',
      },
      profile: {
        eyebrow: '為你們而設',
        title: '我的空間',
        description: '管理應用程式外觀與語言偏好。',
        statusTitle: '基礎體驗已就緒',
        statusDescription:
          '安全帳戶和伴侶綁定將於下一階段開發，此處不會儲存個人資料。',
      },
    },
  },
  ms: {
    translation: {
      navigation: {
        primary: 'Navigasi utama',
        yourSpace: 'RUANG ANDA',
        home: 'Utama',
        missions: 'Misi',
        connect: 'Bersama',
        repair: 'Pulih',
        profile: 'Profil',
      },
      shell: {
        topbar: 'Jadikan saling menyayangi lebih mudah.',
        sidebarNote: 'Bina rutin yang lebih baik, mengikut rentak anda.',
        foundationReady: 'Asas sedia',
        updateAvailable: 'Kemas kini tersedia. Simpan kerja yang belum selesai dahulu.',
        updateNow: 'Kemas kini aplikasi',
        updateError: 'Kemas kini tidak dapat disemak atau digunakan. Cuba lagi nanti.',
      },
      language: {
        short: 'MS',
        'zh-CN': '简体中文',
        en: 'English',
        'zh-TW': '繁體中文',
        ms: 'Bahasa Melayu',
      },
      settings: {
        cycleTheme: 'Tukar penampilan',
        language: 'Bahasa',
        appearance: 'Penampilan',
        appearanceDescription: 'Pilih cara LoveOS dipaparkan pada peranti ini.',
        theme: 'Tema',
        themeSystem: 'Sistem',
        themeLight: 'Cerah',
        themeDark: 'Gelap',
      },
      home: {
        eyebrow: 'Dua insan, satu perjalanan bersama',
        title: 'Selamat datang ke LoveOS',
        intro:
          'Jadikan kasih, pemahaman dan pertumbuhan bersama sebahagian daripada hidup harian.',
        heroKicker: 'OUR LOVE. OUR RULES. OUR WORLD.',
        heroTitle: 'Biarkan cinta berkembang.',
        heroDescription:
          'Ruang yang direka untuk berdua. Bina rentak hidup yang sesuai untuk anda.',
        nextChapter: 'Permulaan baharu',
        spaceTitle: 'Ruang untuk kehidupan bersama',
        phaseOne: 'FASA 01 · ASAS',
        foundationTitle: 'Asas LoveOS',
        cardOneLabel: 'MAJU BERSAMA',
        cardOneTitle: 'Jadikan perhatian kecil sebagai rutin harian.',
        cardOneDescription:
          'Pautkan pasangan dan luluskan Mod Misi bersama untuk mencipta serta menyiapkan misi.',
        exploreMissions: 'Kenali misi',
        cardTwoLabel: 'SALING MENJAGA',
        cardTwoTitle: 'Berikan lebih ruang untuk saling memahami.',
        cardTwoDescription:
          'Ciri pemulihan hubungan sedang dirancang dengan privasi dan persetujuan bersama sebagai keutamaan.',
        discoverRepair: 'Kenali ciri pemulihan',
        noAccountNote:
          'Pratonton asas. Tiada akaun dipautkan dan tiada data pasangan atau misi direka-reka.',
      },
      feature: {
        notAvailableTitle: 'Bahagian perjalanan ini akan tiba',
        notAvailableDescription:
          'Ciri ini belum diaktifkan. Ia akan dibuka apabila perkhidmatan akaun dan data sedia.',
        phaseTwo: 'DIRANCANG · FASA 02',
        phaseThree: 'DIRANCANG · FASA 03',
        phaseFive: 'DIRANCANG · FASA 05',
      },
      missions: {
        eyebrow: 'MAJU BERSAMA',
        title: 'Misi bersama',
        description:
          'Jadikan perkara yang ingin dilakukan sebagai janji kecil yang ditepati bersama.',
      },
      connect: {
        eyebrow: 'KEKAL DEKAT',
        title: 'Masa bersama',
        description:
          'Interaksi kecil setiap hari untuk mengingatkan bahawa anda saling mengambil berat.',
      },
      repair: {
        eyebrow: 'SALING MENJAGA',
        title: 'Pemulihan hubungan',
        description:
          'Luangkan ruang untuk mendengar, memahami dan kembali mendekati satu sama lain.',
      },
      profile: {
        eyebrow: 'DIREKA UNTUK ANDA',
        title: 'Ruang anda',
        description: 'Urus penampilan dan pilihan bahasa.',
        statusTitle: 'Asas sedia',
        statusDescription:
          'Akaun selamat dan pautan pasangan dirancang untuk fasa seterusnya. Tiada data profil disimpan di sini.',
      },
    },
  },
} as const

for (const language of Object.keys(
  authResources,
) as (keyof typeof authResources)[]) {
  Object.assign(resources[language].translation, {
    auth: authResources[language],
    couple: coupleResources[language],
    coupleModes: coupleModeResources[language],
    coupleSettings: coupleSettingsResources[language],
    missions: missionResources[language],
    market: rewardResources[language],
    wallet: walletResources[language],
    inventory: inventoryResources[language],
    gifts: giftResources[language],
    deductions: deductionResources[language],
    challenges: challengeResources[language],
    repairCenter: repairCenterResources[language],
    rules: ruleResources[language],
  })
}

void i18n.use(initReactI18next).init({
  resources,
  lng: 'zh-CN',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

export default i18n
