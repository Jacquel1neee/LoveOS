import { useState, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { useAuth } from '../auth/AuthContext'
import { useCouple } from '../couple/useCouple'
import './play.css'

const translations = {
  'zh-CN': { title:'一起玩', pet:'我们的小宠物', game:'双人井字棋', care:'照顾一下', cared:'今天已照顾', partner:'Ta 今天已照顾', waiting:'Ta 还没照顾', level:'等级', xp:'成长值', rule:'每天每人可照顾一次（UTC）。没有扣分或惩罚。', mine:'轮到你啦', other:'轮到 Ta 啦', win:'你赢啦！', lose:'Ta 赢啦！', draw:'平局，抱抱 ♡', restart:'再玩一局', pause:'互动已暂停', cell:'格子', refresh:'刷新', error:'暂时无法同步，请重试', loading:'正在同步…', seed:'小小种子', baby:'软萌宝宝', grown:'暖心伙伴', mature:'幸福守护者', noMoney:'游戏不消耗或发放 Love Coins。', symbol:'你的棋子', careDone:'照顾成功 ♡' },
  'zh-TW': { title:'一起玩', pet:'我們的小寵物', game:'雙人井字棋', care:'照顧一下', cared:'今天已照顧', partner:'Ta 今天已照顧', waiting:'Ta 還沒照顧', level:'等級', xp:'成長值', rule:'每天每人可照顧一次（UTC）。沒有扣分或懲罰。', mine:'輪到你啦', other:'輪到 Ta 啦', win:'你贏啦！', lose:'Ta 贏啦！', draw:'平手，抱抱 ♡', restart:'再玩一局', pause:'互動已暫停', cell:'格子', refresh:'重新整理', error:'暫時無法同步，請重試', loading:'正在同步…', seed:'小小種子', baby:'軟萌寶寶', grown:'暖心夥伴', mature:'幸福守護者', noMoney:'遊戲不消耗或發放 Love Coins。', symbol:'你的棋子', careDone:'照顧成功 ♡' },
  en: { title:'Play together', pet:'Our little pet', game:'Tic-tac-toe for two', care:'Give some care', cared:'Cared for today', partner:'Partner cared today', waiting:'Partner has not cared yet', level:'Level', xp:'Growth XP', rule:'One care action per person each UTC day. No penalties.', mine:'Your turn', other:'Their turn', win:'You won!', lose:'Your partner won!', draw:'A draw ♡', restart:'Play again', pause:'Interaction paused', cell:'Cell', refresh:'Refresh', error:'Unable to sync. Please retry.', loading:'Syncing…', seed:'Little seed', baby:'Tiny baby', grown:'Warm companion', mature:'Love guardian', noMoney:'Games neither spend nor award Love Coins.', symbol:'Your symbol', careDone:'Care sent ♡' },
  ms: { title:'Main bersama', pet:'Si comel kita', game:'Tic-tac-toe berdua', care:'Beri kasih sayang', cared:'Sudah dijaga hari ini', partner:'Pasangan sudah menjaga hari ini', waiting:'Pasangan belum menjaga', level:'Tahap', xp:'XP pertumbuhan', rule:'Sekali penjagaan setiap orang setiap hari UTC. Tiada penalti.', mine:'Giliran anda', other:'Giliran pasangan', win:'Anda menang!', lose:'Pasangan menang!', draw:'Seri ♡', restart:'Main lagi', pause:'Interaksi dijeda', cell:'Petak', refresh:'Muat semula', error:'Gagal menyegerak. Cuba lagi.', loading:'Menyegerak…', seed:'Benih kecil', baby:'Si kecil', grown:'Teman mesra', mature:'Penjaga kasih', noMoney:'Permainan tidak menggunakan atau memberikan Love Coins.', symbol:'Simbol anda', careDone:'Kasih sayang dihantar ♡' },
} as const

const playSchema = z.object({board:z.string().regex(/^[.XO]{9}$/), turn:z.union([z.literal(1),z.literal(2)]), winner:z.number().int().min(0).max(3), revision:z.number().int().nonnegative(), xp:z.number().int().nonnegative(), self:z.union([z.literal(1),z.literal(2)]), paused:z.boolean(), cared:z.boolean(), partnerCared:z.boolean()})

export function PlayPanel() {
  const {client,session,loading}=useAuth()
  const couple=useCouple()
  const {i18n}=useTranslation()
  const locale=i18n.resolvedLanguage ?? 'zh-CN'
  const copy=translations[locale as keyof typeof translations] ?? translations.en
  const id=couple.data?.couple?.id
  if (loading || !client || !session?.user.email_confirmed_at || !id || couple.isError || couple.isPending) return null
  return <PlayTogether key={`${session.user.id}:${id}`} client={client} userId={session.user.id} coupleId={id} copy={copy} />
}

function PlayTogether({client,userId,coupleId,copy}:{client:SupabaseClient;userId:string;coupleId:string;copy:typeof translations[keyof typeof translations]}) {
  const [busy,setBusy]=useState(false)
  const lock=useRef(false)
  const [error,setError]=useState(false)
  const [careDone,setCareDone]=useState(false)
  const query=useQuery({queryKey:['couple-play',userId,coupleId],queryFn:async()=>{
    const {data,error}=await client.rpc('get_couple_play',{p_couple_id:coupleId})
    if(error) throw error
    return playSchema.parse(data)
  },refetchInterval:5000,refetchIntervalInBackground:false,refetchOnWindowFocus:true,gcTime:0,retry:false})
  const s=query.data
  async function act(action:'move'|'restart'|'care',cell:number|null=null) {
    if(lock.current || !s || s.paused || query.isError) return
    lock.current=true; setBusy(true); setError(false); setCareDone(false)
    try {
      const {error}=await client.rpc('mutate_couple_play',{p_couple_id:coupleId,p_action:action,p_cell:cell,p_revision:s.revision})
      if(error) throw error
      if(action==='care') setCareDone(true)
    } catch {setError(true)} finally {
      try {await query.refetch()} finally {lock.current=false;setBusy(false)}
    }
  }
  const stage=s ? Math.min(3,Math.floor(s.xp/100)) : 0
  const disabled=busy || query.isError || !!s?.paused
  const state=s && (s.paused?copy.pause:s.winner===3?copy.draw:s.winner===s.self?copy.win:s.winner?copy.lose:s.turn===s.self?copy.mine:copy.other)
  return <section className="love-play-panel settings-card" aria-label={copy.title}>
    <h2>{copy.title}</h2>
    {query.isPending && <p role="status">{copy.loading}</p>}
    {(query.isError || error) && <div role="alert"><p>{copy.error}</p><button className="secondary-button" type="button" disabled={busy} onClick={()=>{setError(false);void query.refetch()}}>{copy.refresh}</button></div>}
    {s && !query.isError && <div className="love-play-grid">
      <section className="love-play-card"><h3>{copy.pet}</h3><div className="love-pet-emoji" aria-hidden="true">{['🌱','🐣','🐰','💗'][stage]}</div><strong>{[copy.seed,copy.baby,copy.grown,copy.mature][stage]}</strong><p>{copy.level} {Math.floor(s.xp/100)+1} · {s.xp} {copy.xp}</p><progress aria-label={copy.xp} value={s.xp%100} max={100}/><button type="button" className="auth-submit" disabled={disabled||s.cared} onClick={()=>void act('care')}>{s.cared?copy.cared:copy.care}</button><small>{s.partnerCared?copy.partner:copy.waiting}</small><small>{copy.rule}</small>{careDone&&<p role="status">{copy.careDone}</p>}</section>
      <section className="love-play-card"><h3>{copy.game}</h3><p>{copy.symbol}: {s.self===1?'X':'O'}</p><p role="status">{state}</p><div className="love-game-board">{s.board.split('').map((mark,i)=><button key={i} type="button" className="love-game-cell" aria-label={`${copy.cell} ${i+1}: ${mark==='.'?'–':mark}`} disabled={disabled||s.winner!==0||s.turn!==s.self||mark!=='.'} onClick={()=>void act('move',i+1)}>{mark==='.'?'·':mark}</button>)}</div>{s.winner!==0&&<button type="button" className="auth-submit" disabled={disabled} onClick={()=>void act('restart')}>{copy.restart}</button>}<small>{copy.noMoney}</small></section>
    </div>}
  </section>
}
