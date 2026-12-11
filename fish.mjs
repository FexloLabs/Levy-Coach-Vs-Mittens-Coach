const SCRIPTS={
 wasm:new URL('./stockfish-19-lite-single.js',import.meta.url),
 asm:new URL('./stockfish-19-asm.js',import.meta.url)
};
export function parseUciInfo(line, turn){
  const depth=Number(line.match(/\bdepth (\d+)/)?.[1]||0);
  const result=line.match(/\bscore (cp|mate) (-?\d+)/);
  if(!result||/\b(lowerbound|upperbound)\b/.test(line))return null;
  const n=Number(result[2]),raw=result[1]==='cp'?n:(n>0?30000-Math.abs(n):-30000+Math.abs(n));
  return {score:raw*(turn==='w'?1:-1),depth};
}
export function parseUciMove(line){
  const uci=line.match(/^bestmove ([a-h][1-8])([a-h][1-8])([qrbn])?\b/);
  return uci?{from:uci[1],to:uci[2],promotion:uci[3]}:null;
}
export class FishEngine{
  constructor(report=()=>{},mode='wasm'){
    this.mode=mode;
    this.worker=null;this.pipeline=Promise.resolve();this.report=report;this.active=null;
  }
  init(){
    if(this.worker&&this.ready)return this.ready;
    return this.ready=new Promise((resolve,reject)=>{
      let w;
      try{w=new Worker(SCRIPTS[this.mode]);}catch(err){reject(err);return;}
      this.worker=w;
      const timer=setTimeout(()=>fail(new Error('Stockfish startup timeout')),13500);
      let started=false;
      const fail=err=>{
        clearTimeout(timer);w.terminate();
        if(this.worker===w){this.worker=null;this.ready=null;}
        const job=this.active;this.active=null;
        if(job){clearTimeout(job.timer);job.reject(err);}
        reject(err);
        this.report('fallback');
      };
      w.onerror=()=>fail(new Error('Stockfish Web Worker error'));
      w.onmessageerror=()=>fail(new Error('Stockfish message error'));
      w.onmessage=({data})=>{
        if(typeof data!=='string')return;
        for(const line of data.trim().split(/\r?\n/)){
          if(!started&&line==='uciok'){
            w.postMessage('setoption name Hash value 16');
            w.postMessage('isready');
          }else if(!started&&line==='readyok'){
            started=true;clearTimeout(timer);this.report('ready');resolve(w);
          }else if(this.active){
            const job=this.active,info=parseUciInfo(line,job.turn);
            if(info&&(!job.info||info.depth>=job.info.depth))job.info=info;
            if(line.startsWith('bestmove ')){
              clearTimeout(job.timer);this.active=null;
              const move=parseUciMove(line);
              if(!move&&!job.info)job.reject(new Error('No Stockfish move'));
              else job.resolve({move,score:null,depth:0,...job.info});
            }
          }
        }
      };
      w.postMessage('uci');
    });
  }
  query(fen){
    const next=this.pipeline.then(async ()=>{
      const w=await this.init();
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{
          if(this.worker===w){w.terminate();this.worker=null;this.ready=null;}
          this.active=null;this.report('fallback');reject(new Error('Stockfish search timeout'));
        },4500);
        this.active={turn:fen.split(' ')[1],resolve,reject,timer,info:null};
        w.postMessage('position fen '+fen);
        w.postMessage(this.mode==='asm'?'go depth 11 movetime 620':'go depth 14 movetime 460');
      });
    });
    this.pipeline=next.catch(()=>{});
    return next;
  }
}
