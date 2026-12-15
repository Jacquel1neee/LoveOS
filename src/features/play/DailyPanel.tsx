import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { useAuth } from '../auth/AuthContext'
import { useCouple } from '../couple/useCouple'
import './daily.css'

const words = {
 'zh-CN': { title:'我们的日常', tabs:['留言','心情','愿望','约会日历'], write:'写点什么…', add:'分享给 Ta', mine:'我', other:'Ta', empty:'还没有记录', error:'无法同步，请重试。记录上限为200条。', refresh:'刷新', remove:'删除我的记录', confirm:'删除这条记录？', date:'日期', private:'仅当前绑定的双方可读。不是端到端加密。', loading:'同步中…', games:'同屏小游戏', match:'记忆配对', quiz:'默契问答', restart:'重新开始', pass:'交给另一半', done:'全部配对成功！', reveal:'公布答案', same:'答案一致 ♡', different:'不一样也很好，聊聊原因吧。', options:['一起散步','一起做饭','一起看电影'], question:'周末最想一起做什么？', a:'第一位', b:'第二位', local:'同一部设备轮流玩，不保存结果。', prompts:'聊天灵感', prompt:'今天有什么值得感谢对方的小事？' },
 'zh-TW': { title:'我們的日常', tabs:['留言','心情','願望','約會日曆'], write:'寫點什麼…', add:'分享給 Ta', mine:'我', other:'Ta', empty:'還沒有紀錄', error:'無法同步，請重試。紀錄上限為200條。', refresh:'重新整理', remove:'刪除我的紀錄', confirm:'刪除這條紀錄？', date:'日期', private:'僅目前綁定的雙方可讀。不是端對端加密。', loading:'同步中…', games:'同屏小遊戲', match:'記憶配對', quiz:'默契問答', restart:'重新開始', pass:'交給另一半', done:'全部配對成功！', reveal:'公布答案', same:'答案一致 ♡', different:'不一樣也很好，聊聊原因吧。', options:['一起散步','一起做飯','一起看電影'], question:'週末最想一起做什麼？', a:'第一位', b:'第二位', local:'同一部裝置輪流玩，不儲存結果。', prompts:'聊天靈感', prompt:'今天有什麼值得感謝對方的小事？' },
 en: { title:'Our everyday moments', tabs:['Messages','Mood','Wishes','Dates'], write:'Write something…', add:'Share with partner', mine:'Me', other:'Partner', empty:'Nothing here yet', error:'Unable to sync. Please retry. Up to 200 entries.', refresh:'Refresh', remove:'Delete my entry', confirm:'Delete this entry?', date:'Date', private:'Only the current linked couple can read these entries. Not end-to-end encrypted.', loading:'Syncing…', games:'Same-device games', match:'Memory match', quiz:'Couple quiz', restart:'Restart', pass:'Pass to your partner', done:'All pairs matched!', reveal:'Reveal answers', same:'You match ♡', different:'Different answers are fine. Talk about why.', options:['Take a walk','Cook together','Watch a movie'], question:'What would you most like to do together this weekend?', a:'Player one', b:'Player two', local:'Take turns on one device. Results are not stored.', prompts:'Conversation inspiration', prompt:'What small thing did you appreciate about your partner today?' },
 ms: { title:'Detik harian kita', tabs:['Mesej','Emosi','Hasrat','Tarikh'], write:'Tulis sesuatu…', add:'Kongsi dengan pasangan', mine:'Saya', other:'Pasangan', empty:'Belum ada catatan', error:'Gagal menyegerak. Cuba lagi. Had 200 catatan.', refresh:'Muat semula', remove:'Padam catatan saya', confirm:'Padam catatan ini?', date:'Tarikh', private:'Hanya pasangan yang sedang dipautkan boleh membaca. Bukan penyulitan hujung ke hujung.', loading:'Menyegerak…', games:'Permainan satu peranti', match:'Padanan memori', quiz:'Kuiz pasangan', restart:'Mula semula', pass:'Serahkan kepada pasangan', done:'Semua pasangan dipadankan!', reveal:'Dedahkan jawapan', same:'Jawapan sepadan ♡', different:'Jawapan berbeza juga baik. Bincangkan sebabnya.', options:['Berjalan bersama','Memasak bersama','Menonton filem'], question:'Apakah aktiviti bersama pilihan anda hujung minggu ini?', a:'Pemain pertama', b:'Pemain kedua', local:'Bergilir pada satu peranti. Keputusan tidak disimpan.', prompts:'Idea perbualan', prompt:'Apakah perkara kecil yang anda hargai tentang pasangan hari ini?' },
} as const
type Copy = typeof words[keyof typeof words]
const kinds = ['message','mood','wish','event'] as const
const schema = z.array(z.object({id:z.string(),kind:z.enum(kinds),body:z.string(),mine:z.boolean(),eventOn:z.string().nullable(),createdAt:z.string()}))

export function DailyPanel() {
 const {client,session,loading}=useAuth()
 const couple=useCouple()
 const {i18n}=useTranslation()
 const copy=words[(i18n.resolvedLanguage ?? 'zh-CN') as keyof typeof words] ?? words.en
 const id=couple.data?.couple?.id
 if(loading||!client||!session?.user.email_confirmed_at||!id||couple.isError||couple.isPending)return null
 return <DailyTogether key={`${session.user.id}:${id}`} client={client} userId={session.user.id} coupleId={id} copy={copy}/>
}
function DailyTogether({client,userId,coupleId,copy}:{client:SupabaseClient;userId:string;coupleId:string;copy:Copy}) {
 const [tab,setTab]=useState<typeof kinds[number]>('message')
 const [body,setBody]=useState('')
 const [date,setDate]=useState('')
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState(false)
 const lock=useRef(false)
 const request=useRef<{signature:string;id:string}|null>(null)
 const query=useQuery({queryKey:['couple-daily',userId,coupleId],queryFn:async()=>{const {data,error}=await client.rpc('get_couple_daily',{p_couple_id:coupleId});if(error)throw error;return schema.parse(data)},refetchInterval:10000,refetchIntervalInBackground:false,gcTime:0,retry:false})
 async function save(){
  if(lock.current||!body.trim()||(tab==='event'&&!date)||query.isError)return
  lock.current=true;setBusy(true);setError(false)
  const signature=JSON.stringify([tab,body.trim(),tab==='event'?date:null])
  try{if(request.current?.signature!==signature)request.current={signature,id:crypto.randomUUID()};const {error}=await client.rpc('add_couple_daily',{p_couple_id:coupleId,p_kind:tab,p_body:body.trim(),p_event_on:tab==='event'?date:null,p_request_id:request.current.id});if(error)throw error;request.current=null;setBody('');setDate('')}catch{setError(true)}finally{try{await query.refetch()}finally{lock.current=false;setBusy(false)}}
 }
 async function remove(id:string){if(lock.current||!window.confirm(copy.confirm))return;lock.current=true;setBusy(true);setError(false);try{const {error}=await client.rpc('remove_couple_daily',{p_couple_id:coupleId,p_id:id});if(error)throw error}catch{setError(true)}finally{try{await query.refetch()}finally{lock.current=false;setBusy(false)}}}
 const entries=(query.data??[]).filter(x=>x.kind===tab)
 return <section className="settings-card love-daily"><h2>{copy.title}</h2><small>{copy.private}</small><div className="love-daily-tabs">{kinds.map((kind,i)=><button type="button" key={kind} className="secondary-button" aria-pressed={tab===kind} disabled={busy} onClick={()=>{setTab(kind);setBody('');setDate('');request.current=null}}>{copy.tabs[i]}</button>)}</div>
 {query.isPending&&<p role="status">{copy.loading}</p>}{(query.isError||error)&&<div role="alert"><p>{copy.error}</p><button className="secondary-button" disabled={busy} onClick={()=>{setError(false);void query.refetch()}}>{copy.refresh}</button></div>}
 {!query.isError&&<><form onSubmit={e=>{e.preventDefault();void save()}}><label>{copy.tabs[kinds.indexOf(tab)]}<textarea value={body} placeholder={copy.write} maxLength={500} required disabled={busy} onChange={e=>setBody(e.target.value)}/></label>{tab==='event'&&<label>{copy.date}<input type="date" value={date} required disabled={busy} onChange={e=>setDate(e.target.value)}/></label>}<button className="auth-submit" disabled={busy||query.isPending||!body.trim()||(tab==='event'&&!date)}>{copy.add}</button></form><div className="love-daily-list">{!query.isPending&&!entries.length&&<p>{copy.empty}</p>}{entries.map(e=><article key={e.id}><small>{e.mine?copy.mine:copy.other} · {e.eventOn??new Date(e.createdAt).toLocaleString()}</small><p>{e.body}</p>{e.mine&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>void remove(e.id)}>{copy.remove}</button>}</article>)}</div></>}
 <LocalGames copy={copy}/><section><h3>{copy.prompts}</h3><p>{copy.prompt}</p></section></section>
}
const symbols=['🌷','🐰','🍓','⭐','🌙','💗']
function freshDeck(){const a=[...symbols,...symbols];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function LocalGames({copy}:{copy:Copy}){
 const [deck,setDeck]=useState<string[]>([])
 const [open,setOpen]=useState<number[]>([])
 const [matched,setMatched]=useState<number[]>([])
 const [answers,setAnswers]=useState<number[]>([])
 const [handOff,setHandOff]=useState(false)
 function flip(i:number){if(matched.includes(i)||open.includes(i))return;const previous=open.length===2?[]:open;const next=[...previous,i];setOpen(next);if(next.length===2&&deck[next[0]]===deck[i]){setMatched(x=>[...x,...next]);setOpen([])}}
 return <section className="love-local-games"><h3>{copy.games}</h3><small>{copy.local}</small><h4>{copy.match}</h4><button type="button" className="secondary-button" onClick={()=>{setDeck(freshDeck());setMatched([]);setOpen([])}}>{copy.restart}</button><div className="love-memory-grid">{deck.map((symbol,i)=><button type="button" key={i} className="secondary-button" aria-label={`${i+1}: ${matched.includes(i)||open.includes(i)?symbol:'?'}`} disabled={matched.includes(i)||open.includes(i)} onClick={()=>flip(i)}>{matched.includes(i)||open.includes(i)?symbol:'?'}</button>)}</div>{matched.length===12&&<p role="status">{copy.done}</p>}
 <h4>{copy.quiz}</h4><p>{copy.question}</p>{answers.length===2?<><p>{copy.a}: {copy.options[answers[0]]} · {copy.b}: {copy.options[answers[1]]}</p><p role="status">{answers[0]===answers[1]?copy.same:copy.different}</p></>:handOff?<button type="button" className="secondary-button" onClick={()=>setHandOff(false)}>{copy.pass}</button>:<><p>{answers.length===0?copy.a:copy.b}</p><div className="love-daily-tabs">{copy.options.map((x,i)=><button type="button" className="secondary-button" key={x} onClick={()=>{setAnswers(a=>[...a,i]);if(answers.length===0)setHandOff(true)}}>{x}</button>)}</div></>}<button type="button" className="secondary-button" onClick={()=>{setAnswers([]);setHandOff(false)}}>{copy.restart}</button></section>
}
