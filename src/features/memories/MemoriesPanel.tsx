import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { useAuth } from '../auth/AuthContext'
import { useCouple } from '../couple/useCouple'
import './memories.css'
import { StoryMaker } from './StoryMaker'

const translations = {
 'zh-CN': ['我们的回忆','打开相机 / 选择照片','保存给双方','丢弃照片','删除我的照片','刷新相册','回忆拼图','导出拼图','每月14日','恋爱纪念日','所有照片','普通生活照片；请获得照片中人物同意。保存后当前绑定双方可见，非端到端加密。每对情侣最多30张。请勿上传裸露或私密照片。','操作失败，请重试。相册或免费空间可能已满。','还没有照片','处理中…','确认删除？','查看相册','关闭相册','请选择月份'],
 'zh-TW': ['我們的回憶','開啟相機 / 選擇照片','儲存給雙方','捨棄照片','刪除我的照片','重新整理','回憶拼圖','匯出拼圖','每月14日','戀愛紀念日','所有照片','一般生活照片；請取得照片中人物同意。儲存後目前綁定雙方可見，非端對端加密。每對伴侶最多30張。請勿上傳裸露或私密照片。','操作失敗，請重試。相簿或免費空間可能已滿。','還沒有照片','處理中…','確認刪除？','查看相簿','關閉相簿','請選擇月份'],
 en: ['Our memories','Camera / choose photo','Save for both','Discard photo','Delete my photo','Refresh album','Memory collage','Export collage','14th of each month','Anniversary','All photos','Everyday photos only, with permission from everyone pictured. Saved photos are visible to the currently linked couple, not end-to-end encrypted. Up to 30 per couple. No nude or intimate images.','Unable to complete. Try again; album or free storage may be full.','No photos yet','Working…','Delete this photo?','Open album','Close album','Choose month'],
 ms: ['Kenangan kita','Kamera / pilih foto','Simpan untuk berdua','Buang foto','Padam foto saya','Muat semula album','Kolaj kenangan','Eksport kolaj','14 haribulan','Ulang tahun','Semua foto','Foto harian sahaja, dengan izin semua individu dalam foto. Foto disimpan boleh dilihat pasangan yang sedang dipautkan, bukan penyulitan hujung ke hujung. Had 30 setiap pasangan. Tiada foto bogel atau intim.','Gagal. Cuba lagi; album atau ruang percuma mungkin penuh.','Belum ada foto','Memproses…','Padam foto ini?','Buka album','Tutup album','Pilih bulan'],
} as const
const metadata = z.array(z.object({id:z.string().uuid(),mine:z.boolean(),createdAt:z.string()}))
type Meta = z.infer<typeof metadata>[number]
type Copy = typeof translations[keyof typeof translations]
const jpegPrefix = 'data:image/jpeg;base64,'
function calendarDay(value: string) {
 const d = new Date(value)
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}
function imageFrom(src: string) {return new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('image decode'));image.src=src})}
async function prepare(file:File) {
 if(!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type)||file.size>20*1024*1024)throw new Error('invalid input')
 const url=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(new Error('file read'));reader.onerror=()=>reject(new Error('file read'));reader.readAsDataURL(file)})
  const image=await imageFrom(url)
  if(!image.naturalWidth||!image.naturalHeight)throw new Error('invalid image')
  const canvas=document.createElement('canvas');const ctx=canvas.getContext('2d');if(!ctx)throw new Error('canvas unavailable')
  for(const max of [1000,800,600,450,320]){
   const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height)
   for(const quality of [.8,.65,.45]){const src=canvas.toDataURL('image/jpeg',quality);if(src.startsWith(jpegPrefix)&&src.length-jpegPrefix.length<=163840)return src}
  }
  throw new Error('photo too large')
}
async function readPhoto(client:SupabaseClient,coupleId:string,id:string){const {data,error}=await client.rpc('read_couple_memory',{p_couple_id:coupleId,p_id:id});if(error||typeof data!=='string'||!data.match(/^[A-Za-z0-9+/]+={0,2}$/)||data.length>163840)throw new Error('photo unavailable');return jpegPrefix+data}
export function MemoriesPanel(){
 const {client,session,loading}=useAuth();const couple=useCouple();const {i18n}=useTranslation();const copy=translations[(i18n.resolvedLanguage??'zh-CN') as keyof typeof translations]??translations.en
 const active=couple.data?.couple
 if(loading||!client||!session?.user.email_confirmed_at||!active?.id||couple.isError||couple.isPending)return null
 return <Album key={`${session.user.id}:${active.id}`} client={client} userId={session.user.id} coupleId={active.id} anniversary={couple.data?.settings?.anniversary_date??active.relationship_start_date??''} copy={copy}/>
}
function Album({client,userId,coupleId,anniversary,copy}:{client:SupabaseClient;userId:string;coupleId:string;anniversary:string;copy:Copy}){
 const [open,setOpen]=useState(false);const [draft,setDraft]=useState<{id:string;src:string}|null>(null);const [busy,setBusy]=useState(false);const [error,setError]=useState(false);const [month,setMonth]=useState(calendarDay(new Date().toISOString()).slice(0,7));const [filter,setFilter]=useState<'all'|'fourteen'|'anniversary'>('all');const lock=useRef(false)
 const query=useQuery({queryKey:['memories',userId,coupleId],enabled:open,queryFn:async()=>{const {data,error}=await client.rpc('list_couple_memories',{p_couple_id:coupleId});if(error)throw error;return metadata.parse(data)},gcTime:0,retry:false,refetchOnWindowFocus:true})
 const rows=(query.data??[]).filter(m=>{const day=calendarDay(m.createdAt);return day.slice(0,7)===month&&(filter==='all'||(filter==='fourteen'&&day.slice(-2)==='14')||(filter==='anniversary'&&day.slice(5)===anniversary.slice(5,10)))})
 const months=[...new Set([calendarDay(new Date().toISOString()).slice(0,7),...(query.data??[]).map(m=>calendarDay(m.createdAt).slice(0,7)),month])].sort().reverse()
 async function work(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError(false);try{await fn()}catch{setError(true)}finally{lock.current=false;setBusy(false)}}
 async function save(){if(!draft)return;const current=draft;await work(async()=>{const {error}=await client.rpc('save_couple_memory',{p_couple_id:coupleId,p_id:current.id,p_jpeg:current.src.slice(jpegPrefix.length)});if(error)throw error;setDraft(null);setMonth(calendarDay(new Date().toISOString()).slice(0,7));setFilter('all');await query.refetch()})}
 async function remove(id:string){if(!window.confirm(copy[15]))return;await work(async()=>{const {error}=await client.rpc('delete_couple_memory',{p_couple_id:coupleId,p_id:id});if(error)throw error;await query.refetch()})}
 async function exportCollage(){await work(async()=>{if(!rows.length||query.isError)return;const selected=rows.slice(0,30);const canvas=document.createElement('canvas');const cols=Math.min(3,selected.length);const tile=320;canvas.width=cols*tile;canvas.height=Math.ceil(selected.length/cols)*tile;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('canvas unavailable');ctx.fillStyle='#f7e5eb';ctx.fillRect(0,0,canvas.width,canvas.height);for(let i=0;i<selected.length;i++){const photo=await imageFrom(await readPhoto(client,coupleId,selected[i].id));const scale=Math.min((tile-16)/photo.naturalWidth,(tile-16)/photo.naturalHeight);const w=photo.naturalWidth*scale,h=photo.naturalHeight*scale;ctx.drawImage(photo,(i%cols)*tile+(tile-w)/2,Math.floor(i/cols)*tile+(tile-h)/2,w,h)}const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('export failed')),'image/jpeg',.9));const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=`LoveOS-${month}-${filter}.jpg`;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),60000)})}
 return <section className="settings-card love-memories"><h2>{copy[0]}</h2><p>{copy[11]}</p><button type="button" className="secondary-button" disabled={busy||!!draft} onClick={()=>setOpen(!open)}>{open?copy[17]:copy[16]}</button>{open&&<><label className="love-camera">{copy[1]}<input type="file" accept="image/*" capture="environment" disabled={busy||!!draft||query.isError} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void work(async()=>setDraft({id:crypto.randomUUID(),src:await prepare(file)}))}}/></label>{draft&&<div className="love-photo-preview"><img src={draft.src} alt={copy[1]}/><button type="button" className="auth-submit" disabled={busy} onClick={()=>void save()}>{copy[2]}</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>setDraft(null)}>{copy[3]}</button></div>}{busy&&<p role="status">{copy[14]}</p>}{(error||query.isError)&&<p role="alert">{copy[12]}</p>}<button type="button" className="secondary-button" disabled={busy} onClick={()=>void query.refetch()}>{copy[5]}</button>{!query.isError&&<><h3>{copy[6]}</h3><label>{copy[18]}<select value={month} disabled={busy} onChange={e=>setMonth(e.target.value)}>{months.map(m=><option key={m}>{m}</option>)}</select></label><div className="love-memory-tabs">{(['all','fourteen','anniversary'] as const).map((f,i)=><button type="button" className="secondary-button" key={f} disabled={busy||(f==='anniversary'&&!anniversary)} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{copy[[10,8,9][i]]}</button>)}</div><button type="button" className="secondary-button" disabled={busy||!rows.length} onClick={()=>void exportCollage()}>{copy[7]}</button>{!query.isPending&&!rows.length&&<p>{copy[13]}</p>}<StoryMaker album={rows} scope={[userId,coupleId]} readPhoto={id=>readPhoto(client,coupleId,id)}/><div className="love-photo-grid">{rows.map(row=><Photo key={row.id} row={row} client={client} userId={userId} coupleId={coupleId} copy={copy} busy={busy} remove={remove}/>)}</div></>}</>}</section>
}
function Photo({row,client,userId,coupleId,copy,busy,remove}:{row:Meta;client:SupabaseClient;userId:string;coupleId:string;copy:Copy;busy:boolean;remove:(id:string)=>Promise<void>}){
 const query=useQuery({queryKey:['memory-image',userId,coupleId,row.id],queryFn:()=>readPhoto(client,coupleId,row.id),gcTime:0,retry:false,refetchOnWindowFocus:true})
 return <article>{query.isError?<p>{copy[12]}</p>:query.data?<img src={query.data} alt={calendarDay(row.createdAt)} loading="lazy"/>:<p>{copy[14]}</p>}<small>{calendarDay(row.createdAt)}</small>{row.mine&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>void remove(row.id)}>{copy[4]}</button>}</article>
}
