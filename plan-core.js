// plan-core.js — wspólny rdzeń dla index.html (telefon / desktop) i tv.html
// 1) dane planu i szczeble ćwiczeń, 2) scalanie dziennika pole po polu, 3) sync z GitHub Gist.
// Zmieniasz plan? Rób to TYLKO tutaj (nazwa TV = tn, krótsza dawka TV = td/tr).
(function(root){
'use strict';

// ---------------------------------------------------------------- stałe
const KEYS={cfg:'plan8v2-cfg',logs:'plan8v2-lokalny-log',gh:'plan8v2-gh',mdt:'plan8v2-mdt',mdtTs:'plan8v2-mdt-ts',snd:'plan8v2-snd',vol:'plan8v2-vol'};
const GIST_FILE='plan-mateusz-8tyg-sync.json';
const DEF_CFG={start:'2026-12-28',days:[0,2,4],time:'18:00',seq:1};
const IDS=[];for(let w=1;w<=8;w++)for(const d of [1,2,3])IDS.push('w'+w+'-'+d);
const TAGS=['A1','A2','B1','B2'];
const SETS={1:[2,3,3,2],2:[3,3,4,2]};
const RPE={1:['6','6–7','7','7'],2:['7','7–8','8','7']};
const abOf=(w,day)=>{const odd=w%2===1;return day===2?(odd?'B':'A'):(odd?'A':'B')};
const parseId=id=>{const [ws,ds]=id.slice(1).split('-');return{w:Number(ws)||1,day:Number(ds)||1}};

// ---------------------------------------------------------------- plan
// [Etap 1, Etap 2] dla każdego slotu. sn = krótka etykieta przełącznika szczebla.
const LADDER={
 A:{
  pow:[
   {id:'pA',k:'snap',s:3,rest:60,sn:'Snap-down',n:'Snap-down (zejście do lądowania)',d:'3 × 5 (15 hamowań) · przerwa 60 s',td:'3 × 5 · przerwa 60 s'},
   {id:'pA2',k:'bj',s:3,rest:120,sn:'Skok w dal',n:'Skok w dal obunóż z zatrzymaniem',tn:'Skok w dal obunóż',d:'3 × 3 (9 kontaktów) · przerwa 2 min',td:'3 × 3 · przerwa 2 min'}
  ],
  sA1:[
   {id:'sA1',k:'rdl',sn:'RDL',n:'RDL ze sztangą',r:'6–10'},
   {id:'sA1',k:'dl',sn:'Martwy ciąg',n:'Martwy ciąg ze sztangą z podłogi',tn:'Martwy ciąg z podłogi',r:'5–8'}
  ],
  sA2:[
   {id:'sA2',k:'pu',sn:'Pompki',n:'Pompki (pauza 1 s na dole)',tn:'Pompki (pauza 1 s)',r:'6–12'},
   {id:'sA2',k:'pud',sn:'W deficycie',n:'Pompki w deficycie (na bumperach)',tn:'Pompki w deficycie',r:'6–12'}
  ],
  sB1:[
   {id:'sB1',k:'pl',sn:'Z gumą',n:'Podciąganie z powerbandem',r:'4–6'},
   {id:'sB1',k:'pl',sn:'Cieńsza / bez',n:'Podciąganie (cieńsza guma lub bez)',tn:'Podciąganie (cieńsza guma / bez)',r:'3–6'}
  ],
  sB2:[
   {id:'sB2',k:'sc',a:1,u:1,sn:'30–40 s',n:'Suitcase carry KB 16 kg',r:'30–40 s na stronę',tr:'30–40 s / str.'},
   {id:'sB2',k:'sc',a:1,u:1,sn:'40–50 s',n:'Suitcase carry KB 16 kg (progresja)',tn:'Suitcase carry KB 16 kg',r:'40–50 s na stronę',tr:'40–50 s / str.'}
  ]
 },
 B:{
  pow:[
   {id:'pB',k:'dsw',s:3,rest:90,sn:'Dead-stop swing',n:'Dead-stop swing KB 12 kg',d:'3 × 6 (pojedyncze z resetem) · przerwa 90 s',td:'3 × 6 · przerwa 90 s'},
   {id:'pB2',k:'sw',s:4,rest:90,sn:'Płynny swing',n:'Swing KB oburącz (12 → 16 kg)',d:'4 × 8 · przerwa 90 s'}
  ],
  sA1:[
   {id:'sA1',k:'gs',sn:'Goblet',n:'Goblet squat KB 16 kg',r:'8–12'},
   {id:'sA1',k:'lmsq',sn:'Landmine squat',n:'Landmine squat',r:'6–10'}
  ],
  sA2:[
   {id:'sA2',k:'lmp1',u:1,sn:'Półklęk',n:'Landmine press 1R w półklęku',tn:'Landmine press 1R (półklęk)',r:'6–10 na stronę',tr:'6–10 / str.'},
   {id:'sA2',k:'lmp2',u:1,sn:'Stojąc',n:'Landmine press 1R stojąc w wykroku',tn:'Landmine press 1R (stojąc)',r:'6–10 na stronę',tr:'6–10 / str.'}
  ],
  sB1:[
   {id:'sB1',k:'trx',sn:'TRX',n:'Wiosłowanie na TRX',r:'8–12'},
   {id:'sB1',k:'lmrw',u:1,sn:'Landmine row',n:'Wiosłowanie landmine 1R z podparciem',tn:'Wiosłowanie landmine 1R',r:'8–12 na stronę',tr:'8–12 / str.'}
  ],
  sB2:[
   {id:'sB2',k:'ssq',a:1,u:1,sn:'Split squat',n:'Wykrok statyczny (Split squat)',r:'8–10 na nogę',tr:'8–10 / nogę'},
   {id:'sB2',k:'ssq2',a:1,u:1,sn:'Landmine split',n:'Landmine split squat (lub wykrok w tył KB 16)',tn:'Landmine split squat',r:'8–10 na nogę',tr:'8–10 / nogę'}
  ]
 }
};
const STR_SLOTS=['sA1','sA2','sB1','sB2'],SLOTS=['pow',...STR_SLOTS];

const isDone=L=>!!(L&&!L.deleted);

// Szczebel ćwiczenia: wybór z tej sesji → ostatni wybór z wcześniejszej sesji tego samego treningu → Etap 1.
// Kalendarz NIE awansuje ćwiczeń; tydzień decyduje tylko o liczbie serii i RPE.
function stageOf(logs,id,slot){
 const {w,day}=parseId(id),ab=abOf(w,day);
 for(let i=IDS.indexOf(id);i>=0;i--){
  const p=parseId(IDS[i]);if(abOf(p.w,p.day)!==ab)continue;
  const L=logs[IDS[i]];if(!L)continue;
  const s=L.st&&Number(L.st[slot]);
  if(s===1||s===2)return s;
  if(isDone(L)&&!L.st&&p.w>=5)return 2; // zapisy sprzed wersji 25: wtedy T5+ oznaczał Etap 2
 }
 return 1;
}
function planFor(logs,id){
 const {w,day}=parseId(id),b=w<=4?1:2,k=(w-1)%4,ab=abOf(w,day);
 const pick=slot=>{const stage=stageOf(logs,id,slot),pair=LADDER[ab][slot];return{...pair[stage-1],slot,stage,names:[pair[0].sn,pair[1].sn]}};
 return{w,day,b,k,ab,s:SETS[b][k],rpe:RPE[b][k],pow:[pick('pow')],str:STR_SLOTS.map(pick),circ:day===2?null:(w<=2?'w12':w<=4?'w34':'w58_5')};
}
const carrySec=(stage,w)=>stage===2?50:(w<=2?30:40);

// ---------------------------------------------------------------- dziennik: każde pole ma własny znacznik czasu (ft)
// Dzięki temu telefon (ciężary), TV (serie) i komputer (ból nazajutrz) mogą pisać do tej samej sesji bez nadpisywania się.
const TOP=['data','bol','bolJutro','zad','lyd','khr','uwagi'];
function flatten(L){
 const o={};if(!L)return o;
 for(const f of TOP)if(L[f]!==undefined)o[f]=L[f];
 for(const [x,v] of Object.entries(L.ex||{}))for(const [f,y] of Object.entries(v||{}))o['ex.'+x+'.'+f]=y;
 for(const [x,a] of Object.entries(L.sets||{}))(a||[]).forEach((y,i)=>{o['sets.'+x+'.'+i]=y?1:0});
 (L.prep||[]).forEach((y,i)=>{o['prep.'+i]=y?1:0});
 for(const g of ['st','done'])for(const [x,y] of Object.entries(L[g]||{}))o[g+'.'+x]=y;
 return o;
}
const blank=(p,v)=>v===''||v===null||v===undefined||(v===0&&/^(sets|prep|done)\./.test(p));
function norm(L){
 if(!L)return{v:{},ft:{},savedAt:0,clearedAt:0,updatedAt:0,zapisano:''};
 const up=Number(L.updatedAt)||1;
 if(L.ft){
  const v=flatten(L),o={};for(const p in v)if(L.ft[p])o[p]=v[p];
  return{v:o,ft:{...L.ft},savedAt:L.savedAt||0,clearedAt:L.clearedAt||0,updatedAt:up,zapisano:L.zapisano||''};
 }
 if(L.deleted)return{v:{},ft:{},savedAt:0,clearedAt:up,updatedAt:up,zapisano:''};
 const all=flatten(L),v={},ft={};
 for(const p in all)if(!blank(p,all[p])){v[p]=all[p];ft[p]=up}
 return{v,ft,savedAt:up,clearedAt:0,updatedAt:up,zapisano:L.zapisano||''};
}
function build(id,N){
 const {w,day}=parseId(id),v={},ft={},cl=N.clearedAt||0;
 for(const p of Object.keys(N.v).sort())if((N.ft[p]||0)>cl){v[p]=N.v[p];ft[p]=N.ft[p]}
 const savedAt=N.savedAt>cl?N.savedAt:0;
 const L={w,day,ab:abOf(w,day),ft,updatedAt:N.updatedAt};
 if(cl)L.clearedAt=cl;
 if(savedAt){L.savedAt=savedAt;L.zapisano=N.zapisano}else L.deleted=true; // deleted = „nie odbyta” (także szkic w toku)
 for(const p in v){
  const s=p.split('.');
  if(s.length===1)L[p]=v[p];
  else if(s[0]==='ex')((L.ex??={})[s[1]]??={})[s[2]]=v[p];
  else if(s[0]==='sets'){const a=((L.sets??={})[s[1]]??=[]);a[Number(s[2])]=v[p]}
  else if(s[0]==='prep')(L.prep??=[])[Number(s[1])]=v[p];
  else (L[s[0]]??={})[s[1]]=v[p];
 }
 for(const a of [...Object.values(L.sets||{}),L.prep||[]])for(let i=0;i<a.length;i++)if(a[i]===undefined)a[i]=0;
 return L;
}
function mergeDoc(id,a,b){
 if(!a&&!b)return undefined;
 const A=norm(a),B=norm(b),o={v:{},ft:{},clearedAt:Math.max(A.clearedAt,B.clearedAt),updatedAt:Math.max(A.updatedAt,B.updatedAt)};
 const S=A.savedAt>=B.savedAt?A:B;o.savedAt=S.savedAt;o.zapisano=S.zapisano;
 for(const p of new Set([...Object.keys(A.v),...Object.keys(B.v)])){
  const ta=p in A.v?A.ft[p]:-1,tb=p in B.v?B.ft[p]:-1;
  let useA=ta>tb;
  if(ta===tb)useA=blank(p,B.v[p])||(!blank(p,A.v[p])&&String(A.v[p])>=String(B.v[p]));
  o.v[p]=useA?A.v[p]:B.v[p];o.ft[p]=Math.max(ta,tb);
 }
 return build(id,o);
}
function mergeLogs(a,b){
 const o={};
 for(const id of IDS){const m=mergeDoc(id,(a||{})[id],(b||{})[id]);if(m)o[id]=m}
 return o;
}
// Zapis zmian jednego urządzenia. Znacznik zawsze większy od już znanego, więc różnica zegarów telefon/TV nie gubi zmian.
function touch(logs,id,changes,opt){
 const N=norm(logs[id]),now=Date.now();let top=Math.max(now,(N.clearedAt||0)+1);
 for(const p in changes)top=Math.max(top,(N.ft[p]||0)+1);
 for(const p in changes){N.v[p]=changes[p];N.ft[p]=top}
 N.updatedAt=Math.max(N.updatedAt,top);
 if(opt&&opt.save){N.savedAt=Math.max(top,N.savedAt+1);N.zapisano=opt.save}
 return logs[id]=build(id,N);
}
function clearDoc(logs,id){
 const N=norm(logs[id]),t=Math.max(Date.now(),N.updatedAt+1,N.savedAt+1,...Object.values(N.ft).map(x=>x+1));
 return logs[id]=build(id,{v:{},ft:{},savedAt:0,clearedAt:t,updatedAt:t,zapisano:''});
}

// ---------------------------------------------------------------- odpowiedź na sesję (kolor + wpis po 24 h)
const painOf=L=>{if(!isDone(L))return null;const v=[L.bol,L.bolJutro].filter(x=>typeof x==='number');return v.length?Math.max(...v):null};
const taskWorse=L=>/gorz|pogorsz/i.test(L.zad||'')&&!/\b(nie|bez)\s+(gorz|pogorsz)/i.test(L.zad||'');
const calvesStiff=L=>/wyraźn|mocn|siln|duż/i.test(L.lyd||'')&&!/\b(bez|brak|nie)\b/i.test(L.lyd||'');
const missing24=(L,day)=>{
 const m=[];if(!isDone(L))return m;
 if(typeof L.bolJutro!=='number')m.push('bolJutro');
 if(!String(L.zad||'').trim())m.push('zad');
 if(day!==2&&!String(L.lyd||'').trim())m.push('lyd');
 return m;
};
// red: ból >5 · yel: ból 4–5 ALBO gorsze zadanie porównywalne ALBO wyraźnie sztywne łydki · pend: brak bólu nazajutrz · grn: reszta
function statusOf(L){
 if(!isDone(L))return null;
 const p=painOf(L);
 if(p!==null&&p>5)return 'red';
 if((p!==null&&p>=4)||taskWorse(L)||calvesStiff(L))return 'yel';
 return typeof L.bolJutro==='number'?'grn':'pend';
}

// ---------------------------------------------------------------- stan + sync
const readJSON=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??d}catch(e){return d}};
const writeJSON=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const validCfg=c=>!!(c&&typeof c.start==='string'&&Array.isArray(c.days)&&c.days.length===3);
const loadCfg=()=>{const v=readJSON(KEYS.cfg,null);return validCfg(v)?{...DEF_CFG,...v,days:[...v.days].sort((a,b)=>a-b)}:{...DEF_CFG}};
const loadLogs=()=>mergeLogs(readJSON(KEYS.logs,{}),{});
// Przed zapisem scal z tym, co w międzyczasie zapisała inna karta tej samej przeglądarki.
const saveLogs=logs=>{const m=mergeLogs(logs,readJSON(KEYS.logs,{}));writeJSON(KEYS.logs,m);return m};
const stable=v=>Array.isArray(v)?'['+v.map(stable).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}':JSON.stringify(v??null);
// nowszy wygrywa; przy remisie wybór taki sam na każdym urządzeniu (żeby się nie „odbijały”)
const newer=(a,b)=>{if(!a)return b;if(!b)return a;const x=a.updatedAt||0,y=b.updatedAt||0;return x!==y?(x>y?a:b):(stable(a)>=stable(b)?a:b)};
function mergeState(L,R){
 L=L||{};R=R||{};
 return{cfg:newer(validCfg(L.cfg)?L.cfg:null,validCfg(R.cfg)?R.cfg:null)||undefined,mdt:newer(L.mdt,R.mdt&&typeof R.mdt.txt==='string'?R.mdt:null)||undefined,logs:mergeLogs(L.logs,R.logs)};
}
const pickState=s=>({cfg:s.cfg,mdt:s.mdt,logs:s.logs});

async function ghFetch(url,token,init){
 const ac=new AbortController(),t=setTimeout(()=>ac.abort(),12000);
 try{
  return await fetch('https://api.github.com/gists'+url,{...init,signal:ac.signal,cache:'no-cache',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(init&&init.body?{'Content-Type':'application/json'}:{})}});
 }finally{clearTimeout(t)}
}
const payload=s=>JSON.stringify({files:{[GIST_FILE]:{content:JSON.stringify({v:3,updatedAt:Date.now(),...pickState(s)},null,2)}}});

// getState() → {cfg,mdt,logs}; apply(stan) → wpisz scalony stan do aplikacji; status(kod,opis)
// Zawsze: pobierz → scal → wyślij tylko, gdy Gist różni się od scalonego stanu.
function createSync({getState,apply,status}){
 let running=null,again=false,timer=null;
 const creds=()=>{const g=readJSON(KEYS.gh,null)||{};return g.token&&g.id?g:null};
 const once=async()=>{
  const g=creds();if(!g)return{ok:false,code:'none'};
  try{
   const res=await ghFetch('/'+encodeURIComponent(g.id),g.token);
   if(res.status===401)return{ok:false,code:'auth'};
   if(!res.ok)throw new Error(res.status===404?'nie ma takiego Gista':'HTTP '+res.status);
   const data=await res.json(),f=data.files&&(data.files[GIST_FILE]||Object.values(data.files)[0]);
   if(f&&f.truncated)throw new Error('plik w Gist jest za duży');
   const raw=f&&f.content&&f.content.trim()?JSON.parse(f.content):{};
   const before=getState();
   const m=mergeState(before,raw);
   if(stable(pickState(m))!==stable(pickState({...before,logs:mergeLogs(before.logs,{})})))apply(m);
   const out=mergeState(getState(),raw);
   if(stable(pickState(out))!==stable(pickState(raw))){
    const r2=await ghFetch('/'+encodeURIComponent(g.id),g.token,{method:'PATCH',body:payload(out)});
    if(r2.status===401)return{ok:false,code:'auth'};
    if(!r2.ok)throw new Error('HTTP '+r2.status);
   }
   return{ok:true,code:'ok'};
  }catch(e){return{ok:false,code:'off',msg:e.name==='AbortError'?'brak odpowiedzi serwera':e.message}}
 };
 const run=()=>{
  clearTimeout(timer);timer=null;
  if(running){again=true;return running}
  running=(async()=>{let r;do{again=false;r=await once()}while(again&&r.ok);running=null;status(r);return r})();
  return running;
 };
 return{run,connected:()=>!!creds(),queue(ms){if(!creds())return;clearTimeout(timer);timer=setTimeout(run,ms===undefined?2000:ms)}};
}

root.PlanCore={KEYS,GIST_FILE,DEF_CFG,IDS,TAGS,SLOTS,LADDER,abOf,parseId,isDone,stageOf,planFor,carrySec,flatten,norm,mergeDoc,mergeLogs,mergeState,touch,clearDoc,blank,painOf,taskWorse,calvesStiff,missing24,statusOf,readJSON,writeJSON,loadCfg,loadLogs,saveLogs,stable,ghFetch,payload,createSync};
})(typeof window!=='undefined'?window:globalThis);
