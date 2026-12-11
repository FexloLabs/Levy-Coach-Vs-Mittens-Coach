import {Chess} from './chess.mjs';
const pv={p:100,n:320,b:335,r:510,q:940,k:0};
const mate=30000, expired={};
function evaluation(g){
  const rows=g.board(); let sum=0, material=0;
  for(const row of rows) for(const p of row) if(p&&p.type!=='p'&&p.type!=='k')material+=pv[p.type];
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const p=rows[y][x];if(!p)continue;
    const r=p.color==='w'?7-y:y;
    const cen=7-(Math.abs(3.5-x)+Math.abs(3.5-y));
    let pos=0;
    switch(p.type){
      case 'p':pos=(r-1)*7+cen*3+(r===6?29:0);break;
      case 'n':pos=cen*12-(r===0?18:0);break;
      case 'b':pos=cen*6-(r===0?12:0);break;
      case 'r':pos=r*2+(r===6?13:0);break;
      case 'q':pos=cen*2-(r>2&&material>4700?12:0);break;
      case 'k':pos=material<2500?cen*8:-cen*6+(r===0&&(x===6||x===2)?18:0);break;
    }
    sum+=(pv[p.type]+pos)*(p.color==='w'?1:-1);
  }
  return sum*(g.turn()==='w'?1:-1);
}
function sorted(g){
  return g._moves().sort((a,b)=>order(b)-order(a));
}
function order(m){return (m.captured?8*pv[m.captured]-pv[m.piece]:0)+(m.promotion?pv[m.promotion]+800:0);}
export function analyze(fen,depth=3,ms=680){
  const g=new Chess(fen),end=Date.now()+ms;
  let nodes=0;
  function neg(d,a,b,ply,q){
    if((++nodes & 31)===0&&Date.now()>end)throw expired;
    const check=g.inCheck(), legal=sorted(g);
    if(!legal.length)return check?-mate+ply:0;
    if(g.isInsufficientMaterial())return 0;
    if(d<=0){
      const s=evaluation(g);
      if(q<=0)return s;
      if(!check){if(s>=b)return s;a=Math.max(a,s);}
      let best=check?-Infinity:s;
      for(const m of legal){
        if(!check&&!m.captured&&!m.promotion)continue;
        g._makeMove(m);let result;
        try{result=-neg(0,-b,-a,ply+1,q-1);}finally{g._undoMove();}
        best=Math.max(best,result);a=Math.max(a,result);if(a>=b)break;
      }
      return best;
    }
    let best=-Infinity;
    for(const m of legal){
      g._makeMove(m);let result;
      try{result=-neg(d-1,-b,-a,ply+1,q);}finally{g._undoMove();}
      best=Math.max(best,result);a=Math.max(a,result);if(a>=b)break;
    }
    return best;
  }
  const raw=sorted(g);
  if(!raw.length)return {move:null,score:g.inCheck()?(g.turn()==='w'?-mate:mate):0,depth:0};
  const legal=g.moves({verbose:true});
  let best=raw[0],value=evaluation(g),done=0;
  for(let i=1;i<=depth;i++){
    let now=-Infinity, bm=best;
    const list=[best,...raw.filter(m=>m!==best)];
    try{
      for(const m of list){
        g._makeMove(m);let s;
        try{s=-neg(i-1,-Infinity,-now,1,3);}finally{g._undoMove();}
        if(s>now){now=s;bm=m;}
      }
      best=bm;value=now;done=i;
    }catch(e){if(e!==expired)throw e;break;}
  }
  const toSq=(n)=>'abcdefgh'[n&7]+(8-(n>>4));
  const move=legal.find(m=>m.from===toSq(best.from)&&m.to===toSq(best.to)&&m.promotion===best.promotion)||legal[0];
  return {move:{from:move.from,to:move.to,promotion:move.promotion},score:value*(g.turn()==='w'?1:-1),depth:done};
}
const isWorker=typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope;
if(isWorker)self.onmessage=({data:{id,fen}})=>{try{self.postMessage({id,...analyze(fen)});}catch{self.postMessage({id,error:true});}};

