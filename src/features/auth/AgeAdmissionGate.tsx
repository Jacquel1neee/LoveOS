import { useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from './AuthContext'
import './ageAdmission.css'

const messages = {
  'zh-CN': { title:'欢迎来到 LoveOS', age:'LoveOS 只供年满 18 岁的成年人使用。请如实确认。', notice:'这是年龄自我声明，不是身份证明。我们记录声明时间及版本，不收集生日或身份证。', confirm:'我确认已满 18 岁', decline:'我未满 18 岁 / 不确认，退出', continue:'进入 LoveOS', loading:'正在确认账号资格…', retry:'重试', error:'无法确认账号资格，请重试。', privacy:'隐私政策', terms:'服务条款', manage:'管理或删除我的账号', help:'需要帮助？联系', verify:'请先验证邮箱。', restricted:'账号管理仅供退出或删除账号，普通功能仍需年龄声明。' },
  'zh-TW': { title:'歡迎來到 LoveOS', age:'LoveOS 僅供年滿 18 歲的成年人使用。請如實確認。', notice:'這是年齡自我聲明，不是身分證明。我們記錄聲明時間及版本，不收集生日或身分證。', confirm:'我確認已滿 18 歲', decline:'我未滿 18 歲 / 不確認，登出', continue:'進入 LoveOS', loading:'正在確認帳號資格…', retry:'重試', error:'無法確認帳號資格，請重試。', privacy:'隱私權政策', terms:'服務條款', manage:'管理或刪除我的帳號', help:'需要協助？聯絡', verify:'請先驗證電子郵件。', restricted:'帳號管理僅供登出或刪除帳號，一般功能仍需年齡聲明。' },
  en: { title:'Welcome to LoveOS', age:'LoveOS is for adults aged 18 or over. Please answer truthfully.', notice:'This is a self-declaration, not identity verification. We store its time and version, not your birth date or identity document.', confirm:'I confirm that I am 18 or older', decline:'Under 18 / do not confirm — sign out', continue:'Enter LoveOS', loading:'Checking account eligibility…', retry:'Try again', error:'Unable to check eligibility. Please retry.', privacy:'Privacy policy', terms:'Terms of service', manage:'Manage or delete my account', help:'Need help? Contact', verify:'Verify your email first.', restricted:'Account management is available for sign-out or deletion only. Other features require the age declaration.' },
  ms: { title:'Selamat datang ke LoveOS', age:'LoveOS hanya untuk orang dewasa berumur 18 tahun ke atas. Sila jawab dengan jujur.', notice:'Ini ialah pengisytiharan kendiri, bukan pengesahan identiti. Kami menyimpan masa dan versi pengisytiharan, bukan tarikh lahir atau dokumen identiti.', confirm:'Saya mengesahkan bahawa saya berumur 18 tahun ke atas', decline:'Bawah 18 tahun / tidak mengesahkan — log keluar', continue:'Masuk LoveOS', loading:'Menyemak kelayakan akaun…', retry:'Cuba lagi', error:'Kelayakan tidak dapat disemak. Cuba lagi.', privacy:'Dasar privasi', terms:'Terma perkhidmatan', manage:'Urus atau padam akaun saya', help:'Perlu bantuan? Hubungi', verify:'Sahkan e-mel anda dahulu.', restricted:'Pengurusan akaun tersedia untuk log keluar atau pemadaman sahaja. Ciri lain memerlukan pengisytiharan umur.' },
} as const

export function AgeAdmissionGate({children}:{children:ReactNode}) {
  if (import.meta.env.VITE_LOVEOS_AGE_GATE !== 'true') return children
  return <AccountKeyedGate>{children}</AccountKeyedGate>
}

function AccountKeyedGate({children}:{children:ReactNode}) {
  const {session}=useAuth()
  return <EnabledGate key={session?.user.id ?? 'guest'}>{children}</EnabledGate>
}

function EnabledGate({children}:{children:ReactNode}) {
  const {client,session,loading}=useAuth()
  const {i18n}=useTranslation()
  const location=useLocation()
  const locale=i18n.resolvedLanguage ?? 'zh-CN'
  const copy=messages[locale as keyof typeof messages] ?? messages.en
  const [confirmed,setConfirmed]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(false)
  const user=session?.user
  const query=useQuery({queryKey:['loveos-age-admission',user?.id],enabled:!!client&&!!user?.email_confirmed_at,queryFn:async()=>{
    if(!client) throw new Error('no client')
    const {data,error}=await client.rpc('loveos_age_declared')
    if(error || typeof data!=='boolean') throw new Error('age check failed')
    return data
  },retry:false,refetchOnWindowFocus:true,staleTime:0,gcTime:0})
  if(location.pathname==='/legal'||location.pathname.startsWith('/legal/')) return children
  if(client&&loading) return <p role="status">{copy.loading}</p>
  if(!client||!user) return location.pathname==='/' || location.pathname.startsWith('/account/') ? children : <Navigate to="/account/sign-in" replace />
  if(query.data===true&&!query.isError) return children
  if(location.pathname==='/account' && new URLSearchParams(location.search).get('privacy')==='1') return <><p role="status" className="love-age-warning">{copy.restricted} <Link to="/account">{copy.title}</Link></p>{children}</>
  async function submit(){
    if(!confirmed||!client||busy) return
    setBusy(true);setError(false)
    try{const result=await client.rpc('loveos_confirm_age',{p_confirmed:true});if(result.error||result.data!==true) throw new Error('declaration failed');await query.refetch()}catch{setError(true)}finally{setBusy(false)}
  }
  async function decline(){
    if(!client||busy) return
    setBusy(true);setError(false)
    try{const result=await client.auth.signOut({scope:'local'});if(result.error)throw result.error}catch{setError(true)}finally{setBusy(false)}
  }
  return <section className="settings-card love-age-gate" aria-label={copy.title}>
    <div className="love-age-mark" aria-hidden="true">18+</div><h1>{copy.title}</h1><p>{copy.age}</p><p className="love-age-caption">{copy.notice}</p>
    {!user.email_confirmed_at?<p role="status">{copy.verify}</p>:query.isPending?<p role="status">{copy.loading}</p>:query.isError?<p role="alert">{copy.error} <button type="button" className="secondary-button" onClick={()=>void query.refetch()}>{copy.retry}</button></p>:<><label className="love-age-confirm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>{copy.confirm}</label><button className="auth-submit" type="button" disabled={!confirmed||busy} onClick={()=>void submit()}>{copy.continue}</button></>}
    {error&&<p role="alert">{copy.error}</p>}
    <button type="button" className="secondary-button" disabled={busy} onClick={()=>void decline()}>{copy.decline}</button>
    <div className="auth-links"><Link to="/legal/privacy">{copy.privacy}</Link><Link to="/legal/terms">{copy.terms}</Link><Link to="/account?privacy=1">{copy.manage}</Link></div>
    <p className="love-age-caption">{copy.help} <a href="mailto:loveos3628@gmail.com">loveos3628@gmail.com</a></p>
  </section>
}
