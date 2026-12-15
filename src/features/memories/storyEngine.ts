export const MAX_ITEMS = 10
export const MAX_BYTES = 150 * 1024 * 1024
export const MAX_SECONDS = 54
export type StoryMedia = { kind: 'image' | 'video'; src: string }
export function storyDurations(items: {kind: 'image' | 'video'; duration?: number}[]) {
  if (!items.length || items.length > MAX_ITEMS) throw new Error('invalid count')
  const times = items.map(item => {
    if (item.kind === 'image') return 4
    if (!Number.isFinite(item.duration) || (item.duration ?? 0) < .25) throw new Error('invalid clip')
    return Math.min(6, item.duration!)
  })
  const factor = Math.min(1, MAX_SECONDS / times.reduce((a,b)=>a+b,0))
  return times.map(t=>t*factor)
}
export function mp4Type() {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') return ''
  return ['video/mp4;codecs=avc1.42001f','video/mp4;codecs=avc1','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t)) ?? ''
}
function waitEvent(target: EventTarget, event: string, signal: AbortSignal, timeout=15000) {
  return new Promise<void>((resolve,reject)=>{
    const done=(error?: Error)=>{clearTimeout(timer);target.removeEventListener(event,ok);target.removeEventListener('error',bad);signal.removeEventListener('abort',abort);if(error)reject(error);else resolve()}
    const ok=()=>done(),bad=()=>done(new Error('media error')),abort=()=>done(new Error('cancelled'))
    const timer=window.setTimeout(()=>done(new Error('media timeout')),timeout)
    target.addEventListener(event,ok,{once:true});target.addEventListener('error',bad,{once:true});signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort()
  })
}
type Prepared = {kind:'image'; element:HTMLImageElement; width:number;height:number} | {kind:'video';element:HTMLVideoElement;width:number;height:number;duration:number}
export async function renderStory(items: StoryMedia[], title: string, signal: AbortSignal, progress:(n:number)=>void) {
  const mime=mp4Type();if(!mime)throw new Error('MP4 unavailable')
  if(!items.length||items.length>MAX_ITEMS)throw new Error('invalid count')
  const prepared:Prepared[]=[];const videos:HTMLVideoElement[]=[];const chunks:Blob[]=[]
  let recorder:MediaRecorder|undefined, stream:MediaStream|undefined, raf=0
  const abortIfHidden=()=>{if(document.hidden)throw new Error('keep app open');if(signal.aborted)throw new Error('cancelled')}
  try {
    for(const item of items){
      abortIfHidden()
      if(item.kind==='image'){
        const image=new Image();const ready=waitEvent(image,'load',signal);image.src=item.src;await ready
        if(!image.naturalWidth||!image.naturalHeight)throw new Error('invalid photo')
        prepared.push({kind:'image',element:image,width:image.naturalWidth,height:image.naturalHeight})
      }else{
        const video=document.createElement('video');videos.push(video);video.muted=true;video.playsInline=true;video.preload='auto'
        const ready=waitEvent(video,'loadeddata',signal);video.src=item.src;video.load();await ready
        if(!video.videoWidth||!video.videoHeight||!Number.isFinite(video.duration))throw new Error('invalid video')
        prepared.push({kind:'video',element:video,width:video.videoWidth,height:video.videoHeight,duration:video.duration})
      }
    }
    const durations=storyDurations(prepared);const total=durations.reduce((a,b)=>a+b,0)
    const canvas=document.createElement('canvas');canvas.width=720;canvas.height=1280
    const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('canvas unavailable')
    const draw=(i:number,elapsed:number)=>{
      const item=prepared[i],duration=durations[i];const ratio=Math.min(1,elapsed/duration)
      ctx.fillStyle='#291f2a';ctx.fillRect(0,0,720,1280)
      const zoom=item.kind==='image'?1+.035*ratio:1
      const scale=Math.min(720/item.width,1150/item.height)*zoom
      const w=item.width*scale,h=item.height*scale
      ctx.save();ctx.beginPath();ctx.rect(0,0,720,1280);ctx.clip();ctx.drawImage(item.element,(720-w)/2,(1280-h)/2,w,h);ctx.restore()
      const fade=Math.min(1,elapsed/.24,Math.max(0,duration-elapsed)/.24)
      ctx.fillStyle=`rgba(41,31,42,${1-fade})`;ctx.fillRect(0,0,720,1280)
      if(title.trim()){
        ctx.font='500 32px sans-serif';ctx.textAlign='center';ctx.fillStyle='rgba(34,24,31,.65)';ctx.fillRect(0,1110,720,106);ctx.fillStyle='#fff4f6';ctx.fillText(title.trim().slice(0,48),360,1174,640)
      }
    }
    draw(0,.24);stream=canvas.captureStream(24);recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2500000})
    const active=recorder;let failed=false
    const finished=new Promise<Blob>((resolve,reject)=>{
      active.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
      active.onerror=()=>{failed=true;reject(new Error('recording failed'))}
      active.onstop=()=>resolve(new Blob(chunks,{type:'video/mp4'}))
    });void finished.catch(()=>{})
    active.start(1000);const start=performance.now();let completed=0
    for(let i=0;i<prepared.length;i++){
      abortIfHidden();if(failed)throw new Error('recording failed')
      const item=prepared[i]
      if(item.kind==='video'){
        item.element.currentTime=0
        await Promise.race([item.element.play(),new Promise<never>((_,reject)=>window.setTimeout(()=>reject(new Error('play timeout')),3500))])
      }
      const segmentStart=performance.now()
      await new Promise<void>((resolve,reject)=>{
        const done=(err?:unknown)=>{clearTimeout(timer);cancelAnimationFrame(raf);signal.removeEventListener('abort',cancel);document.removeEventListener('visibilitychange',visibility);if(err)reject(err);else resolve()}
        const cancel=()=>done(new Error('cancelled'));const visibility=()=>{if(document.hidden)done(new Error('keep app open'))}
        const timer=window.setTimeout(()=>done(new Error('render timeout')),Math.ceil(durations[i]*1000)+2000)
        const tick=(now:number)=>{try{abortIfHidden();if(failed||now-start>57000)throw new Error('render interrupted');const elapsed=Math.min(durations[i],(now-segmentStart)/1000);draw(i,elapsed);progress(Math.min(99,Math.floor((completed+elapsed)/total*100)));if(elapsed>=durations[i])done();else raf=requestAnimationFrame(tick)}catch(e){done(e)}}
        signal.addEventListener('abort',cancel,{once:true});document.addEventListener('visibilitychange',visibility);if(signal.aborted)cancel();else raf=requestAnimationFrame(tick)
      })
      if(item.kind==='video')item.element.pause()
      completed+=durations[i]
    }
    active.stop();const result=await Promise.race([finished,new Promise<never>((_,reject)=>window.setTimeout(()=>reject(new Error('recording timeout')),10000))]);abortIfHidden()
    if(result.size<1000||String.fromCharCode(...new Uint8Array(await result.slice(4,8).arrayBuffer()))!=='ftyp')throw new Error('invalid MP4')
    const verify=document.createElement('video');const url=URL.createObjectURL(result)
    try{const ready=waitEvent(verify,'loadedmetadata',signal);verify.src=url;await ready;if(!Number.isFinite(verify.duration)||verify.duration<=0||verify.duration>=60||verify.videoWidth!==720||verify.videoHeight!==1280)throw new Error('invalid output')}finally{verify.removeAttribute('src');verify.load();URL.revokeObjectURL(url)}
    progress(100);return result
  } finally {
    cancelAnimationFrame(raf);if(recorder&&recorder.state!=='inactive')recorder.stop();stream?.getTracks().forEach(track=>track.stop());videos.forEach(v=>{v.pause();v.removeAttribute('src');v.load()})
  }
}
