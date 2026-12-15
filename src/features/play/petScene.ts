// Original procedural WebGL pet. No external models, textures, CDN or network requests.
export type PetKind = 'cat' | 'dog' | 'rabbit' | 'spirit'
export type PetRoom = 'kitchen' | 'bath' | 'bedroom' | 'playroom' | 'wardrobe' | 'living' | 'garden' | 'forest' | 'beach'
export type PetReaction = 'idle' | 'pet' | 'feed' | 'wash' | 'play' | 'sleep'
export type PetSceneState = { room: PetRoom; yaw: number; reaction: PetReaction; started: number; accessory: boolean; rug?: boolean; flowers?: number; toy?: boolean }
type Vec = readonly [number, number, number]
type Shape = { buffer: WebGLBuffer; count: number }
const vert = `
attribute vec3 aPos; attribute vec3 aNormal;
uniform vec3 uCenter,uScale,uShift; uniform float uAngle,uYaw,uAspect;
varying mediump vec3 vNormal,vWorld;
vec3 rz(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
void main(){vec3 world=ry(rz(aPos*uScale,uAngle)+uCenter,uYaw)+uShift;vWorld=world;vNormal=ry(rz(aNormal/uScale,uAngle),uYaw);
vec3 p=world-vec3(0.,1.12,0.);float c=.974,s=.227;vec3 v=vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z-6.2);float f=2.75;gl_Position=vec4(v.x*f/uAspect,v.y*f,-1.02*v.z-.202,-v.z);}`
const frag = `
precision mediump float; varying mediump vec3 vNormal,vWorld;uniform vec3 uColor;
void main(){vec3 n=normalize(vNormal);vec3 l=normalize(vec3(-.55,.9,1.));float diffuse=max(dot(n,l),0.);float fill=max(dot(n,normalize(vec3(.9,.2,-.5))),0.);vec3 view=normalize(vec3(0.,2.5,6.)-vWorld);float gloss=pow(max(dot(n,normalize(l+view)),0.),24.)*.18;vec3 rgb=uColor*(.63+.48*diffuse+.12*fill)+gloss;gl_FragColor=vec4(rgb,1.);}`
function meshSphere() {
 const data:number[]=[];const lat=16,lon=24
 const point=(i:number,j:number):Vec=>{const a=i*Math.PI/lat,b=j*2*Math.PI/lon;return [Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)]}
 const push=(p:Vec)=>data.push(...p,...p)
 for(let i=0;i<lat;i++)for(let j=0;j<lon;j++){const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);[a,b,c,a,c,d].forEach(push)}
 return new Float32Array(data)
}
function meshBox() {
 const out:number[]=[]
 const faces:readonly [Vec,Vec,Vec,Vec,Vec][]=[[[1,0,0],[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]],[[-1,0,0],[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]],[[0,1,0],[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]],[[0,-1,0],[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1]],[[0,0,1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[0,0,-1],[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]]
 for(const [n,a,b,c,d] of faces)for(const p of [a,b,c,a,c,d])out.push(...p,...n)
 return new Float32Array(out)
}
const palette:Record<PetKind,Vec>={cat:[.97,.73,.49],dog:[.86,.64,.43],rabbit:[.97,.86,.92],spirit:[.73,.78,.99]}
const wall:Record<PetRoom,Vec>={kitchen:[.99,.86,.77],bath:[.76,.91,.95],bedroom:[.88,.81,.96],playroom:[.79,.94,.84],wardrobe:[.97,.81,.89],living:[.96,.82,.75],garden:[.73,.91,.74],forest:[.65,.83,.72],beach:[.82,.91,.99]}
const pink:Vec=[.94,.52,.65],dark:Vec=[.19,.12,.19],cream:Vec=[1,.92,.83],white:Vec=[.99,.99,.99]
export function createPetScene(canvas:HTMLCanvasElement,kind:PetKind,stage:number,state:()=>PetSceneState,onLost:()=>void):()=>void {
 const context=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:false});if(!context)throw Error('WebGL unavailable');const gl:WebGLRenderingContext=context
 const compile=(type:number,src:string)=>{const s=gl.createShader(type);if(!s)throw Error('shader');gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const err=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(err??'shader')}return s}
 const vs=compile(gl.VERTEX_SHADER,vert),fs=compile(gl.FRAGMENT_SHADER,frag),p=gl.createProgram();if(!p)throw Error('program');gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);throw Error('link')}
 gl.useProgram(p);gl.enable(gl.DEPTH_TEST);gl.clearDepth(1)
 const make=(data:Float32Array):Shape=>{const b=gl.createBuffer();if(!b)throw Error('buffer');gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return {buffer:b,count:data.length/6}}
 const sphere=make(meshSphere()),box=make(meshBox());const ap=gl.getAttribLocation(p,'aPos'),an=gl.getAttribLocation(p,'aNormal');gl.enableVertexAttribArray(ap);gl.enableVertexAttribArray(an)
 const U=(n:string)=>gl.getUniformLocation(p,n)
 const center=U('uCenter'),scale=U('uScale'),shift=U('uShift'),angle=U('uAngle'),yaw=U('uYaw'),aspect=U('uAspect'),color=U('uColor')
 let selected:Shape|null=null,frame=0,disposed=false,visible=true,lastDraw=-1000
 function draw(shape:Shape,pos:Vec,size:Vec,col:Vec,rot=0,turn=0,offset:Vec=[0,0,0]){if(selected!==shape){gl.bindBuffer(gl.ARRAY_BUFFER,shape.buffer);gl.vertexAttribPointer(ap,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(an,3,gl.FLOAT,false,24,12);selected=shape}gl.uniform3f(center,...pos);gl.uniform3f(scale,...size);gl.uniform3f(color,...col);gl.uniform3f(shift,...offset);gl.uniform1f(angle,rot);gl.uniform1f(yaw,turn);gl.drawArrays(gl.TRIANGLES,0,shape.count)}
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)')
 const lost=(e:Event)=>{e.preventDefault();cancelAnimationFrame(frame);onLost()};canvas.addEventListener('webglcontextlost',lost)
 const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true});observer?.observe(canvas)
 function render(now:number){if(disposed)return;frame=requestAnimationFrame(render);if(!visible||document.hidden||now-lastDraw<31)return;lastDraw=now
  const r=state(),t=now/1000,elapsed=Math.max(0,(now-r.started)/1000),active=elapsed<2.6,room=r.room,c=wall[room]
  const ratio=Math.min(1.5,window.devicePixelRatio||1),w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h);gl.uniform1f(aspect,w/h);gl.clearColor(c[0],c[1],c[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  const b=(pos:Vec,size:Vec,col:Vec,rot=0)=>draw(box,pos,size,col,rot),s=(pos:Vec,size:Vec,col:Vec,rot=0)=>draw(sphere,pos,size,col,rot)
  b([0,-.14,0],[3.4,.14,2.7],c);b([0,1.4,-1.75],[3.4,1.4,.08],c);b([-2.5,.12,-1.6],[.72,.12,.2],white);b([2.5,.12,-1.6],[.72,.12,.2],white)
  b([-1.4,1.8,-1.63],[.52,.5,.04],cream);b([-1.4,1.8,-1.57],[.43,.4,.03],[.72,.86,.97]);b([-1.4,1.8,-1.52],[.035,.4,.025],white);b([-1.4,1.8,-1.52],[.43,.035,.025],white)
  s([0,.017,.12],[1.38,.025,.92],r.rug?[.94,.48,.68]:room==='bath'?[.53,.78,.83]:[.92,.63,.74]);s([0,.049,.12],[.67,.018,.42],[.61,.45,.56])
  if(room==='kitchen'){s([1.22,.17,.5],[.36,.16,.3],pink);s([1.22,.27,.5],[.28,.055,.22],[.58,.37,.22]);for(let i=0;i<5;i++)s([1.22+Math.cos(i*1.26)*.15,.33,.5+Math.sin(i*1.26)*.12],[.07,.045,.06],cream);b([1.65,.54,-1.15],[.6,.54,.37],cream);b([1.65,1.1,-1.15],[.64,.07,.42],pink)}
  if(room==='bath'){s([1.31,.3,.1],[.56,.27,.43],white);s([1.31,.48,.1],[.48,.08,.35],[.58,.83,.94]);for(let i=0;i<7;i++)s([1.1+Math.sin(i*2)*.37,.53+(i%3)*.11,.1+Math.cos(i)*.24],[.12,.12,.12],white)}
  if(room==='bedroom'){b([1.28,.23,-.26],[.65,.2,.73],[.76,.60,.82]);b([1.28,.45,-.26],[.66,.11,.72],cream);b([1.28,.58,-.06],[.64,.08,.48],pink);s([1.28,.64,-.72],[.45,.14,.23],white)}
  if(room==='playroom'){s([1.22,.27,.28],[.27,.27,.27],pink);s([1.5,.15,-.38],[.15,.15,.15],[.98,.79,.36]);b([1.7,.2,-.8],[.2,.2,.2],[.61,.78,.96],.2);b([1.24,.17,-.9],[.17,.17,.17],cream,-.3)}
  if(room==='wardrobe'){b([1.55,.8,-.95],[.56,.8,.38],[.9,.65,.71]);b([1.55,.8,-.55],[.025,.78,.025],cream);s([1.45,.82,-.51],[.06,.06,.06],cream);s([1.65,.82,-.51],[.06,.06,.06],cream)}
  if(room==='living'){b([1.4,.35,-.7],[.67,.24,.47],pink);b([1.4,.72,-1.04],[.68,.33,.13],pink);s([1.24,.65,-.73],[.22,.22,.13],cream);s([1.62,.65,-.73],[.22,.22,.13],white)}
  if(room==='garden'||room==='forest'){for(let i=0;i<Math.min(12,r.flowers??0);i++){const x=-2.5+(i%4)*.38,z=-.8+Math.floor(i/4)*.35;b([x,.20,z],[.025,.20,.025],[.24,.65,.30]);s([x,.44,z],[.12,.09,.12],i%2?pink:cream)}if(room==='forest')for(const x of [-2.2,1.9]){b([x,.55,-1.1],[.12,.55,.12],[.58,.36,.21]);s([x,1.47,-1.1],[.55,.73,.46],[.32,.64,.38])}}
  if(room==='beach'){b([1.7,.015,-.3],[.95,.025,1.15],[.37,.76,.91]);s([1.55,.19,.5],[.25,.17,.25],cream);b([1.8,.85,-.7],[.035,.83,.035],white);s([1.8,1.6,-.7],[.6,.12,.6],pink)}
  if(r.toy&&room==='playroom')s([-.95,.20,.72],[.2,.2,.2],[.82,.45,.92]);
  const size=[.84,.94,1.04][Math.max(0,Math.min(2,stage))],motion=reduce.matches?0:1
  const bounce=active&&['pet','play'].includes(r.reaction)?Math.abs(Math.sin(elapsed*8))*.2*motion:0
  const sleep=active&&r.reaction==='sleep',breath=(Math.sin(t*2)*.018)*motion,offset:Vec=[-.24,.06+bounce+breath,0]
  const turn=r.yaw+(active&&r.reaction==='play'?Math.sin(elapsed*5)*.3*motion:0),fur=palette[kind],ear=kind==='dog'?[.54,.32,.19] as const:fur
  const pet=(pos:Vec,dim:Vec,col:Vec,rot=0)=>draw(sphere,[pos[0]*size,pos[1]*size,pos[2]*size],[dim[0]*size,dim[1]*size,dim[2]*size],col,rot,turn,offset)
  pet([0,.55,0],[.53,.54,.43],fur);pet([0,.52,.34],[.32,.34,.12],cream)
  pet([-.31,.15,.29],[.22,.15,.27],fur);pet([.31,.15,.29],[.22,.15,.27],fur);pet([-.49,.58,.09],[.18,.29,.18],fur,-.3);pet([.49,.58,.09],[.18,.29,.18],fur,.3)
  if(kind==='cat'||kind==='dog'){pet([.48,.5,-.4],[.15,.39,.14],fur,-.7);if(kind==='cat'){for(const sign of [-1,1]){pet([sign*.43,1.82,-.06],[.22,.36,.19],fur,-sign*.34);pet([sign*.43,1.84,.075],[.115,.21,.07],pink,-sign*.34)}}}
  if(kind==='rabbit'){for(const sign of [-1,1]){pet([sign*.27,2.02,-.05],[.17,.53,.17],fur,-sign*.18);pet([sign*.27,2.05,.08],[.09,.39,.07],pink,-sign*.18)}pet([0,.42,-.43],[.23,.23,.23],cream)}
  if(kind==='spirit'){pet([0,1.94,0],[.13,.24,.12],cream);for(const sign of [-1,1])pet([sign*.58,.82,-.19],[.22,.35,.12],[.85,.66,.98],-sign*.58)}
  pet([0,1.27,0],[.71,.64,.57],fur)
  if(kind==='dog'){for(const sign of [-1,1])pet([sign*.58,1.42,.02],[.19,.43,.23],ear,sign*.31)}
  const blink=sleep||(!reduce.matches&&t%4.7<.12),eye=blink?.023:.115
  for(const sign of [-1,1]){pet([sign*.26,1.36,.512],[.093,eye,.043],dark);if(!blink)pet([sign*.26-.023,1.40,.55],[.025,.03,.014],white);pet([sign*.42,1.18,.46],[.103,.055,.035],pink)}
  pet([0,1.18,.548],[.091,.061,.045],dark);pet([0,1.055,.536],[.105,active&&r.reaction==='feed'?.075:.036,.033],dark)
  if(r.accessory){pet([0,1.90,.09],[.42,.075,.38],pink);pet([0,2.02,.07],[.26,.17,.24],pink);pet([0,2.17,.07],[.075,.075,.075],cream)}
  if(active&&r.reaction==='wash')for(let i=0;i<7;i++){const a=i*2.4; s([-.24+Math.cos(a)*(.8+elapsed*.12*motion),.65+(i%3)*.43+elapsed*.24*motion,Math.sin(a)*.55+.25],[.09+(i%2)*.05,.09+(i%2)*.05,.09+(i%2)*.05],white)}
  if(active&&r.reaction==='feed')s([-.24,.96+Math.sin(elapsed*5)*.04*motion,.85],[.13,.09,.1],[.91,.57,.27])
  if(active&&r.reaction==='play')s([.82,.28+Math.abs(Math.sin(elapsed*7))*.6*motion,.7],[.18,.18,.18],pink)
 }
 frame=requestAnimationFrame(render)
 return ()=>{disposed=true;cancelAnimationFrame(frame);observer?.disconnect();canvas.removeEventListener('webglcontextlost',lost);gl.deleteBuffer(sphere.buffer);gl.deleteBuffer(box.buffer);gl.deleteProgram(p)}
}
