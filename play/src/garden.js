// Your Garden, as in the original: the wooden toolbar along the bottom (selected seed, shears, move, watering can,
// seeds, lock). Plant a seed on the grass; it grows through stages (seed, sprout, bud, grown), and each stage needs
// watering first. Seeds take 30 seconds to 30 minutes (ITEMS[seed].grow). A grown plant holds its item until you clip
// it with the shears ("You found an item!"); the plant stays, and you can rewater it to grow another. Decorative seeds
// grow plants that stay in your garden. Move a plant onto the compost box to recycle it (+25 orbs).
const TB = {w:940, h:166, cy:95, r:62, cx:[96,251,396,541,686,831]};  // button circles in garden_toolbar.png
const TOOLS = ["slot","cut","move","water","seeds","lock"];
const TOOL_TIP = {slot:"Selected seed", cut:"Shears: pick a grown plant", move:"Move a plant (or put it on the compost)", water:"Watering can", seeds:"Seeds: choose one to plant", lock:"Lock / unlock your garden"};
const CAT_COL = {Food:"#e8402a", Furniture:"#d0944f", Pets:"#a27bff", Decorative:"#ff6fae", Costume:"#e65aa8"};
const COMPOST_ORBS = 25;
let gtool=null, gseed=null, gmoving=null;
const stageMs = p => (ITEMS[p.seed]?.grow || 3*M) / 3;
const lookOf = p => ITEMS[p.seed]?.look || "crop";
const plantName = p => (ITEMS[p.seed]?.name||"Seed").replace(/ Seed$/,"")+" Plant";

// ---- plant pictures, stage by stage ----
const DIRT=`<ellipse cx="50" cy="94" rx="20" ry="5.5" fill="#5e3c1e"/><ellipse cx="50" cy="92.5" rx="16" ry="3.6" fill="#7d5233"/>`;
const LEAVES=(y,s=1)=>`<g fill="#6fbf3a" stroke="#3b7a1c" stroke-width="1.4"><path d="M50 ${y}c-6-${8*s} -${20*s} -${10*s} -${24*s} -${2*s} ${6*s} ${6*s} ${16*s} ${7*s} ${24*s} ${2*s}z"/><path d="M50 ${y}c6-${8*s} ${20*s} -${10*s} ${24*s} -${2*s} -${6*s} ${6*s} -${16*s} ${7*s} -${24*s} ${2*s}z"/></g>`;
const SPROUT=c=>`${DIRT}<path d="M50 92q0-7 1-10" stroke="#3b7a1c" stroke-width="2.5" fill="none"/><g fill="#7cc94a" stroke="#3b7a1c" stroke-width="1"><ellipse cx="45" cy="82" rx="5" ry="2.6" transform="rotate(20 45 82)"/><ellipse cx="56" cy="81" rx="5" ry="2.6" transform="rotate(-20 56 81)"/></g><circle cx="51" cy="80" r="2.6" fill="${c}"/>`;
// the striped bud of the Hat Plant (pink with white stripes), small then tall
const BUD=(h,c)=>`<path d="M50 92V${92-h*.25}" stroke="#3b7a1c" stroke-width="3"/>${LEAVES(90,.8)}
  <g transform="translate(50 ${92-h*.25}) scale(${h/60})"><path d="M0 0c-14 0-16-22-12-34 4-10 8-12 12-14 4 2 8 4 12 14 4 12 2 34-12 34z" fill="${c}" stroke="#7a2a48" stroke-width="2"/>
  <g stroke="#fff" stroke-width="3" fill="none" opacity=".85"><path d="M-12-26q12 6 24 0"/><path d="M-13-16q13 6 26 0"/><path d="M-11-6q11 5 22 0"/></g>
  <ellipse cx="0" cy="-46" rx="6" ry="3" fill="#5a1a30"/></g>`;
function plantSVG(p){ const st=p.stage, look=lookOf(p), it=ITEMS[p.seed]||{}, c=CAT_COL[it.cat]||"#ff6fae";
  const svg=b=>`<svg viewBox="0 0 100 100" overflow="visible">${b}</svg>`;
  if(st===0) return svg(SPROUT(c));
  if(look==="head"){
    if(st===1) return svg(DIRT+BUD(26,"#f07aa8"));
    if(st===2) return svg(DIRT+BUD(52,"#f07aa8"));
    return svg(DIRT+`<path d="M50 92V70" stroke="#3b7a1c" stroke-width="3.5"/>${LEAVES(90,1)}
      <path d="M20 58c4 14 16 18 30 18s26-4 30-18c-8 4-16 6-30 6s-22-2-30-6z" fill="#a8326e" stroke="#5a1a38" stroke-width="2"/>
      <path d="M22 56c-6-8 6-14 14-8 2-10 26-10 28 0 8-6 20 0 14 8-8 6-48 6-56 0z" fill="#c6458a" stroke="#5a1a38" stroke-width="2"/>
      <ellipse cx="50" cy="40" rx="13" ry="17" fill="#f5d3a6" stroke="#9a6a3a" stroke-width="2"/><ellipse cx="45" cy="33" rx="4" ry="6" fill="#fff" opacity=".35"/>`); }
  if(look.startsWith("deco:")){ const k=look.slice(5);
    if(st===1) return svg(DIRT+`<path d="M50 92V80" stroke="#3b7a1c" stroke-width="3"/>`+LEAVES(84,.7));
    if(st===2) return svg(DIRT+`<path d="M50 92V64" stroke="#3b7a1c" stroke-width="3.5"/>`+LEAVES(88,1)+LEAVES(76,.7)+`<ellipse cx="50" cy="58" rx="7" ry="10" fill="${DECO_BUD[k]||c}" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>`);
    return svg(DECO[k]||DECO.poppy); }
  const leaf="#4f9a2c", dk="#2f6a1a";
  if(st===1) return svg(DIRT+`<path d="M50 92q-1-16 1-26" stroke="${dk}" stroke-width="3.5" fill="none"/>`+LEAVES(78,.9));
  if(st===2) return svg(DIRT+`<path d="M50 92q-2-24 0-46" stroke="${dk}" stroke-width="4" fill="none"/>`+LEAVES(82,1)+LEAVES(68,.8)+
    `<path d="M50 18c11 6 13 22 0 30-13-8-11-24 0-30z" fill="${c}" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>`);
  return svg(DIRT+`<path d="M50 92V60" stroke="${dk}" stroke-width="5"/>
    ${[[-30,72],[30,72],[-22,58],[22,58],[0,52]].map(([dx,y])=>`<path d="M50 ${y+6}c${dx*.5} -16 ${dx*1.1} -12 ${dx*1.2} -2c${-dx*.4} 8 ${-dx*.9} 8 ${-dx*1.2} 2z" fill="${leaf}" stroke="${dk}" stroke-width="1.5"/>`).join("")}
    <ellipse cx="50" cy="58" rx="26" ry="12" fill="${c}" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/><ellipse cx="50" cy="55" rx="17" ry="6" fill="rgba(255,255,255,.35)"/>`); }
// decorative plants, grown (like the ones in the video's garden)
const DECO_BUD = {poppy:"#e0302a", stars:"#4fd8e0", sun:"#ffd21e", eye:"#d8262a", bloom:"#9b4be0", pond:"#5ab0e8"};
const DECO_SIZE = {pond:17, stars:9, sun:12, eye:9, bloom:10, poppy:9};
const star=(x,y,r)=>`<path d="${Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5, q=i%2?r*.45:r; return (i?"L":"M")+(x+Math.cos(a)*q).toFixed(1)+" "+(y+Math.sin(a)*q).toFixed(1);}).join("")}z" fill="#4fd8e0" stroke="#1d8a9a" stroke-width="1.2" stroke-linejoin="round"/>`;
const DECO = {
 poppy:`${DIRT}<g fill="#4f9a2c" stroke="#2f6a1a" stroke-width="1.2"><ellipse cx="50" cy="80" rx="26" ry="12"/><ellipse cx="38" cy="70" rx="14" ry="10"/><ellipse cx="62" cy="70" rx="14" ry="10"/><ellipse cx="50" cy="62" rx="14" ry="10"/></g>
   ${[[34,66],[52,56],[66,68],[44,78],[60,80],[30,80]].map(([x,y])=>`<g transform="translate(${x} ${y})"><circle r="6.5" fill="#e0302a" stroke="#7a1010" stroke-width="1"/><circle r="2.2" fill="#2a1408"/></g>`).join("")}`,
 stars:`${DIRT}<g stroke="#3b7a1c" stroke-width="2"><path d="M50 92 34 66M50 92V58M50 92l18-26M50 92 26 80M50 92l24-12"/></g>${[[34,62,9],[50,52,10],[68,62,9],[26,78,8],[74,78,8],[50,74,8]].map(a=>star(...a)).join("")}`,
 sun:`${DIRT}<g fill="#f2c41a" stroke="#9a7400" stroke-width="1.4" stroke-linejoin="round">${[-80,-55,-30,-8,12,35,58,82,-100,-125,-150,170].map(a=>`<path d="M50 84 L${50+Math.cos(a*Math.PI/180)*44} ${84+Math.sin(a*Math.PI/180)*30} L${50+Math.cos((a+9)*Math.PI/180)*16} ${84+Math.sin((a+9)*Math.PI/180)*12}z"/>`).join("")}</g><ellipse cx="50" cy="84" rx="10" ry="6" fill="#c98a00"/>`,
 eye:`${DIRT}<path d="M44 92c0-18 2-30 6-34 4 4 6 16 6 34z" fill="#7cc94a" stroke="#3b7a1c" stroke-width="1.6"/><g fill="#7cc94a" stroke="#3b7a1c" stroke-width="1.4"><path d="M44 88c-10-2-14-8-12-12 6 0 10 4 12 12z"/><path d="M56 88c10-2 14-8 12-12-6 0-10 4-12 12z"/></g>
   <path d="M16 50c0-22 68-22 68 0-10 8-58 8-68 0z" fill="#d8262a" stroke="#6e0a0a" stroke-width="2"/><g fill="#fff"><circle cx="30" cy="40" r="4"/><circle cx="48" cy="33" r="5"/><circle cx="66" cy="40" r="4"/></g>
   <g class="eyeball"><circle cx="50" cy="66" r="9" fill="#fff" stroke="#333" stroke-width="1.5"/><circle cx="51" cy="66" r="4.5" fill="#2c7be0"/><circle cx="51" cy="66" r="2" fill="#111"/></g>`,
 bloom:`${DIRT}<path d="M50 92V52" stroke="#2f6a1a" stroke-width="4"/>${LEAVES(88,1.1)}${LEAVES(74,.8)}<g transform="translate(50 40)" stroke="#5a1a80" stroke-width="1.5">${[0,60,120,180,240,300].map(a=>`<ellipse cx="0" cy="-15" rx="10" ry="16" fill="#9b4be0" transform="rotate(${a})"/>`).join("")}<circle r="9" fill="#ffd21e" stroke="#9a7400"/></g>`,
 pond:`<ellipse cx="50" cy="80" rx="49" ry="17" fill="#8a7a6a" stroke="#5a4a3a" stroke-width="2"/>${[8,24,42,60,78,92].map((x,i)=>`<ellipse cx="${x}" cy="${80+(i%2?12:-11)*Math.sin(x/100*Math.PI)}" rx="7" ry="4.5" fill="#a09284" stroke="#5a4a3a" stroke-width="1.2"/>`).join("")}
   <ellipse cx="50" cy="80" rx="42" ry="13" fill="#3f9ad8"/><ellipse cx="44" cy="77" rx="26" ry="6" fill="#7cc8f0" opacity=".6"/><path d="M62 82a7 4 0 1 0 12 0l-6 0z" fill="#4f9a2c" stroke="#2f6a1a" stroke-width="1"/><circle cx="66" cy="80" r="2.4" fill="#ff8ac0"/>`};

// ---- drawing ----
function drawGarden(){ document.querySelectorAll(".plant").forEach(e=>e.remove()); if(state.room!=="garden") return;
  for(const p of state.garden.plants) drawPlant(p); }
function drawPlant(p){ let d=document.querySelector(`.plant[data-id="${p.id}"]`);
  if(!d){ d=document.createElement("div"); d.className="plant"; d.dataset.id=p.id; d.onclick=ev=>{ ev.stopPropagation(); plantClick(p,d); }; $("npcs").appendChild(d); }
  const look=lookOf(p), deco=look.startsWith("deco:"), size=p.stage===3&&deco ? DECO_SIZE[look.slice(5)]||9 : look==="head"&&p.stage===3 ? 10 : 8;
  d.style.cssText=`left:${p.x}%;top:${p.y}%;width:${size*scaleAt(p.y)}%`;
  const thirsty=p.stage<3&&!p.growAt, lvl=p.growAt?Math.max(0,(p.growAt-Date.now())/stageMs(p)):0;
  d.classList.toggle("thirsty", thirsty); d.classList.toggle("grown", p.stage===3); d.classList.toggle("lift", gmoving===p); d.classList.toggle("deco", deco);
  const key=p.stage+"|"+thirsty+"|"+p.item;
  if(d._k!==key){ d._k=key; const crop = p.stage===3&&p.item ? (look==="head"&&ITEMS[p.item]?.hat ? `<div class="crop onhead">${HAT_SVG[p.item]}</div>` : `<div class="crop${look==="head"?" onhead":""}">${iconOf(p.item)}</div>`) : "";
    d.innerHTML=plantSVG(p)+crop+`<div class="gauge"><i></i></div><div class="drop">💧</div>`+
      `<span class="tip">${plantName(p)}${p.stage===3&&p.item?": ready to pick!":p.stage===3&&!deco?": click to rewater":thirsty?": thirsty!":""}</span>`; }
  d.querySelector(".gauge i").style.height=(lvl*100)+"%"; }
setInterval(()=>{ let ch=false; const now=Date.now();      // growth: one stage per watering (also while you are away)
  for(const p of state.garden.plants) if(p.growAt&&now>=p.growAt){ p.stage++; p.growAt=null; ch=true;
    if(state.room==="garden") toast(p.stage<3 ? `Your ${plantName(p)} grew! Water it again.` : lookOf(p).startsWith("deco:") ? `Your ${plantName(p)} is fully grown!` : `Your ${plantName(p)} has grown! Pick it with the shears.`); }
  if(ch) save(); if(state.room==="garden") state.garden.plants.forEach(drawPlant); }, 1000);

// ---- toolbar ----
function setTool(t){ gtool = gtool===t ? null : t; gmoving=null; $("room").dataset.tool=gtool||""; drawToolbar();
  if(gtool==="water") toast("Click a plant to water it."); if(gtool==="cut") toast("Click a grown plant to pick it.");
  if(gtool==="move") toast("Click a plant, then click where it should go (or click the compost box)."); if(gtool==="plant") toast("Click on the grass to plant your "+ITEMS[gseed].name+".");
  if(state.room==="garden") state.garden.plants.forEach(drawPlant); }
function drawToolbar(){ const tb=$("gtools");
  tb.querySelectorAll(".gb").forEach((b,i)=>{ const t=TOOLS[i]; b.classList.toggle("on", gtool===t || (t==="seeds"&&gtool==="plant"));
    if(t==="slot") b.innerHTML=(gseed?iconOf(gseed):"")+`<span class="tip">${gseed?ITEMS[gseed].name+" ("+state.inv.filter(x=>x.id===gseed).length+" left)":TOOL_TIP.slot}</span>`;
    if(t==="lock") b.classList.toggle("locked", !!state.garden.locked); }); }
function toolClick(t){ if(t==="lock"){ state.garden.locked=!state.garden.locked; save(); drawToolbar();
    return toast(state.garden.locked?"Your garden is locked: visitors can't come in.":"Your garden is open: friends can visit!"); }
  if(t==="seeds"||t==="slot") return openSeedPick();
  setTool(t); }
function openSeedPick(){ const box=$("seedpick"), seeds=invStacks().filter(x=>x.it.kind==="seed");
  if(!seeds.length){ box.classList.add("hidden"); return toast("You have no seeds. Buy some at Alf's Shop in Buzz Market!"); }
  box.innerHTML=`<b>SEEDS</b>`+seeds.map(x=>`<button class="slot" title="${x.it.name}" onclick="chooseSeed('${x.id}')">${iconOf(x.id)}<i>${x.n}</i></button>`).join("");
  box.classList.toggle("hidden"); }
function chooseSeed(id){ gseed=id; $("seedpick").classList.add("hidden"); gtool=null; setTool("plant"); }
function plantSeed(id){ gseed=id; gtool=null; setTool("plant"); }
function rollItem(seed){ const it=ITEMS[seed]; if(!it.yields) return null;
  if(it.rare) for(const [rid,odds] of it.rare) if(Math.floor(Math.random()*odds)===0) return rid;
  return it.yields[Math.floor(Math.random()*it.yields.length)]; }

function gardenClick(x,y){ // a click on the grass with a tool in hand
  const W=ROOMS.garden.walk;
  if(gtool==="plant"){ if(!inPoly(x,y,W)||y<58) return toast("Plant it on the grass!");
    if(state.garden.plants.some(p=>Math.hypot(p.x-x,(p.y-y)*1.8)<4.5)) return toast("Too close to another plant!");
    const i=state.inv.findIndex(q=>q.id===gseed); if(i<0){ gtool=null; setTool(null); return toast("You have no more of those seeds."); }
    state.inv.splice(i,1); const it=ITEMS[gseed];
    const p={id:Date.now(), seed:gseed, item:rollItem(gseed), x, y, stage:0, growAt:null}; state.garden.plants.push(p); drawPlant(p); save(); drawToolbar();
    toast(it.name+" planted! Choose the watering can and water it.");
    if(!state.inv.some(q=>q.id===gseed)){ gseed=null; setTool(null); } return true; }
  if(gtool==="move"&&gmoving){ if(!inPoly(x,y,W)||y<58) return toast("Put it on the grass!");
    gmoving.x=x; gmoving.y=y; const p=gmoving; gmoving=null; drawPlant(p); save(); return true; }
  return false; }
function waterPlant(p){ p.growAt=Date.now()+stageMs(p); save();
  const can=document.createElement("div"); can.className="pour"; can.style.left=p.x+"%"; can.style.top=(p.y-9*scaleAt(p.y)*1.6)+"%";
  $("npcs").appendChild(can); setTimeout(()=>can.remove(),1400); drawPlant(p); }
function plantClick(p,d){ const deco=lookOf(p).startsWith("deco:"), empty=p.stage===3&&!p.item&&!deco;
  if(gtool==="move"){ gmoving = gmoving===p ? null : p; state.garden.plants.forEach(drawPlant); return; }
  if(empty) return askRewater(p);
  if(gtool==="water"){ if(p.stage===3) return toast(deco?"It's fully grown!":"This plant is fully grown. Pick it with the shears!");
    if(p.growAt) return toast("It has plenty of water. Wait for it to grow!");
    return waterPlant(p); }
  if(gtool==="cut"){ if(deco) return toast("Decorations stay in your garden. To get rid of one, move it onto the compost box.");
    if(p.stage<3) return toast("It isn't ready yet. Water it and wait for it to grow!");
    const got=p.item; p.item=null; d._k=null; drawPlant(p);   // the plant stays: rewater it to grow another
    giveItem(got); save(); return found("You found an item!", got); }
  const left=p.growAt?Math.ceil((p.growAt-Date.now())/1000):0, t=left>90?Math.ceil(left/60)+" min":left+" s";
  toast(p.stage===3 ? (deco?`${plantName(p)}: fully grown!`:`${plantName(p)}: fully grown! Use the shears to pick it.`) : p.growAt ? `${plantName(p)}: growing... (${t} to the next stage)` : `${plantName(p)}: thirsty! Use the watering can.`); }
function askRewater(p){ ask("Do you want to rewater this plant?", ()=>{ p.item=rollItem(p.seed); p.stage=2; waterPlant(p); }); }
function compost(){ if(gtool!=="move"||!gmoving) return toast("The compost box: pick a plant up with the move tool and put it here to recycle it (+"+COMPOST_ORBS+" orbs).");
  const p=gmoving; gmoving=null; state.garden.plants=state.garden.plants.filter(q=>q!==p);
  document.querySelector(`.plant[data-id="${p.id}"]`)?.remove(); state.orbs+=COMPOST_ORBS; refreshHUD(); save(); toast("PLANT RECYCLED +"+COMPOST_ORBS+" orbs"); }
// a little yes/no box, like the original's (green tick, red cross)
function ask(q, yes){ const b=$("ask"); b.querySelector("p").textContent=q; b.classList.remove("hidden");
  b.querySelector(".y").onclick=()=>{ b.classList.add("hidden"); yes(); }; b.querySelector(".n").onclick=()=>b.classList.add("hidden"); }

// toolbar + seed picker + tool cursor
(function(){ const tb=$("gtools");
  TOOLS.forEach((t,i)=>{ const b=document.createElement("div"); b.className="gb gb-"+t;
    b.style.cssText=`left:${(TB.cx[i]-TB.r)/TB.w*100}%;top:${(TB.cy-TB.r)/TB.h*100}%;width:${TB.r*2/TB.w*100}%;height:${TB.r*2/TB.h*100}%`;
    b.innerHTML=`<span class="tip">${TOOL_TIP[t]}</span>`; b.onclick=ev=>{ ev.stopPropagation(); toolClick(t); }; tb.appendChild(b); });
  const cur=$("toolcur"), room=$("room");
  room.addEventListener("mousemove", e=>{ const t=gtool; if(!t||state.room!=="garden"){ cur.className=""; return; }
    const r=room.getBoundingClientRect(); cur.style.left=(e.clientX-r.left)/r.width*100+"%"; cur.style.top=(e.clientY-r.top)/r.height*100+"%";
    const i={cut:1,move:2,water:3,plant:4}[t]; if(i===undefined){ cur.className=""; return; }
    cur.className="on"; cur.style.backgroundPosition=`${(TB.cx[i]-TB.r)/(TB.w-2*TB.r)*100}% ${(TB.cy-TB.r)/(TB.h-2*TB.r)*100}%`; });
  room.addEventListener("mouseleave", ()=>cur.className=""); })();
function enterGarden(on){ $("gtools").style.display=on?"block":"none"; $("seedpick").classList.add("hidden"); $("ask").classList.add("hidden");
  if(!on){ gtool=null; gmoving=null; $("room").dataset.tool=""; }
  drawToolbar(); drawGarden(); }
