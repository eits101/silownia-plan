// plan-core.js — wspólny rdzeń dla index.html (telefon / desktop) i tv.html
// 1) dane planu i szczeble ćwiczeń, 2) scalanie dziennika pole po polu, 3) sync z GitHub Gist.
// Zmieniasz plan? Rób to TYLKO tutaj (nazwa TV = tn, krótsza dawka TV = td/tr).
(function(root){
'use strict';

// ---------------------------------------------------------------- stałe
const KEYS={cfg:'plan8v2-cfg',logs:'plan8v2-lokalny-log',gh:'plan8v2-gh',mdt:'plan8v2-mdt',mdtTs:'plan8v2-mdt-ts',snd:'plan8v2-snd',vol:'plan8v2-vol'};
const GIST_FILE='plan-mateusz-8tyg-sync.json';
// skip: daty, w które trening wypadł (plan przesuwa się dalej) · moved: pojedyncze sesje w innym dniu
// dl: numer lżejszego tygodnia w bloku (0 = pominięty) · pairs: superserie włączone/wyłączone ręcznie
const DEF_CFG={start:'2026-12-28',days:[0,2,4],time:'18:00',morning:'08:00',seq:1};
const IDS=[];for(let w=1;w<=8;w++)for(const d of [1,2,3])IDS.push('w'+w+'-'+d);
const TAGS=['A1','A2','B1','B2','C1'];
const SETS={1:[2,3,3,2],2:[3,3,4,2]};
const RPE={1:['6','6–7','7','7'],2:['7','7–8','8','7']};
const abOf=(w,day)=>{const odd=w%2===1;return day===2?(odd?'B':'A'):(odd?'A':'B')};
const pad=n=>String(n).padStart(2,'0');
const parseYMD=s=>{if(!s||!/^\d{4}-\d{2}-\d{2}$/.test(s))return new Date(2026,11,28,12);const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12)};
const fmtYMD=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const wdPL=d=>(d.getDay()+6)%7;
const addDays=(d,n)=>{const x=new Date(d.getTime());x.setDate(x.getDate()+n);return x};
const parseId=id=>{const [ws,ds]=id.slice(1).split('-');return{w:Number(ws)||1,day:Number(ds)||1}};

// ---------------------------------------------------------------- plan
// [Etap 1, Etap 2] dla każdego slotu. sn = krótka etykieta przełącznika szczebla.
const CALF_SLOT=[
 {id:'sC1',k:'calf1',u:1,fx:2,rest:60,sn:'Masa ciała',n:'Wspięcia na palce jednonóż (z bumpera)',tn:'Wspięcia jednonóż (BW)',r:'10–15 na nogę',tr:'10–15 / nogę'},
 {id:'sC1',k:'calf2',u:1,fx:2,rest:60,sn:'Z kettlebell',n:'Wspięcia jednonóż z KB (12 → 16 kg)',tn:'Wspięcia jednonóż z KB',r:'8–12 na nogę',tr:'8–12 / nogę'}
];
const LADDER={
 A:{
  pow:[
   {id:'pA',k:'snap',s:3,ds:2,rep:5,rest:60,sn:'Snap-down',n:'Snap-down (zejście do lądowania)',d:'3 × 5 (15 hamowań) · przerwa 60 s',td:'3 × 5 · przerwa 60 s'},
   {id:'pA2',k:'bj',s:3,ds:2,rep:3,rest:120,sn:'Skok w dal',n:'Skok w dal obunóż z zatrzymaniem',tn:'Skok w dal obunóż',d:'3 × 3 (9 kontaktów) · przerwa 2 min',td:'3 × 3 · przerwa 2 min'}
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
   {id:'sB1',k:'pl',rest:120,sn:'Z gumą',n:'Podciąganie z powerbandem',r:'4–6'},
   {id:'sB1',k:'pl',rest:120,sn:'Cieńsza / bez',n:'Podciąganie (cieńsza guma lub bez)',tn:'Podciąganie (cieńsza guma / bez)',r:'3–6'}
  ],
  sB2:[
   {id:'sB2',k:'abw1',a:1,sn:'Do ściany',n:'Ab-wheel z kolan do ściany (lub TRX fallout)',tn:'Ab-wheel (do ściany)',r:'6–10'},
   {id:'sB2',k:'abw2',a:1,sn:'Pełny zakres',n:'Ab-wheel z kolan (pełny zakres, pauza 1 s)',tn:'Ab-wheel (pełny zakres)',r:'6–10'}
  ],
  sC1:CALF_SLOT
 },
 B:{
  pow:[
   {id:'pB',k:'dsw',s:3,ds:2,rep:6,rest:90,sn:'Dead-stop swing',n:'Dead-stop swing KB 12 kg',d:'3 × 6 (pojedyncze z resetem) · przerwa 90 s',td:'3 × 6 · przerwa 90 s'},
   {id:'pB2',k:'sw',s:4,ds:2,rep:8,r:'8–10',rest:90,sn:'Płynny swing',n:'Swing KB oburącz (12 → 16 kg)',d:'4 × 8–10 · przerwa 90 s',td:'4 × 8–10 · przerwa 90 s'}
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
   {id:'sB2',k:'bss',a:1,u:1,sn:'Bułgarski',n:'Przysiad bułgarski (stopa na bumperach)',tn:'Przysiad bułgarski',r:'8–10 na nogę',tr:'8–10 / nogę'}
  ],
  sC1:CALF_SLOT
 }
};
const BASE_STR=['sA1','sA2','sB1','sB2'],STR_SLOTS=[...BASE_STR,'sC1'],SLOTS=['pow',...STR_SLOTS];

const isDone=L=>!!(L&&!L.deleted);

// Szczebel ćwiczenia: wybór z tej sesji → ostatni wybór z wcześniejszej sesji tego samego treningu (dla sC1: dowolnej bez obwodu) → Etap 1.
// Kalendarz NIE awansuje ćwiczeń; tydzień decyduje tylko o liczbie serii i RPE.
function stageOf(logs,id,slot){
 const {w,day}=parseId(id),ab=abOf(w,day),anyAb=slot==='sC1';
 for(let i=IDS.indexOf(id);i>=0;i--){
  const p=parseId(IDS[i]);if(!anyAb&&abOf(p.w,p.day)!==ab)continue;
  const L=logs[IDS[i]];if(!L)continue;
  const s=L.st&&Number(L.st[slot]);
  if(s===1||s===2)return s;
  if(!anyAb&&isDone(L)&&!L.st&&p.w>=5)return 2; // zapisy sprzed wersji 25: wtedy T5+ oznaczał Etap 2
 }
 return 1;
}
// Serie i RPE tygodnia. Lżejszy tydzień można przenieść w obrębie bloku (cfg.dl) albo pominąć (0).
function weekParams(cfg,w){
 const b=w<=4?1:2,first=b===1?1:5,set=((cfg||{}).dl||{})[b],d=set===undefined||set===null?first+3:Number(set);
 let k=3;
 if(w!==d){k=0;for(let x=first;x<w;x++)if(x!==d)k++;k=Math.min(k,2)}
 return{b,k,deload:w===d,s:SETS[b][k],rpe:RPE[b][k]};
}
// Dobór obwodu: T1–2 adaptacja (w12), T3 przejściowy (w34), T4 deload (w_dl), T5 wejście vigorous (w58_5), T6–7 szczyt vigorous (w58_6), T8 retest w12 + w_dl.
function circKeyFor(w,day,W,firstCirc){
 if(W.deload){
  if(W.b===2&&w===8&&firstCirc)return 'w12'; // standaryzowany retest tętna T1 vs T8 przy tej samej pracy
  return 'w_dl';
 }
 if(W.b===1)return w<=2?'w12':'w34';
 return W.k===0?'w58_5':'w58_6';
}
// Plan sesji. ctx: {cfg, circ, firstCirc} — circ z harmonogramu mówi, czy tego dnia jest obwód ze skakanką.
function planFor(logs,id,ctx){
 ctx=ctx||{};
 const {w,day}=parseId(id),W=weekParams(ctx.cfg,w),ab=abOf(w,day),hasCirc=ctx.circ===undefined?day!==2:!!ctx.circ;
 const firstCirc=ctx.firstCirc===undefined?day<3:!!ctx.firstCirc;
 const pick=slot=>{
  const stage=stageOf(logs,id,slot),pair=LADDER[ab][slot],e={...pair[stage-1],slot,stage,names:[pair[0].sn,pair[1].sn]};
  const i=STR_SLOTS.indexOf(slot);
  e.tag=i<0?'MOC':TAGS[i];
  e.tot=i<0?(W.deload?(e.ds||2):(e.s||3)):(e.fx?e.fx:(e.a?Math.min(W.s,3):W.s));
  if(i<0&&W.deload&&e.s&&e.tot!==e.s){
   const re=new RegExp('^'+e.s+'\\s*×');
   if(e.d)e.d=e.d.replace(re,e.tot+' ×').replace(/\(\d+\s*(hamowań|kontaktów)\)/,(_,u)=>'('+(e.tot*e.rep)+' '+u+')');
   if(e.td)e.td=e.td.replace(re,e.tot+' ×');
  }
  e.rest=i<0?(e.rest||90):(e.rest||(i<2?120:90));
  const m=(e.r||'').match(/(\d+)–(\d+)/);
  e.lo=m?Number(m[1]):e.rep;e.hi=m?Number(m[2]):e.rep;
  e.sec=e.k==='sc'?carrySec(stage,w):0;
  if(e.sec)e.lo=e.sec;
  return e;
 };
 const activeStr=hasCirc?BASE_STR:STR_SLOTS;
 return{w,day,ab,...W,pow:[pick('pow')],str:activeStr.map(pick),hasCirc,circ:hasCirc?circKeyFor(w,day,W,firstCirc):null};
}
const itemsOf=P=>[...P.pow,...P.str];
const carrySec=(stage,w)=>stage===2?50:(w<=2?30:40);

// ---------------------------------------------------------------- kalendarz
// Dzień bez skakanki wybieramy tak, żeby dwa pozostałe były jak najdalej od siebie (Pn/Śr/Pt → Śr).
// Zależy od dnia tygodnia, a nie od numeru sesji, więc odstęp między obwodami zostaje także po przesunięciu planu.
const offDay=days=>{const gap=i=>{const [a,b]=days.filter((_,j)=>j!==i),g=(b-a+7)%7;return Math.min(g,7-g)};return days[[1,0,2].reduce((m,i)=>gap(i)>gap(m)?i:m,1)]};
function schedule(cfg){
 const days=[...cfg.days].sort((a,b)=>a-b),off=offDay(days),skip=new Set(cfg.skip||[]),moved=cfg.moved||{},date={},base={},circ={},firstCirc={},byDate={};
 let d=parseYMD(cfg.start),n=0;
 for(let g=0;n<24&&g<500;g++,d=addDays(d,1)){
  if(!days.includes(wdPL(d))||skip.has(fmtYMD(d)))continue;
  const id=IDS[n++];base[id]=d;date[id]=moved[id]?parseYMD(moved[id]):d;circ[id]=wdPL(d)!==off;
 }
 for(let w=1;w<=8;w++){
  let seen=false;
  for(const day of [1,2,3]){const id='w'+w+'-'+day;if(circ[id]&&!seen){firstCirc[id]=true;seen=true}}
 }
 for(const id of IDS){const k=fmtYMD(date[id]);if(!byDate[k])byDate[k]=id}
 return{date,base,circ,firstCirc,byDate};
}
// Przesuń tę i wszystkie następne sesje. mode: 'next' = najbliższy wolny termin od dziś, 'week' = te same dni tygodnia, o tydzień (tygodnie) dalej
function shiftFrom(cfg,id,mode,todayStr){
 const S=schedule({...cfg,moved:{}}),d0=S.base[id],today=parseYMD(todayStr),skip=new Set(cfg.skip||[]),days=cfg.days;
 const minD=mode==='week'?addDays(d0,7):addDays(d0,1);
 let d=d0;
 while(!(days.includes(wdPL(d))&&!skip.has(fmtYMD(d))&&d>=minD&&d>=today&&(mode!=='week'||wdPL(d)===wdPL(d0)))){if(days.includes(wdPL(d)))skip.add(fmtYMD(d));d=addDays(d,1)}
 const from=IDS.indexOf(id),moved={};for(const k in cfg.moved||{})if(IDS.indexOf(k)<from)moved[k]=cfg.moved[k];
 return{...cfg,skip:[...skip].sort(),moved};
}
// Cofnij przesunięcia, których nie „zużyły” już odbyte treningi
function unshift(cfg,logs){
 const S=schedule(cfg),done=IDS.filter(id=>isDone(logs[id])),last=done.length?fmtYMD(S.base[done[done.length-1]]):'';
 const moved={};for(const k of Object.keys(cfg.moved||{}))if(isDone(logs[k]))moved[k]=cfg.moved[k];
 return{...cfg,skip:(cfg.skip||[]).filter(x=>x<=last),moved};
}

// ---------------------------------------------------------------- superserie
const LM_KEYS=['lmsq','lmp1','lmp2','lmrw'];
const PAIRS={A:['sA1','sA2'],B:['sB1','sB2']};
const pairOfSlot=slot=>slot==='sA1'||slot==='sA2'?'A':slot==='sB1'||slot==='sB2'?'B':null;
// Domyślnie w parze, chyba że oba ćwiczenia są na tej samej sztandze w narożniku (ciągła zmiana talerzy)
const pairClash=(P,X)=>PAIRS[X].every(s=>{const e=P.str.find(x=>x.slot===s);return e&&LM_KEYS.includes(e.k)});
function pairOn(cfg,P,X){if(!X)return false;const v=(cfg.pairs||{})[P.ab+X];return v===undefined?!pairClash(P,X):!!v}
// Co dalej po serii? counts: {slot: zrobione}. → {slot, rest, block} albo null, gdy siła i moc skończone
function advance(cfg,P,counts,slot){
 const it=itemsOf(P),e=it.find(x=>x.slot===slot),left=s=>{const x=it.find(y=>y.slot===s);return x.tot-(counts[s]||0)};
 const X=pairOfSlot(slot);
 if(pairOn(cfg,P,X)){
  const [a,b]=PAIRS[X];
  if(slot===a&&left(b)>0&&(counts[b]||0)<(counts[a]||0))return{slot:b,rest:0};
  if(left(a)>0&&(slot===b||left(b)<=0))return{slot:a,rest:e.rest};
  if(left(b)>0)return{slot:b,rest:e.rest};
 }else if(left(slot)>0)return{slot,rest:e.rest};
 const i=it.indexOf(e),nx=[...it.slice(i+1),...it.slice(0,i)].find(x=>left(x.slot)>0);
 return nx?{slot:nx.slot,rest:e.rest,block:true}:null;
}

// ---------------------------------------------------------------- dziennik: każde pole ma własny znacznik czasu (ft)
// Dzięki temu telefon (ciężary), TV (serie) i komputer (ból nazajutrz) mogą pisać do tej samej sesji bez nadpisywania się.
// sen, ener: przed treningiem (1–5) · srpe: ciężkość całości CR-10 · czas: minuty · sam: samopoczucie po (1–5) · doms: opóźniona bolesność mięśni następnego dnia (nie „zakwasy”: mleczan znika w ciągu ok. godziny)
// snw: wynik snu z opaski (0–100) · hr: średnie tętno w obwodzie · mowa: test mowy · ob0, ob1: początek i koniec obwodu (ms)
// (sen 1–5, khr i lyd to pola sprzed wersji 29: zostają w danych, ale już ich nie pytamy)
// t0, t1: początek i ostatnia aktywność (ms) — z nich liczy się czas; lead: ekran, który prowadzi trening ('tv' | 'tel')
const TOP=['data','bol','bolJutro','zad','lyd','khr','uwagi','sen','ener','srpe','czas','sam','doms','t0','t1','lead','snw','hr','mowa','ob0','ob1'];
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

// ---------------------------------------------------------------- wyniki serii: r0,r1… (obie strony / lewa), q0,q1… (prawa)
// „2x10” → [10,10] · „10/10/9” → [10,10,9]
function parseList(str){
 const t=String(str||''),arr=[],re=/(\d+)\s*[x×*]\s*(\d+)/gi;let m;
 while((m=re.exec(t)))for(let i=0;i<Math.min(20,Number(m[1]));i++)arr.push(Number(m[2]));
 return arr.length?arr:(t.match(/\d+/g)||[]).map(Number);
}
function repsOf(o){
 o=o||{};
 const side=(c,old)=>{const a=[];for(let i=0;i<6;i++)if(o[c+i]!==undefined&&o[c+i]!=='')a[i]=Number(o[c+i]);if(a.length)return a;return parseList(old)};
 return{L:side('r',o.p),P:side('q',o.pP)};
}
const join=a=>Array.from(a,x=>x===undefined||Number.isNaN(x)?'–':x).join('/');
const hasEntry=o=>!!o&&Object.values(o).some(v=>v!==''&&v!==null&&v!==undefined);
function fmtEntry(o,u){
 if(!hasEntry(o))return '';
 const R=repsOf(o),t=[];
 if(o.kg)t.push(o.kg);
 if(u){if(R.L.length||R.P.length)t.push('L '+(join(R.L)||'–')+' · P '+(join(R.P)||'–'))}else if(R.L.length)t.push(join(R.L));
 if(o.rpe)t.push('RPE '+o.rpe);
 return t.join(' · ');
}
const avg=a=>{const b=a.filter(x=>Number.isFinite(x));return b.length?Math.round(b.reduce((x,y)=>x+y,0)/b.length*10)/10:null};
const setsDone=(L,exId)=>((L&&L.sets||{})[exId]||[]).filter(Boolean).length;
const countsOf=(L,P)=>{const c={};for(const e of itemsOf(P))c[e.slot]=setsDone(L,e.id);return c};
// Wszystko, co wymaga pracy, odhaczone? (wyciszenie jest opcjonalne)
const workDone=(L,P)=>itemsOf(P).every(e=>setsDone(L,e.id)>=e.tot)&&(!P.circ||!!((L||{}).done||{}).circ);
const loadAU=L=>isDone(L)&&typeof L.srpe==='number'&&typeof L.czas==='number'?L.srpe*L.czas:null;

// ---------------------------------------------------------------- kryterium awansu (te same progi co w Atlasie)
const CRIT={
 snap:{s:3,r:5,doms:1,ach:1},dsw:{s:3,r:6},rdl:{s:3,r:10,rpe:7},pu:{s:3,r:12,rpe:7},pl:{s:3,r:6,rpe:7},
 abw1:{s:3,r:10,rpe:7,load:/średni|dalek|peł/i,lt:'dystans średni (~75–90 cm od ściany)'},
 gs:{s:3,r:12,rpe:7,load:/16/,lt:'KB 16 kg'},lmp1:{s:3,r:10,rpe:7},trx:{s:3,r:12,rpe:7,load:/linia 3|kotw/i,lt:'linia 3 lub stopy pod kotwą'},
 ssq:{s:3,r:10,rpe:7,load:/16/,lt:'KB 16 kg'},calf1:{s:2,r:15,rpe:7,ach:1}
};
function judge(L,e){
 const c=CRIT[e.k],o=(L.ex||{})[e.id];if(!c)return{v:'skip'};
 if(!hasEntry(o))return{v:'skip'};
 const R=repsOf(o),sides=e.u?[R.L,R.P]:[R.L],unit=e.k==='sc'?' s':'';
 if(Math.max(...sides.map(a=>a.length))<c.s&&e.tot<c.s)return{v:'skip',why:'tylko '+e.tot+' serie w tym tygodniu'};
 if(c.load&&!c.load.test(o.kg||''))return{v:'no',why:'wymagane: '+c.lt};
 for(const a of sides)for(let i=0;i<c.s;i++)if(!(a[i]>=c.r))return{v:'no',why:a[i]===undefined?'brak wyniku S'+(i+1):'S'+(i+1)+': '+a[i]+unit+' zamiast '+c.r+unit};
 if(c.rpe){const x=parseFloat(String(o.rpe||'').replace(',','.'));if(!x)return{v:'no',why:'brak RPE'};if(x>c.rpe)return{v:'no',why:'RPE '+o.rpe+' (maks. '+c.rpe+')'}}
 const p=painOf(L);
 if((p!==null&&p>3)||taskWorse(L))return{v:'no',why:'gorsza odpowiedź L–S'};
 if(c.ach&&achillesStiff(L))return{v:'no',why:'sztywność / ból Achillesa'};
 if(c.doms&&strongDoms(L))return{v:'no',why:'silny DOMS'};
 if(typeof L.bolJutro!=='number')return{v:'wait',why:'brak wpisu po 24 h'};
 return{v:'ok'};
}
// Ile kolejnych sesji spełniło kryterium przejścia na Etap 2 (potrzebne 2). Czystości techniki aplikacja nie oceni.
function criterion(logs,id,slot,planOf){
 const now=itemsOf(planOf(id)).find(e=>e.slot===slot);
 if(!now||now.stage!==1||!CRIT[now.k])return null;
 const ab=abOf(parseId(id).w,parseId(id).day),anyAb=slot==='sC1',out={n:0,need:2,wait:0,why:'',last:null};
 for(let i=IDS.indexOf(id);i>=0;i--){
  const p=parseId(IDS[i]),L=logs[IDS[i]];
  if((!anyAb&&abOf(p.w,p.day)!==ab)||!isDone(L))continue;
  const e=itemsOf(planOf(IDS[i])).find(x=>x.slot===slot);
  if(!e)continue;
  if(e.k!==now.k||e.stage!==1)break;
  const j=judge(L,e);
  if(!out.last&&j.v!=='skip')out.last={id:IDS[i],...j};
  if(j.v==='skip')continue;
  if(j.v==='no'){if(!out.n&&!out.wait)out.why=j.why;break}
  if(j.v==='wait')out.wait++;else out.n++;
  if(out.n+out.wait>=2)break;
 }
 out.ready=out.n>=out.need;
 return out;
}
// Ile ćwiczeń zmieniło szczebel w tym tygodniu planu (zasada: najwyżej 1–2)
function changesInWeek(logs,w){
 let n=0;
 for(const ab of ['A','B'])for(const slot of ['pow',...BASE_STR]){
  const ids=IDS.filter(x=>{const p=parseId(x);return p.w===w&&abOf(p.w,p.day)===ab});if(!ids.length)continue;
  const i=IDS.indexOf(ids[0]),prev=IDS.slice(0,i).reverse().find(x=>{const p=parseId(x);return abOf(p.w,p.day)===ab});
  if(stageOf(logs,ids[ids.length-1],slot)!==(prev?stageOf(logs,prev,slot):1))n++;
 }
 const cIds=IDS.filter(x=>parseId(x).w===w),ci=IDS.indexOf(cIds[0]),cPrev=ci>0?IDS[ci-1]:null;
 if(cIds.length&&stageOf(logs,cIds[cIds.length-1],'sC1')!==(cPrev?stageOf(logs,cPrev,'sC1'):1))n++;
 return n;
}

// ---------------------------------------------------------------- odpowiedź na sesję (kolor + wpis po 24 h)
const painOf=L=>{if(!isDone(L))return null;const v=[L.bol,L.bolJutro].filter(x=>typeof x==='number');return v.length?Math.max(...v):null};
const taskWorse=L=>/gorz|pogorsz/i.test(L.zad||'')&&!/\b(nie|bez)\s+(gorz|pogorsz)/i.test(L.zad||'');
const strongDoms=L=>/^\s*(mocn|siln|duż)/i.test(L.doms||'');
const achillesStiff=L=>/(wyraź|ból|mocn|siln)/i.test(L.lyd||'');
const missing24=(L,hasCirc)=>{
 const m=[];if(!isDone(L))return m;
 if(typeof L.bolJutro!=='number')m.push('bolJutro');
 if(!String(L.zad||'').trim())m.push('zad');
 if(!String(L.doms||'').trim())m.push('doms');
 return m;
};
// Pola pop-upu po treningu, bez których dziennik jest niepełny
// Zakończenie treningu (telefon, komputer albo TV): sesja odbyta, zapamiętane szczeble, data i czas trwania
function finishSession(logs,id,P,opt){
 const ch={},L=logs[id]||{},o=opt||{};
 for(const e of itemsOf(P))if(!(L.st&&L.st[e.slot]))ch['st.'+e.slot]=e.stage;
 if(!L.data&&o.date)ch.data=o.date;
 if(typeof L.czas!=='number'&&L.t0&&L.t1){const m=Math.round((L.t1-L.t0)/60000);if(m>=5&&m<=240)ch.czas=m}
 return touch(logs,id,ch,{save:o.when||'—'});
}
// Czego brakuje w ankiecie: wyniki odhaczonych serii (i RPE ostatniej) oraz trzy oceny po treningu
function surveyMissing(L,P){
 const ex=itemsOf(P).filter(e=>{
  const a=((L||{}).sets||{})[e.id]||[],o=((L||{}).ex||{})[e.id]||{},R=repsOf(o);
  if(!a.some(Boolean))return false;
  return a.some((v,i)=>v&&(R.L[i]===undefined||(e.u&&R.P[i]===undefined)))||(e.tag!=='MOC'&&!o.rpe);
 }).map(e=>e.id);
 const f=['srpe','sam','bol'].filter(k=>typeof (L||{})[k]!=='number');
 return{ex,f,n:ex.length+f.length};
}
const missingLog=L=>isDone(L)?['srpe','bol','sam'].filter(f=>typeof L[f]!=='number'):[];
// red: ból >5 · yel: ból 4–5 ALBO gorsze zadanie porównywalne ALBO silny DOMS ALBO wyraźna sztywność/ból Achillesa · pend: brak bólu nazajutrz · grn: reszta
function statusOf(L){
 if(!isDone(L))return null;
 const p=painOf(L);
 if(p!==null&&p>5)return 'red';
 if((p!==null&&p>=4)||taskWorse(L)||strongDoms(L)||achillesStiff(L))return 'yel';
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
// poll(): pytanie co POLL_MS, gdy ekran jest w użyciu. Gdy nic się nie zmieniło, GitHub odpowiada krótkim „304”, które nie zużywa limitu (5000/h).
// Po błędach zwalniamy, a gdy GitHub poprosi o przerwę, czekamy tyle, ile każe.
const POLL_MS=5000;
function createSync({getState,apply,status}){
 let running=null,again=false,timer=null,hold=0,next=0,fails=0;
 const limited=res=>{
  if(res.status!==429&&!(res.status===403&&(res.headers.get('retry-after')||res.headers.get('x-ratelimit-remaining')==='0')))return false;
  const ra=Number(res.headers.get('retry-after'))*1000,rs=res.headers.get('x-ratelimit-remaining')==='0'?Number(res.headers.get('x-ratelimit-reset'))*1000-Date.now():0;
  hold=Date.now()+Math.min(3600000,Math.max(60000,ra||0,rs||0));return true;
 };
 const held=()=>({ok:false,code:'off',msg:'GitHub prosi o przerwę, wrócę za '+Math.max(1,Math.ceil((hold-Date.now())/60000))+' min'});
 const creds=()=>{const g=readJSON(KEYS.gh,null)||{};return g.token&&g.id?g:null};
 const once=async()=>{
  const g=creds();if(!g)return{ok:false,code:'none'};
  if(Date.now()<hold)return held();
  try{
   const res=await ghFetch('/'+encodeURIComponent(g.id),g.token);
   if(res.status===401)return{ok:false,code:'auth'};
   if(limited(res))return held();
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
    if(limited(r2))return held();
    if(!r2.ok)throw new Error('HTTP '+r2.status);
   }
   return{ok:true,code:'ok'};
  }catch(e){return{ok:false,code:'off',msg:e.name==='AbortError'?'brak odpowiedzi serwera':e.message}}
 };
 const run=()=>{
  clearTimeout(timer);timer=null;
  if(running){again=true;return running}
  running=(async()=>{let r;do{again=false;r=await once()}while(again&&r.ok);running=null;fails=r.ok?0:fails+1;next=r.ok?0:Date.now()+Math.min(15000,POLL_MS*fails);status(r);return r})();
  return running;
 };
 return{run,poll(){if(!running&&!timer&&Date.now()>=next)run()},connected:()=>!!creds(),queue(ms){if(!creds())return;clearTimeout(timer);timer=setTimeout(run,ms===undefined?2000:ms)}};
}

root.PlanCore={parseYMD,fmtYMD,wdPL,addDays,weekParams,circKeyFor,itemsOf,schedule,shiftFrom,unshift,PAIRS,pairOfSlot,pairClash,pairOn,advance,parseList,repsOf,hasEntry,fmtEntry,join,avg,setsDone,countsOf,workDone,loadAU,CRIT,judge,criterion,changesInWeek,missingLog,finishSession,surveyMissing,KEYS,GIST_FILE,DEF_CFG,IDS,TAGS,BASE_STR,STR_SLOTS,SLOTS,CALF_SLOT,LADDER,abOf,parseId,isDone,stageOf,planFor,carrySec,flatten,norm,mergeDoc,mergeLogs,mergeState,touch,clearDoc,blank,painOf,taskWorse,strongDoms,achillesStiff,missing24,statusOf,readJSON,writeJSON,loadCfg,loadLogs,saveLogs,stable,ghFetch,payload,POLL_MS,createSync};
})(typeof window!=='undefined'?window:globalThis);
