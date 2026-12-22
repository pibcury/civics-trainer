"use strict";
const KEY="civics-trainer",MASTER=3,HOUR=36e5,GAP=[0,4*HOUR,20*HOUR,60*HOUR,96*HOUR];
const $=s=>document.querySelector(s),app=$("#app"),nav=$("#nav");
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fresh=()=>({v:1,date:"",off:{},q:{},mocks:[],days:{},voice:false,setup:false});
let S=fresh();
try{S=Object.assign(fresh(),JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}

const ALL=QUESTIONS.map(([n,cat,q,a,also,wrong,trick,fact,topic,emoji])=>({n,cat,q,a,also,wrong,trick,fact,topic,emoji}));
const get=n=>{const x=ALL[n-1],o=S.off[n];return o&&o.trim()&&o.trim()!==x.a?{...x,a:o.trim(),also:[],trick:"",custom:true}:x};
const st=n=>S.q[n]||{lv:0,ok:0,no:0,run:0,due:0,tr:false};
const mastered=()=>ALL.filter(x=>st(x.n).lv>=MASTER);
const trouble=()=>ALL.filter(x=>st(x.n).tr).sort((a,b)=>st(b.n).no-st(a.n).no);
const day=(d=new Date())=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const daysLeft=()=>{if(!S.date)return null;const[y,m,d]=S.date.split("-").map(Number),t=new Date();return Math.round((new Date(y,m-1,d)-new Date(t.getFullYear(),t.getMonth(),t.getDate()))/864e5)};
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const plural=(n,w)=>n+" "+w+(n===1?"":"s");
function streak(){let c=0,d=new Date();if(!S.days[day(d)])d.setDate(d.getDate()-1);while(S.days[day(d)]){c++;d.setDate(d.getDate()-1)}return c}

function record(n,ok){
  const s={...st(n)},before=s.lv;
  if(ok){s.ok++;s.run++;s.lv=Math.min(4,s.lv+1);if(s.run>=2)s.tr=false}
  else{s.no++;s.run=0;s.tr=true;s.lv=Math.min(1,s.lv)}
  s.due=Date.now()+GAP[s.lv];S.q[n]=s;
  const k=day(),d=S.days[k]||{ok:0,no:0};d[ok?"ok":"no"]++;S.days[k]=d;save();
  return before<MASTER&&s.lv>=MASTER;
}

/* photos */
function pic(x){const u=(window.IMAGES||{})[x.n];return u?`<img src="${esc(u)}" alt="${esc(x.topic)}" loading="lazy" crossorigin="anonymous" onerror="this.remove()">`:""}
const stamp=(x,tag="button")=>`<${tag} class="stamp" data-card="${x.n}" aria-label="Question ${x.n}, mastered"><span class="pic">${x.emoji}${pic(x)}</span><b>${x.n}</b></${tag}>`;
function reveal(x){
  const c=(window.CONTAIN||[]).includes(x.n)?" contain":"";
  return `<div class="reveal"><div class="photo${c}">${x.emoji}${pic(x)}</div><div class="in"><div class="ans">${esc(x.a)}</div>
  ${x.also.length?`<p class="sm soft">Also accepted: ${x.also.map(esc).join("; ")}</p>`:""}
  ${x.trick?`<p class="trick"><strong>Memory trick.</strong> ${esc(x.trick)}</p>`:""}
  <p class="${x.trick?"":"trick"}"><strong>Did you know?</strong> ${esc(x.fact)}</p>
  <p class="cap soft">Photo: <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(x.topic.replace(/ /g,"_"))}" target="_blank" rel="noopener">${esc(x.topic)}</a>, Wikipedia</p></div></div>`;
}
function speak(t){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang="en-US";u.rate=.92;speechSynthesis.speak(u)}catch(e){}}

/* sessions */
let R=null;
function pick(size=10){
  const now=Date.now(),used=new Set,out=[],add=(l,k)=>{for(const x of l){if(out.length>=size||k<=0)break;if(!used.has(x.n)){used.add(x.n);out.push(x);k--}}};
  add(shuffle(trouble()),5);
  add(ALL.filter(x=>{const s=st(x.n);return s.lv>0&&s.due<=now}).sort((a,b)=>st(a.n).due-st(b.n).due),4);
  add(shuffle(ALL.filter(x=>!S.q[x.n])),size);
  add(shuffle(ALL).sort((a,b)=>st(a.n).lv-st(b.n).lv),size);
  return shuffle(out);
}
function start(kind){
  let l=kind==="trouble"?shuffle(trouble()).slice(0,10):kind==="mock"?shuffle(ALL).slice(0,10):pick();
  if(!l.length)return go("home");
  R={kind,list:l.map(x=>x.n),i:0,ok:0,no:0,earned:[],missed:[],log:[],again:new Set,total:l.length};
  ask();
}
function ask(){
  const x=get(R.list[R.i]),mock=R.kind==="mock",recall=mock||st(x.n).lv>=2;
  R.done=false;
  const head=mock?`<div class="grow tally" aria-label="${R.ok} right, ${R.no} wrong">${Array.from({length:10},(_,i)=>`<i class="${i<R.log.length?(R.log[i]?"g":"b"):""}"></i>`).join("")}</div><span class="num soft sm">${R.ok} of 6 to pass</span>`
    :`<div class="grow bar"><i style="width:${R.i/R.list.length*100}%"></i></div><span class="num soft sm">${R.i+1}/${R.list.length}</span>`;
  let body;
  if(recall)body=`<p class="soft" style="margin-top:14px">Say your answer out loud, then check it.</p><div id="out"></div>`;
  else{
    const near=x.a.toLowerCase(),w=shuffle(ALL[x.n-1].wrong.concat(x.custom?[ALL[x.n-1].a]:[]).filter(o=>o.toLowerCase()!==near)).slice(0,3);
    body=shuffle([x.a,...w]).map(o=>`<button class="opt" data-opt="${esc(o)}">${esc(o)}</button>`).join("")+`<div id="out"></div>`;
  }
  view(`<div class="top"><button class="x" data-quit aria-label="Stop">×</button>${head}</div>
  <p class="soft sm">Question ${x.n}${st(x.n).tr&&!mock?" · trouble spot":""}</p><h1 class="q">${esc(x.q)}</h1>
  <button class="say" data-say>Hear the question</button>${body}
  ${recall?`<div class="foot"><div><button class="btn" data-show>Show answer</button></div></div>`:""}`,true);
  if(mock)speak(x.q);
}
function choose(b){
  if(R.done)return;R.done=true;
  const x=get(R.list[R.i]),ok=b.dataset.opt===x.a;
  document.querySelectorAll(".opt").forEach(o=>{o.disabled=true;o.classList.add(o.dataset.opt===x.a?"good":o===b?"bad":"dim")});
  mark(ok);
  $("#out").innerHTML=`<p class="verdict ${ok?"g":"b"}" role="status">${ok?"Right!":"Not this time. It’s now a trouble spot."}</p>${reveal(x)}`;
  app.insertAdjacentHTML("beforeend",`<div class="foot"><div><button class="btn" data-next>Next</button></div></div>`);
  $("#out").scrollIntoView({behavior:"smooth",block:"start"});
}
function show(){
  const x=get(R.list[R.i]);
  $("#out").innerHTML=`<div style="margin-top:16px">${reveal(x)}</div>`;
  $(".foot").innerHTML=`<div><button class="btn b" data-self="0">Missed it</button><button class="btn g" data-self="1">Got it</button></div>`;
}
function mark(ok){
  const n=R.list[R.i];
  if(R.kind==="mock")R.log.push(ok);
  if(record(n,ok))R.earned.push(n);
  if(ok)R.ok++;else{R.no++;if(!R.missed.includes(n))R.missed.push(n);
    if(R.kind!=="mock"&&!R.again.has(n)){R.again.add(n);R.list.splice(Math.min(R.i+4,R.list.length),0,n)}}
}
function next(){
  R.i++;
  if(R.kind==="mock"?(R.ok>=6||R.no>=5||R.i>=10):R.i>=R.list.length)finish();else ask();
}
function finish(){
  const mock=R.kind==="mock",pass=R.ok>=6;
  if(mock){S.mocks.push({d:day(),ok:R.ok,no:R.no,pass});save()}
  const title=mock?(pass?"You passed.":"Not yet."):R.no===0?"A perfect round.":"Round done.";
  const sub=mock?`${R.ok} right, ${R.no} wrong. ${pass?"The officer stops as soon as you reach 6.":"You need 6 right. The ones you missed are now in your trouble spots."}`:`${R.ok} right, ${R.no} missed.`;
  view(`<h1 style="margin-top:20px">${title}</h1><p class="soft" style="margin-top:8px">${sub}</p>
  ${R.earned.length?`<h2>${plural(R.earned.length,"new stamp")}</h2><div class="earned">${R.earned.map(n=>stamp(get(n))).join("")}</div>`:""}
  ${R.missed.length?`<h2>To review</h2><div class="card list">${R.missed.map(line).join("")}</div>`:""}
  <div style="margin-top:24px"><button class="btn" data-start="${mock?"mock":"train"}">${mock?"Try another interview":"Another round"}</button>
  ${trouble().length?`<button class="btn alt" data-start="trouble">Work on trouble spots (${trouble().length})</button>`:""}
  <button class="btn alt" data-go="home">Done</button></div>`,true);
  if(mock)try{speechSynthesis.cancel()}catch(e){}
}
const line=n=>{const x=get(n);return `<button data-card="${n}"><b class="num">${n}</b><span class="grow">${esc(x.q)}<br><span class="soft sm">${esc(x.a)}</span></span></button>`};

/* screens */
let tab="home";
function view(html,full){app.innerHTML=html;app.className=full?"full":"";nav.hidden=!!full;scrollTo(0,0)}
function go(t){R=null;tab=t;({home,album,score,setup})[t]();nav.querySelectorAll("button").forEach(b=>b.dataset.go===t?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"))}
function home(){
  if(!S.setup)return setup();
  const m=mastered().length,l=daysLeft(),t=trouble().length,seen=Object.keys(S.q).length,today=S.days[day()],td=today?today.ok+today.no:0;
  const head=l===null?"Let’s practice.":l>1?`${l} days to go.`:l===1?"Tomorrow’s the day.":l===0?"Today’s the day.":"Keep it fresh.";
  const pace=l>0&&m<100?`About ${Math.ceil((100-m)/l)} new stamps a day gets you all 100.`:m===100?"The album is full. Keep it fresh with mock interviews.":"";
  const due47=!S.off[47]&&day()>="2027-01-03";
  const last=mastered().sort((a,b)=>st(b.n).due-st(a.n).due).slice(0,4);
  view(`<h1>${head}</h1><p class="soft" style="margin-top:6px">${m} of 100 stamps collected. ${pace}</p>
  <div class="hero" aria-hidden="true">${last.map(x=>stamp(x,"div")).join("")}${ALL.filter(x=>!last.includes(x)&&st(x.n).lv<MASTER).slice(0,4-last.length).map(x=>`<div class="slot">${x.n}</div>`).join("")}</div>
  <div class="bar" style="margin-bottom:18px" role="img" aria-label="${m} mastered, ${seen-m} in progress"><i style="width:${m}%"></i><i class="b" style="width:${seen-m}%"></i></div>
  <button class="btn" data-start="train">${td?"Next 10 questions":"Start today’s 10 questions"}</button>
  <button class="btn alt" data-start="trouble" ${t?"":"disabled style='opacity:.5'"}>${t?`Trouble spots (${t})`:"No trouble spots yet"}</button>
  <button class="btn alt" data-start="mock">Mock interview</button>
  ${due47?`<div class="note"><strong>Check the Speaker of the House.</strong> The new House voted around January 3. Confirm the name at uscis.gov/citizenship/testupdates. <button class="say" data-go="setup" style="display:block;padding-bottom:0">Update my answers</button></div>`:""}
  <p class="soft sm" style="margin-top:18px">You earn a stamp by getting a question right three times, the last one from memory. In the mock interview, the officer reads each question aloud and stops at 6 right.</p>`);
}
let filter="All";
function album(){
  const cats=["All",...new Set(ALL.map(x=>x.cat))],l=ALL.filter(x=>filter==="All"||x.cat===filter),m=l.filter(x=>st(x.n).lv>=MASTER).length;
  view(`<h1>Stamp album</h1><p class="soft" style="margin:6px 0 14px">${m} of ${l.length} collected. Tap any number to study it.</p>
  <div class="row" style="flex-wrap:wrap;gap:4px 18px;margin-bottom:14px">${cats.map(c=>`<button data-cat="${c}" style="min-height:44px;${c===filter?"color:var(--accent);font-weight:650;box-shadow:inset 0 -2px var(--accent)":"color:var(--soft)"}">${c}</button>`).join("")}</div>
  <div class="album">${l.map(x=>{const s=st(x.n);return s.lv>=MASTER?stamp(x):`<button class="slot ${s.tr?"tr":s.lv?"prog":""}" data-card="${x.n}" aria-label="Question ${x.n}${s.tr?", trouble spot":""}">${x.n}</button>`}).join("")}</div>
  <p class="soft sm" style="margin-top:14px">Shaded: in progress. Red: trouble spot.</p>`);
}
function card(n){
  const x=get(n),s=st(n);
  view(`<div class="top"><button class="x" data-back aria-label="Back">×</button><span class="grow soft sm">Question ${n}</span><span class="soft sm num">${s.ok} right, ${s.no} missed</span></div>
  <h1 class="q">${esc(x.q)}</h1><button class="say" data-say="${n}">Hear the question</button><div style="margin-top:10px">${reveal(x)}</div>
  <div class="foot"><div><button class="btn alt" data-card="${n>1?n-1:100}">Previous</button><button class="btn" data-card="${n<100?n+1:1}">Next</button></div></div>`,true);
}
function score(){
  const m=mastered().length,all=Object.values(S.q),ok=all.reduce((a,s)=>a+s.ok,0),no=all.reduce((a,s)=>a+s.no,0),pass=S.mocks.filter(x=>x.pass).length,t=trouble();
  const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);const r=S.days[day(d)]||{ok:0,no:0};return{l:d.toLocaleDateString("en-US",{weekday:"short"}),c:r.ok+r.no}}),mx=Math.max(1,...days.map(d=>d.c));
  view(`<h1>Scoreboard</h1>
  <div class="stats num" style="margin-top:16px"><div class="card"><strong>${m}</strong>stamps of 100</div><div class="card"><strong>${streak()}</strong>${streak()===1?"day":"days"} in a row</div>
  <div class="card"><strong>${ok+no?Math.round(ok/(ok+no)*100)+"%":"–"}</strong>answered right</div><div class="card"><strong>${pass}/${S.mocks.length}</strong>interviews passed</div></div>
  <h2>By subject</h2><div class="card">${[...new Set(ALL.map(x=>x.cat))].map((c,i)=>{const l=ALL.filter(x=>x.cat===c),k=l.filter(x=>st(x.n).lv>=MASTER).length;return `<div style="${i?"margin-top:14px":""}"><div class="row num"><span class="grow">${c}</span><span class="soft sm">${k} of ${l.length}</span></div><div class="bar" style="margin-top:6px"><i style="width:${k/l.length*100}%"></i></div></div>`}).join("")}</div>
  <h2>Answers this week</h2><div class="card days num">${days.map(d=>`<div>${d.c||""}<i style="height:${d.c/mx*70}%;${d.c?"":"background:var(--line)"}"></i>${d.l}</div>`).join("")}</div>
  <h2>Trouble spots</h2>${t.length?`<div class="card list">${t.map(x=>line(x.n)).join("")}</div><button class="btn" data-start="trouble" style="margin-top:12px">Train these</button>`:`<p class="soft">None right now. Questions you miss land here, and leave after two right answers in a row.</p>`}
  ${S.mocks.length?`<h2>Mock interviews</h2><div class="card">${S.mocks.slice(-6).reverse().map((r,i)=>`<div class="row num" style="padding:8px 0;${i?"border-top:1px solid var(--line)":""}"><span class="grow">${new Date(r.d+"T12:00").toLocaleDateString("en-US",{month:"short",day:"numeric"})}</span><span class="soft">${r.ok} right, ${r.no} wrong</span><strong style="color:var(--${r.pass?"good":"bad"})">${r.pass?"Passed":"Missed"}</strong></div>`).join("")}</div>`:""}
  <button class="btn alt" data-go="setup" style="margin-top:28px">Interview date and local answers</button>`);
}
function setup(){
  const first=!S.setup;
  view(`<h1>${first?"100 questions. 100 stamps.":"Settings"}</h1>
  <p class="soft" style="margin-top:8px">${first?"Master a question and its stamp goes in your album. Everything stays on this phone.":"Everything is stored on this device only."}</p>
  <form id="f"><label>Interview date<input type="date" name="date" value="${S.date}"></label>
  ${first?`<button class="btn" style="margin-top:16px">Start training</button>`:""}
  <h2>Answers that depend on you</h2><p class="soft sm">Set for New York, as of January 5, 2027. Change any that differ for you.</p>
  ${Object.entries(OFFICIALS).map(([n,l])=>`<label>${l}<input name="o${n}" autocomplete="off" value="${esc(get(+n).a)}"></label>`).join("")}
  <p class="note">The House elects its Speaker on January 3, 2027. Hakeem Jeffries is the majority’s nominee. Check the result before your interview.</p>
  ${first?"":`<button class="btn" style="margin-top:20px">Save</button>`}</form>
  ${first?"":`<button class="btn alt" data-reset style="margin-top:10px;color:var(--bad)">Erase all progress</button>`}`,first);
  $("#f").onsubmit=e=>{e.preventDefault();const d=new FormData(e.target);S.date=d.get("date")||"";for(const n in OFFICIALS){const v=(d.get("o"+n)||"").trim();if(v&&v!==ALL[n-1].a)S.off[n]=v;else delete S.off[n]}S.setup=true;save();go("home")};
}
let armed=0;
document.addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b||b.disabled)return;const d=b.dataset;
  if("go"in d)go(d.go);
  else if("start"in d){start(d.start)}
  else if("opt"in d)choose(b);
  else if("show"in d)show();
  else if("self"in d){mark(d.self==="1");next()}
  else if("next"in d)next();
  else if("say"in d)speak(get(d.say?+d.say:R.list[R.i]).q);
  else if("quit"in d){try{speechSynthesis.cancel()}catch(x){}go("home")}
  else if("back"in d)go(tab);
  else if("card"in d)card(+d.card);
  else if("cat"in d){filter=d.cat;album()}
  else if("reset"in d){if(Date.now()-armed<4000){S=fresh();save();go("home")}else{armed=Date.now();b.textContent="Tap again to erase everything"}}
});
loadImages(ALL,()=>{if(!R&&S.setup&&!nav.hidden)go(tab)});
go("home");
if("serviceWorker"in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js");
