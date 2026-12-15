// export.js — eksport danych i planu (bez bibliotek i bez internetu).
// Arkusz .xlsx to zwykły ZIP z plikami XML, więc składamy go sami.
// Plan .json („silownia-plan”, wersja 1) opisuje cały trening bez dziennika: to format, który w przyszłości będzie można wczytać.
(function(root){
'use strict';
const FORMAT='silownia-plan',VERSION=1;
const pad=n=>String(n).padStart(2,'0');
const strip=s=>String(s??'').replace(/<a [^>]*>.*?<\/a>/g,'').replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/\s*·\s*$/,'').trim();
const WD=['pn','wt','śr','czw','pt','sob','nd'];
const num=x=>{const m=String(x??'').replace(',','.').match(/\d+(\.\d+)?/);return m?Number(m[0]):null};

// ---------------------------------------------------------------- ZIP (bez kompresji) + XLSX
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
function zip(files,when){
 const enc=new TextEncoder(),d=when||new Date(),tm=d.getHours()<<11|d.getMinutes()<<5|d.getSeconds()>>1,dt=(d.getFullYear()-1980)<<9|(d.getMonth()+1)<<5|d.getDate();
 const parts=[],dir=[];let off=0;
 const rec=(sig,fields)=>{const n=fields.reduce((a,[,s])=>a+s,4),b=new DataView(new ArrayBuffer(n));b.setUint32(0,sig,true);let p=4;for(const [v,s] of fields){s===2?b.setUint16(p,v,true):b.setUint32(p,v,true);p+=s}return new Uint8Array(b.buffer)};
 for(const [name,txt] of files){
  const nm=enc.encode(name),data=enc.encode(txt),crc=crc32(data),common=[[20,2],[0x0800,2],[0,2],[tm,2],[dt,2],[crc,4],[data.length,4],[data.length,4],[nm.length,2],[0,2]];
  const h=rec(0x04034b50,common);
  parts.push(h,nm,data);
  dir.push(rec(0x02014b50,[[20,2],...common,[0,2],[0,2],[0,2],[0,4],[off,4]]),nm);
  off+=h.length+nm.length+data.length;
 }
 const size=dir.reduce((a,b)=>a+b.length,0);
 parts.push(...dir,rec(0x06054b50,[[0,2],[0,2],[files.length,2],[files.length,2],[size,4],[off,4],[0,2]]));
 const out=new Uint8Array(parts.reduce((a,b)=>a+b.length,0));let p=0;for(const b of parts){out.set(b,p);p+=b.length}
 return out;
}
const xesc=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const colN=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s};
const dser=ymd=>{const [y,m,d]=ymd.split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/864e5)+25569};
const isYMD=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
// sheets: [{name, head:[…], rows:[[…]], wrap:[indeksy kolumn z dłuższym tekstem]}]
function xlsx(sheets,when){
 const cell=(v,r,c,head,wrap)=>{
  const ref=colN(c)+r;
  if(v===null||v===undefined||v==='')return '';
  if(head)return '<c r="'+ref+'" s="1" t="inlineStr"><is><t xml:space="preserve">'+xesc(v)+'</t></is></c>';
  if(typeof v==='number'&&Number.isFinite(v))return '<c r="'+ref+'" s="4"><v>'+v+'</v></c>';
  if(isYMD(v))return '<c r="'+ref+'" s="2"><v>'+dser(v)+'</v></c>';
  return '<c r="'+ref+'" s="'+(wrap?3:5)+'" t="inlineStr"><is><t xml:space="preserve">'+xesc(v)+'</t></is></c>';
 };
 const sheet=S=>{
  const wr=new Set(S.wrap||[]),n=S.head.length,last=colN(n-1)+(S.rows.length+1);
  // nagłówki zawijamy, więc o szerokości decyduje najdłuższe słowo i treść kolumny
  const w=S.head.map((h,c)=>{const L=Math.max(...String(h).split(' ').map(x=>x.length+4),...S.rows.map(r=>r[c]===null||r[c]===undefined?0:isYMD(r[c])?12:String(r[c]).length+2));return Math.min(wr.has(c)?70:42,Math.max(8,L))});
  const lines=Math.max(...S.head.map((h,c)=>{let n=1,x=0;for(const t of String(h).split(' ')){if(x&&x+t.length+1>w[c]-3){n++;x=t.length}else x+=t.length+(x?1:0)}return n}));
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:'+last+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>'+w.map((x,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+x+'" customWidth="1"/>').join('')+'</cols><sheetData>'+
   [S.head,...S.rows].map((row,i)=>'<row r="'+(i+1)+'"'+(i===0?' ht="'+(15*lines+6)+'" customHeight="1"':'')+'>'+row.map((v,c)=>cell(v,i+1,c,i===0,wr.has(c))).join('')+'</row>').join('')+'</sheetData>'+(S.rows.length&&S.filter!==false?'<autoFilter ref="A1:'+last+'"/>':'')+'</worksheet>';
 };
 const X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',P='http://schemas.openxmlformats.org/package/2006/';
 return zip([
  ['[Content_Types].xml',X+'<Types xmlns="'+P+'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'],
  ['_rels/.rels',X+'<Relationships xmlns="'+P+'relationships"><Relationship Id="rId1" Type="'+R+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
  ['xl/workbook.xml',X+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="'+R+'"><sheets>'+sheets.map((s,i)=>'<sheet name="'+xesc(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'],
  ['xl/_rels/workbook.xml.rels',X+'<Relationships xmlns="'+P+'relationships">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+R+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+R+'/styles" Target="styles.xml"/></Relationships>'],
  ['xl/styles.xml',X+'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF7"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
  ...sheets.map((s,i)=>['xl/worksheets/sheet'+(i+1)+'.xml',sheet(s)])
 ],when);
}

// ---------------------------------------------------------------- tabele
// X: {C, logs, cfg, mdt, IDS, planOf(id), dateOf(id)→YYYY-MM-DD, PREP(ab), INFO, LOAD_PRESETS, circuit(key), TN, TD, verdict(L), today}
const CIRC={w12:'Tyg. 1–2 / Retest T8 (15 min)',w34:'Tyg. 3 · Przejściowy (15 min)',w_dl:'Deload Tyg. 4 i 8 (12 min)',w58_5:'Vigorous · 5 rund (15 min)',w58_6:'Vigorous · 6 rund (18 min)'};
const CIRC_MIN={w12:'15 min',w34:'15 min',w_dl:'12 min',w58_5:'15 min',w58_6:'18 min'};
const LEAD={tv:'telewizor',tel:'telefon'};
const wd=ymd=>WD[(new Date(ymd+'T12:00:00').getDay()+6)%7];
const doneIds=X=>X.IDS.filter(id=>X.C.isDone(X.logs[id]));
const SES_HEAD=['Sesja','Tydzień','Trening','Data planowana','Data wykonania','Dzień','Serie zrobione','Serie w planie','Sen 0–100','Energia 1–5','Ciężkość 0–10','Czas min','Obciążenie','Samopoczucie 1–5','Ból L–S w trakcie 0–10','Ból L–S następnego dnia 0–10','Zadanie porównywalne','DOMS','Łydki / Achilles','Ocena','Obwód','Tętno w obwodzie','Mowa w obwodzie','Prowadził','Uwagi'];
function sessionRows(X){
 return doneIds(X).map(id=>{
  const L=X.logs[id],P=X.planOf(id),it=X.C.itemsOf(P),pl=X.dateOf(id),dt=L.data||pl,v=k=>L[k]??'';
  return[id,P.w,P.ab,pl,dt,wd(dt),it.reduce((a,e)=>a+Math.min(e.tot,X.C.setsDone(L,e.id)),0),it.reduce((a,e)=>a+e.tot,0),v('snw'),v('ener'),v('srpe'),v('czas'),X.C.loadAU(L)??'',v('sam'),v('bol'),v('bolJutro'),v('zad'),v('doms'),v('lyd'),X.verdict(L),P.hasCirc?((L.done||{}).circ?CIRC[P.circ]||P.circ:'pominięty'):'bez obwodu (+ C1 łydki)',v('hr'),v('mowa'),LEAD[L.lead]||'',v('uwagi')];
 });
}
const SET_HEAD=['Sesja','Data','Tydzień','Trening','Pozycja','Ćwiczenie','Etap','Seria','Zrobiona','Wynik lewa lub obie','Wynik prawa','Jednostka','Ciężar lub wariant','Ciężar kg','RPE ostatniej serii','Zakres od','Zakres do'];
function setRows(X){
 const out=[];
 for(const id of doneIds(X)){
  const L=X.logs[id],P=X.planOf(id);
  for(const e of X.C.itemsOf(P)){
   const o=(L.ex||{})[e.id]||{},R=X.C.repsOf(o),a=(L.sets||{})[e.id]||[],n=Math.max(e.tot,R.L.length,a.length);
   const kg=/kg/i.test(o.kg||'')&&!/–/.test(o.kg)?num(o.kg):null; // gumy mają zakres oporu, a nie ciężar
   for(let i=0;i<n;i++){
    const has=R.L[i]!==undefined||R.P[i]!==undefined;
    out.push([id,L.data||X.dateOf(id),P.w,P.ab,e.tag,strip(e.n),e.stage,i+1,a[i]||has?1:0,R.L[i]??'',e.u?R.P[i]??'':'',e.sec?'s':'powt.',o.kg||'',kg??'',i===n-1?num(o.rpe)??'':'',e.sec||e.lo||'',e.sec||e.hi||'']);
   }
  }
 }
 return out;
}
const PLAN_HEAD=['Sesja','Tydzień','Trening','Data','Dzień','Lżejszy tydzień','Pozycja','Ćwiczenie','Etap','Serie','Zakres','RPE','Przerwa s','Superseria'];
function planRows(X){
 const out=[];
 for(const id of X.IDS){
  const P=X.planOf(id),d=X.dateOf(id);
  for(const e of X.C.itemsOf(P)){
   const pr=X.C.pairOfSlot(e.slot);
   out.push([id,P.w,P.ab,d,wd(d),P.deload?'tak':'',e.tag,strip(e.n),e.stage,e.tot,e.sec?e.sec+' s na stronę':e.r||String(e.rep),e.tag==='MOC'?'':P.rpe,e.rest,pr&&X.C.pairOn(X.cfg,P,pr)?'para '+pr:'']);
  }
  if(P.hasCirc)out.push([id,P.w,P.ab,d,wd(d),P.deload?'tak':'','OBW','Obwód: '+(CIRC[P.circ]||P.circ),'','',CIRC_MIN[P.circ]||'15 min','','','']);
 }
 return out;
}
// Ćwiczenia w kolejności treningowej: co, po co, ile i kiedy przejść dalej
const SLOTS=['pow','sA1','sA2','sB1','sB2','sC1'],BASE_SLOTS=['pow','sA1','sA2','sB1','sB2'],pat=X=>k=>strip((X.INFO[k]||{}).pattern).replace(/\s*\([ABC]\d\)$/,'');
const firstOf=(X,ab)=>X.IDS.find(id=>X.C.abOf(X.C.parseId(id).w,X.C.parseId(id).day)===ab);
const restOf=(s,e)=>e.rest||(s==='pow'?90:s==='sA1'||s==='sA2'?120:90);
const dose=(s,e)=>s==='pow'?e.s+' × '+(e.r||e.rep):e.r;
const tagOf=(X,s)=>s==='pow'?'MOC':X.C.TAGS[SLOTS.indexOf(s)-1];
const setsIn=(X,e,s)=>[1,2,3,4,5,6,7,8].map(w=>{const W=X.C.weekParams(X.cfg,w);return s==='pow'?(W.deload?(e.ds||2):e.s):(e.fx?e.fx:Math.min(W.s,e.a?3:9))});
const mateOf=(X,ab,s)=>{const p=X.C.pairOfSlot(s);if(!p||!X.C.pairOn(X.cfg,X.planOf(firstOf(X,ab)),p))return '';return tagOf(X,X.C.PAIRS[p].find(x=>x!==s))};
const EX_HEAD=['Trening','Kolejność','Pozycja','Etap','Ćwiczenie','Wzorzec ruchowy','Powtórzenia lub czas',...[1,2,3,4,5,6,7,8].map(w=>'Serie T'+w),'Przerwa s','W parze z','Co dalej','Sprzęt','Wskazówka','Obecny etap'];
function exerciseRows(X){
 const out=[],last=X.IDS[X.IDS.length-1];
 for(const ab of ['A','B'])BASE_SLOTS.forEach((s,i)=>X.C.LADDER[ab][s].forEach((e,g)=>{
  const I=X.INFO[e.k]||{},same=X.C.LADDER[ab][s][0].k===X.C.LADDER[ab][s][1].k,now=X.C.stageOf(X.logs,X.IDS.filter(id=>X.planOf(id).ab===ab).pop()||last,s);
  out.push([ab,i+1,tagOf(X,s),g+1,strip(e.n),pat(X)(e.k),dose(s,e),...setsIn(X,e,s),restOf(s,e),mateOf(X,ab,s),same&&g===1?'':strip(I.cr),strip(I.eq),strip(I.ext),now===g+1?'tak':'']);
 }));
 X.C.CALF_SLOT.forEach((e,g)=>{
  const I=X.INFO[e.k]||{},now=X.C.stageOf(X.logs,last,'sC1');
  out.push(['Bez obw.',6,'C1',g+1,strip(e.n),pat(X)(e.k),dose('sC1',e),...setsIn(X,e,'sC1'),restOf('sC1',e),'',strip(I.cr),strip(I.eq),strip(I.ext),now===g+1?'tak':'']);
 });
 return out;
}
// Wyniki jednego ćwiczenia pod rząd, od najstarszego: widać, czy progresja faktycznie idzie
const PR_HEAD=['Trening','Pozycja','Ćwiczenie','Etap','Sesja','Data','Ciężar lub wariant','Wynik lewa lub obie','Wynik prawa','Suma powtórzeń lub sekund','RPE ostatniej serii','Ból L–S (wyższy z dwóch dni)','Warunek przejścia'];
function progressRows(X){
 const out=[],ids=doneIds(X);
 for(const ab of ['A','B'])for(const s of BASE_SLOTS)for(const id of ids){
  const P=X.planOf(id);if(P.ab!==ab)continue;
  const L=X.logs[id],e=X.C.itemsOf(P).find(x=>x.slot===s);if(!e)continue;
  const o=(L.ex||{})[e.id]||{},R=X.C.repsOf(o);if(!X.C.hasEntry(o))continue;
  const sum=[...R.L,...(e.u?R.P:[])].filter(Number.isFinite).reduce((a,b)=>a+b,0),j=e.stage===1?X.C.judge(L,e):{v:'skip'},p=X.C.painOf(L);
  out.push([ab,e.tag,strip(e.n),e.stage,id,L.data||X.dateOf(id),o.kg||'',X.C.join(R.L),e.u?X.C.join(R.P):'',sum||'',num(o.rpe)??'',p??'',j.v==='ok'?'spełniony':j.v==='no'?'nie: '+j.why:j.v==='wait'?'czeka na wpis następnego dnia':'']);
 }
 for(const id of ids){
  const P=X.planOf(id),L=X.logs[id],e=X.C.itemsOf(P).find(x=>x.slot==='sC1');if(!e)continue;
  const o=(L.ex||{})[e.id]||{},R=X.C.repsOf(o);if(!X.C.hasEntry(o))continue;
  const sum=[...R.L,...R.P].filter(Number.isFinite).reduce((a,b)=>a+b,0),j=e.stage===1?X.C.judge(L,e):{v:'skip'},p=X.C.painOf(L);
  out.push([P.ab,e.tag,strip(e.n),e.stage,id,L.data||X.dateOf(id),o.kg||'',X.C.join(R.L),X.C.join(R.P),sum||'',num(o.rpe)??'',p??'',j.v==='ok'?'spełniony':j.v==='no'?'nie: '+j.why:j.v==='wait'?'czeka na wpis następnego dnia':'']);
 }
 return out;
}
function exerciseText(X){
 const o=['# Plan 8 tygodni: ćwiczenia i progresja','','3 treningi w tygodniu, na zmianę A i B (tygodnie nieparzyste A–B–A, parzyste B–A–B).','',
  '## Zasady progresji','','Serie i RPE w kolejnych tygodniach (ćwiczenia siłowe):'];
 for(let w=1;w<=8;w++){const W=X.C.weekParams(X.cfg,w);o.push('- T'+w+': '+W.s+' serie, RPE '+W.rpe+(W.deload?' (lżejszy tydzień: deload siły, mocy i obwodu)':''))}
 o.push('','Każde ćwiczenie ma 2 etapy i przechodzi dalej osobno, dopiero po spełnieniu warunku w 2 kolejnych sesjach. Pozycja B2 ma najwyżej 3 serie. Ćwiczenia mocy spadają do 2 serii w tygodniu lżejszym. W dzień bez obwodu dochodzą 2 serie C1 (wspięcia jednonóż na łydki).');
 const ids=doneIds(X);
 for(const ab of ['A','B']){
  o.push('','## '+X.TN[ab]+': '+X.TD[ab],'','Rozgrzewka: '+X.PREP(ab).map(strip).join('; ')+'.');
  BASE_SLOTS.forEach((s,i)=>{
   const [a,b]=X.C.LADDER[ab][s],same=a.k===b.k,I=X.INFO[a.k]||{},J=X.INFO[b.k]||{},m=mateOf(X,ab,s),now=X.C.stageOf(X.logs,X.IDS.filter(id=>X.planOf(id).ab===ab).pop(),s);
   o.push('','### '+(i+1)+'. '+tagOf(X,s)+' · '+pat(X)(a.k));
   o.push('- Etap 1'+(now===1?' (teraz)':'')+': '+strip(a.n)+', '+dose(s,a)+', przerwa '+restOf(s,a)+' s'+(m?', w parze z '+m:''));
   if(I.cr)o.push('- Warunek: '+strip(I.cr));
   o.push('- Etap 2'+(now===2?' (teraz)':'')+': '+strip(b.n)+', '+dose(s,b)+', przerwa '+restOf(s,b)+' s');
   if(!same&&J.cr)o.push('- Dalej: '+strip(J.cr));
   const h=[];for(const id of ids){const P=X.planOf(id);if(P.ab!==ab)continue;const e=X.C.itemsOf(P).find(x=>x.slot===s),t=e?X.C.fmtEntry((X.logs[id].ex||{})[e.id],!!e.u):'';if(t)h.push('  - T'+P.w+' ('+dpl(X.logs[id].data||X.dateOf(id)).slice(0,5)+')'+(e.stage===2?' etap 2':'')+': '+t)}
   if(h.length)o.push('- Moje wyniki:',...h);
  });
  o.push('','### 6. Obwody kondycyjne (2 z 3 dni w tygodniu) + C1 Wspięcia jednonóż (w dzień bez obwodu)');
  if(ab==='B'){o.push('- Takie same jak w treningu A.');continue}
  for(const k of ['w12','w34','w_dl','w58_5','w58_6'])o.push('- '+CIRC[k]+': '+X.circuit(k).phases.filter(x=>x.kind!=='prep'&&x.r===1).map(x=>x.name+' '+x.sec+' s').join(', '));
 }
 return o.join('\n');
}
const GLOSS=[
 ['Sesja','Numer tygodnia i treningu w planie, np. w3-1 = tydzień 3, pierwszy trening.'],
 ['Sen 0–100','Wynik snu z opaski (Google Health) z nocy przed treningiem. Algorytm producenta, który może się zmieniać z aktualizacjami.'],
 ['Energia 1–5','Ocena własna przed treningiem: 1 pusto, 5 pełnia.'],
 ['Ciężkość 0–10','Ocena całego treningu (session-RPE, skala CR-10): 0 odpoczynek, 3 umiarkowany, 5 ciężki, 10 maksymalny.'],
 ['Obciążenie','Ciężkość × czas w minutach (jednostki umowne).'],
 ['Samopoczucie 1–5','Ocena własna po treningu: 1 bardzo źle, 5 świetnie.'],
 ['Ból L–S 0–10','Skala numeryczna (NPRS) dla odcinka lędźwiowo-krzyżowego: w trakcie treningu i następnego dnia rano.'],
 ['DOMS','Opóźniona bolesność mięśni następnego dnia, ocena własna: brak, lekka, wyraźna, silna. Mówi o nowości bodźca, a nie o skuteczności treningu.'],
 ['Łydki / Achilles','Opcjonalna poranna kontrola sztywności ścięgna Achillesa po skakance (nie blokuje ankiety 24 h; wyraźna sztywność lub ból zapala żółty status).'],
 ['Ocena','Reguła aplikacji na podstawie bólu, zadania porównywalnego, silnego DOMS i sztywności Achillesa: OK, uwaga albo stop.'],
 ['Tętno w obwodzie','Średnie tętno z opaski (uderzenia na minutę). Porównuj tylko treningi z tym samym wariantem obwodu.'],
 ['Mowa w obwodzie','Test mowy: pełne zdania, krótkie zdania albo pojedyncze słowa.'],
 ['RPE ostatniej serii','Wysiłek w ostatniej serii ćwiczenia, 5–10 (10 = brak zapasu powtórzeń). Wpisane tylko w wierszu ostatniej serii.'],
 ['Ciężar kg','Liczba odczytana z pola ciężaru. Przy landmine to tylko talerz na gryfie, a nie opór w dłoniach. Gumy nie mają wartości.'],
 ['Etap','Szczebel ćwiczenia: 1 = podstawowy, 2 = trudniejszy.'],
 ['Warunek przejścia','Czy sesja spełniła próg przejścia na etap 2. Potrzebne są dwie takie sesje z rzędu. Techniki aplikacja nie ocenia.']
];
function sheets(X){
 const n=doneIds(X).length;
 return[
  {name:'Treningi',head:SES_HEAD,rows:sessionRows(X),wrap:[SES_HEAD.length-1]},
  {name:'Serie',head:SET_HEAD,rows:setRows(X)},
  {name:'Ćwiczenia',head:EX_HEAD,rows:exerciseRows(X),wrap:['Co dalej','Sprzęt','Wskazówka'].map(x=>EX_HEAD.indexOf(x))},
  ...(n?[{name:'Progresja',head:PR_HEAD,rows:progressRows(X)}]:[]),
  {name:'Plan',head:PLAN_HEAD,rows:planRows(X)},
  {name:'Opis',head:['Pole','Znaczenie'],wrap:[1],filter:false,rows:[['Data eksportu',X.today],['Zapisane treningi',n+' z '+X.IDS.length],...(X.mdt?[['Notatka z tygodnia 0',X.mdt]]:[]),...GLOSS]}
 ];
}
const csvCell=v=>{const s=String(v??'').replace(/\r?\n/g,' ');return /[",;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
const csv=(head,rows)=>[head,...rows].map(r=>r.map(csvCell).join(',')).join('\n');

// ---------------------------------------------------------------- tekst
const dpl=ymd=>{const [y,m,d]=ymd.split('-');return d+'.'+m+'.'+y};
function sessionText(X,id){
 const L=X.logs[id]||{},P=X.planOf(id),ok=X.C.isDone(X.logs[id]),dt=L.data||X.dateOf(id),o=[];
 o.push('T'+P.w+' · '+X.TN[P.ab]+' · '+dpl(dt)+' ('+wd(dt)+')'+(ok?'':' · plan'));
 const has=v=>v!==undefined&&v!==null&&v!=='',q=(k,t)=>has(L[k])?[t.replace('#',L[k])]:[];
 const top=[...q('czas','# min'),...q('srpe','ciężkość #/10'),...(X.C.loadAU(L)!==null?['obciążenie '+X.C.loadAU(L)]:[]),...q('sam','samopoczucie #/5'),...q('snw','sen #/100'),...q('ener','energia #/5')];
 if(top.length)o.push(top.join(' · '));
 for(const e of X.C.itemsOf(P)){
  const r=X.C.fmtEntry((L.ex||{})[e.id],!!e.u),dn=X.C.setsDone(L,e.id);
  o.push('- '+e.tag+' '+strip(e.n)+': '+(ok?(r||'bez wyniku')+(dn&&dn<e.tot?' (serie '+dn+' z '+e.tot+')':''):e.tot+' × '+(e.sec?e.sec+' s na stronę':e.r||e.rep)+(e.tag==='MOC'?'':' · RPE '+P.rpe)+' · przerwa '+e.rest+' s'));
 }
 if(P.hasCirc)o.push('- Obwód '+(CIRC[P.circ]||P.circ)+(ok?': '+((L.done||{}).circ?[...q('hr','śr. tętno #'),...q('mowa','#')].join(', ')||'zrobiony':'pominięty'):': '+(CIRC_MIN[P.circ]||'15 min')));
 if(ok){
  const b=[...q('bol','w trakcie #/10'),...q('bolJutro','następnego dnia #/10'),...q('zad','zadanie porównywalne: #'),...q('doms','DOMS: #'),...q('lyd','łydki/Achilles: #')];
  if(b.length)o.push('Ból L–S i reakcja: '+b.join(' · '));
 }
 if(has(L.uwagi))o.push('Uwagi: '+String(L.uwagi).replace(/\s*\n\s*/g,' '));
 return o.join('\n');
}
function allText(X){
 const ids=doneIds(X);
 return['# Dziennik treningowy: plan 8 tygodni, 3 × w tygodniu','Stan na '+dpl(X.today)+'. Zapisane treningi: '+ids.length+' z '+X.IDS.length+'.','',
  'Skale: ciężkość = session-RPE 0–10 całego treningu; obciążenie = ciężkość × minuty; RPE przy ćwiczeniu = ostatnia seria; sen = wynik 0–100 z opaski; energia i samopoczucie 1–5; ból L–S 0–10 (NPRS). Tętno = średnia z obwodu tlenowego. Obwody różnią się między tyg. 1–2, 3–4 i 5–8.',
  ...(X.mdt?['','## Tydzień 0 (badanie wyjściowe)',X.mdt]:[]),'','## Treningi','',ids.map(id=>sessionText(X,id)).join('\n\n')].join('\n');
}

// ---------------------------------------------------------------- plan do przeniesienia
function plan(X){
 const C=X.C,T={},weeks=[],keys=new Set();
 for(let w=1;w<=8;w++){
  const W=C.weekParams(X.cfg,w);
  weeks.push({week:w,block:W.b,sets:W.s,rpe:W.rpe,light:W.deload,order:[1,2,3].map(d=>C.abOf(w,d)),
   circuit:W.deload?(W.b===2&&w===8?'w12 / w_dl':'w_dl'):(W.b===1?(w<=2?'w12':'w34'):(W.k===0?'w58_5':'w58_6'))});
 }
 for(const ab of ['A','B']){
  const slot=s=>({slot:s,tag:s==='pow'?'MOC':C.TAGS[['sA1','sA2','sB1','sB2','sC1'].indexOf(s)],
   ...(s==='sC1'?{onlyWithoutCircuit:true}:{}),
   stages:C.LADDER[ab][s].map((e,i)=>{
    keys.add(e.k);
    const m=(e.r||'').match(/(\d+)–(\d+)/),c=C.CRIT[e.k];
    return{stage:i+1,id:e.id,exercise:e.k,name:strip(e.n),shortName:e.sn,perSide:!!e.u,
     sets:s==='pow'?{fixed:e.s,deload:e.ds||2}:(e.fx?{fixed:e.fx}:{byWeek:true,max:e.a?3:null}),
     target:e.k==='sc'?{unit:'s',byWeek:[1,2,3,4,5,6,7,8].map(w=>C.carrySec(i+1,w)),label:e.r}:{unit:'reps',min:m?Number(m[1]):e.rep,max:m?Number(m[2]):e.rep,label:e.r||String(e.rep)},
     restSec:restOf(s,e),
     next:i===0&&c?{sessions:2,sets:c.s,[e.k==='sc'?'seconds':'reps']:c.r,maxRpe:c.rpe||null,load:c.lt||null}:null};
   })});
  T[ab]={name:X.TN[ab],focus:X.TD[ab],warmup:X.PREP(ab).map(strip),slots:['pow','sA1','sA2','sB1','sB2','sC1'].map(slot),supersets:[['sA1','sA2'],['sB1','sB2']].filter((_,i)=>C.pairOn(X.cfg,X.planOf(ab==='A'?'w1-1':'w1-2'),'AB'[i]))};
 }
 const circ={};
 for(const k of ['w12','w34','w_dl','w58_5','w58_6']){const c=X.circuit(k),ph=c.phases.filter(x=>x.kind!=='prep');circ[k]={name:c.title,rounds:Math.max(...ph.map(x=>x.r)),intervals:ph.filter(x=>x.r===1).map(x=>({name:x.name,sec:x.sec,kind:x.kind,hint:x.sub}))}}
 const ex={};
 for(const k of keys){const I=X.INFO[k];if(!I)continue;const L=X.LOAD_PRESETS[I.load||'bar'];ex[k]={title:strip(I.title),pattern:strip(I.pattern),equipment:strip(I.eq),load:L?{label:L.lbl,options:L.opts}:null,steps:(I.steps||[]).map(strip),cue:strip(I.ext),progression:strip(I.cr),mistakes:(I.w||[]).map(strip)}}
 return{format:FORMAT,version:VERSION,id:'plan-8-tyg-ab',name:'Plan 8 tygodni, trening A/B',exported:X.today,
  schedule:{start:X.cfg.start,weekdays:[...X.cfg.days].sort((a,b)=>a-b).map(d=>WD[d]),time:X.cfg.time,skipped:X.cfg.skip||[],moved:X.cfg.moved||{},circuitRule:'W 2 z 3 dni treningowych, najdalej od siebie w tygodniu (w dzień bez obwodu dochodzą 2 serie C1 wspięć na łydki).'},
  weeks,trainings:T,circuits:circ,exercises:ex};
}

root.PlanExport={FORMAT,VERSION,xlsx,zip,sheets,sessionRows,setRows,planRows,exerciseRows,progressRows,exerciseText,SES_HEAD,SET_HEAD,csv,sessionText,allText,plan,strip};
})(typeof window!=='undefined'?window:globalThis);
