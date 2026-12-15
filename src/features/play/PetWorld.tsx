import { useEffect, useRef, useState } from 'react'
import type { ReactNode, PointerEvent, MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { createPetScene } from './petScene'
import { PetPuzzle } from './PetPuzzle'
import { nextStar } from './petStarGame'
import type { StarGame } from './petStarGame'
import type { PetKind, PetRoom, PetReaction, PetSceneState } from './petScene'

const rooms = ['kitchen','bath','bedroom','playroom','wardrobe','living','garden','forest','beach'] as const
const copy = {
 'zh-CN': {title:'宠物小屋',rooms:['厨房','浴室','卧室','游戏室','衣帽间','客厅','花园','森林','海边'],touch:'摸摸头',sleep:'休息一下',hat:'试戴帽子',turn:'转个身',hint:'轻触宠物，左右拖动可旋转角色。',fallback:'当前设备无法使用 3D，已切换至兼容画面。',local:'房间、试戴装饰及小游戏为本机体验，不改变共享 XP 或 Love Coins。',game:'接星星',start:'开始',again:'再玩一次',goal:'点击亮起的星星，共12轮。',score:'接到',miss:'失误',time:'用时',seconds:'秒',cell:'格子',star:'星星',pet:'宠物'},
 'zh-TW': {title:'寵物小屋',rooms:['廚房','浴室','臥室','遊戲室','衣帽間','客廳','花園','森林','海邊'],touch:'摸摸頭',sleep:'休息一下',hat:'試戴帽子',turn:'轉個身',hint:'輕觸寵物，左右拖曳可旋轉角色。',fallback:'目前裝置無法使用 3D，已切換至相容畫面。',local:'房間、試戴裝飾及小遊戲為本機體驗，不改變共享 XP 或 Love Coins。',game:'接星星',start:'開始',again:'再玩一次',goal:'點擊亮起的星星，共12輪。',score:'接到',miss:'失誤',time:'用時',seconds:'秒',cell:'格子',star:'星星',pet:'寵物'},
 en: {title:'Pet home',rooms:['Kitchen','Bathroom','Bedroom','Playroom','Wardrobe','Living room','Garden','Forest','Beach'],touch:'Pet',sleep:'Nap',hat:'Try on hat',turn:'Turn around',hint:'Tap your pet or drag sideways to turn it.',fallback:'3D is unavailable on this device; using the compatible view.',local:'Rooms, accessory previews and mini-games are local only. No shared XP or Love Coins change.',game:'Catch stars',start:'Start',again:'Play again',goal:'Tap the highlighted star, 12 rounds.',score:'Caught',miss:'Misses',time:'Time',seconds:'s',cell:'Cell',star:'Star',pet:'Pet'},
 ms: {title:'Rumah haiwan',rooms:['Dapur','Bilik mandi','Bilik tidur','Bilik main','Almari','Ruang tamu','Taman','Hutan','Pantai'],touch:'Belai',sleep:'Tidur sekejap',hat:'Cuba topi',turn:'Pusing',hint:'Sentuh haiwan atau seret ke sisi untuk memusingkannya.',fallback:'3D tidak tersedia pada peranti ini; paparan serasi digunakan.',local:'Bilik, aksesori percubaan dan permainan hanya pada peranti ini. XP bersama dan Love Coins tidak berubah.',game:'Tangkap bintang',start:'Mula',again:'Main lagi',goal:'Tekan bintang yang menyala, 12 pusingan.',score:'Ditangkap',miss:'Tersilap',time:'Masa',seconds:'s',cell:'Petak',star:'Bintang',pet:'Haiwan'},
} as const
export type CareFeedback = {kind:'feed'|'wash'|'play'|'sleep'}
function randomCell(n:number){return crypto.getRandomValues(new Uint32Array(1))[0]%n}
export function PetWorld({kind,stage,room,onRoom,feedback,sharedHat,rug,flowers,toy,forest,beach,disabled,fallback}:{kind:PetKind;stage:number;room:PetRoom;onRoom:(r:PetRoom)=>void;feedback:CareFeedback|null;sharedHat:boolean;rug:boolean;flowers:number;toy:boolean;forest:boolean;beach:boolean;disabled:boolean;fallback:ReactNode}) {
 const {i18n}=useTranslation();const c=copy[(i18n.resolvedLanguage??'en') as keyof typeof copy]??copy.en
 const canvas=useRef<HTMLCanvasElement>(null)
 const state=useRef<PetSceneState>({room:'kitchen',yaw:0,reaction:'idle',started:-1e6,accessory:false,rug:false,flowers:0,toy:false})
 const drag=useRef<{x:number;y:number;yaw:number;moved:boolean}|null>(null)
 const [unavailable,setUnavailable]=useState(false)
 const [hat,setHat]=useState(false)
 const [game,setGame]=useState<StarGame|null>(null)
 useEffect(()=>{state.current.room=room},[room])
 useEffect(()=>{state.current.accessory=hat||sharedHat;state.current.rug=rug;state.current.flowers=flowers;state.current.toy=toy},[hat,sharedHat,rug,flowers,toy])
 useEffect(()=>{if(!feedback)return;const frame=requestAnimationFrame(now=>{state.current.reaction=feedback.kind;state.current.started=now;state.current.yaw=0});return ()=>cancelAnimationFrame(frame)},[feedback])
 useEffect(()=>{if(disabled){state.current.reaction='idle';state.current.started=-1e6;drag.current=null}},[disabled])
 useEffect(()=>{
  const el=canvas.current;if(!el||unavailable)return
  let stop:(()=>void)|undefined;let alive=true
  const fail=()=>{if(alive)setUnavailable(true)}
  // Run GPU initialization outside render/effect's synchronous state update path.
  const start=requestAnimationFrame(()=>{try{stop=createPetScene(el,kind,stage,()=>state.current,fail)}catch{fail()}})
  return ()=>{alive=false;cancelAnimationFrame(start);stop?.()}
 },[kind,stage,unavailable])
 function react(action:PetReaction,now:number){if(disabled)return;state.current.reaction=action;state.current.started=now;state.current.yaw=0}
 function down(e:PointerEvent<HTMLCanvasElement>){if(disabled)return;drag.current={x:e.clientX,y:e.clientY,yaw:state.current.yaw,moved:false};e.currentTarget.setPointerCapture(e.pointerId)}
 function move(e:PointerEvent<HTMLCanvasElement>){const d=drag.current;if(!d||disabled)return;const dx=e.clientX-d.x;if(Math.abs(dx)>7||Math.abs(e.clientY-d.y)>7)d.moved=true;if(d.moved)state.current.yaw=d.yaw+dx*.012}
 function up(e:PointerEvent<HTMLCanvasElement>){const d=drag.current;drag.current=null;if(d&&!d.moved)react('pet',e.timeStamp)}
 function startGame(e:MouseEvent<HTMLButtonElement>){if(disabled)return;setGame({caught:0,misses:0,target:randomCell(9),started:e.timeStamp,elapsed:null})}
 function hit(cell:number,now:number){if(disabled||!game||game.elapsed!==null)return;const r=randomCell(8);setGame(g=>g?nextStar(g,cell,r,now):g);if(cell===game.target)react('play',now)}
 return <div className="pet-world"><h4>{c.title}</h4><div className="pet-room-tabs">{rooms.map((v,i)=><button type="button" key={v} aria-pressed={room===v} disabled={(v==='forest'&&!forest)||(v==='beach'&&!beach)} onClick={()=>onRoom(v)}>{['🍳','🫧','🌙','🧸','🎀','🛋️','🌷','🌲','🏖️'][i]} {c.rooms[i]}</button>)}</div>
 <div className="pet-world-scene">{unavailable?<div className="pet-home">{fallback}</div>:<canvas ref={canvas} role="img" aria-label={c.pet+' · 3D'} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={()=>{drag.current=null}}/>}</div>
 <small role="status">{unavailable?c.fallback:c.hint}</small><div className="pet-actions"><button type="button" className="secondary-button" disabled={disabled||unavailable} onClick={e=>react('pet',e.timeStamp)}>{c.touch}</button><button type="button" className="secondary-button" disabled={disabled||unavailable} onClick={()=>{state.current.yaw+=Math.PI/2}}>{c.turn}</button>{room==='bedroom'&&<button type="button" className="secondary-button" disabled={disabled||unavailable} onClick={e=>react('sleep',e.timeStamp)}>{c.sleep}</button>}{room==='wardrobe'&&<button type="button" className="secondary-button" aria-pressed={hat} disabled={disabled||unavailable} onClick={()=>setHat(v=>!v)}>{c.hat}</button>}</div>
 {room==='playroom'&&<div className="pet-star-game"><strong>{c.game}</strong><p>{c.goal}</p>{game&&<p role="status">{c.score}: {game.caught}/12 · {c.miss}: {game.misses}{game.elapsed!==null&&` · ${c.time}: ${(game.elapsed/1000).toFixed(1)} ${c.seconds}`}</p>}{game&&game.elapsed===null?<div className="pet-star-grid">{Array.from({length:9},(_,i)=><button type="button" key={i} disabled={disabled} className={i===game.target?'pet-star-target':''} aria-label={`${c.cell} ${i+1}${i===game.target?' '+c.star:''}`} onClick={e=>hit(i,e.timeStamp)}>{i===game.target?'★':'·'}</button>)}</div>:<button type="button" className="secondary-button" disabled={disabled} onClick={startGame}>{game?c.again:c.start}</button>}</div>}
 {room==='playroom'&&<PetPuzzle disabled={disabled}/>}<small>{c.local}</small></div>
}
