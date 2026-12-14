// Launch Pad fuel (as in the gameplay video): fuel plants grow on the grass. Walk to one to pick it up
// ("You picked up a fuel plant!"); a power meter swings up and down beside you. Click the nest on the old stump
// to throw: the right power (the green band, further away = more power) lands it in the nest, scores orbs
// ("Total Score: +8") and the fuel runs down the pipes into the rocket's tank of that colour.
// Two other players (LILACBONDI and FAIRWOOD, from the Top Players board) pick fuel plants and throw too. Like the Rock
// Heights mural, it's a team game: when all three tanks are full the best throwers get 1st / 2nd / 3rd and the rocket is
// READY for LP_READY seconds. Wear a Space Suit, click the rocket and you climb aboard: Jet Mission opens full screen
// (like Busy Bee), and when you land you crash down beside the old rocket on Moonbase Alfalfa.
const FUEL_COLS = {orange:["#ffb347","#ff7a00","#a84400"], purple:["#e3a6ff","#a020f0","#5a0a8a"], green:["#d6ff8a","#7ad61e","#3d7a08"]};
const FUEL_TANKS = {orange:[784,172,809,250], purple:[860,168,891,252], green:[940,174,962,250]};   // view px of each glass tank
const FUEL_NEST = [365,182,428,218], FUEL_PIPE = [[396,232],[452,262],[515,262],[600,238],[640,205],[700,196],[760,206]];
const fuel = {orange:0, purple:0, green:0};    // thirds filled
let fuelHeld=null, fuelT0=0, fuelLoop=0, fuelPlants=[];
const LP_BOTS=[{name:"LILACBONDI", kid:null}, {name:"FAIRWOOD", kid:"bear"}], LP_READY=30, lpScore={};
let lp=null, rocketReadyUntil=0;
const vpx = (x,y) => [x/10, y/5.625];
const lpOn = () => { try { return !!(NET.on && NET.me && NET.ws); } catch { return false; } };   // online: the server's Launch Pad (net.js loads after this)

function enterLaunchPad(on){ cancelAnimationFrame(fuelLoop); fuelHeld=null; fuelPlants.forEach(p=>clearTimeout(p.t)); fuelPlants=[];
  if(lp){ clearInterval(lp.loop); lp=null; }
  if(!on) return; const np=$("npcs");
  for(const [c,[x1,y1,x2,y2]] of Object.entries(FUEL_TANKS)){ const d=document.createElement("i"); d.className="fueltank"; d.dataset.c=c;
    const X=x1/10, Y=y1/5.625, W=(x2-x1)/10, H=(y2-y1)/5.625;
    d.style.cssText=`left:${X}%;top:${Y}%;width:${W}%;height:${H}%;background-image:url(assets/${ROOMS.launchpad.img}${BUST});background-size:${10000/W}% ${10000/H}%;background-position:${X/(100-W)*100}% ${Y/(100-H)*100}%`;
    np.appendChild(d); }
  const nest=document.createElement("div"); nest.className="fuelnest"; const [a,b,c2,d2]=FUEL_NEST;
  nest.style.cssText=`left:${a/10}%;top:${b/5.625}%;width:${(c2-a)/10}%;height:${(d2-b)/5.625}%`;
  nest.innerHTML=`<span class="tip">Holding a fuel plant? Click anywhere to throw it into the nest!</span>`; nest.onclick=ev=>{ ev.stopPropagation(); throwFuel(); }; np.appendChild(nest);
  if(!lpOn()) for(let i=0;i<4;i++) growFuelPlant(i*400);   // online the server sends its plants
  showTanks();
  lp={bots:LP_BOTS.map((b,i)=>Object.assign(makeBot(b,i),{x:i?72:24, y:i?70:80, next:Date.now()+2500+i*2000, held:null})), loop:setInterval(lpTick,60)};
  lp.bots.forEach(placeBot);
  if(Date.now()<rocketReadyUntil) showReady(); }
function showTanks(){ for(const t of document.querySelectorAll(".fueltank")) t.style.clipPath=`inset(0 0 ${fuel[t.dataset.c]/3*100}% 0)`; }   // the grey cover shrinks as the tank fills

function fuelPlantSVG(c){ const [l,m,d]=FUEL_COLS[c], id="fp"+Math.random().toString(36).slice(2,7);
  return `<svg viewBox="0 0 40 60"><defs><radialGradient id="${id}" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="${l}"/><stop offset=".6" stop-color="${m}"/><stop offset="1" stop-color="${d}"/></radialGradient></defs>
   <path d="M20 58V30" stroke="#3d7a1a" stroke-width="3"/><path d="M20 50q-12-2-15-10 10 0 15 8zM20 46q12-2 15-10-10 0-15 8z" fill="#5aa829" stroke="#2d5e12" stroke-width="1"/>
   <circle cx="20" cy="20" r="13" fill="url(#${id})" stroke="${d}" stroke-width="1.2"/><ellipse cx="15" cy="14" rx="5" ry="3" fill="#fff" opacity=".55" transform="rotate(-30 15 14)"/></svg>`; }
function growFuelPlant(delay){ const slot={t:0}; fuelPlants.push(slot);
  slot.t=setTimeout(()=>{ if(state.room!=="launchpad") return; const [x,y]=randomFloor("launchpad");
    addFuelPlant({id:"l"+Math.random(), x, y, c:["orange","purple","green"][Math.floor(Math.random()*3)]}); }, delay); }
function addFuelPlant({id,x,y,c}){ if(state.room!=="launchpad") return;
    const s=scaleAt(y), w=2.6*s/.62, d=document.createElement("div"); d.className="fuelplant grow"; d.innerHTML=fuelPlantSVG(c)+`<span class="tip">Fuel plant</span>`;
    d.style.cssText=`left:${x-w/2}%;top:${y-w*1.5*1.78}%;width:${w}%`; d._fp={x,y,c,id};
    d.onclick=ev=>{ ev.stopPropagation(); if(fuelHeld) return toast("You're already holding a fuel plant! Throw it into the nest on the stump.");
      state.tx=x; state.ty=y; const t0=Date.now();
      const wt=setInterval(()=>{ const near=Math.hypot(state.x-x,state.y-y)<2.5; if(!d.isConnected||near||Date.now()-t0>4000||state.tx!==x){ clearInterval(wt);
        if(near && d.isConnected && !fuelHeld){ if(lpOn()) return netSend({t:"fpick", id});   // the server says if you got it first
          d.remove(); pickFuel(c); growFuelPlant(5000+Math.random()*4000); } } },60); };
    $("npcs").appendChild(d); }

function pickFuel(c){ fuelHeld=c; fuelT0=performance.now(); banner("You picked up a fuel plant! Click anywhere to throw it");
  state.tx=state.x; state.ty=state.y; state.path=null;   // you stand still while you hold it
  const np=$("npcs"), b=document.createElement("i"); b.className="fuelball held"; b.style.background=ballBG(c); np.appendChild(b);
  const m=document.createElement("div"); m.className="fuelmeter"; m.innerHTML=`<i class="band"></i><i class="fill"></i><b></b>`; np.appendChild(m);
  const tick=now=>{ if(!fuelHeld||state.room!=="launchpad"){ b.remove(); m.remove(); return; }
    const h=avatarH(state.y), p=fuelPower(now), need=fuelNeed();
    b.style.left=(state.x+state.facing*1.2)+"%"; b.style.top=(state.y-h*.5)+"%"; b.style.width=(1.6*scaleAt(state.y)/.62)+"%";
    m.style.left=(state.x+2.6*scaleAt(state.y)/.62)+"%"; m.style.top=(state.y-h*.95)+"%"; m.style.height=(h*.85)+"%";
    m.querySelector(".fill").style.height=(p*100)+"%"; const band=m.querySelector(".band"); band.style.bottom=((need-.13)*100)+"%"; band.style.height="26%";
    fuelLoop=requestAnimationFrame(tick); };
  fuelLoop=requestAnimationFrame(tick); }
const fuelPower = now => .5-.5*Math.cos((now-fuelT0)/1000*Math.PI*1.25);      // swings 0 -> 1 -> 0 every 1.6 s
function fuelNeed(){ const nx=(FUEL_NEST[0]+FUEL_NEST[2])/20, ny=(FUEL_NEST[1]+FUEL_NEST[3])/11.25;
  return Math.max(.25, Math.min(.92, .18+Math.hypot(state.x-nx,(state.y-ny)*.5625)/75)); }
const ballBG = c => `radial-gradient(circle at 35% 30%, ${FUEL_COLS[c][0]}, ${FUEL_COLS[c][1]} 55%, ${FUEL_COLS[c][2]})`;

function throwFuel(){ if(!fuelHeld) return toast("Pick up a fuel plant first, then throw it into the nest!");
  if(Date.now()<rocketReadyUntil){ fuelHeld=null; if(lpOn()) netSend({t:"fthrow", ok:false, off:0, p:0, x:state.x, y:state.y});   // drop it, so you can walk to the rocket
    return toast("The rocket is already full! You put your fuel plant down. Climb aboard before it takes off!"); }
  const c=fuelHeld, p=fuelPower(performance.now()), need=fuelNeed(), off=p-need, ok=Math.abs(off)<.13; fuelHeld=null;
  setView("back"); state.facing = (FUEL_NEST[0]+FUEL_NEST[2])/20<state.x?-1:1;
  flyFuel(c, state.x, state.y, ok, off, p, "You");
  if(lpOn()) netSend({t:"fthrow", ok, off, p, x:state.x, y:state.y}); }
// a fuel ball flies from (fx,fy) (the thrower's feet) towards the nest; in, it runs down the pipes into its tank
function flyFuel(c, fx, fy, ok, off, p, who){
  const [nx,ny]=vpx((FUEL_NEST[0]+FUEL_NEST[2])/2,FUEL_NEST[1]+12), h=avatarH(fy), sx=fx, sy=fy-h*.6;
  const ex = ok ? nx : sx+(nx-sx)*(1+off*1.4), ey = ok ? ny : Math.min(96, ny+(fy-ny)*Math.max(0,-off)*1.2+ (off>0?-4:6));
  const b=document.createElement("i"); b.className="fuelball"; b.style.background=ballBG(c); b.style.width=(1.6*scaleAt(fy)/.62)+"%"; $("npcs").appendChild(b);
  tween(700, t=>{ const x=sx+(ex-sx)*t, y=sy+(ey-sy)*t-Math.sin(t*Math.PI)*(18+20*p); b.style.left=x+"%"; b.style.top=y+"%"; }, ()=>{
    if(!ok){ b.classList.add("pop"); setTimeout(()=>b.remove(),400);
      return who==="You" && toast(off<0 ? "Too short! Pick another fuel plant and throw harder." : "Too far! Pick another fuel plant and throw softer."); }
    const pts=10-Math.min(5,Math.round(Math.abs(off)*40)); if(!lpOn()) lpScore[who]=(lpScore[who]||0)+1;
    if(who==="You"){ state.orbs+=pts; refreshHUD(); save(); banner("Total Score: +"+pts); stat("fuel"); }
    const pl=document.createElement("div"); pl.className="plus"; pl.textContent=who==="You"?"+"+pts:"in!"; pl.style.left=nx+"%"; pl.style.top=(ny-6)+"%"; $("npcs").appendChild(pl); setTimeout(()=>pl.remove(),1200);
    // down the trunk and along the pipes to the rocket
    const [tx1,ty1,tx2]=FUEL_TANKS[c], path=[...FUEL_PIPE,[(tx1+tx2)/2,ty1+30]].map(([x,y])=>vpx(x,y)); b.classList.add("small");
    tween(1400, t=>{ const f=t*(path.length-1), i=Math.min(path.length-2,Math.floor(f)), u=f-i, [x0,y0]=path[i], [x1,y1]=path[i+1];
      b.style.left=(x0+(x1-x0)*u)+"%"; b.style.top=(y0+(y1-y0)*u)+"%"; }, ()=>{ b.remove(); if(state.room!=="launchpad") return;
      if(Date.now()<rocketReadyUntil || lpOn()) return;   // online the server fills the tanks for everyone
      fuel[c]=Math.min(3,fuel[c]+1); showTanks(); if(Object.values(fuel).every(v=>v>=3)) rocketReady(); }); }); }

// ---- the other throwers: walk to a fuel plant, pick it, walk to a throwing spot, turn to the nest and throw ----
function lpTick(){ if(!lp||traveling) return; const now=Date.now();
  for(const b of lp.bots){
    if(b.ball){ b.ball.style.left=(b.x+b.face*1.2)+"%"; b.ball.style.top=(b.y-avatarH(b.y)*.5)+"%"; }
    if(b.tx!==null){ const dx=b.tx-b.x, dy=b.ty-b.y, d=Math.hypot(dx,dy);
      if(d>.5){ const sp=Math.min(d,.7); b.x+=dx/d*sp; b.y+=dy/d*sp; if(Math.abs(dx)>.2) b.face=dx<0?-1:1;
        botView(b, Math.abs(dx)>Math.abs(dy)*.8?"side":dy<0?"back":"front"); b.el.classList.add("walk"); }
      else { b.tx=null; b.el.classList.remove("walk"); botArrive(b, now); }
      placeBot(b); continue; }
    if(now<b.next || lpOn()) continue;
    if(now<rocketReadyUntil){ b.next=now+3000; continue; }
    if(!b.held){ const ps=[...document.querySelectorAll(".fuelplant")].filter(p=>p._fp&&!p._claimed);
      if(!ps.length){ b.next=now+1500; continue; }
      const p=pick(ps); p._claimed=b; b.goal=p; b.tx=p._fp.x; b.ty=p._fp.y; }
    else { let x, y, n=0; do { x=18+Math.random()*50; y=60+Math.random()*24; } while(!inPoly(x,y,ROOMS.launchpad.walk) && ++n<30);
      b.goal="throw"; b.tx=x; b.ty=y; } } }
function botArrive(b, now){ if(lpOn()) return botView(b,"back");
  if(b.goal==="throw"){ botView(b,"back"); b.face=(FUEL_NEST[0]+FUEL_NEST[2])/20<b.x?-1:1; b.next=now+4000+Math.random()*4000;
    const me=lp; setTimeout(()=>{ if(lp!==me||!b.held) return; const ok=Math.random()<.7, off=ok?(Math.random()-.5)*.12:(Math.random()<.5?-.3:.3);
      b.ball?.remove(); b.ball=null; flyFuel(b.held, b.x, b.y, ok, off, .55, b.name); b.held=null; }, 800); return; }
  const p=b.goal; b.next=now+500;
  if(p&&p.isConnected){ p.remove(); b.held=p._fp.c; growFuelPlant(5000+Math.random()*4000);
    b.ball=document.createElement("i"); b.ball.className="fuelball held"; b.ball.style.background=ballBG(b.held); b.ball.style.width=(1.6*scaleAt(b.y)/.62)+"%"; $("npcs").appendChild(b.ball); } }

// ---- all three tanks full: places, then the rocket idles, ready to board, for LP_READY seconds ----
function rocketReady(netRanks, readyIn){ rocketReadyUntil=Date.now()+(readyIn ?? LP_READY*1000);
  const order=Object.entries(lpScore).sort((a,b)=>b[1]-a[1]), rank=netRanks ? netRanks[NET.me]||0 : order.findIndex(([w])=>w==="You")+1, bonus={1:30,2:20,3:10}[rank]||0;
  for(const k in lpScore) delete lpScore[k];
  if(bonus){ state.orbs+=bonus; refreshHUD(); save(); }
  banner(rank ? `Rocket fuelled! You came ${["","1st","2nd","3rd"][rank]}!`+(bonus?` +${bonus} orbs`:"") : "Rocket fuelled! Well thrown, everyone!");
  setTimeout(()=>toast("The rocket is ready! Wear your Space Suit and click the rocket to climb aboard, before it takes off!"),1200);
  showReady(); }
function showReady(){ const np=$("npcs");
  const f=document.createElement("div"); f.className="rocketfire idle"; np.appendChild(f);
  const n=document.createElement("div"); n.className="mcount lpcount"; np.appendChild(n);
  const tick=()=>{ if(!f.isConnected) return; const left=Math.ceil((rocketReadyUntil-Date.now())/1000);
    if(left>0){ n.textContent=left; return setTimeout(tick,250); }
    n.remove(); f.classList.remove("idle"); document.querySelector("#room").classList.add("shake");      // off it goes, without you
    banner("3... 2... 1... The rocket took off without you!");
    setTimeout(()=>{ document.querySelector("#room").classList.remove("shake"); f.classList.add("out"); setTimeout(()=>f.remove(),800);
      for(const k in fuel) fuel[k]=0; showTanks(); }, 3000); };
  tick(); }

// ---- online: the server's plants, helpers, tanks and rocket (server.js fpick / fthrow / lp) ----
function netLP(m){ if(state.room!=="launchpad" || !lp) return;
  const bot = n => lp.bots.find(b => b.name===n), holdBall = (b, c) => { b.ball?.remove(); b.held=c; b.ball=null; if(!c) return;
    b.ball=document.createElement("i"); b.ball.className="fuelball held"; b.ball.style.background=ballBG(c); b.ball.style.width=(1.6*scaleAt(b.y)/.62)+"%"; $("npcs").appendChild(b.ball); };
  if(m.t==="lp"){ Object.assign(fuel, m.fuel); showTanks(); document.querySelectorAll(".fuelplant").forEach(p=>p.remove()); m.plants.forEach(addFuelPlant);
    m.bots.forEach(s => { const b=bot(s.name); if(!b) return; b.x=s.x; b.y=s.y; b.tx=null; holdBall(b, s.held); placeBot(b); });
    if(m.readyIn>0 && !document.querySelector(".rocketfire")){ rocketReadyUntil=Date.now()+m.readyIn; showReady(); } return; }
  if(m.t==="fplant") return addFuelPlant(m.p);
  if(m.t==="fpicked"){ [...document.querySelectorAll(".fuelplant")].find(p=>p._fp&&p._fp.id===m.id)?.remove();
    if(m.who===NET.me) return pickFuel(m.c); const b=bot(m.who); if(b) holdBall(b, m.c); return; }
  if(m.t==="fbot"){ const b=bot(m.who); if(b){ b.tx=m.x; b.ty=m.y; } return; }
  if(m.t==="fthrow"){ const b=bot(m.who); if(b){ holdBall(b, null); botView(b,"back"); b.face=(FUEL_NEST[0]+FUEL_NEST[2])/20<b.x?-1:1; placeBot(b); }
    return flyFuel(m.c, m.x, m.y, m.ok, m.off, m.p, m.who); }
  if(m.t==="fuel"){ Object.assign(fuel, m.fuel); return showTanks(); }
  if(m.t==="lpready"){ Object.assign(fuel, m.fuel); showTanks(); rocketReady(m.ranks, m.readyIn); } }
// holding a fuel plant you stand still: your next click anywhere in the room throws it (the meter says how hard)
document.addEventListener("click", e=>{ if(state.room!=="launchpad" || !fuelHeld || traveling || !e.target.closest("#room")) return;
  if(e.target.closest(".panel-float,#talk,#shop,#ask,#found,#inv,.drop,#pcard,#hudbar")) return;
  e.stopPropagation(); e.preventDefault(); throwFuel(); }, true);
// ---- climbing aboard: you walk to the rocket (it's a walk-to exit), climb up into it, and Jet Mission starts ----
function boardRocket(){
  if(Date.now()>rocketReadyUntil) return toast("The rocket has no fuel! Throw fuel plants into the nest on the stump, with everyone, until all three tanks are full.");
  if(state.wearing!=="space_suit") return toast("You need a Space Suit to ride the rocket! Grow one from a Space Seed at Alf's Shop, then wear it.");
  rocketReadyUntil=0; for(const k in fuel) fuel[k]=0; traveling=true;
  document.querySelectorAll(".lpcount").forEach(e=>e.remove());
  const av=$("avatar"), x0=state.x, y0=state.y, x1=86.8, y1=30; setView("back");
  tween(1100, t=>{ state.x=state.tx=x0+(x1-x0)*t; state.y=state.ty=y0+(y1-y0)*t; av.style.opacity=1-t*t; }, ()=>{
    document.querySelector(".rocketfire")?.classList.remove("idle"); document.querySelector("#room").classList.add("shake");
    setTimeout(()=>{ document.querySelector("#room").classList.remove("shake"); av.style.opacity=""; traveling=false; showTanks(); openJetRide(); }, 900); }); }

// Jet Mission, full screen like Busy Bee. "Land on the Moon" ends it: the orbs you earned flying, then the rocket
// comes down beside the crashed one on Moonbase Alfalfa.
let jetT0=0;
function openJetRide(){ closePanels(); circleWipe(()=>{ const o=$("jetov"); o.classList.remove("hidden"); const box=o.querySelector(".bbstage"), r=o.getBoundingClientRect(), k=Math.min(r.width/650, r.height/460);
    box.style.width=650*k+"px"; box.style.height=460*k+"px"; box.querySelectorAll("ruffle-player").forEach(p=>p.remove()); jetT0=Date.now();
    withRuffle(()=>{ const p=window.RufflePlayer.newest().createPlayer(); box.prepend(p); p.volume=state.sound?1:0;
      p.load({url:GAMES.jet.swf, autoplay:"on", unmuteOverlay:"hidden", splashScreen:false}).then(()=>{
        const press=()=>{ const t=p.shadowRoot&&p.shadowRoot.querySelector("canvas")||p, rr=p.getBoundingClientRect(), cx=rr.left+.5*rr.width, cy=rr.top+.42*rr.height;   // skip the title card: PLAY NOW!
          for(const ty of ["pointermove","pointerdown","pointerup"]) t.dispatchEvent(new PointerEvent(ty,{bubbles:true,clientX:cx,clientY:cy,pointerId:1,pointerType:"mouse",isPrimary:true,button:0,buttons:ty==="pointerdown"?1:0})); };
        [900,1700].forEach(ms=>setTimeout(()=>{ if(!o.classList.contains("hidden")) press(); },ms)); }); }); }, ()=>{}); }
function landJet(){ const o=$("jetov"); if(o.classList.contains("hidden")||traveling) return; const got=playPay(jetT0); jetT0=0; traveling=true;
  rocketFlight(()=>{ o.querySelectorAll("ruffle-player").forEach(p=>p.remove()); o.classList.add("hidden"); enterRoom("moonbase");
    state.x=state.tx=52; state.y=state.ty=62; }, ()=>{ traveling=false;
    document.querySelector("#room").classList.add("shake"); setTimeout(()=>document.querySelector("#room").classList.remove("shake"),500);
    for(let i=0;i<12;i++){ const p=document.createElement("i"); p.className="dirt"; p.style.left=(52+Math.random()*8-4)+"%"; p.style.top="60%";
      p.style.setProperty("--dx",(Math.random()*8-4)+"cqw"); $("npcs").appendChild(p); setTimeout(()=>p.remove(),700); }
    toast("BUMP! You crash-landed next to the old rocket on Moonbase Alfalfa!"+(got?` +${got} orbs from your Jet Mission`:"")); }); }

// the room's message plank, as in the video ("You picked up a fuel plant!", "Total Score: +8")
function banner(text){ let b=document.querySelector(".mbanner.fuelmsg"); if(!b){ b=document.createElement("div"); b.className="mbanner fuelmsg"; $("room").appendChild(b); }
  b.textContent=text; b.classList.remove("show"); void b.offsetWidth; b.classList.add("show"); clearTimeout(b._h); b._h=setTimeout(()=>b.classList.remove("show"),2400); }
