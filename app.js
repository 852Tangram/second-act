/* Second Act — daily check-in. Static, no backend. Progress lives in localStorage. */
(function(){
'use strict';
const KEY='second-act-v1';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(reduce)document.documentElement.classList.add('reduce');

const pad=n=>String(n).padStart(2,'0');
const dkey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const fromKey=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const todayKey=()=>dkey(new Date());
const addDays=(k,n)=>{const d=fromKey(k);d.setDate(d.getDate()+n);return dkey(d)};
const diffDays=(a,b)=>Math.round((Date.UTC(...b.split('-').map((x,i)=>i==1?x-1:+x))-Date.UTC(...a.split('-').map((x,i)=>i==1?x-1:+x)))/864e5);
const fmtDate=(k,o)=>fromKey(k).toLocaleDateString('en-HK',o||{weekday:'short',month:'short',day:'numeric'});
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};

function blank(){return{v:1,name:'',quitKey:null,quitAt:null,cigs:10,price:95,pack:20,currency:'HKD',log:{},slipAt:{},triggers:{},cravings:0,awards:{},lastBackup:null,dismissed:{},noteBump:{},reminder:'09:00'}}
function migrate(j){
  if(!j)return j;
  const s=Object.assign(blank(),j);
  // Check the raw record. blank() already has currency HKD, which must not skip a CAD price.
  if(j.currency==='HKD')return s;
  const p=+s.price;
  // Old CAD pack prices were typically under 50. Convert; leave already-high figures alone.
  if(p>0&&p<50)s.price=Math.round(p*5.6*2)/2;
  s.currency='HKD';
  return s;
}
function load(){try{const j=JSON.parse(localStorage.getItem(KEY));if(j&&j.v===1)return migrate(j)}catch(e){}return null}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast('Could not save on this browser')}}
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
let S=load();
if(S)save();

function stats(){
  const keys=Object.keys(S.log).sort();
  let free=0,streak=0,longest=0,lastSlip=null;
  keys.forEach(k=>{if(S.log[k]==='free'){free++;streak++;longest=Math.max(longest,streak)}else if(S.log[k]==='slip'){streak=0;lastSlip=k}});
  const cigs=free*S.cigs, money=cigs*(S.price/S.pack);
  const day=Math.max(1,diffDays(S.quitKey,todayKey())+1);
  let since=new Date(S.quitAt).getTime();
  if(lastSlip){const t=S.slipAt[lastSlip]?new Date(S.slipAt[lastSlip]).getTime():fromKey(lastSlip).getTime()+864e5-1;since=Math.max(since,Math.min(t,Date.now()))}
  const hours=Math.max(0,(Date.now()-since)/36e5);
  return{free,streak,longest,cigs,money,day,hours,lastSlip};
}
const $$=n=>'HK$'+(n<100?n.toFixed(2):Math.round(n).toLocaleString('en-HK'));

const I={
 check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><path d="M5 12.5l5 5L20 7"/></svg>',
 redo:'<span style="font-family:var(--type);font-size:9px;letter-spacing:.1em">CUT</span>',
 gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M18.4 5.6l-1.5 1.5M7.1 16.9l-1.5 1.5"/></svg>',
};

let uid=0;
function wrapText(s,max){
  const w=String(s).split(' '), lines=[]; let cur='';
  w.forEach(t=>{const n=cur?cur+' '+t:t;if(n.length>max){if(cur)lines.push(cur);cur=t;}else cur=n});
  if(cur)lines.push(cur);return lines.length?lines:[''];
}
function perm(n,seed){const a=[...Array(n).keys()];let s=seed|0;const r=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};for(let i=n-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function cardFor(k){
  const n=QUOTES.length,round=Math.floor((k-1)/n),p=perm(n,hash((S.quitAt||'x')+round));
  const [q,f]=QUOTES[p[(k-1)%n]];
  return{k,q,f};
}
function titleCardSVG(card,opt={}){
  const lock=!!opt.lock, pal=STOCKS[(card.k-1)%STOCKS.length], num=String(card.k).padStart(3,'0');
  const hole=pal.id==='WORKPRINT'?'#111110':'#070706';
  let holes='';
  for(let i=0;i<11;i++){const x=22+i*34;holes+=`<rect x="${x}" y="7" width="16" height="11" rx="1.5" fill="${hole}"/><rect x="${x}" y="482" width="16" height="11" rx="1.5" fill="${hole}"/>`}
  const edge=`SA  5219  ${num}  ${pal.id}`;
  const date=esc((opt.label||'').toUpperCase());
  let mid='';
  if(lock){
    mid=`<text x="200" y="268" text-anchor="middle" font-family="Bebas Neue, Arial Narrow, sans-serif" font-size="34" letter-spacing="7" fill="${pal.meta}">NOT SHOT</text>`;
  }else{
    const lines=wrapText(card.q,22);
    const start=250-(lines.length-1)*18;
    lines.forEach((ln,i)=>{mid+=`<text x="200" y="${start+i*36}" text-anchor="middle" font-family="Playfair Display, Georgia, serif" font-style="italic" font-size="26" fill="${pal.fg}">${esc(ln)}</text>`});
    mid+=`<text x="200" y="${start+lines.length*36+8}" text-anchor="middle" font-family="Courier Prime, Courier New, monospace" font-size="10" letter-spacing="1.8" fill="${pal.meta}">PARA.  ${esc(card.f.toUpperCase())}</text>`;
  }
  const chips=['#1a1a1a','#4a4a4a','#8a8a8a','#c8c8c8','#ececec','#c45c26'];
  let scale='';chips.forEach((c,i)=>{scale+=`<rect x="${152+i*16}" y="428" width="16" height="9" fill="${c}"/>`});
  return `<svg class="art" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="400" height="500" fill="#0a0a09"/>
    <rect x="12" y="22" width="376" height="456" fill="${pal.bg}"/>
    ${holes}
    <text x="22" y="42" font-family="Courier Prime, Courier New, monospace" font-size="9" letter-spacing="1.4" fill="${pal.meta}">${esc(edge)}</text>
    <text x="378" y="42" text-anchor="end" font-family="Courier Prime, Courier New, monospace" font-size="9" letter-spacing="1.2" fill="${pal.meta}">${date}</text>
    <text x="200" y="168" text-anchor="middle" font-family="Bebas Neue, Arial Narrow, sans-serif" font-size="88" fill="${pal.fg}" fill-opacity=".2">${num}</text>
    <line x1="96" y1="196" x2="304" y2="196" stroke="${pal.rule}" stroke-width="1"/>
    ${mid}
    ${scale}
    <text x="200" y="456" text-anchor="middle" font-family="Courier Prime, Courier New, monospace" font-size="9" letter-spacing="3.2" fill="${pal.meta}">${pal.id}</text>
  </svg>`;
}
function stillHTML(card,opt={}){
  return `<div class="still ${opt.mini?'mini':''} ${opt.lock?'lock':''}">${titleCardSVG(card,opt)}</div>`;
}
function lockedHTML(k){return stillHTML({k,q:'',f:''},{mini:true,lock:true,label:'TBA'})}

function posterSVG(a,on){
  const fg=on?'#ece8dc':'#6a6862', acc=on?'#c45c26':'#3a3936', meta=on?'#8a8680':'#4a4945';
  const big=String(a.n);
  const unit=a.t==='days'?(a.n===1?'DAY':'DAYS'):a.t==='money'?'SAVED':'HOLDS';
  const stamp=on?'CIRCLED':'HOLD';
  const fs=String(big).length>3?52:70;
  return `<svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(a.title)}">
    <rect width="200" height="300" fill="#111110"/>
    <rect x="8" y="8" width="184" height="284" fill="none" stroke="${acc}" stroke-width="1"/>
    <text x="100" y="36" text-anchor="middle" font-family="Courier Prime, Courier New, monospace" font-size="8" letter-spacing="2.4" fill="${meta}">SECOND ACT  ·  UNIT MARK</text>
    <text x="100" y="150" text-anchor="middle" font-family="Bebas Neue, Arial Narrow, sans-serif" font-size="${fs}" fill="${fg}">${esc(big)}</text>
    <text x="100" y="172" text-anchor="middle" font-family="Courier Prime, Courier New, monospace" font-size="9" letter-spacing="3" fill="${acc}">${unit}</text>
    <line x1="40" y1="190" x2="160" y2="190" stroke="${acc}" stroke-width="1"/>
    <text x="100" y="220" text-anchor="middle" font-family="Bebas Neue, Arial Narrow, sans-serif" font-size="${a.title.length>12?16:20}" letter-spacing="2" fill="${fg}">${esc(a.title.toUpperCase())}</text>
    <rect x="64" y="240" width="72" height="20" fill="none" stroke="${acc}" stroke-width="1"/>
    <text x="100" y="254" text-anchor="middle" font-family="Courier Prime, Courier New, monospace" font-size="8" letter-spacing="2" fill="${acc}">${stamp}</text>
    <text x="100" y="278" text-anchor="middle" font-family="Courier Prime, Courier New, monospace" font-size="8" letter-spacing="1.4" fill="${meta}">${esc(a.sub.toUpperCase())}</text>
  </svg>`;
}

let view='home', setup={step:0,name:'',mode:'today',date:todayKey(),cigs:10,price:95,pack:20};
function toast(msg){const t=document.createElement('div');t.className='toast';t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),2200)}
function buzz(ms){try{navigator.vibrate&&navigator.vibrate(ms||25)}catch(e){}}
function openOv(html){$('#ovin').innerHTML=html;$('#ov').classList.add('on');$('#ovin').scrollTop=0}
function closeOv(){$('#ov').classList.remove('on');$('#ovin').innerHTML=''}
function confetti(){/* removed: one moment is the clapper snap */}

const tabs=[['home','Today'],['cards','Dailies'],['sos'],['awards','Marks'],['progress','Totals']];
function renderTabs(){
  const el=$('#tabs');if(!S){el.hidden=true;return}el.hidden=false;
  el.innerHTML=tabs.map(t=>t[0]==='sos'
    ?`<button class="sos" data-act="sos" aria-label="Hold. Help with a craving right now">HOLD<small>3 MIN</small></button>`
    :`<button class="tab ${view===t[0]?'on':''}" data-act="go" data-v="${t[0]}" aria-label="${t[1]}" ${view===t[0]?'aria-current="page"':''}><span>${t[1].toUpperCase()}</span></button>`
  ).join('');
}

function render(){
  const app=$('#app');
  if(!S){app.innerHTML=setupHTML();renderTabs();return}
  app.innerHTML=({home:homeHTML,cards:cardsHTML,awards:awardsHTML,progress:progressHTML})[view]();
  renderTabs();
  const reel=app.querySelector('.reel');if(reel)reel.scrollLeft=reel.scrollWidth;
}
function topbar(){return `<div class="top"><div class="brand">Second Act</div><button class="iconbtn" data-act="settings" aria-label="Settings and backup">${I.gear}</button></div>`}

function setupHTML(){
  const st=setup.step,total=5,dots=`<div class="dots">${Array.from({length:total},(_,i)=>`<i class="${i<=st?'on':''}"></i>`).join('')}</div>`;
  const next=(label,act='snext')=>`<div class="stack" style="margin-top:20px"><button class="btn gold" data-act="${act}">${label}</button>${st>0?'<button class="btn quiet" data-act="sback">Back</button>':''}</div>`;
  if(st===0)return `<div class="setup"><div class="grow" style="text-align:left">
    <div class="kicker">Prod. no. 01</div>
    <h1 class="h1" style="font-size:48px;margin-top:12px">Second Act</h1>
    <p class="dim" style="max-width:16em">Daily check-in. Smoke-free or not. That's the whole job.</p></div>
    <div class="stack"><button class="btn gold" data-act="snext">Roll</button><button class="btn quiet" data-act="import">Restore from a backup</button></div></div>`;
  if(st===1)return `<div class="setup">${dots}<div class="grow"><div class="kicker">1 / 4</div><h1 class="h1">Name, for the slate</h1><input type="text" id="s-name" placeholder="Name, or skip" value="${esc(setup.name)}" autocomplete="given-name" maxlength="30"></div>${next('Next')}</div>`;
  if(st===2)return `<div class="setup">${dots}<div class="grow"><div class="kicker">2 / 4</div><h1 class="h1">First day without</h1>
    <div class="pills" style="margin:6px 0 18px;justify-content:flex-start"><button class="pill ${setup.mode==='today'?'on':''}" data-act="smode" data-m="today">Today</button><button class="pill ${setup.mode==='past'?'on':''}" data-act="smode" data-m="past">Already started</button></div>
    ${setup.mode==='past'?`<label class="label" for="s-date">The day you stopped</label><input type="date" id="s-date" value="${setup.date}" max="${todayKey()}"><p class="dim sm">Those days will be marked smoke-free. You can recut any day later.</p>`:`<p class="dim">Today is day 1.</p>`}</div>${next('Next')}</div>`;
  if(st===3)return `<div class="setup">${dots}<div class="grow"><div class="kicker">3 / 4</div><h1 class="h1">How many a day, before</h1>
    <div class="stepper"><button data-act="cig" data-d="-1" aria-label="One fewer">&minus;</button><div class="num" id="s-cigs" aria-live="polite">${setup.cigs}</div><button data-act="cig" data-d="1" aria-label="One more">+</button></div>
    <div class="pills">${[5,10,15,20,25].map(n=>`<button class="pill ${setup.cigs===n?'on':''}" data-act="cigset" data-n="${n}">${n}</button>`).join('')}</div></div>${next('Next')}</div>`;
  return `<div class="setup">${dots}<div class="grow"><div class="kicker">4 / 4</div><h1 class="h1">Pack price, HKD</h1>
    <div class="pricein"><span>HK$</span><input type="number" inputmode="decimal" id="s-price" value="${setup.price}" min="0" step="0.5" aria-label="Pack price in Hong Kong dollars"></div>
    <div class="pills" style="margin-top:14px">${[85,90,95,105,120].map(n=>`<button class="pill ${+setup.price===n?'on':''}" data-act="priceset" data-n="${n}">HK$${n}</button>`).join('')}</div>
    <label class="label">Cigarettes per pack</label><div class="pills">${[20,25].map(n=>`<button class="pill ${setup.pack===n?'on':''}" data-act="packset" data-n="${n}">${n}</button>`).join('')}</div></div>${next("That's the slate",'sfinish')}</div>`;
}

function frameHTML(k,cls,inner,small,act=true){return `<button class="frame ${cls}" ${act?`data-act="editday" data-k="${k}"`:'disabled'} aria-label="${esc(fmtDate(k))}">${inner}<small>${small}</small></button>`}
function reelHTML(count=14){
  const t=todayKey();let start=addDays(t,-(count-1));if(start<S.quitKey)start=S.quitKey;
  let h='';for(let k=start;k<=t;k=addDays(k,1)){const v=S.log[k];const d=fromKey(k).getDate();
    h+=frameHTML(k,(v||'')+(k===t?' today':''),v==='free'?I.check:v==='slip'?I.redo:(k===t?'?':'&middot;'),pad(d))}
  for(let i=1;i<=2;i++){const k=addDays(t,i);h+=`<div class="frame future"><small>${pad(fromKey(k).getDate())}</small></div>`}
  return `<div class="reel" role="list" aria-label="Recent days as a film strip">${h}</div>`;
}
function currentNote(){
  const k=todayKey(),bump=S.noteBump[k]||0,i=(hash(k+S.quitAt)+bump)%NOTES.length;
  return NOTES[i].replace('{n}',stats().day);
}
function isStandalone(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone}
function homeHTML(){
  const s=stats(),t=todayKey(),v=S.log[t];
  let main;
  if(!v)main=`<button class="cta" data-act="free">SMOKE-FREE TODAY</button><button class="btn quiet" data-act="slip" style="margin-top:4px">Log a slip</button>`;
  else if(v==='free'){const c=cardFor(s.free);main=`<div class="card" style="text-align:center"><div class="kicker">Day marked</div><div class="h2" style="margin:6px 0 14px">Smoke-free</div><button data-act="opencard" data-k="${c.k}" style="width:64%" aria-label="Open today's card">${stillHTML(c,{mini:true,label:fmtDate(t,{day:'numeric',month:'short'})})}</button><div><button class="link sm" data-act="change">Recut today</button></div></div>`}
  else main=`<div class="card"><div class="kicker">Slip logged</div><p style="margin:8px 0 6px">Your ${s.free} smoke-free day${s.free===1?'':'s'} still stand. Start again tomorrow.</p><button class="link sm" data-act="change">Recut today</button></div>`;
  const backupDue=!S.lastBackup?s.free>=3:diffDays(S.lastBackup.slice(0,10),t)>=7;
  return `${topbar()}
  <div class="clap ${S._clack?'clack':''}"><div class="stick"></div><div class="slate">
    <div class="w2"><label>Prod.</label><div class="v">SECOND ACT</div></div><div><label>Dir.</label><div class="v">${esc((S.name||'YOU').toUpperCase().slice(0,10))}</div></div>
    <div><label>Scene</label><div class="big">${s.day}</div></div><div><label>Streak</label><div class="mid">${s.streak}</div></div><div><label>Smoke-free</label><div class="mid">${s.free}</div></div>
    <div class="w3"><label>Date</label><div class="v">${esc(fmtDate(t,{weekday:'long',month:'long',day:'numeric'}))}</div></div></div></div>
  <div class="stack" style="margin:16px 0">${main}</div>
  ${reelHTML()}
  <div class="chips"><div class="chip"><div class="n">${$$(s.money)}</div><div class="l">Saved, HKD</div></div><div class="chip"><div class="n">${s.cigs.toLocaleString('en-HK')}</div><div class="l">Not smoked</div></div></div>
  <div class="note"><div class="kicker">Sides</div><p>${esc(currentNote())}</p><button class="link sm" data-act="newnote">Next note</button></div>
  ${(!isStandalone()&&!S.dismissed.install)?`<div class="banner" style="margin-top:18px"><div class="kicker">Home screen</div><p class="dim sm" style="margin:6px 0 0">Add this to your home screen so it opens like an app, and so your phone is less likely to clear the data. iPhone: Share, then Add to Home Screen. Android: menu, then Install app.</p><button class="link sm" data-act="dismiss" data-k="install">Got it</button></div>`:''}
  ${backupDue?`<div class="banner" style="margin-top:14px"><div class="kicker">Backup</div><p class="dim sm" style="margin:6px 0 0">Save a copy. Five seconds. Useful if you change phones.</p><button class="link sm" data-act="settings">Back up now</button></div>`:''}`;
}

function cardsHTML(){
  const n=stats().free;let g='';
  for(let k=n;k>=1;k--)g+=`<button data-act="opencard" data-k="${k}" aria-label="Frame ${k}">${stillHTML(cardFor(k),{mini:true,label:fmtDate(cardDate(k),{month:'short',day:'numeric'})})}</button>`;
  return `${topbar()}<div class="kicker">Circle takes</div><h1 class="h1">Dailies</h1><p class="dim" style="margin-top:-4px">${n?`${n} printed. One card for each smoke-free day.`:'Your first card prints when you mark today.'}</p>
  <div class="grid2" style="margin-top:16px">${lockedHTML(n+1)}${g}</div>`;
}
function cardDate(k){let c=0;for(const d of Object.keys(S.log).sort())if(S.log[d]==='free'&&++c===k)return d;return todayKey()}

function awardState(){const s=stats();return AWARDS.map(a=>{const cur=a.t==='days'?s.free:a.t==='money'?s.money:S.cravings;return{...a,cur,on:cur>=a.n||!!S.awards[a.id]}})}
function awardsHTML(){
  const A=awardState(),got=A.filter(a=>a.on).length,next=A.find(a=>!a.on);
  return `${topbar()}<div class="kicker">Unit marks</div><h1 class="h1">Marks</h1>
  ${next?`<div class="card" style="margin-bottom:16px"><div class="kicker">Next</div><div class="h2" style="margin:4px 0">${esc(next.title)}</div><div class="dim sm">${esc(next.sub)}</div><div class="bar"><i style="width:${Math.min(100,next.cur/next.n*100).toFixed(0)}%"></i></div></div>`:''}
  <p class="dim type sm">${got} of ${A.length} circled</p>
  <div class="grid2" style="margin-top:12px">${A.map(a=>`<button class="poster ${a.on?'':'lock'}" data-act="award" data-id="${a.id}" style="text-align:left">${posterSVG(a,a.on)}<div class="t">${esc(a.title)}</div><div class="s">${a.on?(S.awards[a.id]?esc(fmtDate(S.awards[a.id],{month:'short',day:'numeric'})):'Circled'):esc(a.sub)}</div></button>`).join('')}</div>`;
}

function progressHTML(){
  const s=stats();
  const hrs=s.hours;
  const items=HEALTH.map(h=>{const on=hrs>=h.h;return `<div class="tl-item ${on?'on':''}"><div class="when">${esc(h.t)}</div><div><div style="font-size:16px;${on?'':'color:var(--dim)'}">${esc(h.d)}</div>${on?'':`<div class="bar"><i style="width:${Math.min(100,hrs/h.h*100).toFixed(0)}%"></i></div>`}</div></div>`}).join('');
  const t=todayKey();let sheet='';const start=addDays(t,-34);
  for(let k=start;k<=t;k=addDays(k,1)){if(k<S.quitKey){sheet+=`<div class="frame future" style="opacity:.15"></div>`;continue}const v=S.log[k];sheet+=frameHTML(k,(v||'')+(k===t?' today':''),v==='free'?I.check:v==='slip'?I.redo:'',fromKey(k).getDate())}
  const trig=Object.entries(S.triggers).sort((a,b)=>b[1]-a[1]);
  return `${topbar()}<div class="kicker">Production report</div><h1 class="h1">Totals</h1>
  <div class="card" style="text-align:center;margin-bottom:0;border-bottom:0"><div class="kicker">Saved, HKD</div><div class="money">${$$(s.money)}</div><div class="dim sm type" style="margin-top:6px">${s.cigs.toLocaleString('en-HK')} not smoked</div></div>
  <div class="chips"><div class="chip"><div class="n">${s.streak}</div><div class="l">Day streak</div></div><div class="chip"><div class="n">${s.free}</div><div class="l">Smoke-free days</div></div><div class="chip"><div class="n">${s.longest}</div><div class="l">Longest streak</div></div><div class="chip"><div class="n">${S.cravings}</div><div class="l">Holds</div></div></div>
  <h2 class="h2" style="margin:32px 0 4px">After you stop</h2>
  <p class="warn" style="margin:8px 0 4px">Smoke is a common asthma trigger. A lot of people find breathing eases after they stop. This is a general guide, not medical advice. Keep to your asthma plan, and check in with your doctor.</p>
  <div class="dim sm" style="margin:12px 0 0">Time since the last cigarette: <b class="type" style="color:var(--ink)">${fmtHours(hrs)}</b></div>
  ${items}
  <h2 class="h2" style="margin:32px 0 8px">Contact sheet</h2><p class="dim sm" style="margin-top:0">Tap a day to fill it in or recut it.</p><div class="sheetgrid">${sheet}</div>
  ${trig.length?`<h2 class="h2" style="margin:32px 0 8px">Triggers logged</h2><div class="pills" style="justify-content:flex-start">${trig.map(([k,n])=>`<span class="pill on" style="display:inline-flex;align-items:center">${esc(k)} · ${n}</span>`).join('')}</div>`:''}`;
}
function fmtHours(h){if(h<1)return Math.round(h*60)+' min';if(h<48)return Math.floor(h)+' hours';const d=Math.floor(h/24);return d+' day'+(d===1?'':'s')+' '+Math.floor(h%24)+' h'}

function setDay(k,v,live){
  if(v===null)delete S.log[k];else S.log[k]=v;
  if(v==='slip'&&live)S.slipAt[k]=new Date().toISOString();
  if(v!=='slip')delete S.slipAt[k];
  save();
}
function checkAwards(){
  const A=awardState(),fresh=A.filter(a=>a.on&&!S.awards[a.id]);
  fresh.forEach(a=>S.awards[a.id]=todayKey());if(fresh.length)save();return fresh;
}
function doFree(){
  const t=todayKey();setDay(t,'free',true);buzz(40);
  S._clack=true;render();S._clack=false;
  const s=stats(),c=cardFor(s.free);
  const fresh=checkAwards();
  showReveal(c,fresh);
}
function showReveal(card,fresh){
  openOv(`<div class="center" style="text-align:center"><div class="kicker">Frame ${card.k}</div><h2 class="h1" style="margin:6px 0 16px">Day marked</h2>
  <div class="reveal" style="width:min(82%,340px);margin:0 auto">${stillHTML(card,{label:fmtDate(todayKey(),{day:'numeric',month:'short'})})}</div></div>
  <div class="stack"><button class="btn gold" data-act="${fresh.length?'showaward':'closeov'}" data-i="0">${fresh.length?'Next':'Close'}</button></div>`);
  window._fresh=fresh.slice();
}
function showAward(a,more){
  openOv(`<div class="center" style="text-align:center"><div class="kicker">Mark circled</div><h2 class="h1" style="margin:6px 0 14px">${esc(a.title)}</h2>
  <div class="reveal" style="width:min(62%,250px);margin:0 auto">${posterSVG(a,true)}</div><p class="dim sm type" style="margin-top:14px">${esc(a.sub)}</p></div>
  <div class="stack"><button class="btn gold" data-act="${more?'showaward':'closeov'}">${more?'Next':'Close'}</button></div>`);
  buzz(30);
}
function doSlip(){
  openOv(`<div class="sheet"><div class="kicker">Slip</div><h2 class="h1" style="font-size:28px">Log a slip?</h2><p class="dim">Fine. Your smoke-free days stay on the sheet.</p>
  <div class="stack"><button class="btn gold" data-act="slipyes">Log it</button><button class="btn quiet" data-act="closeov">Cancel</button></div></div>`);
}
function slipDone(){
  setDay(todayKey(),'slip',true);render();const s=stats();
  const line=SLIP_LINES[Math.floor(Math.random()*SLIP_LINES.length)];
  openOv(`<div class="center" style="text-align:left"><div class="kicker">Take two</div><h1 class="h1">${esc(line)}</h1>
  <p class="dim">Your <b style="color:var(--ink)">${s.free} smoke-free day${s.free===1?'':'s'}</b> stay in the bank. The clock starts again now.</p>
  <div class="card" style="margin-top:16px"><div class="kicker">Optional: what set it off?</div><div class="pills" style="justify-content:flex-start;margin-top:8px">${['Stress','Coffee','Drinks','With friends','After a meal','Bored','Tired'].map(x=>`<button class="pill" data-act="trig" data-t="${x}">${x}</button>`).join('')}</div></div></div>
  <div class="stack"><button class="btn gold" data-act="closeov">Moving on</button></div>`);
}
function openCard(k){const c=cardFor(+k);openOv(`<div class="center" style="text-align:center"><div style="width:min(86%,360px);margin:0 auto">${stillHTML(c,{label:fmtDate(cardDate(+k),{month:'short',day:'numeric'})})}</div></div><div class="stack"><button class="btn gold" data-act="closeov">Close</button></div>`)}
function editDay(k){
  const v=S.log[k];
  openOv(`<div class="sheet"><div class="kicker">${esc(fmtDate(k,{weekday:'long',month:'long',day:'numeric'}))}</div><h2 class="h1" style="font-size:28px">How was this day?</h2>
  <div class="stack"><button class="btn ${v==='free'?'gold':''}" data-act="setday" data-k="${k}" data-v="free">Smoke-free</button><button class="btn ${v==='slip'?'teal':''}" data-act="setday" data-k="${k}" data-v="slip">I slipped</button>${v?`<button class="btn quiet" data-act="setday" data-k="${k}" data-v="clear">Clear this day</button>`:''}<button class="btn quiet" data-act="closeov">Cancel</button></div></div>`);
}

let sos=null;
function openSOS(){sos={phase:'intro',left:180,tick:null,line:0,d:Math.floor(Math.random()*DISTRACTIONS.length)};drawSOS()}
function closeSOS(){if(sos&&sos.tick)clearInterval(sos.tick);sos=null;$('#sosroot').innerHTML='';render()}
function drawSOS(){
  const root=$('#sosroot');if(!sos){root.innerHTML='';return}
  const d=DISTRACTIONS[sos.d],safe=`<p class="warn" style="text-align:left;margin-top:16px">Feeling wheezy, dizzy or tight in the chest? Stop, and use your reliever as your doctor told you. In an emergency call 999.</p>`;
  let body='';
  if(sos.phase==='intro')body=`<div class="grow" style="flex:1;display:flex;flex-direction:column;justify-content:center;text-align:left"><div class="kicker">Hold</div><h1 class="h1" style="font-size:36px">Sit through this one.</h1><p class="dim" style="font-size:17px">Most cravings peak and go in 3 to 5 minutes.</p>
    <button class="btn gold" data-act="sosstart" style="margin-top:16px;min-height:80px;font-size:28px">Hold 3:00</button>
    <div class="card" style="margin-top:18px"><div class="kicker">Or this</div><div class="h2" style="margin:4px 0">${esc(d[0])}</div><div class="dim sm">${esc(d[1])}</div><button class="link sm" data-act="sosnext">Show another</button></div>${safe}</div>
    <button class="btn quiet" data-act="sosclose">Close</button>`;
  else if(sos.phase==='breathe'){const m=Math.floor(sos.left/60),sec=pad(sos.left%60);
    body=`<div class="kicker">In through the nose. Out slowly.</div><div class="timer" id="sos-t" aria-live="off">${m}:${sec}</div>
    <div class="orb"><i></i><b id="sos-w">IN</b></div>
    <p class="dim" id="sos-l" style="font-size:17px;min-height:52px">${esc(SOS_LINES[sos.line%SOS_LINES.length])}</p>
    <div class="row" style="gap:10px"><button class="btn" data-act="sosmore" style="flex:1">+ 2 min</button><button class="btn quiet" data-act="sosstop" style="flex:1">Moving on</button></div>`}
  else body=`<div class="grow" style="flex:1;display:flex;flex-direction:column;justify-content:center;text-align:left"><div class="kicker">Held</div><h1 class="h1" style="font-size:36px">That's ${S.cravings}.</h1><p class="dim" style="font-size:17px">The craving is smaller, or gone.</p>
    <div class="card" style="margin-top:14px"><div class="kicker">Keep going with</div><div class="h2" style="margin:4px 0">${esc(d[0])}</div><div class="dim sm">${esc(d[1])}</div></div></div>
    <button class="btn gold" data-act="sosclose">Back to one</button>`;
  root.innerHTML=`<div class="sosview"><div class="sosin" role="dialog" aria-label="Hold, for a craving">${body}</div></div>`;
}
function sosStart(){
  sos.phase='breathe';sos.left=180;drawSOS();
  let sec=0;sos.tick=setInterval(()=>{
    sec++;sos.left--;const cyc=(sec%10);
    const t=$('#sos-t'),w=$('#sos-w'),l=$('#sos-l');
    if(t)t.textContent=Math.floor(sos.left/60)+':'+pad(sos.left%60);
    if(w)w.textContent=cyc<4?'IN':'OUT';
    if(sec%20===0){sos.line++;if(l)l.textContent=SOS_LINES[sos.line%SOS_LINES.length]}
    if(sos.left<=0)sosFinish(true);
  },1000);
  const w=$('#sos-w');if(w)w.textContent='IN';
}
function sosFinish(done){
  if(sos.tick)clearInterval(sos.tick);
  if(done){S.cravings++;save();const fresh=checkAwards();buzz(30);sos.phase='done';sos.fresh=fresh}else{closeSOS();return}
  drawSOS();
}

function encode(){return 'SA1:'+btoa(unescape(encodeURIComponent(JSON.stringify(S,(k,v)=>k.startsWith('_')?undefined:v))))}
function decode(code){
  code=String(code).trim();if(code.startsWith('SA1:'))code=code.slice(4);
  const txt=code.startsWith('{')?code:decodeURIComponent(escape(atob(code.replace(/\s/g,''))));
  const j=JSON.parse(txt);if(!j||j.v!==1||!j.quitKey||typeof j.log!=='object')throw new Error('bad');return migrate(j);
}
function settingsHTML(){
  return `<div class="sheet" style="margin:0 0 auto;max-height:none"><div class="top" style="margin:0"><div class="h2">Settings</div><button class="iconbtn" data-act="closeov" aria-label="Close">&times;</button></div>
  <div class="card" style="margin:12px 0"><div class="kicker">Backup</div><p class="dim sm" style="margin:6px 0 12px">Progress is saved on this phone only. A backup lets you restore it if you change phones or clear the browser.</p>
  <div class="stack"><button class="btn gold" style="font-size:22px;min-height:56px" data-act="expfile">Save backup file</button><button class="btn" data-act="expcode">Copy backup code</button><button class="btn" data-act="import">Restore from backup</button></div>
  <p class="dim sm" style="margin:10px 0 0">${S.lastBackup?'Last backup: '+esc(fmtDate(S.lastBackup.slice(0,10))):'No backup yet.'}</p></div>
  <div class="card" style="margin:10px 0"><div class="kicker">Daily reminder</div><p class="dim sm" style="margin:6px 0 10px">A simple site cannot ping you, so this adds a repeating reminder to your calendar app.</p><div class="row"><input type="time" id="rem" value="${S.reminder}" style="flex:1"><button class="btn" data-act="ics" style="flex:1">Add to calendar</button></div></div>
  <div class="card" style="margin:10px 0"><div class="kicker">Your numbers</div>
   <label class="label" for="st-name">Name</label><input type="text" id="st-name" value="${esc(S.name)}" maxlength="30">
   <div class="row" style="gap:10px"><div style="flex:1"><label class="label" for="st-cigs">Cigs / day</label><input type="number" inputmode="numeric" id="st-cigs" value="${S.cigs}" min="1"></div><div style="flex:1"><label class="label" for="st-price">Pack (HK$)</label><input type="number" inputmode="decimal" id="st-price" value="${S.price}" min="0" step="0.5"></div><div style="flex:1"><label class="label" for="st-pack">Per pack</label><input type="number" inputmode="numeric" id="st-pack" value="${S.pack}" min="1"></div></div>
   <button class="btn" data-act="savenums" style="margin-top:12px">Save</button></div>
  <div class="card" style="margin:10px 0"><div class="kicker">People who can help</div><p class="dim sm" style="margin:6px 0 0">Department of Health Integrated Smoking Cessation Hotline (Hong Kong, free): <a class="link" href="tel:1833183">1833 183</a>. Ask your doctor or pharmacist about quitting aids too.</p></div>
  <p class="warn">Second Act is a motivation tool, not medical advice. Film lines are short paraphrases, marked PARA. Asthma emergency? Use your reliever and call 999.</p>
  <button class="btn quiet" data-act="reset" style="margin-top:8px;color:#c48980">Start over (erase everything)</button></div>`;
}
function importHTML(){return `<div class="sheet"><div class="kicker">Restore</div><h2 class="h1" style="font-size:28px">Paste your backup code</h2><textarea id="imp" placeholder="SA1:..."></textarea><div class="stack" style="margin-top:12px"><button class="btn gold" style="font-size:22px;min-height:56px" data-act="impgo">Restore</button><label class="btn" style="cursor:pointer">Choose backup file<input type="file" id="impfile" accept=".json,.txt,application/json,text/plain" hidden></label><button class="btn quiet" data-act="${S?'settings':'closeov'}">Cancel</button></div><p class="dim sm" id="imperr" style="color:#c48980"></p></div>`}
function doRestore(code){try{const n=decode(code);S=n;save();closeOv();view='home';render();toast('Restored.')}catch(e){const el=$('#imperr');if(el)el.textContent='That did not look like a Second Act backup. Try again.'}}
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
function markBackup(){S.lastBackup=new Date().toISOString();save()}
function makeICS(time){
  const [hh,mm]=time.split(':'),d=new Date();d.setDate(d.getDate()+(new Date().getHours()*60+new Date().getMinutes()>+hh*60+ +mm?1:0));
  const dt=d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'T'+hh+mm+'00';
  const url=location.href.split('#')[0];
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Second Act//EN','BEGIN:VEVENT','UID:second-act-daily@local','DTSTAMP:'+dt,'DTSTART:'+dt,'DURATION:PT5M','RRULE:FREQ=DAILY','SUMMARY:Second Act check-in','DESCRIPTION:Mark the day. '+url,'URL:'+url,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Second Act check-in','TRIGGER:PT0S','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
}

document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
  switch(a){
   case 'go':view=b.dataset.v;render();scrollTo(0,0);break;
   case 'sos':openSOS();break;
   case 'sosstart':sosStart();break;
   case 'sosnext':sos.d=(sos.d+1)%DISTRACTIONS.length;drawSOS();break;
   case 'sosmore':sos.left+=120;break;
   case 'sosstop':sosFinish(true);break;
   case 'sosclose':{const f=(sos&&sos.fresh)||[];closeSOS();if(f.length){window._fresh=f.slice();const a1=window._fresh.shift();showAward(a1,window._fresh.length>0)}break}
   case 'free':doFree();break;
   case 'slip':doSlip();break;
   case 'slipyes':slipDone();break;
   case 'change':{const t=todayKey();setDay(t,null);closeOv();render();break}
   case 'closeov':closeOv();break;
   case 'showaward':{const f=window._fresh||[];const a1=f.shift();if(a1)showAward(a1,f.length>0);else closeOv();break}
   case 'opencard':openCard(b.dataset.k);break;
   case 'editday':editDay(b.dataset.k);break;
   case 'setday':{const k=b.dataset.k,v=b.dataset.v;setDay(k,v==='clear'?null:v,k===todayKey()&&v==='slip');closeOv();const fresh=checkAwards();render();if(fresh.length){window._fresh=fresh.slice();const a1=window._fresh.shift();showAward(a1,window._fresh.length>0)}break}
   case 'trig':{S.triggers[b.dataset.t]=(S.triggers[b.dataset.t]||0)+1;save();b.classList.add('on');b.disabled=true;break}
   case 'newnote':S.noteBump[todayKey()]=(S.noteBump[todayKey()]||0)+1;save();render();break;
   case 'dismiss':S.dismissed[b.dataset.k]=1;save();render();break;
   case 'award':{const A=awardState().find(x=>x.id===b.dataset.id);openOv(`<div class="center" style="text-align:center"><div class="kicker">${A.on?'Circled':'Hold'}</div><h2 class="h1" style="margin:6px 0 14px">${esc(A.title)}</h2><div style="width:min(62%,250px);margin:0 auto">${posterSVG(A,A.on)}</div><p class="dim sm type" style="margin-top:14px">${esc(A.sub)}</p></div><div class="stack"><button class="btn gold" data-act="closeov">Close</button></div>`);break}
   case 'settings':openOv(settingsHTML());break;
   case 'expfile':{download('second-act-backup-'+todayKey()+'.json',encode(),'application/json');markBackup();toast('Backup file saved');openOv(settingsHTML());break}
   case 'expcode':{const c=encode();try{await navigator.clipboard.writeText(c);toast('Code copied. Keep it somewhere safe.')}catch(err){openOv(`<div class="sheet"><div class="kicker">Your backup code</div><p class="dim sm">Select all and copy it, then keep it somewhere safe.</p><textarea id="codebox" readonly>${esc(c)}</textarea><div class="stack" style="margin-top:12px"><button class="btn gold" data-act="settings" style="font-size:22px;min-height:56px">Done</button></div></div>`);const t=$('#codebox');t&&t.select()}markBackup();break}
   case 'import':openOv(importHTML());break;
   case 'impgo':doRestore($('#imp').value);break;
   case 'ics':{S.reminder=$('#rem').value||'09:00';save();download('second-act-reminder.ics',makeICS(S.reminder),'text/calendar');toast('Open the file to add it to your calendar');break}
   case 'savenums':{S.name=$('#st-name').value.trim();S.cigs=Math.max(1,+$('#st-cigs').value||S.cigs);S.price=Math.max(0,+$('#st-price').value||0);S.pack=Math.max(1,+$('#st-pack').value||20);S.currency='HKD';save();closeOv();render();toast('Saved');break}
   case 'reset':openOv(`<div class="sheet"><h2 class="h1" style="font-size:28px">Erase everything?</h2><p class="dim">This deletes your progress on this phone. Save a backup first if you might want it back.</p><div class="stack"><button class="btn" data-act="settings">No, go back</button><button class="btn quiet" data-act="resetyes" style="color:#c48980">Yes, erase it all</button></div></div>`);break;
   case 'resetyes':localStorage.removeItem(KEY);S=null;setup={step:0,name:'',mode:'today',date:todayKey(),cigs:10,price:95,pack:20};closeOv();render();break;
   case 'snext':readSetup();setup.step++;render();scrollTo(0,0);break;
   case 'sback':readSetup();setup.step--;render();break;
   case 'smode':setup.mode=b.dataset.m;render();break;
   case 'cig':setup.cigs=Math.max(1,Math.min(80,setup.cigs+ +b.dataset.d));render();break;
   case 'cigset':setup.cigs=+b.dataset.n;render();break;
   case 'priceset':setup.price=+b.dataset.n;render();break;
   case 'packset':readSetup();setup.pack=+b.dataset.n;render();break;
   case 'sfinish':finishSetup();break;
  }
});
document.addEventListener('change',e=>{
  if(e.target.id==='impfile'){const f=e.target.files[0];if(f){const r=new FileReader();r.onload=()=>doRestore(r.result);r.readAsText(f)}}
});
function readSetup(){const n=$('#s-name');if(n)setup.name=n.value.trim();const d=$('#s-date');if(d&&d.value)setup.date=d.value;const p=$('#s-price');if(p)setup.price=+p.value||0}
function finishSetup(){
  readSetup();const t=todayKey();const q=setup.mode==='past'&&setup.date<=t?setup.date:t;
  S=blank();S.name=setup.name;S.quitKey=q;S.quitAt=q===t?new Date().toISOString():fromKey(q).toISOString();S.cigs=setup.cigs;S.price=setup.price;S.pack=setup.pack;S.currency='HKD';
  for(let k=q;k<t;k=addDays(k,1))S.log[k]='free';
  save();view='home';render();scrollTo(0,0);
  if(Object.keys(S.log).length){const fresh=checkAwards();if(fresh.length){window._fresh=fresh.slice();const a1=window._fresh.shift();showAward(a1,window._fresh.length>0)}}
}

render();
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S&&!sos&&!$('#ov').classList.contains('on'))render()});
window.__SA={get state(){return S}};
})();
