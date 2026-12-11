// The Player Card (CARD), as in the gameplay video: your name, your avatar, a colour grid for each part of your outfit
// (◀ Hair ▶, Vest/Dress, Shorts, Boots...), and pages of what you can put on: ◀ Accessories ▶, Costumes, Pets.
// Open it by clicking your own avatar, or from My Stuff.
const CARD_HUES = [0, 24, 42, 56, 115, 178, 212, 268, 318];
const CARD_COLS = [0,1,2,3].flatMap(row => [["#ffffff","#b9b9b9","#6e6e6e","#1e1e1e"][row],
  ...CARD_HUES.map(h => `hsl(${h} ${row?88:80}% ${[80,55,38,24][row]}%)`)]);      // 10 columns x 4 rows, light to dark
const CARD_TABS = [["Accessories", it => it.hat, "No Accessory"], ["Costumes", it => it.kind==="costume" && !it.hat, "No Costume"], ["Pets", it => it.kind==="pet", "No Pet"], ["Trophies"]];
let cardPart = 0, cardTab = 0;
const NAME_A = ["SUNNY","MOSSY","BUZZY","PEBBLE","MAPLE","HONEY","CLOVER","BRAMBLE","FERN","ACORN"], NAME_B = ["TIGER","BADGER","FINCH","OTTER","FOX","WREN","PANDA","HARE","LARK","BEAR"];
const myName = () => state.name || (state.name = NAME_A[Math.floor(Math.random()*10)] + NAME_B[Math.floor(Math.random()*10)]);
const toHex = c => { const d=document.createElement("i"); d.style.color=c; document.body.appendChild(d); const m=getComputedStyle(d).color.match(/\d+/g); d.remove();
  return "#"+m.slice(0,3).map(v=>(+v).toString(16).padStart(2,"0")).join(""); };

function cardEl(){ let c=$("card"); if(c) return c;
  c=document.createElement("div"); c.id="card"; c.className="hidden";
  c.innerHTML=`<div class="cardhead"><span class="cardt">CARD</span><button class="x" onclick="$('card').classList.add('hidden')">X</button></div>
   <div class="cardbody"><div class="page left"><div class="plate cname" title="Click to change your name"></div><div class="cardav"></div>
     <div class="tabbar cpart"><button onclick="cardPartStep(-1)">◀</button><span></span><button onclick="cardPartStep(1)">▶</button></div>
     <div class="cpal"></div><button class="link creset" onclick="cardReset()">Back to the colour it came in</button></div>
    <div class="page right"><div class="tabbar"><button onclick="cardTabStep(-1)">◀</button><span class="ctab"></span><button onclick="cardTabStep(1)">▶</button></div>
     <div class="cgrid"></div><div class="caption ccap"></div></div></div>`;
  $("inv").after(c);
  c.querySelector(".cname").onclick=()=>{ const n=prompt("Your name (letters and numbers, up to 12):", myName());
    if(n && /^[a-z0-9]{2,12}$/i.test(n.trim())){ state.name=n.trim().toUpperCase(); save(); renderCard(); } else if(n) toast("Names can only have letters and numbers (2-12)."); };
  const pal=c.querySelector(".cpal"); pal.innerHTML=CARD_COLS.map(col=>`<button style="background:${col}" data-c="${col}"></button>`).join("");
  pal.onclick=e=>{ const b=e.target.closest("button"); if(!b) return; const parts=cardParts(); if(!parts.length) return;
    const k=kid(), L=(state.look||={}), mine=(L[k]||={}); mine[parts[cardPart][0]]=toHex(b.dataset.c); save(); setChar(state.char); renderCard(); };
  return c; }
const cardParts = () => Object.entries(PART_NAMES[kidOf(state.char)]||{});
function openCard(){ closePanels(); myName(); cardEl().classList.remove("hidden"); renderCard(); }
function cardPartStep(d){ const n=cardParts().length; if(n) cardPart=(cardPart+d+n)%n; renderCard(); }
function cardTabStep(d){ cardTab=(cardTab+d+CARD_TABS.length)%CARD_TABS.length; renderCard(); }
function cardReset(){ const parts=cardParts(); if(!parts.length) return; const mine=(state.look||{})[kid()]; if(mine) delete mine[parts[cardPart][0]]; save(); setChar(state.char); renderCard(); }
function renderCard(){ const c=cardEl(), k=kid(), parts=cardParts();
  c.querySelector(".cname").textContent=myName();
  // the avatar, as you look now (recoloured once the colours are built)
  const av=c.querySelector(".cardav"), m=META[k]||{}, [hx,hw,hy]=HAT_AT[k], [w,h]=RIG[k], hood=HOOD_SVG[state.wearing];
  const draw=()=>{ av.style.aspectRatio=w+"/"+h; let hat="";
    if(state.hat&&!hood){ const hh=hw*.8*w/h; hat=`<div class="chat" style="left:${(hx-hw/2)*100}%;width:${hw*100}%;top:${(hy-hh*.82)*100}%">${HAT_SVG[state.hat]}</div>`; }
    if(hood&&m.head_w){ const [sw,up]=HOOD_AT[state.wearing], W=m.head_w*sw; hat=`<div class="chat" style="left:${(m.head_cx-W/2)*100}%;width:${W*100}%;top:${(m.head_top+up*m.head_w*w/h)*100}%">${hood}</div>`; }
    av.innerHTML=`<img src="${spriteURL("front")}" alt="">${hat}${state.pet?`<span class="cpet">${ICON[state.pet]||""}</span>`:""}`; };
  draw(); buildSkin().then(draw);
  const pb=c.querySelector(".cpart"), pal=c.querySelector(".cpal"), rs=c.querySelector(".creset");
  if(parts.length){ cardPart%=parts.length; pb.querySelector("span").textContent=parts[cardPart][1];
    const cur=((state.look||{})[k]||{})[parts[cardPart][0]]; pal.querySelectorAll("button").forEach(b=>b.classList.toggle("sel", !!cur && toHex(b.dataset.c)===cur)); }
  else pb.querySelector("span").textContent = state.wearing==="bear_costume" ? "Bear Costume" : state.wearing==="polarbear_costume" ? "Polar Bear Costume" : "Bear";
  pal.classList.toggle("off", !parts.length); rs.classList.toggle("hidden", !parts.length);
  if(!parts.length) pal.title="Bears can't change colour. Take off the costume, or pick the boy or girl."; else pal.title="";
  // what you can put on: the things you own, and "none" first
  const [tn,test,none]=CARD_TABS[cardTab]; c.querySelector(".ctab").textContent=tn;
  c.querySelector(".cgrid").classList.toggle("trophies", tn==="Trophies");
  if(tn==="Trophies"){ c.querySelector(".cgrid").innerHTML=trophyRows(); c.querySelector(".ccap").textContent="Win Bronze, Silver and Gold in every game!"; return; }
  const owned=[...new Set(state.inv.map(x=>x.id))].filter(id=>ITEMS[id]&&test(ITEMS[id])), slot=cardTab===0?"hat":cardTab===1?"wearing":"pet";
  const g=c.querySelector(".cgrid"), cap=c.querySelector(".ccap"); g.innerHTML="";
  [null,...owned].concat(Array(Math.max(0,20-owned.length-1)).fill(undefined)).slice(0,Math.max(20,owned.length+1)).forEach(id=>{
    const b=document.createElement("button"); b.className="slot"+(id!==undefined&&state[slot]===id?" sel":"");
    if(id===undefined){ b.disabled=true; g.appendChild(b); return; }
    b.innerHTML = id===null ? `<span class="none">✖</span>` : iconOf(id);
    const nm = id===null ? none : ITEMS[id].name; b.onmouseenter=()=>cap.textContent=nm; b.onmouseleave=()=>cap.textContent=cardCaption(slot,none);
    b.onclick=()=>{ if(slot==="pet"){ state.pet=id; placePet(); } else { state[slot]=id; setChar(state.char); }
      save(); renderCard(); };
    g.appendChild(b); });
  cap.textContent=cardCaption(slot,none);
  if(!owned.length) cap.textContent = cardTab===2 ? "No pets yet: grow one from a Pet Seed!" : "Grow more at Alf's Shop in Buzz Market!"; }
const cardCaption = (slot,none) => state[slot] ? (ITEMS[state[slot]]||{}).name||"" : none;
