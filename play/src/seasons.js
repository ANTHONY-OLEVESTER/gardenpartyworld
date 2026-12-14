// Seasonal events and their visiting characters, picked by the calendar (Settings > Event can force one):
//  Halloween (Oct 15 - Nov 2): Franky in Timber Town plays Jumble Words; 3 right wins the Broomstick (fly anywhere outdoors). Pumpkins to click.
//  Thanksgiving (Nov 18 - 30): the Turkey in Buzz Market lets off fireworks over the town, and hands out a feast.
//  Christmas (Dec 1 - Jan 6): Santa walks around Timber Town (and hands out Santa Hats); his grotto is the Tunnel
//    (Lazy Lagoon > Cave > Tunnel, the original Christmas plate), where he gives a present every day. Snow falls in
//    Timber Town, Buzz Market, Lazy Lagoon and Tree Top.
//  St Patrick's (Mar 10 - 18): Mr O'Leafy in Jungle Falls hides 5 four-leaf clovers around the world.
//  Easter (Mar 22 - Apr 25): Springo in Lazy Lagoon hides 8 eggs around the world: find them all for a Golden Egg.
//  Spring (Apr 26 - Jun 10): Alice Greenfingers in Buzz Market gives you a seed and gardening tips.
// The characters' looks are drawn here; the original art for them wasn't recovered.
const EVENTS = {
  halloween:{name:"Halloween", from:[10,15], to:[11,2]}, thanksgiving:{name:"Thanksgiving", from:[11,18], to:[11,30]},
  christmas:{name:"Christmas", from:[12,1], to:[1,6]}, stpatrick:{name:"St Patrick's Day", from:[3,10], to:[3,18]},
  easter:{name:"Easter", from:[3,22], to:[4,25]}, spring:{name:"Spring", from:[4,26], to:[6,10]}};
function curEvent(){ const m=state.eventMode||"auto"; if(m!=="auto") return m==="none" ? null : m;
  const d=new Date(), v=(d.getMonth()+1)*100+d.getDate();
  for(const [k,E] of Object.entries(EVENTS)){ const a=E.from[0]*100+E.from[1], b=E.to[0]*100+E.to[1]; if(a<=b ? v>=a&&v<=b : v>=a||v<=b) return k; }
  return null; }
const evKey = () => curEvent()+"-"+new Date().getFullYear();     // one set of rewards per event per year
const evData = () => { const k=evKey(), E=(state.ev||={}); return E[k] ||= {}; };
const today = () => new Date().toDateString();

const SNPC_SVG = {
 franky:`<svg viewBox="0 0 100 160"><rect x="26" y="6" width="48" height="52" rx="6" fill="#8fd16a" stroke="#2f5a1a" stroke-width="3"/><rect x="24" y="2" width="52" height="14" fill="#222"/>
  <path d="M28 30h44" stroke="#2f5a1a" stroke-width="2" stroke-dasharray="4 3"/><circle cx="40" cy="36" r="5" fill="#fff"/><circle cx="60" cy="36" r="5" fill="#fff"/><circle cx="41" cy="37" r="2.4"/><circle cx="59" cy="37" r="2.4"/>
  <path d="M40 48q10 5 20 0" stroke="#222" stroke-width="3" fill="none"/><rect x="18" y="40" width="8" height="6" fill="#aaa"/><rect x="74" y="40" width="8" height="6" fill="#aaa"/>
  <path d="M20 60h60l6 60H14z" fill="#3a3a52" stroke="#16162a" stroke-width="3"/><rect x="24" y="118" width="20" height="36" fill="#2a2a3a"/><rect x="56" y="118" width="20" height="36" fill="#2a2a3a"/><rect x="20" y="148" width="28" height="10" rx="3" fill="#111"/><rect x="52" y="148" width="28" height="10" rx="3" fill="#111"/></svg>`,
 turkey:`<svg viewBox="0 0 120 140"><g stroke="#5a2a08" stroke-width="2">${[-60,-35,-12,12,35,60].map((a,i)=>`<ellipse cx="60" cy="40" rx="13" ry="38" fill="${["#c0392b","#e67e22","#f1c40f","#e67e22","#c0392b","#8e4a1a"][i]}" transform="rotate(${a} 60 80)"/>`).join("")}</g>
  <ellipse cx="60" cy="92" rx="32" ry="34" fill="#8a4b1c" stroke="#4a2408" stroke-width="3"/><circle cx="60" cy="54" r="17" fill="#a8622a" stroke="#4a2408" stroke-width="3"/><circle cx="54" cy="50" r="4" fill="#fff"/><circle cx="66" cy="50" r="4" fill="#fff"/><circle cx="54" cy="51" r="2"/><circle cx="66" cy="51" r="2"/>
  <path d="M56 58l4 7 4-7z" fill="#f1c40f"/><path d="M62 62q4 10-1 14" stroke="#d62a2a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M48 124v12M72 124v12" stroke="#e6a21a" stroke-width="5"/></svg>`,
 // the original game's Santa, cut out of the Christmas Tunnel plate (his boots were behind presents there: drawn in CSS)
 santa:`<div class="spr santa"><i class="boot"></i><i class="boot"></i><img src="assets/npc/santa_body.png${window.BUST||""}" alt="Santa"></div>`,
 oleafy:`<svg viewBox="0 0 100 150"><rect x="30" y="2" width="40" height="30" fill="#1a7a2a" stroke="#0a3a12" stroke-width="3"/><rect x="18" y="28" width="64" height="8" rx="3" fill="#1a7a2a" stroke="#0a3a12" stroke-width="3"/><rect x="30" y="20" width="40" height="7" fill="#222"/><rect x="45" y="19" width="10" height="9" fill="#f1c40f"/>
  <circle cx="50" cy="52" r="16" fill="#f6c9a4" stroke="#8a5a3a" stroke-width="2"/><circle cx="44" cy="50" r="2.4"/><circle cx="56" cy="50" r="2.4"/><path d="M44 58q6 5 12 0" stroke="#222" stroke-width="2" fill="none"/>
  <path d="M32 56q-4 30 18 32 22-2 18-32-4 14-18 14t-18-14z" fill="#e0662a"/><path d="M22 92q0-14 16-14h24q16 0 16 14l-3 34H25z" fill="#1fa03a" stroke="#0a3a12" stroke-width="3"/><rect x="28" y="124" width="18" height="22" fill="#5a3a1a"/><rect x="54" y="124" width="18" height="22" fill="#5a3a1a"/></svg>`,
 springo:`<svg viewBox="0 0 100 150"><ellipse cx="36" cy="26" rx="9" ry="26" fill="#fff" stroke="#999" stroke-width="2.5" transform="rotate(-10 36 40)"/><ellipse cx="64" cy="26" rx="9" ry="26" fill="#fff" stroke="#999" stroke-width="2.5" transform="rotate(10 64 40)"/>
  <ellipse cx="36" cy="28" rx="4" ry="17" fill="#ffc6d9" transform="rotate(-10 36 40)"/><ellipse cx="64" cy="28" rx="4" ry="17" fill="#ffc6d9" transform="rotate(10 64 40)"/><circle cx="50" cy="66" r="22" fill="#fff" stroke="#999" stroke-width="2.5"/>
  <circle cx="42" cy="62" r="3"/><circle cx="58" cy="62" r="3"/><ellipse cx="50" cy="71" rx="4" ry="3" fill="#ff8fb0"/><path d="M50 74v4M44 80q6 4 12 0" stroke="#666" stroke-width="2" fill="none"/>
  <ellipse cx="50" cy="114" rx="26" ry="30" fill="#fff" stroke="#999" stroke-width="2.5"/><ellipse cx="50" cy="118" rx="14" ry="18" fill="#ffe8f0"/><ellipse cx="36" cy="142" rx="12" ry="6" fill="#fff" stroke="#999" stroke-width="2"/><ellipse cx="64" cy="142" rx="12" ry="6" fill="#fff" stroke="#999" stroke-width="2"/></svg>`,
 alice:`<svg viewBox="0 0 100 160"><path d="M18 30Q50 4 82 30l-6 4H24z" fill="#e8c46a" stroke="#8a6a1a" stroke-width="2.5"/><circle cx="66" cy="22" r="6" fill="#ff6b9a"/><circle cx="50" cy="48" r="16" fill="#f6c9a4" stroke="#8a5a3a" stroke-width="2"/>
  <path d="M34 44q-6 24 2 34M66 44q6 24-2 34" stroke="#b4602a" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="44" cy="46" r="2.4"/><circle cx="56" cy="46" r="2.4"/><path d="M44 54q6 5 12 0" stroke="#c33" stroke-width="2" fill="none"/>
  <path d="M30 70h40l14 70H16z" fill="#5fb04a" stroke="#2a6a1a" stroke-width="3"/><rect x="36" y="86" width="28" height="22" rx="3" fill="#8a5a2b"/><path d="M84 96l10-26" stroke="#666" stroke-width="4"/><path d="M90 68l8 4-4 8" fill="#8a8a8a"/>
  <rect x="30" y="138" width="16" height="16" fill="#3a6a2a"/><rect x="54" y="138" width="16" height="16" fill="#3a6a2a"/></svg>`};

const SEASON_NPC = {
  halloween:{room:"town", who:"franky", name:"Franky", at:[30,78], w:7, tip:"Franky: play Jumble Words!", talk:frankyTalk},
  thanksgiving:{room:"market", who:"turkey", name:"Turkey", at:[22,82], w:7, tip:"Turkey: Happy Thanksgiving!", talk:turkeyTalk},
  christmas:{room:"town", who:"santa", name:"Santa", w:11.5, walks:true, facesLeft:true, tip:"Santa: ho ho ho!", talk:santaTalk},
  stpatrick:{room:"jungle", who:"oleafy", name:"Mr O'Leafy", at:[30,84], w:5.5, tip:"Mr O'Leafy: he's lost his lucky clovers!", talk:()=>huntTalk("stpatrick")},
  easter:{room:"lagoon", who:"springo", name:"Springo", at:[62,80], w:6.5, tip:"Springo: Easter egg hunt!", talk:()=>huntTalk("easter")},
  spring:{room:"market", who:"alice", name:"Alice Greenfingers", at:[22,82], w:6, tip:"Alice Greenfingers: gardening tips", talk:aliceTalk}};
function seasonEnter(key){ document.querySelectorAll(".snpc,.shunt,.pumpkin").forEach(e=>e.remove()); seasonFX(key);
  const ev=curEvent(); if(!ev) return; const N=SEASON_NPC[ev];
  if(N.room===key){ const d=document.createElement("div"); d.className="snpc"; const [x,y]=N.at||randomFloor(key);
    d.style.cssText=`left:${x}%;top:${y}%;width:${N.w*scaleAt(y)}%`; d.innerHTML=SNPC_SVG[N.who]+`<span class="tip">${N.tip}</span>`;
    d.onclick=ev2=>{ ev2.stopPropagation(); N.talk(); }; $("npcs").appendChild(d); if(N.walks) wander(d,key,x,y,N.w,N.facesLeft); }
  if(ev==="halloween") pumpkins(key);
  if(HUNT[ev]) huntPlace(ev,key); }
// a character strolling about the room: a few steps to a random spot on the floor, a pause, again (stops when you talk to them)
function wander(d,key,x,y,w,facesLeft){ d.classList.add("walker");
  const step=()=>{ if(!d.isConnected) return; if($("talk") && !$("talk").classList.contains("hidden")) return setTimeout(step,1500);
    const [nx,ny]=randomFloor(key), t=Math.max(1.5, Math.hypot((nx-x)*1.78,ny-y)/7);   // about 7% of the room a second
    d.classList.toggle("flip", facesLeft ? nx>x : nx<x); d.classList.add("moving"); d.style.transition=`left ${t}s linear,top ${t}s linear,width ${t}s linear`;
    d.style.left=nx+"%"; d.style.top=ny+"%"; d.style.width=w*scaleAt(ny)+"%"; x=nx; y=ny;
    setTimeout(()=>{ d.classList.remove("moving"); setTimeout(step, 1500+Math.random()*3000); }, t*1000); };
  setTimeout(step, 1200); }

// ---- falling snow (Christmas: the four snowy places) and fireworks (Thanksgiving, outdoors at night or in Timber Town) ----
const OUTDOOR = ["town","market","lagoon","jungle","treetop","toptree","launchpad","paint","garden","boatdrop","moonbase"];
const SNOWY = ["town","market","lagoon","treetop"];
let fxStop=null;
function seasonFX(key){ fxStop&&fxStop(); fxStop=null; const ev=curEvent();
  if(ev==="christmas" && SNOWY.includes(key)) fxStop=snow();
  if(ev==="thanksgiving" && OUTDOOR.includes(key) && (key==="town"||isNight())) fxStop=fireworks(); }
function fxCanvas(){ const c=document.createElement("canvas"); c.className="sfx"; c.width=1000; c.height=562; $("room").appendChild(c); return c; }
function snow(){ const c=fxCanvas(), g=c.getContext("2d"), F=[...Array(120)].map(()=>({x:Math.random()*1000, y:Math.random()*562, r:1+Math.random()*2.5, v:20+Math.random()*30, p:Math.random()*6}));
  let on=true, last=performance.now();
  (function step(now){ if(!on) return; const dt=Math.min(.05,(now-last)/1000); last=now; g.clearRect(0,0,1000,562); g.fillStyle="rgba(255,255,255,.85)";
    for(const f of F){ f.y+=f.v*dt; f.x+=Math.sin(now/900+f.p)*.4; if(f.y>566){ f.y=-4; f.x=Math.random()*1000; } g.beginPath(); g.arc(f.x,f.y,f.r,0,7); g.fill(); }
    requestAnimationFrame(step); })(last);
  return ()=>{ on=false; c.remove(); }; }
function fireworks(){ const c=fxCanvas(), g=c.getContext("2d"); let on=true, last=performance.now(), parts=[], next=0;
  (function step(now){ if(!on) return; const dt=Math.min(.05,(now-last)/1000); last=now; next-=dt;
    if(next<=0){ next=.35+Math.random()*.7; const x=150+Math.random()*700, y=50+Math.random()*170, col=`hsl(${Math.random()*360} 95% 65%)`;
      for(let i=0;i<80;i++){ const a=i/60*6.283, s=60+Math.random()*90; parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:1.4,col}); } }
    g.clearRect(0,0,1000,562);
    for(const p of parts){ p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=50*dt; p.vx*=.985; p.life-=dt; g.globalAlpha=Math.max(0,p.life/1.4); g.fillStyle=p.col; g.beginPath(); g.arc(p.x,p.y,3.2,0,7); g.fill(); }
    g.globalAlpha=1; parts=parts.filter(p=>p.life>0); requestAnimationFrame(step); })(last);
  return ()=>{ on=false; c.remove(); }; }

// ---- Halloween: Franky's Jumble Words, pumpkins, and the Broomstick ----
const JUMBLE = ["PUMPKIN","GHOST","SPIDER","WITCH","CANDY","BROOM","SPOOKY","SKELETON","CAULDRON","BAT","MOON","CASTLE","MONSTER","TOMATO","GARDEN"];
const jumble = w => { let s; do s=[...w].sort(()=>Math.random()-.5).join(""); while(s===w); return s; };
let frankyN=0;
function frankyTalk(){ const w=pick(JUMBLE), j=jumble(w);
  openTalk("Franky", SNPC_SVG.franky, `${frankyN?`Word ${frankyN+1} of 3:`:"Grrr... hello! Franky loves Jumble Words. Unjumble 3 in a row and I'll give you my <b>Broomstick</b>!<br>Word 1 of 3:"}
    <div class="jumble">${[...j].map(ch=>`<b>${ch}</b>`).join("")}</div><input class="jumblein" maxlength="12" placeholder="Type the word">`, [["Guess!", ()=>{
    const g=($("talk").querySelector(".jumblein").value||"").trim().toUpperCase(), T=$("talk").querySelector(".txt");
    if(g===w){ frankyN++;
      if(frankyN>=3){ frankyN=0; const D=evData();
        if(!D.broom && !invCount("broomstick")){ D.broom=1; giveItem("broomstick"); save(); found("Franky gave you a Broomstick!","broomstick");
          T.innerHTML=`<b>${w}</b>! Three in a row! Grrr-eat! Here's my <b>Broomstick</b>. Wear it and you can fly outdoors!`; }
        else { state.orbs+=30; refreshHUD(); save(); T.innerHTML=`<b>${w}</b>! Three in a row! Have 30 orbs!`; } }
      else T.innerHTML=`<b>${w}</b>! That's right! ${3-frankyN} more to go.`; }
    else { frankyN=0; T.innerHTML=`Grrr... no, it was <b>${w}</b>. Back to word 1!`; }
    const ch=$("talk").querySelector(".ch"); ch.innerHTML=""; for(const [l,f] of [["Next word!",frankyTalk],["Bye, Franky!",closeTalk]]){ const b=document.createElement("button"); b.textContent=l; b.onclick=f; ch.appendChild(b); } }],
    ["Bye, Franky!",closeTalk]]);
  const inp=$("talk").querySelector(".jumblein"); inp.focus(); inp.onkeydown=e=>{ e.stopPropagation(); if(e.key==="Enter") $("talk").querySelector(".ch button").click(); }; }
function pumpkins(key){ if(!OUTDOOR.includes(key)) return; const D=evData(), got=(D.pump ||= {}), tag=key+today();
  for(let i=0;i<2;i++){ const [x,y]=randomFloor(key), d=document.createElement("div"); d.className="pumpkin";
    d.style.cssText=`left:${x}%;top:${y}%;width:${3.2*scaleAt(y)}%`;
    d.innerHTML=`<svg viewBox="0 0 60 50"><path d="M30 10q-2-8 4-10" stroke="#3a6a1a" stroke-width="4" fill="none"/><ellipse cx="18" cy="30" rx="14" ry="18" fill="#e8771a"/><ellipse cx="42" cy="30" rx="14" ry="18" fill="#e8771a"/><ellipse cx="30" cy="30" rx="14" ry="19" fill="#f28a2a" stroke="#a04a08" stroke-width="2"/>
      <path d="M20 26l5-6 5 6zM34 26l5-6 5 6zM20 36q10 8 24 0l-4 2-4-3-4 3-4-3-4 3z" fill="#3a1a00"/></svg><span class="tip">Trick or treat!</span>`;
    d.onclick=ev=>{ ev.stopPropagation(); if(got[tag+i]) return toast("You've had a treat from this pumpkin today.");
      got[tag+i]=1; const o=5+Math.floor(Math.random()*4)*5; state.orbs+=o; refreshHUD(); save(); toast(pick(["Treat!","Boo! Treat!","Spooky treat!"])+` +${o} orbs`); d.classList.add("hop"); };
    $("npcs").appendChild(d); } }

// ---- Thanksgiving: the Turkey's feast and fireworks ----
function turkeyTalk(){ const D=evData();
  openTalk("Turkey", SNPC_SVG.turkey, D.feast ? "Gobble gobble! Watch the fireworks over Timber Town, they go off every night!"
    : "Gobble gobble! Happy Thanksgiving! Here, take a share of the feast. And look up: there are fireworks over Timber Town!",
    [[D.feast?"Gobble gobble!":"Thank you!", ()=>{ if(!D.feast){ D.feast=1; giveItem("apple_pie"); giveItem("cookies"); state.orbs+=50; refreshHUD(); save(); found("The Turkey shared the feast! (+50 orbs)","apple_pie"); } else closeTalk(); }],
     ["Fireworks now!", ()=>{ closeTalk(); if(!fxStop) fxStop=fireworks(); }]]); }

// ---- Christmas: Santa strolls round Timber Town; in his grotto (the Tunnel) he gives one present a day ----
const SANTA_GIFTS = [{orbs:50},{orbs:80},{item:"cookies"},{item:"fruit_seed"},{item:"tea_seed"}];
const GROTTO_WAY = "My grotto is underground: go to <b>Lazy Lagoon</b>, into the <b>Cave</b>, then down to the <b>Tunnel</b>.";
function santaTalk(){ const D=evData(); if(!invCount("santa_hat") && !D.hat){ D.hat=1; giveItem("santa_hat"); save(); found("Ho ho ho! Santa gave you a Santa Hat!","santa_hat"); return; }
  openTalk("Santa", SNPC_SVG.santa, `Ho ho ho! Merry Christmas! ${GROTTO_WAY} There's a present waiting for you there ${D.day===today()?"again tomorrow":"today"}!`,
    [["Merry Christmas!",closeTalk]]); }
// the Santa painted in the Tunnel plate (rooms.js: act "santa")
function grottoSanta(){ if(curEvent()!=="christmas") return toast("Santa is having a rest after Christmas. Come back in December!");
  const D=evData();
  if(D.day===today()) return openTalk("Santa", SNPC_SVG.santa, "Ho ho ho! You've had your present today. Come back tomorrow for another!", [["Merry Christmas!",closeTalk]]);
  openTalk("Santa", SNPC_SVG.santa, "Ho ho ho! Welcome to my grotto! Have you been good this year? Of course you have! Pick a present from my sack.",
    [["Open a present!", ()=>{ D.day=today(); const g=pick(SANTA_GIFTS);
      if(g.item){ giveItem(g.item); save(); found("Santa gave you a present!",g.item); } else { state.orbs+=g.orbs; refreshHUD(); save(); found("Santa gave you a present!",null,g.orbs); } }],
     ["Merry Christmas!",closeTalk]]); }

// ---- Easter egg hunt and St Patrick's clover hunt: things hidden one per room; find them all for the prize ----
const HUNT = {easter:{n:8, what:"egg", who:"Springo", prize:"gold_egg", orbs:200, rooms:["town","market","lagoon","jungle","treetop","toptree","jigsaw","disco","corridor","cave","launchpad","paint"],
    svg:c=>`<svg viewBox="0 0 40 50"><ellipse cx="20" cy="27" rx="16" ry="21" fill="${c}" stroke="#555" stroke-width="2"/><path d="M5 24q8-6 15 0t15 0" stroke="#fff" stroke-width="3" fill="none"/><path d="M6 34q7 4 14 0t14 0" stroke="#ffe96a" stroke-width="3" fill="none"/></svg>`,
    hi:"Hello! I've hidden 8 Easter eggs all over the world. Find every one and I'll give you a Golden Egg!", thanks:"Hooray, you found all my eggs! Here's your Golden Egg!"},
  stpatrick:{n:5, what:"clover", who:"Mr O'Leafy", prize:null, orbs:250, rooms:["town","market","lagoon","jungle","treetop","toptree","garden","launchpad","boatdrop"],
    svg:()=>`<svg viewBox="0 0 40 50"><path d="M20 30q2 10-4 18" stroke="#2a7a1a" stroke-width="3" fill="none"/>${[0,90,180,270].map(a=>`<path d="M20 26c-10-12-16 2-6 6 4 2 6-2 6-6z" fill="#3cbf2a" stroke="#1a6a10" stroke-width="1.5" transform="rotate(${a} 20 26)"/>`).join("")}</svg>`,
    hi:"Top o' the mornin'! I've lost my 5 lucky four-leaf clovers somewhere in the world. Find them for me and there's a pot of orbs in it for you!", thanks:"Me lucky clovers! Ye found them all! Here's me pot of gold: 250 orbs!"}};
function huntState(ev){ const D=evData(); if(!D.hunt){ const H=HUNT[ev], rs=[...H.rooms].sort(()=>Math.random()-.5).slice(0,H.n);
    D.hunt={rooms:rs, at:{}, got:[]}; save(); } return D.hunt; }
function huntPlace(ev,key){ const D=evData(); if(!D.hunt||D.done) return; const S=D.hunt; if(!S.rooms.includes(key)||S.got.includes(key)) return;
  const H=HUNT[ev], [x,y]=S.at[key] ||= randomFloor(key), d=document.createElement("div"); d.className="shunt"; save();
  d.style.cssText=`left:${x}%;top:${y}%;width:${2.4*scaleAt(y)}%`; d.innerHTML=H.svg(pick(["#ff8fb0","#7ad0ff","#b48aff","#9be07a","#ffd84a"]));
  d.onclick=e=>{ e.stopPropagation(); S.got.push(key); save(); d.classList.add("got"); setTimeout(()=>d.remove(),600);
    toast(S.got.length>=H.n ? `You found all ${H.n}! Go back to ${H.who}.` : `You found a${H.what==="egg"?"n":""} ${H.what}! ${S.got.length}/${H.n}`); };
  $("npcs").appendChild(d); }
function huntTalk(ev){ const H=HUNT[ev], N=SEASON_NPC[ev], D=evData(), S=huntState(ev);
  if(D.done) return openTalk(N.name, SNPC_SVG[N.who], "Thank you again! You're a star.", [["Bye!",closeTalk]]);
  if(S.got.length>=H.n) return openTalk(N.name, SNPC_SVG[N.who], H.thanks, [["Thank you!", ()=>{ D.done=1; state.orbs+=H.orbs; refreshHUD();
    if(H.prize){ giveItem(H.prize); found(`${N.name} gave you a prize! (+${H.orbs} orbs)`, H.prize); } else { found(`${N.name} gave you a pot of orbs!`, null, H.orbs); } save(); }]]);
  openTalk(N.name, SNPC_SVG[N.who], `${H.hi}<br><small>Found so far: ${S.got.length}/${H.n}.${S.got.length?"":" Hint: look in "+ROOMS[S.rooms[0]].name+"!"}</small>`, [["I'll find them!",closeTalk]]); }

// ---- Spring: Alice Greenfingers ----
const ALICE_TIPS = ["Water your plants when you see the drop: thirsty plants stop growing!","Bee Seeds are very rare. Pets sometimes dig them up!",
  "Costume seeds take a while to grow, but they're worth the wait.","Furniture grows in your garden too. Then put it in your house from Storage!"];
function aliceTalk(){ const D=evData();
  openTalk("Alice Greenfingers", SNPC_SVG.alice, `Hello, petal! Spring is here. ${pick(ALICE_TIPS)}${D.seed?"":" And here, take a seed from my basket!"}`,
    [[D.seed?"Thanks, Alice!":"Thank you!", ()=>{ if(!D.seed){ D.seed=1; const s=pick(SEEDS()); giveItem(s); save(); found("Alice gave you a seed!", s); } else closeTalk(); }],
     ["Another tip!", aliceTalk]]); }
