import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { availableCards, type AfterDarkCard, type AfterDarkKind, type AfterDarkLocale, type AfterDarkTopic } from './afterDarkCards'
import './afterDark.css'
import { AfterDarkPlus } from './AfterDarkPlus'
import '../play/pet.css'
const messages = {
 'zh-CN': {title:'After Dark · 心动之夜',note:'仅供已互相开启私人空间的成年情侣同屏、线下互动。每轮双方自愿，抽到的卡片不是义务，可以不解释地跳过或停止。',one:'第一位伴侣愿意玩下一轮',two:'第二位伴侣愿意玩下一轮',truth:'真心话',dare:'大冒险',random:'随机心动',skip:'跳过 / 下一轮',stop:'结束游戏',empty:'没有符合共同选择的卡片。',error:'共同授权已失效或无法确认，请重新开启。',check:'检查双方授权中…',turn:'当前轮到',a:'第一位伴侣',b:'第二位伴侣',private:'不上传游戏答案，不记录完成情况，不影响积分。'},
 'zh-TW': {title:'After Dark · 心動之夜',note:'僅供已互相開啟私人空間的成年情侶同屏、線下互動。每輪雙方自願，抽到的卡片不是義務，可以不解釋地跳過或停止。',one:'第一位伴侶願意玩下一輪',two:'第二位伴侶願意玩下一輪',truth:'真心話',dare:'大冒險',random:'隨機心動',skip:'跳過 / 下一輪',stop:'結束遊戲',empty:'沒有符合共同選擇的卡片。',error:'共同授權已失效或無法確認，請重新開啟。',check:'檢查雙方授權中…',turn:'目前輪到',a:'第一位伴侶',b:'第二位伴侶',private:'不上傳遊戲答案，不記錄完成情況，不影響積分。'},
 en: {title:'After Dark · Couple play',note:'For adult partners who mutually opted into private space, playing together in person on one screen. Every round is optional. Skip or stop without explaining.',one:'Partner one wants to play the next round',two:'Partner two wants to play the next round',truth:'Truth',dare:'Dare',random:'Surprise me',skip:'Skip / next round',stop:'End game',empty:'No cards match your shared choices.',error:'Mutual permission is unavailable. Reopen the private space.',check:'Checking mutual permission…',turn:'Current turn',a:'Partner one',b:'Partner two',private:'No answers uploaded, no completion history, no points affected.'},
 ms: {title:'After Dark · Malam romantik',note:'Untuk pasangan dewasa yang sama-sama memilih ruang peribadi, bermain bersama secara bersemuka pada satu skrin. Setiap pusingan sukarela. Langkau atau berhenti tanpa penjelasan.',one:'Pasangan pertama mahu bermain pusingan seterusnya',two:'Pasangan kedua mahu bermain pusingan seterusnya',truth:'Soalan jujur',dare:'Cabaran',random:'Kejutan',skip:'Langkau / seterusnya',stop:'Tamat permainan',empty:'Tiada kad yang sepadan dengan pilihan bersama.',error:'Persetujuan bersama tidak dapat disahkan. Buka semula ruang peribadi.',check:'Menyemak persetujuan…',turn:'Giliran',a:'Pasangan pertama',b:'Pasangan kedua',private:'Jawapan tidak dimuat naik, tiada rekod selesai dan tiada kesan pada mata.'},
} as const
const deckCopy = {"zh-CN": ["浪漫卡组", "成人亲密沟通", "仅限双方均满18岁。成人卡组涉及性生活、性交意愿及性健康话题。每次亲密行为都需要双方清醒、明确、持续同意；同意抽卡不等于同意性行为。可拒绝、跳过、停止，不扣分。"], "zh-TW": ["浪漫卡組", "成人親密溝通", "僅限雙方均滿18歲。成人卡組涉及性生活、性交意願及性健康話題。每次親密行為都需要雙方清醒、明確、持續同意；同意抽卡不等於同意性行為。可拒絕、跳過、停止，不扣分。"], "en": ["Romantic deck", "Adult intimacy discussion", "For partners both 18+. This deck includes sex life, willingness to have intercourse and sexual health. Every intimate act requires clear, ongoing consent from both partners able to consent. Consent to draw a card is not consent to sex. Skip or stop without penalties."], "ms": ["Kad romantik", "Perbincangan intim dewasa", "Untuk pasangan yang kedua-duanya berumur 18+. Kad ini meliputi kehidupan seks, kesediaan melakukan hubungan seks dan kesihatan seksual. Setiap tindakan intim memerlukan persetujuan jelas dan berterusan daripada kedua-duanya yang mampu bersetuju. Persetujuan mencabut kad bukan persetujuan untuk seks. Langkau atau berhenti tanpa penalti."]} as const
function randomFraction(): number {
 return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
}
export function AfterDarkGame({shared, verify}:{shared:readonly AfterDarkTopic[]; verify:()=>Promise<readonly AfterDarkTopic[] | null>}) {
 const {i18n}=useTranslation()
 const locale=(i18n.resolvedLanguage??'en') as AfterDarkLocale
 const copy=messages[locale]??messages.en
 const deck=deckCopy[locale]??deckCopy.en
 const [advanced,setAdvanced]=useState(false)
 const [one,setOne]=useState(false),[two,setTwo]=useState(false),[busy,setBusy]=useState(false)
 const [card,setCard]=useState<AfterDarkCard|null>(null),[used,setUsed]=useState<string[]>([]),[turn,setTurn]=useState(false),[error,setError]=useState(false)
 const generation=useRef(0),lock=useRef(false)
 const shown=card&&shared.includes(card.topic)?card:null
 function clearRound(next:boolean) {generation.current++;lock.current=false;setBusy(false);setCard(null);setOne(false);setTwo(false);setError(false);if(next)setTurn(x=>!x);else{setTurn(false);setUsed([])}}
 async function draw(kind:AfterDarkKind|'random', random:number) {
  if(!one||!two||lock.current||shown)return
  lock.current=true;const id=++generation.current;setBusy(true);setError(false)
  try {const topics=await verify();if(id!==generation.current)return;if(!topics){setError(true);return}
   const pool=availableCards(topics,kind,used,advanced);if(!pool.length)return
   const selected=pool[Math.floor(random*pool.length)];setCard(selected);setUsed(prev=>[...prev,selected.id]);setOne(false);setTwo(false)
  } catch {if(id===generation.current)setError(true)} finally {if(id===generation.current){lock.current=false;setBusy(false)}}
 }
 return <section className="after-dark" aria-label={copy.title}><h3>{copy.title}</h3><p>{copy.note}</p><div className="love-memory-tabs">{[false,true].map((v,i)=><button key={String(v)} type="button" className="secondary-button" aria-pressed={advanced===v} onClick={()=>{clearRound(false);setAdvanced(v)}}>{deck[i]}</button>)}</div>{advanced&&<p role="note">{deck[2]}</p>}<p>{copy.turn}: {turn?copy.b:copy.a}</p>{error&&<p role="alert">{copy.error}</p>}{shared.length===0?<p>{copy.empty}</p>:shown?<div className="after-dark-card"><strong>{copy[shown.kind]}</strong><p>{shown.text[locale]??shown.text.en}</p><button className="secondary-button" type="button" onClick={()=>clearRound(true)}>{copy.skip}</button></div>:<><label><input type="checkbox" checked={one} disabled={busy} onChange={e=>setOne(e.target.checked)}/>{copy.one}</label><label><input type="checkbox" checked={two} disabled={busy} onChange={e=>setTwo(e.target.checked)}/>{copy.two}</label><div className="love-memory-tabs">{(['truth','dare','random'] as const).map(kind=><button type="button" className="secondary-button" key={kind} disabled={busy||!one||!two||!availableCards(shared,kind,used,advanced).length} onClick={()=>void draw(kind,randomFraction())}>{copy[kind]}</button>)}</div>{busy&&<p role="status">{copy.check}</p>}</>}<button type="button" className="secondary-button" onClick={()=>{clearRound(false);setAdvanced(false)}}>{copy.stop}</button><p>{copy.private}</p><AfterDarkPlus key={shared.join('|')} shared={shared} verify={verify}/></section>
}
