import {Chess} from './chess.mjs';
import {analyze} from './engine.mjs';
import {FishEngine} from './fish.mjs?v=5';
const $=id=>document.getElementById(id);
const files='abcdefgh', names={p:'пешка',n:'конь',b:'слон',r:'ладья',q:'ферзь',k:'король'};
const shapes={
p:'<path d="M15 36h18l2 4H13z"/><path d="M17 35c4-3 5-9 5-12-4-1-6-4-6-8a8 8 0 1 1 16 0c0 4-2 7-6 8 0 3 1 9 5 12z"/>',
n:'<path d="M12 37h24l2 4H10z"/><path d="M16 35c2-6 10-10 11-16l-5 3-4 5-7-3 3-6 5-4 3-6 3 3 5-1c7 2 9 8 8 14l-2 11z"/><circle cx="23" cy="16.5" r="1.4" fill="currentColor" stroke="none"/>',
b:'<path d="M13 36h22l3 5H10z"/><path d="M17 35c4-3 5-5 5-7-5-1-9-4-9-9 0-5 6-11 11-15 5 4 11 10 11 15 0 5-4 8-9 9 0 2 1 4 5 7z"/><path d="m21 22 7-11" fill="none"/>',
r:'<path d="M13 36h22l3 5H10z"/><path d="M17 35l2-15-5-4V8h6v5h3V8h4v5h3V8h5v8l-6 4 2 15z"/><path d="M18 20h12" fill="none"/>',
q:'<path d="M12 39h24l2 4H10z"/><path d="M15 35h18l2 4H13z"/><path d="M15 34 8 15l10 8 6-13 6 13 10-8-7 19z"/><circle cx="8" cy="13" r="2.4"/><circle cx="24" cy="8" r="2.5"/><circle cx="40" cy="13" r="2.4"/>',
k:'<path d="M22 5h4v4h5v4h-5v6h-4v-6h-5V9h5z"/><path d="M15 36h18l4 5H11z"/><path d="M17 35c-1-5-5-7-5-12 0-4 3-7 7-7 2 0 4 1 5 3 1-2 3-3 5-3 4 0 7 3 7 7 0 5-4 7-5 12z"/><path d="M17 31h14" fill="none"/>'
};
const icon=(p)=>'<svg aria-hidden="true" viewBox="0 0 48 48" class="piece" style="color:'+(p.color==='w'?'#394335':'#c8d3b9')+'" fill="'+(p.color==='w'?'#f5f3e6':'#343d34')+'" stroke="'+(p.color==='w'?'#3e493b':'#18241b')+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+shapes[p.type]+'</svg>';
let notice="";
let chess=new Chess(),sel=null,last=null,animatedLast=null,thinking=false,end=null,shownDefense=false,lastScore=0,round=0,queue=[],sceneActive=false,sceneId=0,sceneAction=null,promo=null,confirmAction=null,preferredFocus=null;
const fish=new FishEngine();
const fishAsm=new FishEngine(()=>{},'asm');
let useAsm=false, engineQueue=Promise.resolve();
const warmed=fish.init().then(()=>true,()=>{useAsm=true;return false;});
function request(fen){
 const result=engineQueue.then(async()=>{
  await warmed;
  if(!useAsm){
   try{return await fish.query(fen);}catch{useAsm=true;}
  }
  try{return await fishAsm.query(fen);}catch{
   return new Promise(resolve=>setTimeout(()=>{try{resolve(analyze(fen,2,220));}catch{resolve(null);}},24));
  }
 });
 engineQueue=result.catch(()=>{});
 return result;
}
function chat(who,msg){
 $('chat').hidden=false;
 const line=document.createElement('p'),b=document.createElement('b');b.textContent=who+': ';b.className=who==='Mittens'?'cat':'';line.append(b,document.createTextNode(msg));$('chat').append(line);while($('chat').children.length>14)$('chat').firstChild.remove();$('chat').scrollTop=$('chat').scrollHeight;
}
function score(v){
 lastScore=v;$('eval').textContent=Math.abs(v)>29000?(v>0?'+M':'−M'):(v>0?'+':'')+(v/100).toFixed(1);
 $('bar').style.height=(50+48*Math.tanh(v/680))+'%';
}
function stopReason(){
 if(chess.isCheckmate())return {label:chess.turn()==='w'?'Мат · Levy победил':'Мат · Mittens победил',winner:chess.turn()==='w'?'b':'w',draw:false};
 if(chess.isStalemate())return {label:'Ничья · пат',draw:true};
 if(chess.isThreefoldRepetition())return {label:'Ничья · повтор позиции',draw:true};
 if(chess.isInsufficientMaterial())return {label:'Ничья · недостаточно материала',draw:true};
 if(chess.isDraw())return {label:'Ничья · правило 50 ходов',draw:true};
 return null;
}
function animateMove(board,m){
 if(!m||m===animatedLast)return;
 animatedLast=m;
 if(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const slide=(from,to)=>{
  const a=board.querySelector('[data-square="'+from+'"]'),b=board.querySelector('[data-square="'+to+'"]');
  const piece=b?.querySelector('.piece');
  if(!a||!b||!piece?.animate)return;
  const origin=a.getBoundingClientRect(),dest=b.getBoundingClientRect();
  const x=origin.left-dest.left,y=origin.top-dest.top;
  b.classList.add('in-flight');
  const anim=piece.animate([{transform:'translate('+x+'px,'+y+'px)'},{transform:'translate(0,0)'}],{duration:205,easing:'cubic-bezier(.2,.75,.22,1)'});
  anim.onfinish=anim.oncancel=()=>b.classList.remove('in-flight');
 };
 slide(m.from,m.to);
 if(m.flags.includes('k'))slide('h'+m.to[1],'f'+m.to[1]);
 if(m.flags.includes('q'))slide('a'+m.to[1],'d'+m.to[1]);
 const tile=board.querySelector('[data-square="'+m.to+'"]');
 if(m.captured||m.promotion)tile?.classList.add('land');
}
function render(focus){
 const board=$('board'),legal=sel&&!end&&chess.turn()==='w'&&!thinking?chess.moves({square:sel,verbose:true}):[];
 const nodes=[];
 for(let row=0;row<8;row++)for(let col=0;col<8;col++){
  const sq=files[col]+(8-row),p=chess.get(sq),b=document.createElement('button');
  const available=legal.some(m=>m.to===sq);
  b.className='sq'+((row+col)%2?' dark':'')+(last&&[last.from,last.to].includes(sq)?' last':'')+(sq===sel?' sel':'')+(available?(p?' take':' dot'):'')+(p?.type==='k'&&p.color===chess.turn()&&chess.inCheck()?' check':'');
  b.type='button';b.dataset.square=sq;
  b.setAttribute('aria-label',sq+(p?' '+names[p.type]+(p.color==='w'?' (бел.)':' (чёрн.)'):'')+(available?' · доступный ход':''));
  if(p)b.innerHTML=icon(p);
  if(!col)b.insertAdjacentHTML('beforeend','<span aria-hidden="true" class="coord rank">'+(8-row)+'</span>');
  if(row===7)b.insertAdjacentHTML('beforeend','<span aria-hidden="true" class="coord file">'+files[col]+'</span>');
  nodes.push(b);
 }
 board.replaceChildren(...nodes);
 animateMove(board,last);
 if(focus)board.querySelector('[data-square="'+focus+'"]')?.focus({preventScroll:true});
 const h=chess.history(), rows=[];
 for(let i=0;i<h.length;i+=2){
  const row=document.createElement('div');row.className='moves';
  for(const t of [i/2+1+'.',h[i],h[i+1]||'']){const el=document.createElement('span');el.textContent=t;row.append(el);}
  rows.push(row);
 }
 if(!rows.length){const el=document.createElement('div');el.className='empty';el.textContent='Ходов пока нет';rows.push(el);}
 $('history').replaceChildren(...rows);$('history').scrollTop=$('history').scrollHeight;
 $('white').textContent=end?'БЕЛЫЕ':thinking?'ЖДЁМ LEVY':'ТВОЙ ХОД';
 $('status').textContent=end?end.label:thinking?(chess.inCheck()?'Шах чёрным · Levy думает':'Levy думает…'):(chess.inCheck()?'Шах! Твой ход':notice||'Твой ход · белые');
 $('draw').disabled=!!end||thinking;$('resign').disabled=!!end;
}
function reset(){
 round++;cancelScene();chess=new Chess();sel=last=end=promo=null;thinking=false;shownDefense=false;notice='';$('chat').replaceChildren();$('chat').hidden=true;
 score(0);render();
}
function defense(g){return [['d4','p'],['e4','p'],['c3','n'],['f3','n']].every(([s,t])=>{const p=g.get(s);return p?.color==='w'&&p.type===t;});}
function hype(before,after,known=true){
 if(!known)return null;
 if((after>=1000&&before<1000)||after-before>=1000)return 'good';
 if(before-after>=330)return 'blunder';
 return null;
}
function complete(reason,scenes=[]){
 end=reason;thinking=false;sel=null;render();
 if(reason.draw)scenes=[...scenes,'draw'];
 if(reason.winner==='w')scenes=[...scenes,'victory'];
 return play(scenes);
}
async function whiteMove(move){
 if(thinking||end||sceneActive)return;
 const ticket=round,before=chess.fen(),prev=lastScore;
 const moved=chess.move({from:move.from,to:move.to,promotion:move.promotion});if(!moved)return;
 notice='';sel=null;last=moved;thinking=true;render();
 const triggers=[];
 const hasDefense=defense(chess)&&!shownDefense;
 if(hasDefense){triggers.push('defense');shownDefense=true;}
 const reason=stopReason();
 if(reason){
  if(reason.winner==='w')score(30000);
  if(reason.winner==='w'&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
   await new Promise(resolve=>setTimeout(resolve,230));
   if(ticket!==round||end)return;
  }
  await complete(reason,triggers);return;
 }
 const f=chess.fen();
 const afterJob=request(f);
 const beforeJob=request(before);
 const [post,prior]=await Promise.all([afterJob,beforeJob]);
 if(round!==ticket)return;
 if(post&&Number.isFinite(post.score)){
  score(post.score);
  const verdict=hype(prior?.score??prev,post.score,Number.isFinite(prior?.score)&&!!post.depth&&!!prior.depth);
  if(verdict&&!hasDefense)triggers.push(verdict);
 }
 if(triggers.length)await play(triggers);
 if(round!==ticket||end)return;
 const opponent=post?.move||chess.moves({verbose:true})[0];
 if(opponent){
  last=chess.move({from:opponent.from,to:opponent.to,promotion:opponent.promotion});
  if(!post)score(0);
 }
 thinking=false;const after=stopReason();
 if(after){if(!after.draw)score(-30000);await complete(after);}
 else render();
}
$('board').addEventListener('click',e=>{
 const tile=e.target.closest('[data-square]');
 if(!tile||thinking||sceneActive||chess.turn()!=='w'||end)return;
 const sq=tile.dataset.square,p=chess.get(sq);
 if(sq===sel){sel=null;render(e.detail===0?sq:null);return;}
 if(p?.color==='w'){sel=sq;render(e.detail===0?sq:null);return;}
 if(!sel)return;
 const m=chess.moves({square:sel,verbose:true}).filter(x=>x.to===sq);
 if(m.length===1)whiteMove(m[0]);
 else if(m.length){
  promo=m;
  $('promoOptions').replaceChildren(...m.map(a=>{
   const b=document.createElement('button');b.className='soft';b.dataset.promote=a.promotion;
   b.setAttribute('aria-label',names[a.promotion]);b.innerHTML=icon({type:a.promotion,color:'w'});return b;
  }));
  $('promotion').showModal();
 }
});
$('promoOptions').onclick=e=>{
 let v=e.target.closest('[data-promote]')?.dataset.promote,m=promo?.find(x=>x.promotion===v);
 if(m){$('promotion').close();whiteMove(m);}
};
function ask(text,cb){$('askTitle').textContent=text;confirmAction=cb;$('confirm').showModal();}
$('cancel').onclick=()=>$('confirm').close();
$('ok').onclick=()=>{const cb=confirmAction;$('confirm').close();cb?.();};
$('new').onclick=()=>{if(chess.history().length&&!end)ask('Начать новую партию?',reset);else reset();};
$('resign').onclick=()=>ask('Сдаться?',()=>{round++;cancelScene();complete({label:'Ты сдался · Levy победил',draw:false});});
$('draw').onclick=()=>{
 if(end||thinking||sceneActive)return;
 ask('Предложить ничью?',()=>{
  if(chess.history().length>=8&&(Math.abs(lastScore)<=120||chess.history().length>=80)){
   score(0);complete({label:'Ничья · по соглашению',draw:true});
  }else{notice='Ничья отклонена · твой ход';render();}
 });
};
$('practice').onclick=()=>{
 const start=()=>{
  reset();
  for(const san of ['d4','d5','Nc3','Nf6','e4','e6'])last=chess.move(san);
  notice='Тренировка: поставь коня с g1 на f3';render();
  $('board').scrollIntoView({block:'nearest'});
 };
 if(chess.history().length&&!end)ask('Перейти к тренировочной позиции?',start);else start();
};
document.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>{if(!thinking&&!sceneActive)play([b.dataset.demo]);});
const duel=[
 {stage:'charge-both',ms:1550},
 {stage:'cut-l',beams:['ml'],spark:'l',ms:1300},
 {stage:'cut-m',beams:['lm'],spark:'m',ms:1350},
 {stage:'charge-both',ms:1200},
 {stage:'clash',beams:['lc','mc'],spark:'c',ms:2750},
 {stage:'aftermath',spark:'c',ms:1050}
];
const davidEnd=[
 {stage:'has-david david-enter',ms:1750},
 {stage:'has-david double-charge',ms:1200},
 {stage:'has-david david-hit',beams:['ld','md'],spark:'d',ms:2250},
 {stage:'has-david gone aftermath',spark:'d',ms:2100}
];
const scripts={
 defense:[
  {stage:'board-show defense-king charge-l',king:true,ms:1350},
  {stage:'board-show defense-king king-hit',king:true,beams:['lk'],spark:'k',ms:1500},
  {stage:'board-show defense-king king-ash',king:true,spark:'k',ms:600},
  ...duel,...davidEnd
 ],
 blunder:[{stage:'charge-l',king:true,ms:1500},{stage:'king-gone board-hit',king:true,beams:['lb'],spark:'b',ms:1750},...duel,...davidEnd],
 good:[{t:'MY FUCKIN SON',stage:'pop',feed:'Levy',ms:1450}],
 victory:[{t:'ТЫ ЧИТЕР, MITTENS!',stage:'charge-l',feed:'Levy',ms:1650},...duel,...davidEnd],
 draw:Array.from({length:8},(_,i)=>({t:'BRILLIANT',stage:'pop',feed:i%2?'Levy':'Mittens',ms:330}))
};
const points={l:[24,32],m:[76,32],c:[50,32],d:[50,69],k:[50,64],b:[50,67]};
const portraits={
 l:{selector:'.actor.lev img',eyes:[[90,84],[135,85]],color:'#ff7653',charge:'.lev-charge'},
 m:{selector:'.actor.mit img',eyes:[[68,74],[141,72]],color:'#bbf78a',charge:'.mit-charge'}
};
let rayFrame=0;
function mean([p,q]){return [(p[0]+q[0])/2,(p[1]+q[1])/2];}
function sceneGeometry(){
 const svg=$('rays'),viewport=svg.getBoundingClientRect();
 const width=viewport.width||1,height=viewport.height||1;
 function map(name){
  const {selector,eyes}=portraits[name],img=document.querySelector(selector);
  if(!img||!img.offsetWidth||!img.offsetHeight)return [points[name],points[name]];
  const rect=img.getBoundingClientRect();
  const transform=getComputedStyle(img).transform;
  const matrix=transform&&transform!=='none'&&typeof DOMMatrixReadOnly!=='undefined'?new DOMMatrixReadOnly(transform):null;
  return eyes.map(([x,y])=>{
   const dx=img.clientLeft+x*img.clientWidth/224-img.offsetWidth/2;
   const dy=img.clientTop+y*img.clientHeight/224-img.offsetHeight/2;
   const px=rect.left+rect.width/2+(matrix?matrix.a*dx+matrix.c*dy:dx);
   const py=rect.top+rect.height/2+(matrix?matrix.b*dx+matrix.d*dy:dy);
   return [(px-viewport.left)*100/width,(py-viewport.top)*100/height];
  });
 }
 const eyes={l:map('l'),m:map('m')};
 const l=mean(eyes.l),m=mean(eyes.m);
 return {eyes,pins:{...points,l,m,c:mean([l,m])}};
}
function renderRays(beams){
 const svg=$('rays'),stage=$('stage'),ns='http://www.w3.org/2000/svg';
 cancelAnimationFrame(rayFrame);rayFrame=0;svg.replaceChildren();
 const set=(el,attrs)=>{for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
 const rays=[];
 for(const [i,[a,b]] of beams.entries()){
  const color=portraits[a].color,group=set(document.createElementNS(ns,'g'),{class:'beam','data-actor':a});
  group.style.setProperty('--beam-delay',i*52+'ms');
  for(let eye=0;eye<2;eye++){
   const layers=[];
   for(const [stroke,width,opacity] of [[color,6,.08],[color,3.2,.19],[color,1.08,.92],['#f9edd7',.36,1]]){
    const l=set(document.createElementNS(ns,'line'),{stroke,'stroke-width':width,opacity,'stroke-linecap':'round',pathLength:100});
    group.append(l);layers.push(l);
   }
   const halo=set(document.createElementNS(ns,'ellipse'),{class:'eye-bloom','data-eye':eye,rx:1.38,ry:1.95,fill:color,opacity:.38});
   const core=set(document.createElementNS(ns,'ellipse'),{class:'eye-glint',rx:.42,ry:.51,fill:'#f9edd7',opacity:.92});
   group.append(halo,core);rays.push({a,b,eye,layers,halo,core,last:''});
  }
  svg.append(group);
 }
 function draw(){
  const {eyes,pins}=sceneGeometry();
  for(const name of Object.keys(portraits)){
   const node=document.querySelector(portraits[name].charge),[x,y]=pins[name];
   if(node){node.style.left=x.toFixed(2)+'%';node.style.top=y.toFixed(2)+'%';}
  }
  if(stage.classList.contains('clash')){
   stage.style.setProperty('--clash-x',pins.c[0].toFixed(2)+'%');
   stage.style.setProperty('--clash-y',pins.c[1].toFixed(2)+'%');
  }
  for(const ray of rays){
   const [x,y]=eyes[ray.a][ray.eye], [tx,ty]=pins[ray.b];
   const endY=ty+(ray.eye===0?-1:1)*(ray.b==='c'?1.25:2.05);
   const [x1,y1,x2,y2]=[x,y,tx,endY].map(n=>n.toFixed(2));
   const key=[x1,y1,x2,y2].join(',');
   if(key===ray.last)continue;
   ray.last=key;
   ray.layers.forEach(l=>set(l,{x1,y1,x2,y2}));
   for(const eye of [ray.halo,ray.core])set(eye,{cx:x1,cy:y1});
  }
  if(rays.length)rayFrame=requestAnimationFrame(draw);
 }
 draw();
}

function sparks(at){
 const root=$('particles');
 if(!at){root.replaceChildren();return;}
 const [x,y]=sceneGeometry().pins[at];
 const count=at==='c'?40:30, pieces=[];
 for(let i=0;i<count;i++){
  const t=i*2.39996,range=20+(i*47)%115;
  const el=document.createElement('i'),tile=((at==='b'||at==='k')&&i%3===0);
  el.className=tile?'fragment':'spark';
  const custom={left:x+'%',top:y+'%','--dx':Math.cos(t)*range+'px','--dy':Math.sin(t)*range+'px','--rot':((i*67)%360)+'deg','--delay':((at==='k'?190:0)+(i*37)%560)+'ms','--life':(710+(i*67)%720)+'ms','--spark':i%3===0?'#e1f8b6':i%3===1?'#ff9363':'#fff0be','--size':(2+(i*5)%7)+'px'};
  for(const [k,v] of Object.entries(custom))el.style.setProperty(k,v);
  pieces.push(el);
 }
 root.replaceChildren(...pieces);
}
let tick=null;
function cancelScene(){
 sceneId++;clearTimeout(tick);queue=[];sceneActive=false;$('scene').hidden=true;$('stage').className='stage';
 cancelAnimationFrame(rayFrame);rayFrame=0;$('rays').replaceChildren();$('particles').replaceChildren();document.querySelector('.shell').inert=false;
 const resolve=sceneAction;sceneAction=null;if(resolve)resolve();
}
function play(keys){
 const events=keys.flatMap(k=>scripts[k]||[]);
 if(!events.length)return Promise.resolve();
 const token=++sceneId;queue=events;sceneActive=true;
 preferredFocus=document.activeElement;$('scene').hidden=false;document.querySelector('.shell').inert=true;$('skip').focus({preventScroll:true});
 return new Promise(resolve=>{
  sceneAction=resolve;
  const go=()=>{
   if(token!==sceneId)return;
   const entry=queue.shift();
   if(!entry){const returnTo=preferredFocus;cancelScene();if(returnTo?.isConnected)returnTo.focus({preventScroll:true});return;}
   const stage=$('stage');stage.className='stage '+(entry.stage||'');
   const title=$('sceneLine');title.textContent=entry.t||'';title.hidden=!entry.t;
   const target=document.querySelector('.target');
   target.innerHTML=entry.king?icon({type:'k',color:'w'}):'';
   target.setAttribute('aria-hidden',entry.king?'false':'true');
   if(entry.king)target.setAttribute('aria-label','Белый король');
   renderRays(entry.beams||[]);
   sparks(entry.spark);
   if(entry.feed)chat(entry.feed,entry.t);
   tick=setTimeout(go,entry.ms);
  };
  go();
 });
}
$('skip').onclick=()=>{const el=preferredFocus;cancelScene();if(el?.isConnected)el.focus({preventScroll:true});};
document.addEventListener('keydown',e=>{if(sceneActive&&e.key==='Escape')$('skip').click();});
reset();
export {hype,defense};

