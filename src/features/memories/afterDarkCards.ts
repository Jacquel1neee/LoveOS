export const afterDarkLocales = ['zh-CN', 'zh-TW', 'en', 'ms'] as const
export type AfterDarkLocale = typeof afterDarkLocales[number]
export type AfterDarkTopic = 'affection' | 'conversation' | 'date' | 'boundaries'
export type AfterDarkKind = 'truth' | 'dare'
export type AfterDarkCard = { id: string; kind: AfterDarkKind; topic: AfterDarkTopic; text: Record<AfterDarkLocale, string> }
export const afterDarkCards: readonly AfterDarkCard[] = [
 { id:'t1',kind:'truth',topic:'affection',text:{'zh-CN':'哪一种拥抱或亲吻最让你心动？','zh-TW':'哪一種擁抱或親吻最讓你心動？',en:'What kind of hug or kiss makes your heart flutter?',ms:'Pelukan atau ciuman bagaimana yang membuat hati anda berdebar?'} },
 { id:'t2',kind:'truth',topic:'conversation',text:{'zh-CN':'我做过哪一件小事，让你突然很想靠近我？','zh-TW':'我做過哪一件小事，讓你突然很想靠近我？',en:'What little thing I do makes you want to be closer to me?',ms:'Perkara kecil apakah yang saya lakukan membuat anda ingin mendekati saya?'} },
 { id:'t3',kind:'truth',topic:'conversation',text:{'zh-CN':'哪一句情话会让你害羞？','zh-TW':'哪一句情話會讓你害羞？',en:'What romantic line would make you blush?',ms:'Ayat romantik apakah yang membuat anda tersipu?'} },
 { id:'t4',kind:'truth',topic:'date',text:{'zh-CN':'如果今晚只属于我们，你最想怎样度过？','zh-TW':'如果今晚只屬於我們，你最想怎樣度過？',en:'If tonight were just for us, how would you spend it?',ms:'Jika malam ini hanya untuk kita, bagaimana anda ingin menghabiskannya?'} },
 { id:'t5',kind:'truth',topic:'boundaries',text:{'zh-CN':'怎样的亲密互动会让你更安心？有什么希望我先问你的？','zh-TW':'怎樣的親密互動會讓你更安心？有什麼希望我先問你的？',en:'What helps you feel comfortable with affection? What would you like me to ask first?',ms:'Apakah yang membuat anda selesa dengan kemesraan? Apakah yang anda mahu saya tanya dahulu?'} },
 { id:'t6',kind:'truth',topic:'affection',text:{'zh-CN':'第一次想亲我的时候，你还记得当时的感觉吗？','zh-TW':'第一次想親我的時候，你還記得當時的感覺嗎？',en:'Do you remember how you felt the first time you wanted to kiss me?',ms:'Ingatkah perasaan anda ketika pertama kali ingin mencium saya?'} },
 { id:'t7',kind:'truth',topic:'conversation',text:{'zh-CN':'如果要用三个词形容我们之间的吸引力，你会选什么？','zh-TW':'如果要用三個詞形容我們之間的吸引力，你會選什麼？',en:'Which three words describe the attraction between us?',ms:'Tiga perkataan apakah yang menggambarkan tarikan antara kita?'} },
 { id:'t8',kind:'truth',topic:'date',text:{'zh-CN':'你心中最浪漫的二人世界是什么样子？','zh-TW':'你心中最浪漫的二人世界是什麼樣子？',en:'What would your ideal romantic evening together look like?',ms:'Bagaimanakah malam romantik berdua yang ideal bagi anda?'} },
 { id:'d1',kind:'dare',topic:'affection',text:{'zh-CN':'如果双方都愿意，给对方一个慢慢的拥抱。','zh-TW':'如果雙方都願意，給對方一個慢慢的擁抱。',en:'If you both want to, share a slow, warm hug.',ms:'Jika kedua-duanya mahu, berpelukan dengan mesra.'} },
 { id:'d2',kind:'dare',topic:'conversation',text:{'zh-CN':'靠近对方耳边，说一句能让对方脸红的情话。先确认对方愿意。','zh-TW':'靠近對方耳邊，說一句能讓對方臉紅的情話。先確認對方願意。',en:'If welcomed, whisper a romantic compliment that might make your partner blush.',ms:'Jika pasangan bersetuju, bisikkan pujian romantik yang boleh membuatnya tersipu.'} },
 { id:'d3',kind:'dare',topic:'affection',text:{'zh-CN':'邀请对方给你一个吻；让对方决定是否愿意以及方式。','zh-TW':'邀請對方給你一個吻；讓對方決定是否願意以及方式。',en:'Ask for a kiss, letting your partner decide whether and how they want to kiss you.',ms:'Minta ciuman dan biarkan pasangan memilih sama ada dan bagaimana mereka mahu menciumnya.'} },
 { id:'d4',kind:'dare',topic:'date',text:{'zh-CN':'挑一首歌，邀请对方在房间里一起慢舞。','zh-TW':'挑一首歌，邀請對方在房間裡一起慢舞。',en:'Pick a song and invite your partner to slow dance together.',ms:'Pilih lagu dan ajak pasangan menari perlahan bersama.'} },
 { id:'d5',kind:'dare',topic:'conversation',text:{'zh-CN':'认真看着对方，说出三个让你心动的地方。','zh-TW':'認真看著對方，說出三個讓你心動的地方。',en:'Look at your partner and name three things about them that make you swoon.',ms:'Pandang pasangan dan nyatakan tiga perkara tentangnya yang memikat hati anda.'} },
 { id:'d6',kind:'dare',topic:'affection',text:{'zh-CN':'如果对方愿意，牵着手对视十秒，再告诉对方你的感觉。','zh-TW':'如果對方願意，牽著手對視十秒，再告訴對方你的感覺。',en:'If welcomed, hold hands and look into each other’s eyes for ten seconds, then share how you feel.',ms:'Jika dipersetujui, berpegangan tangan dan bertentang mata selama sepuluh saat, kemudian kongsi perasaan.'} },
 { id:'d7',kind:'dare',topic:'boundaries',text:{'zh-CN':'各自说出一个今晚想要的亲密互动和一个不想做的事，尊重彼此答案。','zh-TW':'各自說出一個今晚想要的親密互動和一個不想做的事，尊重彼此答案。',en:'Each name one affectionate activity you would enjoy tonight and one you would rather skip. Respect both answers.',ms:'Setiap orang nyatakan satu aktiviti mesra yang diingini malam ini dan satu yang ingin dielakkan. Hormati jawapan masing-masing.'} },
 { id:'d8',kind:'dare',topic:'date',text:{'zh-CN':'给对方写一句只属于今晚的浪漫邀请，让对方自由接受或拒绝。','zh-TW':'給對方寫一句只屬於今晚的浪漫邀請，讓對方自由接受或拒絕。',en:'Write a romantic invitation for tonight, with no pressure to accept.',ms:'Tulis jemputan romantik untuk malam ini tanpa tekanan untuk menerimanya.'} },
]
export function availableCards(topics: readonly AfterDarkTopic[], kind: AfterDarkKind | 'random', used: readonly string[]) {
 const pool = afterDarkCards.filter(card => topics.includes(card.topic) && (kind === 'random' || card.kind === kind))
 const fresh = pool.filter(card => !used.includes(card.id))
 return fresh.length ? fresh : pool
}
