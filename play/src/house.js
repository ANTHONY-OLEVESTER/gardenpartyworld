// Your House, as in the second gameplay video: it starts empty, and the toolbar at the bottom has
//   ROTATE  click a piece to turn it          MOVE      click a piece, then click the floor (it snaps to the floor grid)
//   PHOTO   save a picture of your house      STORAGE   your furniture (while carrying a piece: put it away)
//   DECORATE flowers (Foliage) to stick on the tree and walls                  LOCK  nobody can visit or change anything
// Where everything stands is saved in state.home: [{id, x, y, dir}] (decorations: dir is not used).
// Each piece is a 3D model rendered in 8 directions (tools/furni3d/build.py): assets/furni/<id>_<dir>.png,
// and furni.json gives each picture's size and where its feet are: [w, h, footX, footY] in pixels, 160 px a metre.
let furnHeld = null, FURNI = {}, htool = null;   // the piece following the mouse; picture sizes; the tool in use
const FURNI_PPM = 160, FURNI_PCT = 10;           // a metre of furniture is 10% of the room's width
const HTOOLS = ["rotate","move","photo","storage","decorate","lock"];
const HTOOL_TIP = {rotate:"Rotate", move:"Move", photo:"Take a photo of your house", storage:"Storage", decorate:"Decorate", lock:"Lock / unlock your house"};
const DECOS = {deco_purple:"Purple Flower", deco_orange:"Orange Flower", deco_blue:"Blue Flower"};   // the Foliage page
const isDeco = id => id in DECOS;
fetch("assets/furni/furni.json" + (window.BUST||"")).then(r=>r.json()).then(j=>{ FURNI=j; if(state.room==="house") enterHouse(true); });
const roomPct = e => { const r=$("room").getBoundingClientRect(); return [(e.clientX-r.left)/r.width*100, (e.clientY-r.top)/r.height*100]; };

function houseUI(){ if($("htools")) return;
  const tb=document.createElement("div"); tb.id="htools"; tb.innerHTML=`<img src="assets/ui/house_toolbar.png" alt="">`;
  HTOOLS.forEach((t,i)=>{ const b=document.createElement("div"); b.className="gb hb-"+t+(t==="lock"?" gb-lock":"");
    b.style.cssText=`left:${(TB.cx[i]-TB.r)/TB.w*100}%;top:${(TB.cy-TB.r)/TB.h*100}%;width:${TB.r*2/TB.w*100}%;height:${TB.r*2/TB.h*100}%`;
    b.innerHTML=`<span class="tip">${HTOOL_TIP[t]}</span>`; b.onclick=e=>{ e.stopPropagation(); houseTool(t); }; tb.appendChild(b); });
  $("gtools").after(tb);
  const g=document.createElement("div"); g.id="hgrid"; $("room").append(g);
  const lab=document.createElement("div"); lab.id="hlabel"; $("room").append(lab);
  $("room").addEventListener("pointermove", e=>{ if(!furnHeld) return; const [x,y]=roomPct(e), f=furnHeld._f;
    Object.assign(f, isDeco(f.id) ? {x:+x.toFixed(1), y:+y.toFixed(1)} : snapFloor(x,y)); placeFurni(furnHeld); furnHeld.classList.toggle("bad", !okSpot(f.id,x,y)); });
  $("room").addEventListener("click", e=>{ if(!furnHeld || state.room!=="house" || e.target.closest("#htools")) return; e.stopPropagation(); const [x,y]=roomPct(e);   // capture: nobody walks while you place
    const f=furnHeld._f; if(!okSpot(f.id,x,y)) return toast(isDeco(f.id) ? "Stick it on the tree or the walls!" : "Put it down on the floor!");
    Object.assign(f, isDeco(f.id) ? {x:+x.toFixed(1), y:+y.toFixed(1)} : snapFloor(x,y)); placeFurni(furnHeld);
    furnHeld.classList.remove("held","bad"); furnHeld=null; showGrid(); save(); }, true);
  setInterval(()=>{ if(state.room==="house") document.querySelectorAll(".furni:not(.flat)").forEach(el=>el.style.zIndex = el._f.y>state.y ? 5 : 3); }, 100); }

// the floor grid of oval spots that shows while you move or turn things; furniture snaps to it
const GRID = (()=>{ let g=null; return ()=> g ||= (()=>{ const pts=[]; for(let y=54;y<=96;y+=4) for(let x=4;x<=96;x+=4.5){ const xx=x+((y-54)/4%2?2.25:0); if(inPoly(xx,y,ROOMS.house.walk)) pts.push([+xx.toFixed(2),y]); } return pts; })(); })();
function snapFloor(x,y){ let b=GRID()[0], bd=1e9; for(const p of GRID()){ const d=Math.hypot(p[0]-x,(p[1]-y)*1.78); if(d<bd){ bd=d; b=p; } } return {x:b[0], y:b[1]}; }
const okSpot = (id,x,y) => isDeco(id) ? y>6 && y<72 && x>2 && x<98 : inPoly(x,y,ROOMS.house.walk);
function showGrid(){ const g=$("hgrid"); if(!g) return; const on=state.room==="house" && (htool==="move"||htool==="rotate"||(furnHeld&&!isDeco(furnHeld._f.id)));
  if(on && !g.childElementCount) g.innerHTML=GRID().map(([x,y])=>`<i style="left:${x}%;top:${y}%"></i>`).join("");
  g.classList.toggle("show", on); $("room").dataset.htool = state.room==="house" ? htool||"" : ""; }

function enterHouse(on){
  houseUI(); document.querySelectorAll(".furni").forEach(e=>e.remove()); ["storage","decopanel"].forEach(i=>$(i)?.classList.add("hidden"));
  furnHeld=null; htool=null; $("htools").style.display=on?"block":"none"; drawHouseBar(); showGrid();
  if(on) (state.home ||= []).forEach(drawFurni); }
function drawHouseBar(){ document.querySelectorAll("#htools .gb").forEach((b,i)=>{ const t=HTOOLS[i];
  b.classList.toggle("on", htool===t); if(t==="lock") b.classList.toggle("locked", !!state.homeLocked); }); }
function houseTool(t){
  if(t==="lock"){ state.homeLocked=!state.homeLocked; htool=null; save(); drawHouseBar(); showGrid();
    return toast(state.homeLocked ? "Your house is locked: visitors can't come in, and nothing can be moved." : "Your house is open: friends can visit!"); }
  if(t==="photo") return housePhoto();
  if(t==="storage" && furnHeld){ const el=furnHeld, f=el._f; furnHeld=null;      // drop what you carry into Storage
    state.home.splice(state.home.indexOf(f),1); el.remove(); if(!isDeco(f.id)) giveItem(f.id); save(); showGrid();
    return toast(isDeco(f.id) ? "Flower taken down." : `The ${ITEMS[f.id].name} is back in your Storage.`); }
  if(state.homeLocked) return toast("Your house is locked. Click the padlock to unlock it first.");
  if(t==="storage") return openStorage();
  if(t==="decorate") return openDeco();
  htool = htool===t ? null : t; drawHouseBar(); showGrid();
  if(htool==="rotate") toast("Click something to turn it round."); if(htool==="move") toast("Click something to pick it up, then click where it should go.");
}

function drawFurni(f){ const deco=isDeco(f.id), it=ITEMS[f.id]; if(!deco && !it?.furni) return;
  const el=document.createElement("img"); el.className="furni"+(deco||it.flat?" flat":"")+(deco?" deco":""); el.alt=deco?DECOS[f.id]:it.name; el._f=f;
  el.onclick=e=>{ e.stopPropagation(); furniClick(el); };
  el.onmouseenter=()=>{ const l=$("hlabel"); l.textContent=el.alt; l.style.left=f.x+"%"; l.style.top=f.y+"%"; l.classList.add("show"); };
  el.onmouseleave=()=>$("hlabel").classList.remove("show");
  placeFurni(el); $("room").append(el); return el; }
function placeFurni(el){ const f=el._f;
  if(isDeco(f.id)){ el.src=`assets/furni/${f.id}.png`; return Object.assign(el.style, {left:f.x+"%", top:f.y+"%", width:"7%", transform:"translate(-50%,-50%)"}); }
  const d=f.dir||0, v=FURNI[f.id]?.[d]; if(!v) return;
  const src=`assets/furni/${f.id}_${d}.png`; if(!el.src.endsWith(src)) el.src=src;
  Object.assign(el.style, {left:f.x+"%", top:f.y+"%", width:v[0]/FURNI_PPM*FURNI_PCT+"%", transform:`translate(${-v[2]/v[0]*100}%,${-v[3]/v[1]*100}%)`}); }
function furniClick(el){ const f=el._f;
  if(state.homeLocked) return toast("Your house is locked. Click the padlock to unlock it first.");
  if(htool==="rotate"){ if(isDeco(f.id)) return toast("Flowers don't turn round."); f.dir=((f.dir||0)+1)%8; placeFurni(el); return save(); }
  if(htool==="move") return holdFurni(el);
  if(KITCHEN[f.id]) return cook(f.id);
  toast(`${el.alt}: use Rotate or Move on the toolbar to change it.`); }
function holdFurni(el){ furnHeld=el; el.classList.add("held"); $("hlabel").classList.remove("show"); showGrid();
  toast(isDeco(el._f.id) ? "Click the tree or a wall to stick it on. (Storage button: take it down.)" : "Click the floor to put it down. (Storage button: put it away.)"); }

function panel(id, title, tabs){ let s=$(id);
  if(!s){ s=document.createElement("div"); s.id=id; s.className="hpanel hidden";
    s.innerHTML=`<div class="cardhead"><span class="cardt">${title}</span><button class="x" onclick="$('${id}').classList.add('hidden')">X</button></div>
      <div class="cardbody"><div class="page">${tabs?`<div class="tabbar"><button>◀</button><span>${tabs}</span><button>▶</button></div>`:""}<div class="cgrid sgrid"></div><div class="caption scap"></div></div></div>`;
    s.onclick=e=>e.stopPropagation(); $("room").append(s); }
  ["storage","decopanel"].forEach(i=>{ if(i!==id) $(i)?.classList.add("hidden"); }); return s; }
function fillPanel(s, ids, count, empty, hint, pick){
  s.querySelector(".sgrid").innerHTML = ids.map(id=>`<button class="slot" data-id="${id}">${isDeco(id)?`<img class="furnico" src="assets/furni/${id}.png" alt="">`:iconOf(id)}${count?`<i>${count[id]}</i>`:""}</button>`).join("")
    + Array(Math.max(0,12-ids.length)).fill(`<span class="slot"></span>`).join("");
  s.querySelector(".scap").textContent = ids.length ? hint : empty;
  s.querySelectorAll("button.slot").forEach(b=>{ b.onmouseenter=()=>s.querySelector(".scap").textContent=DECOS[b.dataset.id]||ITEMS[b.dataset.id].name;
    b.onclick=()=>{ s.classList.add("hidden"); pick(b.dataset.id); }; });
  s.classList.toggle("hidden"); }
function openStorage(){ const have={}; state.inv.forEach(q=>{ if(ITEMS[q.id]?.furni) have[q.id]=(have[q.id]||0)+1; });
  fillPanel(panel("storage","STORAGE"), Object.keys(have), have, "Your Storage is empty! Grow furniture from the Furniture seeds at Alf's Shop.", "Click something to put it in your house.", id=>{
    state.inv.splice(state.inv.findIndex(q=>q.id===id),1); refreshHUD();
    const f={id, ...snapFloor(Math.min(85,state.x+12), state.y-4), dir:0}; state.home.push(f); holdFurni(drawFurni(f)); save(); }); }
function openDeco(){ fillPanel(panel("decopanel","DECORATION","Foliage"), Object.keys(DECOS), null, "", "Pick a flower, then click the tree or a wall.", id=>{
    const f={id, x:50, y:30}; state.home.push(f); holdFurni(drawFurni(f)); save(); }); }

// PHOTO: the room picture with your decorations and furniture, saved as my-house.png
function housePhoto(){ const c=document.createElement("canvas"); c.width=1920; c.height=1080; const g=c.getContext("2d"), W=1920/100, H=1080/100;
  const bg=new Image(); bg.onload=()=>{ g.drawImage(bg,0,0,1920,1080);
    const els=[...document.querySelectorAll(".furni")].sort((a,b)=>(+b.classList.contains("flat"))-(+a.classList.contains("flat")) || a._f.y-b._f.y);
    for(const el of els){ const f=el._f, w=parseFloat(el.style.width)*W, h=w*el.naturalHeight/el.naturalWidth;
      const [ax,ay] = isDeco(f.id) ? [.5,.5] : (v=>[v[2]/v[0], v[3]/v[1]])(FURNI[f.id][f.dir||0]);
      g.drawImage(el, f.x*W-ax*w, f.y*H-ay*h, w, h); }
    const a=document.createElement("a"); a.download="my-house.png"; a.href=c.toDataURL("image/png"); a.click(); toast("Snap! A photo of your house is saved (my-house.png)."); };
  bg.src="assets/"+ROOMS.house.img; }
