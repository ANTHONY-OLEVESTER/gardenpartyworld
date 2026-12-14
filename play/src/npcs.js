// Characters and finds in the rooms: the avatar (front / side / back views, blinking, breathing, stepping) + bee costume,
// Grandma's quiz (-> Chest Key), the Corridor treasure chest, golden clue stones, pets that follow you and dig,
// the conker up in the Jungle Falls tree (bees only), tomato monsters (Tomato Cave).

// ---- avatar: views and walk cycles posed from the original kids.swf vector parts (tools/make_walk.py):
// front / side / back standing views (they blink), and an 8-frame walk strip per view. Side = turned body, face toward
// where you walk, legs swinging from the hips, as the avatars walk in the gameplay video.
const KID = {"girl_idle.png":"girl", "boy_idle.png":"boy", "bear_idle.png":"bear"};
const RIG = {girl:[254,422], boy:[285,440], bear:[242,390]};          // canvas size of every image of that kid (feet on the bottom edge)
const kidOf = sprite => state.wearing==="bear_costume"||state.wearing==="polarbear_costume" ? "bear" : KID[sprite]||"boy";   // the Bear Costume makes you a bear
const kid = () => kidOf(state.char);
const HAT_AT = {girl:[.54,.74,.2], boy:[.52,.8,.2], bear:[.52,.75,.15]};   // [centre x, width, brim y] on the canvas
// size in the world, measured from the gameplay video (Timber Town): a player is 13% of the room's height at the back
// of the walk area (y 57%) and 15.5% at y 76%. Everything that stands in the room scales with scaleAt().
const avatarH = y => Math.max(6, 13.2 + 0.121*(y-57));                     // % of the room height
const scaleAt = y => avatarH(y)/24.6;
let view="front", blinkOn=false;
// ---- colours (the Player Card) and costume colours: each sprite has a part map (<image>_map.png, grey = part id * 50),
// and the parts are recoloured in a canvas, keeping their shading. Built once per look, then reused.
const LOOK_PARTS = ["","hair","top","bottom","boots","extra"];
const PART_NAMES = {boy:{hair:"Hair",top:"Vest",bottom:"Shorts",boots:"Boots",extra:"Hat"}, girl:{hair:"Hair",top:"Dress",boots:"Boots",extra:"Bow"}};
const COSTUME_LOOK = {duck_costume:{top:"#ffd21e",bottom:"#ffd21e",boots:"#ff8a1a"}, space_suit:{top:"#e9eef3",bottom:"#dfe5ec",boots:"#8f9aa6"},
  dragon_costume:{top:"#3fa83a",bottom:"#2f7d2a",boots:"#e0b020"}, fish_costume:{top:"#ff8a1a",bottom:"#2f7fd8",boots:"#2f7fd8"}, petal_dress:{top:"#ff8fc0",bottom:"#ff8fc0",boots:"#ffd3e6"}};
const SPRITE_FILES = ["front","front_blink","side","side_blink","back","front_walk","side_walk","back_walk"];
let skin={}; const skinCache={};
// a hat, a hood or a helmet takes the place of the boy's own cowboy hat and the girl's bow ("hide")
const kidLook = k => Object.assign({}, (state.look||{})[k]||{}, COSTUME_LOOK[state.wearing]||{}, (state.hat||HOOD_SVG[state.wearing]) ? {extra:"hide"} : {});
const hexRGB = h => [1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const loadImg = src => new Promise((ok,no)=>{ const im=new Image(); im.onload=()=>ok(im); im.onerror=no; im.src=src; });
async function recolor(src, mapSrc, L){ const [im,mp]=await Promise.all([loadImg(src),loadImg(mapSrc)]);
  const c=document.createElement("canvas"); c.width=im.width; c.height=im.height; const g=c.getContext("2d",{willReadFrequently:true});
  g.drawImage(mp,0,0); const M=g.getImageData(0,0,c.width,c.height).data; g.clearRect(0,0,c.width,c.height); g.drawImage(im,0,0);
  const D=g.getImageData(0,0,c.width,c.height), P=D.data, sum=[0,0,0,0,0,0], n=[0,0,0,0,0,0], T=[];
  for(let p=1;p<6;p++) T[p]=L[LOOK_PARTS[p]]==="hide" ? "hide" : L[LOOK_PARTS[p]] ? hexRGB(L[LOOK_PARTS[p]]) : null;
  for(let i=0;i<P.length;i+=4){ const p=Math.round(M[i]/50); if(p&&T[p]&&T[p]!=="hide"&&P[i+3]>200){ sum[p]+=.299*P[i]+.587*P[i+1]+.114*P[i+2]; n[p]++; } }
  for(let i=0;i<P.length;i+=4){ const p=Math.round(M[i]/50), t=p&&T[p]; if(!t||!P[i+3]) continue;
    if(t==="hide"){ P[i+3]=0; continue; }
    const ref=Math.max(30,sum[p]/Math.max(1,n[p])), l=(.299*P[i]+.587*P[i+1]+.114*P[i+2])/ref;
    for(let j=0;j<3;j++) P[i+j] = l<=1 ? t[j]*l : t[j]+(255-t[j])*Math.min(1,(l-1)/(255/ref-1)); }   // shading kept, highlights go to white
  g.putImageData(D,0,0); return c.toDataURL(); }
async function buildSkin(){ const k=kid(), L=kidLook(k), sig=k+JSON.stringify(L);
  if(!PART_NAMES[k] || !Object.keys(L).length){ skin={}; return; }
  if(!skinCache[sig]){ const out={}; await Promise.all(SPRITE_FILES.map(async f=>{ out[f]=await recolor(`assets/sprites/${k}/${f}.png`,`assets/sprites/${k}/${f}_map.png`,L); }));
    skinCache[sig]=out; }
  if(sig===kid()+JSON.stringify(kidLook(kid()))) skin=skinCache[sig]; }   // the look may have changed while this was being built
const sprDir = () => state.wearing==="polarbear_costume" ? "polar" : kid();   // the polar bear: white-furred bear sprites
const spriteURL = f => skin[f] || `assets/sprites/${sprDir()}/${f}.png`;
const viewSrc = v => spriteURL(v+(blinkOn&&v!=="back"?"_blink":""));
function setView(v, force){ if(v===view && !force) return; view=v; const av=$("avatar");
  av.querySelector(".bd").src=viewSrc(v); av.querySelector(".wk").style.backgroundImage=`url(${spriteURL(v+"_walk")})`;
  av.classList.toggle("side", v==="side"); }
// costume headgear: the Duck Costume's hood with a beak, the Space Suit's glass helmet (they cover the hat)
const HOOD_SVG = {
 duck_costume:`<svg viewBox="0 0 100 100"><path d="M12 62C8 26 30 6 52 6s42 20 37 56c-3 10-10 6-12-6-3-22-14-30-26-30S25 34 23 56c-2 12-9 14-11 6z" fill="#ffd21e" stroke="#b88a00" stroke-width="2.5"/>
   <path d="M38 14q14-10 26 2" fill="none" stroke="#fff3a6" stroke-width="5" stroke-linecap="round" opacity=".7"/><path d="M47 4q4-8 9-2" fill="#ffd21e" stroke="#b88a00" stroke-width="2"/>
   <path d="M33 22q17 7 34 0 8 5 4 11-21 9-42 0-4-6 4-11z" fill="#ff8a1a" stroke="#a8500a" stroke-width="2.5"/><path d="M34 27q16 5 32 0" stroke="#a8500a" stroke-width="1.6" fill="none"/>
   <g fill="#1d1d1d"><circle cx="35" cy="15" r="3.4"/><circle cx="65" cy="15" r="3.4"/></g><g fill="#fff"><circle cx="36" cy="14" r="1.2"/><circle cx="66" cy="14" r="1.2"/></g></svg>`,
 space_suit:`<svg viewBox="0 0 100 100"><defs><radialGradient id="glass" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".55" stop-color="#bfe6ff" stop-opacity=".16"/><stop offset="1" stop-color="#6aa8d8" stop-opacity=".42"/></radialGradient></defs>
   <circle cx="50" cy="48" r="44" fill="url(#glass)" stroke="#d9e4ee" stroke-width="3.5"/><path d="M22 30q10-18 30-20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>
   <rect x="14" y="84" width="72" height="13" rx="6" fill="#cfd8e2" stroke="#7d8996" stroke-width="2.5"/><circle cx="30" cy="90.5" r="2.5" fill="#e33"/><circle cx="70" cy="90.5" r="2.5" fill="#3c3"/></svg>`};
HOOD_SVG.dragon_costume=`<svg viewBox="0 0 100 100"><path d="M12 64C8 28 30 8 52 8s42 20 37 56c-3 10-10 6-12-6-3-22-14-30-26-30S25 34 23 58c-2 12-9 14-11 6z" fill="#3fa83a" stroke="#1d5a18" stroke-width="2.5"/>
   <g fill="#e0b020" stroke="#8a6a00" stroke-width="2"><path d="M30 16 22 0l16 10z"/><path d="M70 16l8-16-16 10z"/><path d="M44 9l6-9 6 9z"/></g>
   <path d="M30 24q20 8 40 0 9 7 3 14-23 8-46 0-6-7 3-14z" fill="#62c75a" stroke="#1d5a18" stroke-width="2.5"/><g fill="#1d5a18"><circle cx="42" cy="30" r="2"/><circle cx="58" cy="30" r="2"/></g>
   <g fill="#ffe24a" stroke="#1d1d1d" stroke-width="1.5"><ellipse cx="34" cy="17" rx="4.5" ry="3.5"/><ellipse cx="66" cy="17" rx="4.5" ry="3.5"/></g><g fill="#1d1d1d"><rect x="33" y="14.5" width="2" height="5" rx="1"/><rect x="65" y="14.5" width="2" height="5" rx="1"/></g></svg>`;
HOOD_SVG.fish_costume=`<svg viewBox="0 0 100 100"><path d="M12 64C8 28 30 8 52 8s42 20 37 56c-3 10-10 6-12-6-3-22-14-30-26-30S25 34 23 58c-2 12-9 14-11 6z" fill="#ff8a1a" stroke="#a8500a" stroke-width="2.5"/>
   <path d="M30 12Q50-8 72 12q-10-2-14 4-6-8-12-2-6-6-16-2z" fill="#2f7fd8" stroke="#164a8a" stroke-width="2"/><path d="M14 52q-12-4-12 8 6 4 12 2zM86 52q12-4 12 8-6 4-12 2z" fill="#2f7fd8" stroke="#164a8a" stroke-width="2"/>
   <g fill="#fff" stroke="#a8500a" stroke-width="2"><circle cx="34" cy="20" r="7"/><circle cx="66" cy="20" r="7"/></g><g fill="#111"><circle cx="35" cy="21" r="3.4"/><circle cx="65" cy="21" r="3.4"/></g>
   <ellipse cx="50" cy="31" rx="7" ry="4" fill="#c2410c" stroke="#7a2a06" stroke-width="2"/><path d="M40 12q10-5 20 0" fill="none" stroke="#ffd0a0" stroke-width="3" opacity=".7" stroke-linecap="round"/></svg>`;
HOOD_SVG.petal_dress=`<svg viewBox="0 0 100 100"><g fill="#ff8fc0" stroke="#b03a70" stroke-width="2">${[...Array(9)].map((_,i)=>`<ellipse cx="50" cy="12" rx="9" ry="14" transform="rotate(${-80+i*20} 50 52)"/>`).join("")}</g>
   <g fill="#ffd21e" stroke="#b88a00" stroke-width="1.5"><circle cx="50" cy="8" r="5"/><circle cx="22" cy="18" r="3.5"/><circle cx="78" cy="18" r="3.5"/></g></svg>`;
const HOOD_AT = {duck_costume:[1.06,-.12], space_suit:[1.42,-.1], dragon_costume:[1.06,-.14], fish_costume:[1.06,-.12], petal_dress:[1.3,-.22]};   // [width / head width, top above the head (x head width)]

// ---- the other avatar packages of the original client (resources/avatars/*Package.swf): lion, goldenlion, squirrel,
// blacksquirrel, polarbear, devil, frank, santa, bee2 (Bumble Bee), boat and invisible. Drawn here, as the originals are lost:
// suit colours, a hood, and for some a tail (TAIL_SVG) or the boat. The polar bear is the bear, bleached white. ----
Object.assign(COSTUME_LOOK, {lion_costume:{top:"#d9a441",bottom:"#c48f34",boots:"#8a5a20"}, goldenlion_costume:{top:"#f5c842",bottom:"#e6b020",boots:"#c98a10"},
  squirrel_costume:{top:"#c0622a",bottom:"#a8521f",boots:"#6e3510"}, blacksquirrel_costume:{top:"#3a322c",bottom:"#2a2420",boots:"#15110e"},
  devil_costume:{top:"#d42a2a",bottom:"#a01818",boots:"#222222"}, frank_costume:{top:"#3a3a52",bottom:"#2a2a3a",boots:"#141414"},
  santa_costume:{top:"#d42a2a",bottom:"#d42a2a",boots:"#1a1a1a"}, bumblebee_costume:{top:"#ffd21e",bottom:"#222222",boots:"#222222"}});
Object.assign(HOOD_SVG, {
 lion_costume: `<svg viewBox="0 0 100 100"><defs><mask id="mma"><rect width="100" height="100" fill="#fff"/><ellipse cx="50" cy="60" rx="25" ry="28" fill="#000"/></mask></defs>
   <g mask="url(#mma)" fill="#c9771e" stroke="#7a4510" stroke-width="2">${[...Array(14)].map((_,i)=>`<circle cx="${50+40*Math.cos(i/14*6.283)}" cy="${56+40*Math.sin(i/14*6.283)}" r="15"/>`).join("")}<circle cx="50" cy="56" r="40"/></g>
   <g fill="#c9771e" stroke="#7a4510" stroke-width="2"><circle cx="27" cy="22" r="9"/><circle cx="73" cy="22" r="9"/></g><g fill="#f3c98a"><circle cx="27" cy="22" r="4.5"/><circle cx="73" cy="22" r="4.5"/></g></svg>`,
 goldenlion_costume: `<svg viewBox="0 0 100 100"><defs><mask id="mmb"><rect width="100" height="100" fill="#fff"/><ellipse cx="50" cy="60" rx="25" ry="28" fill="#000"/></mask></defs>
   <g mask="url(#mmb)" fill="#ffcf3a" stroke="#b07a00" stroke-width="2">${[...Array(14)].map((_,i)=>`<circle cx="${50+40*Math.cos(i/14*6.283)}" cy="${56+40*Math.sin(i/14*6.283)}" r="15"/>`).join("")}<circle cx="50" cy="56" r="40"/></g>
   <g fill="#ffcf3a" stroke="#b07a00" stroke-width="2"><circle cx="27" cy="22" r="9"/><circle cx="73" cy="22" r="9"/></g><g fill="#f3c98a"><circle cx="27" cy="22" r="4.5"/><circle cx="73" cy="22" r="4.5"/></g><g fill="#fff" opacity=".85"><path d="M14 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/><path d="M86 70l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g></svg>`,
 squirrel_costume: `<svg viewBox="0 0 100 100"><path d="M12 64C8 28 30 10 52 10s42 18 37 54c-3 10-10 6-12-6-3-22-14-30-26-30S25 36 23 58c-2 12-9 14-11 6z" fill="#c0622a" stroke="#6e3510" stroke-width="2.5"/>
   <path d="M20 30L14 2l22 16zM80 30l6-28-22 16z" fill="#c0622a" stroke="#6e3510" stroke-width="2.5" stroke-linejoin="round"/><path d="M22 24l-3-14 10 8zM78 24l3-14-10 8z" fill="#f3c98a"/><path d="M15 3l-4-5M85 3l4-5" stroke="#6e3510" stroke-width="3" stroke-linecap="round"/></svg>`,
 blacksquirrel_costume: `<svg viewBox="0 0 100 100"><path d="M12 64C8 28 30 10 52 10s42 18 37 54c-3 10-10 6-12-6-3-22-14-30-26-30S25 36 23 58c-2 12-9 14-11 6z" fill="#3a322c" stroke="#0e0b09" stroke-width="2.5"/>
   <path d="M20 30L14 2l22 16zM80 30l6-28-22 16z" fill="#3a322c" stroke="#0e0b09" stroke-width="2.5" stroke-linejoin="round"/><path d="M22 24l-3-14 10 8zM78 24l3-14-10 8z" fill="#8a7a6a"/><path d="M15 3l-4-5M85 3l4-5" stroke="#0e0b09" stroke-width="3" stroke-linecap="round"/></svg>`,
 devil_costume:`<svg viewBox="0 0 100 100"><path d="M22 40q-12-22 0-36 2 18 16 26zM78 40q12-22 0-36-2 18-16 26z" fill="#d42a2a" stroke="#6e0a0a" stroke-width="2.5" stroke-linejoin="round"/>
   <path d="M18 44q32-18 64 0" fill="none" stroke="#a01818" stroke-width="6" stroke-linecap="round"/></svg>`,
 frank_costume:`<svg viewBox="0 0 100 110"><rect x="12" y="14" width="76" height="90" rx="12" fill="#8fd16a" stroke="#2f5a1a" stroke-width="3"/><path d="M10 10h80v22H10z" fill="#1c1c1c"/>
   <path d="M10 32l8 8 8-8 8 8 8-8 8 8 8-8 8 8 8-8 8 8 8-8" fill="#1c1c1c"/><path d="M26 52h48" stroke="#2f5a1a" stroke-width="2" stroke-dasharray="5 4"/>
   <g fill="#fff" stroke="#2f5a1a" stroke-width="1.5"><ellipse cx="36" cy="64" rx="8" ry="7"/><ellipse cx="64" cy="64" rx="8" ry="7"/></g><g fill="#111"><circle cx="37" cy="65" r="3.5"/><circle cx="63" cy="65" r="3.5"/></g>
   <path d="M34 86q16 6 32 0" stroke="#1c1c1c" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M40 84v6M50 86v6M60 84v6" stroke="#1c1c1c" stroke-width="2"/>
   <g fill="#9aa0a6" stroke="#4a4f55" stroke-width="1.5"><rect x="0" y="66" width="13" height="10" rx="2"/><rect x="87" y="66" width="13" height="10" rx="2"/></g></svg>`,
 santa_costume:`<svg viewBox="0 0 100 155"><path d="M12 42Q20 4 56 2q30 0 36 30l-9 4q-6-18-24-20-28 0-34 30z" fill="#d42a2a" stroke="#7a1010" stroke-width="2"/><circle cx="90" cy="38" r="7" fill="#fff" stroke="#ccc" stroke-width="1.5"/>
   <rect x="6" y="36" width="88" height="14" rx="7" fill="#fff" stroke="#ccc" stroke-width="1.5"/>
   <path d="M16 106q0 46 34 46t34-46q-5 8-14 8-6-4-20-4t-20 4q-9 0-14-8z" fill="#fff" stroke="#cfcfcf" stroke-width="2"/><path d="M36 109q14-9 28 0q-14 7-28 0z" fill="#f2f2f2" stroke="#cfcfcf" stroke-width="1.5"/>
   <ellipse cx="50" cy="95" rx="7" ry="4" fill="#c45050"/></svg>`,
 bumblebee_costume:`<svg viewBox="0 0 100 100"><path d="M12 62C8 26 30 6 52 6s42 20 37 56c-3 10-10 6-12-6-3-22-14-30-26-30S25 34 23 56c-2 12-9 14-11 6z" fill="#222" stroke="#000" stroke-width="2.5"/>
   <path d="M18 30q32-16 64 0" stroke="#ffd21e" stroke-width="7" fill="none"/><g fill="#fff" opacity=".35"><circle cx="34" cy="18" r="3"/><circle cx="62" cy="14" r="2.5"/></g></svg>`});
Object.assign(HOOD_AT, {lion_costume:[1.5,-.3], goldenlion_costume:[1.5,-.3], squirrel_costume:[1.08,-.24], blacksquirrel_costume:[1.08,-.24], devil_costume:[1.0,-.3],
  frank_costume:[1.12,-.12], santa_costume:[1.3,-.45], bumblebee_costume:[1.06,-.12]});
const TAIL_SVG = {lion_costume:`<svg viewBox="0 0 60 100"><path d="M10 96Q4 60 30 50T44 14" fill="none" stroke="#c48f34" stroke-width="7" stroke-linecap="round"/><circle cx="45" cy="12" r="10" fill="#7a4510"/></svg>`,
  goldenlion_costume:`<svg viewBox="0 0 60 100"><path d="M10 96Q4 60 30 50T44 14" fill="none" stroke="#e6b020" stroke-width="7" stroke-linecap="round"/><circle cx="45" cy="12" r="10" fill="#ffcf3a" stroke="#b07a00" stroke-width="2"/></svg>`,
  squirrel_costume:`<svg viewBox="0 0 60 100"><path d="M12 96C-6 70 6 40 26 26 44 12 64 22 54 40 44 54 30 46 34 36 24 52 22 74 34 96z" fill="#c0622a" stroke="#6e3510" stroke-width="2.5"/></svg>`, blacksquirrel_costume:`<svg viewBox="0 0 60 100"><path d="M12 96C-6 70 6 40 26 26 44 12 64 22 54 40 44 54 30 46 34 36 24 52 22 74 34 96z" fill="#3a322c" stroke="#0e0b09" stroke-width="2.5"/></svg>`,
  devil_costume:`<svg viewBox="0 0 60 100"><path d="M8 96Q2 56 28 48t20-30" fill="none" stroke="#a01818" stroke-width="5" stroke-linecap="round"/><path d="M38 22l16-18-2 22z" fill="#d42a2a" stroke="#6e0a0a" stroke-width="2" stroke-linejoin="round"/></svg>`};
const BOAT_SVG = `<svg viewBox="0 0 200 80"><path d="M6 20h188l-22 52H28z" fill="#a8652a" stroke="#4a2408" stroke-width="4" stroke-linejoin="round"/><path d="M14 36h172M20 52h160" stroke="#7a4518" stroke-width="3"/>
  <rect x="6" y="14" width="188" height="10" rx="4" fill="#c98a4a" stroke="#4a2408" stroke-width="3"/><path d="M150 18l40-14" stroke="#7a4518" stroke-width="6" stroke-linecap="round"/><ellipse cx="192" cy="4" rx="10" ry="5" fill="#c98a4a" stroke="#4a2408" stroke-width="2" transform="rotate(-20 192 4)"/></svg>`;
let META={}; fetch("assets/sprites/meta.json").then(r=>r.json()).then(m=>{ META=m; if(state.room) setChar(state.char); });
function setChar(sprite){ const k=kidOf(sprite), av=$("avatar"), [w,h]=RIG[k];
  av.style.setProperty("--ar", w+"/"+h);
  for(const v of SPRITE_FILES) new Image().src=`assets/sprites/${sprDir()}/${v}.png`; // preload: no flicker on turns
  const hat=av.querySelector(".hat"), [hx,hw,hy]=HAT_AT[k], hh=hw*.8*w/h, hood=HOOD_SVG[state.wearing];
  hat.innerHTML = state.hat && !hood ? HAT_SVG[state.hat] : ""; hat.style.cssText=`left:${(hx-hw/2)*100}%;width:${hw*100}%;top:${(hy-hh*.82)*100}%`;
  const hd=av.querySelector(".hood"), m=META[k];
  if(hood && m){ const [sw,up]=HOOD_AT[state.wearing], W=m.head_w*sw; hd.innerHTML=hood;
    hd.style.cssText=`left:${(m.head_cx-W/2)*100}%;width:${W*100}%;top:${(m.head_top+up*m.head_w*w/h)*100}%`; } else hd.innerHTML="";
  setView(view, true); av.classList.toggle("bee", isBee()); av.classList.toggle("broom", state.wearing==="broomstick"); updateFly();
  for(const [c,on] of [["polar",state.wearing==="polarbear_costume"],["invis",state.wearing==="invisible_cloak"],["boat",state.wearing==="boat_costume"]]) av.classList.toggle(c,on);
  av.querySelector(".tail").innerHTML=TAIL_SVG[state.wearing]||""; av.querySelector(".boatwear").innerHTML=state.wearing==="boat_costume"?BOAT_SVG:"";
  buildSkin().then(()=>setView(view,true)); if(state.room) placePet(); }
(function blink(){ setTimeout(()=>{ blinkOn=true; setView(view,true); setTimeout(()=>{ blinkOn=false; setView(view,true); blink(); },150); }, 2200+Math.random()*3200); })();
// ---- flying (Bee Costume): only in the rooms the original let bees fly in, after clicking the bee button ----
const isBee = () => state.wearing==="bee_costume"||state.wearing==="bumblebee_costume";
const isDuck = () => state.wearing==="duck_costume"||state.wearing==="boat_costume";   // the Boat sails where ducks swim
const canFly = () => (isBee() && !!(ROOMS[state.room]||{}).fly) || (state.wearing==="broomstick" && typeof OUTDOOR!=="undefined" && OUTDOOR.includes(state.room));
const flying = () => canFly() && !!state.flyOn;
function updateFly(){ if(!canFly()) state.flyOn=false; const b=$("flybtn"); if(b){ b.classList.toggle("hidden", !canFly()); b.classList.toggle("on", flying());
    b.querySelector(".tip").textContent = flying() ? "Land" : isBee() ? "Fly! (Bee Costume)" : "Fly! (Broomstick)"; }
  $("avatar").classList.toggle("fly", flying()); }
function toggleFly(){ if(!canFly()) return; state.flyOn=!state.flyOn; updateFly();
  if(!state.flyOn){ const R=ROOMS[state.room]; if(!inPoly(state.x,state.y,R.walk)){ const [x,y]=nearestFloor(R,state.x,state.y); state.tx=x; state.ty=y; } }
  toast(state.flyOn ? (isBee()?"Bzzz! You're flying!":"Whoosh! You're flying on the broomstick!")+" Click anywhere in the room." : "You landed."); }
function nearestFloor(R,x,y){ let best=[50,88], bd=1e9;
  for(let yy=40;yy<=99;yy+=1.5) for(let xx=1;xx<=99;xx+=1.5) if(inPoly(xx,yy,R.walk)){ const d=Math.hypot(xx-x,(yy-y)*.5625); if(d<bd){ bd=d; best=[xx,yy]; } }
  return best; }

// ---- talk box ----
function openTalk(who, face, txt, choices){ const t=$("talk"); t.classList.remove("hidden");
  t.querySelector(".who").textContent=who; t.querySelector(".face").innerHTML=face; t.querySelector(".txt").innerHTML=txt;
  const ch=t.querySelector(".ch"); ch.innerHTML="";
  for(const [label,fn] of choices){ const b=document.createElement("button"); b.textContent=label; b.onclick=()=>fn(b); ch.appendChild(b); } }
function closeTalk(){ $("talk").classList.add("hidden"); }


let npcs=[]; // live room characters for the 30 ms loop: {el, x, y, ...}
function placeNPCs(key){ npcs=[]; clearTimeout(placeNPCs._t);
  if(key==="town") placeGrandma(); if(key==="jigsaw"){ drawJigBoard(); orbFlower(ofStage(MG.jigState())); } if(key==="paint") muralEnter(); else muralLeave();
  if(key==="tomatocave") drawMeter();
  if(key==="jungle"){ if(!state.conkerAt) state.conkerAt=Date.now()+60000; conkerCheck(); }
  placeStone(key); placePet(); }

// ---- Grandma (cut out of the Timber Town picture): asks a simple question in a bubble; type the right answer in the chat for a Chest Key ----
const GRAN_BOX=[579.2,333.3,645.8,424.5]; // view coords of assets/npc/grandma.png
const QUIZ = [ // [question, right answer, wrong, wrong]
 ["What is the name of the owl who hides all over the world?","Pepe","Hooty","Ollie"],
 ["How many orbs is a Golden Tomato worth?","20","5","100"],
 ["Where do tomatoes grow?","The Tomato Cave","The Disco","Moonbase Alfalfa"],
 ["Where does the rocket at the Launch Pad fly to?","Moonbase Alfalfa","Timber Town","Lazy Lagoon"],
 ["Which costume lets you fly?","The Bee Costume","The Duck Costume","The Bear Costume"],
 ["How many things fit in your bag?","200","50","1000"],
 ["Who runs the seed shop in Buzz Market?","Alf","Pepe","The Mole"],
 ["What do you plant in your Garden to grow things?","Seeds","Cookies","Orbs"],
 ["How many legs does a spider have?","8","6","10"],
 ["What colour do you get when you mix blue and yellow?","Green","Purple","Orange"],
 ["Which planet is called the Red Planet?","Mars","Venus","Jupiter"],
 ["How many days are there in a week?","7","5","10"],
 ["What do bees make?","Honey","Milk","Jam"],
 ["What is frozen water called?","Ice","Steam","Sand"],
 ["Which is the biggest ocean?","The Pacific","The Atlantic","The Indian"],
 ["How many continents are there?","7","5","9"],
 ["Which animal is called the King of the Jungle?","The lion","The elephant","The monkey"],
 ["What is 5 + 7?","12","11","13"],
 ["What is the capital city of France?","Paris","Rome","Madrid"],
 ["How many sides does a triangle have?","3","4","5"],
 ["What does a caterpillar turn into?","A butterfly","A bee","A beetle"],
 ["What is the fastest land animal?","The cheetah","The horse","The rabbit"],
 ["What is the closest star to the Earth?","The Sun","The Moon","The North Star"],
 ["How many hours are there in a day?","24","12","60"],
 ["Which of these birds cannot fly?","The penguin","The owl","The robin"],
 ["Which is the biggest planet?","Jupiter","Earth","Mars"],
 ["What do plants need from the sky to grow?","Sunlight","Thunder","Snow"],
 ["How many legs does an insect have?","6","8","4"],
 ["What is 10 - 4?","6","5","7"],
 ["Which season comes after winter?","Spring","Summer","Autumn"]];
const GRAN_HI=["Come here, dearie! Answer me this:","Ooh, a visitor! Here's one for you:","Let's see how clever you are, sweetie:","I've got another one, dear:"];
function placeGrandma(){ const [x1,y1,x2,y2]=GRAN_BOX, d=document.createElement("div"); d.className="gran";
  d.style.cssText=`left:${x1/10}%;top:${y1/5.625}%;width:${(x2-x1)/10}%;height:${(y2-y1)/5.625}%`;
  d.innerHTML=`<img src="assets/npc/grandma.png${BUST}" alt="Grandma"><span class="tip">Grandma</span>`;
  d.onclick=ev=>{ ev.stopPropagation(); d.classList.remove("hop"); void d.offsetWidth; d.classList.add("hop"); askQuiz("gran", d); };
  $("npcs").appendChild(d); npcs.push({el:d, feet:y2/5.625-1.5}); }

// Grandma asks ONE question in a speech bubble, as in the original: you type the answer in the
// chat and she replies in a bubble. A right answer earns a Chest Key (it opens the chest in the Corridor or the Cave).
const QUIZ_WHO={gran:{hi:GRAN_HI, right:["That's right, dearie! Clever sausage!","Well done, sweetie!"], wrong:"Oh dear, not quite!", got:"Grandma gave you a key!"}};
let quizAsk=null;   // the question waiting for an answer in the chat: {who, qi, el, room}
// a speech bubble over an NPC, like the players' chat bubbles
function npcSay(el, text, secs=6){ let b=el.querySelector(".nbub"); if(!b){ b=document.createElement("div"); b.className="nbub"; el.appendChild(b); }
  b.textContent=text; b.classList.add("show"); clearTimeout(b._h); b._h=setTimeout(()=>b.classList.remove("show"), secs*1000); }
function askQuiz(who, el){ const W=QUIZ_WHO[who];
  if(quizAsk && quizAsk.el===el && quizAsk.room===state.room) return npcSay(el, QUIZ[quizAsk.qi][0]+" (Type your answer in the chat!)", 20);
  let left=QUIZ.map((q,i)=>i).filter(i=>!state.quizDone.has(i)); if(!left.length){ state.quizDone.clear(); left=QUIZ.map((q,i)=>i); }
  const qi=pick(left); quizAsk={who, qi, el, room:state.room};
  npcSay(el, `${pick(W.hi)} ${QUIZ[qi][0]} (Type your answer in the chat!)`, 20); }
// typed answers: case, punctuation, "the/a" and spaces don't matter; numbers may be written as words; the first
// main word is enough ("bee" for The Bee Costume, "tomato" for The Tomato Cave)
const NUMW={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,twenty:20,"twentyfour":24,sixty:60,hundred:100,"twohundred":200};
const ansNorm=t=>t.toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\b(the|a|an|its|it s|is)\b/g," ").replace(/\s+/g,"");
function quizRight(said, right){ const s=ansNorm(said), r=ansNorm(right);
  if(/^\d+$/.test(r)) return (s.match(/\d+/g)||[]).includes(r) || Object.entries(NUMW).some(([w,n])=>String(n)===r && s.includes(w) && !s.includes(w+"ty"));
  const key=ansNorm(right.replace(/^(the|a|an)\s+/i,"").split(/\s+/)[0]); return s.includes(key); }
function quizHear(said){ const Q=quizAsk; if(!Q || Q.room!==state.room || !Q.el.isConnected) return; quizAsk=null;
  const W=QUIZ_WHO[Q.who], right=QUIZ[Q.qi][1];
  setTimeout(()=>{ if(quizRight(said, right)){ state.quizDone.add(Q.qi); giveItem("chest_key"); save();
      npcSay(Q.el, `${pick(W.right)} Here's a Chest Key! It opens the chest in the Corridor, or the lost one in the Cave.`, 7); found(W.got,"chest_key"); }
    else npcSay(Q.el, `${W.wrong} It's ${right.replace(/^The /,"the ")}. Click me for another question.`, 7); }, 700); }

// ---- "You found an item!" box (as in the original): harvests, the chest, pet digging, golden stones ----
function giveItem(id){ if(state.inv.length<200) state.inv.push({id}); else toast("Inventory full (200)!"); refreshHUD(); }
function found(title, id, orbs){ const f=$("found"); f.querySelector("b").textContent=title;
  f.querySelector(".ico").innerHTML = id ? iconOf(id) : `<span class="emo">🟠</span>`;
  f.querySelector(".nm").textContent = id ? ITEMS[id].name : orbs+" orbs";
  f.classList.remove("hidden"); f.classList.remove("pop"); void f.offsetWidth; f.classList.add("pop"); clearTimeout(f._h); f._h=setTimeout(()=>f.classList.add("hidden"),4200); }
const SEEDS = () => Object.keys(ITEMS).filter(k=>ITEMS[k].kind==="seed"&&k!=="bee_seed");
const pick = a => a[Math.floor(Math.random()*a.length)];

// ---- the treasure chest in the Corridor: a Chest Key opens it ----
function openChest(){ const i=state.inv.findIndex(x=>x.id==="chest_key");
  if(i<0) return toast("The treasure chest is locked. Grandma in Timber Town, or the golden stones, can give you a Chest Key.");
  state.inv.splice(i,1); const r=Math.random();
  if(r<.3){ giveItem("bee_seed"); found("You opened the chest!","bee_seed"); }
  else if(r<.75){ const s=pick(SEEDS()); giveItem(s); found("You opened the chest!",s); }
  else { const o=150+Math.floor(Math.random()*26)*10; state.orbs+=o; refreshHUD(); found("You opened the chest!",null,o); }
  save(); }

// ---- golden clue stones: one turns up in the next room you enter (then a rest after each set); it riddles where the next one is (never your Garden or House).
//      Find three and the last one holds a Chest Key. ----
const RIDDLE = {
 town:"Where Grandma waits and the Disco treehouse stands tall, find the town at the heart of it all.",
 market:"Where Alf sells seeds and the busy bees buzz, go shopping for the next stone, because!",
 jungle:"Where water tumbles and fishers compete, and bees fly in a tree, you'll find a golden treat.",
 lagoon:"Where the water is lazy and frogs like to snooze, look by the lagoon. You've nothing to lose!",
 disco:"Where the lights flash and everybody dances, take a spin on the floor and try your chances.",
 cave:"Down in the dark where the water drips, a golden stone waits. Mind your trips!",
 tomatocave:"Where red fruit grows and monsters roam, a golden stone has made its home.",
 tunnel:"A long dark tunnel between two caves: look inside if you are brave.",
 corridor:"A lone bulb glows over a treasure chest. The next stone is near it, so do your best.",
 boatdrop:"Where boats tumble down with a splash and a roar, the next golden stone sits on the shore.",
 jigsaw:"Where puzzle pieces fit together, the stone hides in the cavern, whatever the weather.",
 toptree:"Where the moon shines on the falling stream, a golden stone is there to gleam.",
 treetop:"High in the branches where conkers are played, a golden stone shines in the shade.",
 launchpad:"Where rockets wait to zoom to the stars, look on the ground. It isn't far!",
 moonbase:"Fly to the Moon where the astronauts stay, a golden stone glows by the base today.",
 alien:"On a strange planet far, far away, a golden stone waits for you to play.",
 hut:"Where friends meet up and parties start, find the hut that's full of heart."};
const STONE_REST=8*60000;
function randomFloor(room){ const W=ROOMS[room].walk; for(let i=0;i<200;i++){ const x=8+Math.random()*84, y=68+Math.random()*24; if(inPoly(x,y,W)) return [x,y]; } return nearestFloor(ROOMS[room],50,85); }
function placeStone(key){ const S=state.stone;
  if(!S && RIDDLE[key] && Date.now()>(state.stoneNext||0)){ state.stone={room:key, n:0, at:randomFloor(key)}; save(); }
  if(!state.stone || state.stone.room!==key) return;
  const [x,y]=state.stone.at, d=document.createElement("div"); d.className="stone";
  d.style.cssText=`left:${x}%;top:${y}%;width:${5.6*scaleAt(y)}%`;
  d.innerHTML=`<img src="assets/npc/stone.png${BUST}" alt="Golden stone"><span class="tip">A golden stone...</span>`;
  d.onclick=ev=>{ ev.stopPropagation(); clickStone(d); }; $("npcs").appendChild(d); }
function clickStone(d){ if(d.classList.contains("gone")) return; const S=state.stone; S.n++; stat("stones"); d.classList.add("gone");
  const talk=(t,secs)=>{ npcSay(d,t,secs); setTimeout(()=>d.remove(), secs*1000+300); };   // the stone fades; its words stay a while
  if(S.n>=3){ state.stone=null; state.stoneNext=Date.now()+STONE_REST; giveItem("chest_key"); save();
    found("The last golden stone held a key!","chest_key");
    return talk("You found all three golden stones! Inside this one is a Chest Key. It opens the treasure chest in the Corridor.", 8); }
  const next=pick(Object.keys(RIDDLE).filter(k=>k!==S.room)); state.stone={room:next, n:S.n, at:randomFloor(next)}; save();
  talk(`(${S.n}/3) ${RIDDLE[next]}`, 14); }

// ---- pets: walk one from My Stuff; it follows you around and digs for treasure ----
const PET_COL = {pet_cat:["#f0a050","#ffe0b8"], pet_dog:["#c8925a","#f3e0c4"], pet_squirrel:["#b8642a","#f2c896"], pet_goldenlion:["#f2c13a","#fff0b8"],
  pet_polarbear:["#f4f7fb","#ffffff"], pet_blacksquirrel:["#2b2622","#5b524b"]};
function petSVG(id){ const [c,b]=PET_COL[id]||PET_COL.pet_cat, o="#3a2412", eye=`<circle cx="74" cy="34" r="3.2" fill="#111"/><circle cx="75" cy="33" r="1" fill="#fff"/>`;
  const legs=`<g class="pl"><rect x="34" y="62" width="8" height="16" rx="4" fill="${c}" stroke="${o}" stroke-width="1.5"/><rect x="58" y="62" width="8" height="16" rx="4" fill="${c}" stroke="${o}" stroke-width="1.5"/></g>
    <g class="pr"><rect x="26" y="62" width="8" height="16" rx="4" fill="${c}" stroke="${o}" stroke-width="1.5"/><rect x="66" y="62" width="8" height="16" rx="4" fill="${c}" stroke="${o}" stroke-width="1.5"/></g>`;
  const body=`<ellipse cx="48" cy="56" rx="28" ry="15" fill="${c}" stroke="${o}" stroke-width="2"/><ellipse cx="50" cy="61" rx="17" ry="7" fill="${b}"/>`;
  if(id.includes("squirrel")) return `<svg viewBox="0 0 100 82"><path d="M24 58C2 52 0 18 18 10c14-6 22 10 12 18-6 5-4 16 2 24z" fill="${c}" stroke="${o}" stroke-width="2"/>${legs}${body}
    <circle cx="70" cy="38" r="15" fill="${c}" stroke="${o}" stroke-width="2"/><path d="M62 26l2-12 7 10z" fill="${c}" stroke="${o}" stroke-width="1.5"/><ellipse cx="78" cy="44" rx="7" ry="5" fill="${b}"/>${eye}<circle cx="84" cy="41" r="2.2" fill="#3a1d10"/></svg>`;
  if(id==="pet_dog") return `<svg viewBox="0 0 100 82"><path d="M20 50q-12-10-8-22" fill="none" stroke="${o}" stroke-width="7" stroke-linecap="round"/><path d="M20 50q-12-10-8-22" fill="none" stroke="${c}" stroke-width="4.5" stroke-linecap="round"/>${legs}${body}
    <circle cx="70" cy="36" r="15" fill="${c}" stroke="${o}" stroke-width="2"/><ellipse cx="82" cy="42" rx="9" ry="7" fill="${b}" stroke="${o}" stroke-width="1.5"/><ellipse cx="89" cy="39" rx="3.4" ry="2.6" fill="#2a1a10"/>
    <path d="M60 24c-8 0-12 14-8 22 4-2 8-10 8-22z" fill="#8a5a30" stroke="${o}" stroke-width="1.5"/>${eye}<path d="M82 48q4 3 7 0" fill="none" stroke="${o}" stroke-width="1.4"/></svg>`;
  if(id==="pet_polarbear") return `<svg viewBox="0 0 100 82"><g style="filter:drop-shadow(0 0 1px #8aa)">${legs}<ellipse cx="46" cy="54" rx="32" ry="19" fill="${c}" stroke="#9aaab8" stroke-width="2"/>
    <circle cx="72" cy="38" r="15" fill="${c}" stroke="#9aaab8" stroke-width="2"/><circle cx="63" cy="25" r="5" fill="${c}" stroke="#9aaab8" stroke-width="1.5"/><ellipse cx="83" cy="43" rx="8" ry="6" fill="#e6edf4" stroke="#9aaab8" stroke-width="1.2"/><ellipse cx="89" cy="41" rx="3" ry="2.3" fill="#222"/>${eye}</g></svg>`;
  const mane = id==="pet_goldenlion" ? `<circle cx="70" cy="37" r="21" fill="#c9771e" stroke="${o}" stroke-width="1.5"/>` : "";
  return `<svg viewBox="0 0 100 82"><path d="M21 52q-14-4-12-22" fill="none" stroke="${o}" stroke-width="7" stroke-linecap="round"/><path d="M21 52q-14-4-12-22" fill="none" stroke="${c}" stroke-width="4.5" stroke-linecap="round"/>${legs}${body}${mane}
    <circle cx="70" cy="37" r="15" fill="${c}" stroke="${o}" stroke-width="2"/><path d="M58 28l2-14 9 9zM75 23l9-8 1 14z" fill="${c}" stroke="${o}" stroke-width="1.5" stroke-linejoin="round"/>
    <ellipse cx="78" cy="44" rx="7" ry="5" fill="${b}"/>${eye}<path d="M83 41l3 2-3 2z" fill="#e07a8a"/><g stroke="${o}" stroke-width=".8"><path d="M86 44l10-2M86 46l10 1"/></g></svg>`; }
let pet=null;
function placePet(){ document.querySelector(".pet")?.remove(); pet=null; if(!state.pet||!state.room) return;
  const d=document.createElement("div"); d.className="pet"; d.innerHTML=petSVG(state.pet)+`<span class="tip">${petTip()}</span>`;
  d.onclick=ev=>{ ev.stopPropagation(); d.classList.remove("happy"); void d.offsetWidth; d.classList.add("happy"); setTimeout(()=>petDig(false),450); };
  $("npcs").appendChild(d); pet={el:d, x:state.x-5, y:state.y, digging:0, goal:null}; }
setInterval(()=>{ if(!pet||!pet.el.isConnected) return; const now=Date.now();
  if(pet.digging>now) return;
  const gx=pet.goal?pet.goal[0]:state.x-state.facing*5, gy=pet.goal?pet.goal[1]:state.y+.6, dx=gx-pet.x, dy=gy-pet.y, d=Math.hypot(dx,dy);
  const moving=d>(pet.goal?.5:2.5); pet.el.classList.toggle("walk",moving);
  if(moving){ const sp=Math.min(d,pet.goal?1.3:1.25); pet.x+=dx/d*sp; pet.y+=dy/d*sp; if(Math.abs(dx)>.3) pet.el.classList.toggle("left",dx<0); }
  else if(pet.goal){ const g=pet.goal; pet.goal=null; g[2](); }
  const w=6.6*scaleAt(pet.y); /* knee-high to the avatar */ pet.el.style.cssText=`left:${pet.x}%;top:${pet.y}%;width:${w}%;z-index:${pet.y>state.y?5:3}`; },30);
// digging: click your pet (or wait: it digs by itself now and then) and it digs right where it stands. It leaves a
// dirt hole behind, and what it found pops out of the hole. Indoors and up in the trees there's no ground to dig.
const NO_DIG = new Set(["house","alfs_shop","disco","treehouse","toptree","treetop","hut","moonbase","corridor","tunnel"]);
let digReady=0;
function petDig(auto){ if(!pet||pet.goal||pet.digging>Date.now()) return;
  if(NO_DIG.has(state.room)) return auto||toast("There's no soft ground in here. Your pet can dig outside!");
  if(petMood(state.pet)<25) return auto||toast(`Your ${petName(state.pet)} is too tired and sad to dig. Feed it, or let it rest in a kennel in your Garden!`);
  if(Date.now()<digReady) return auto||toast("Your pet is still tired from digging. Give it a moment!");
  digReady=Date.now()+25000; const x=pet.x+(pet.el.classList.contains("left")?-1.5:1.5), y=pet.y+.3;
  pet.digging=Date.now()+2300; pet.el.classList.add("dig"); pet.el.classList.remove("walk");
  for(let i=0;i<14;i++) setTimeout(()=>{ const p=document.createElement("i"); p.className="dirt"; p.style.left=(x+Math.random()*2-1)+"%"; p.style.top=(y-1)+"%";
    p.style.setProperty("--dx",(Math.random()*6-3)+"cqw"); $("npcs").appendChild(p); setTimeout(()=>p.remove(),700); }, i*150);
  const room=state.room;
  setTimeout(()=>{ if(!pet) return; pet.el.classList.remove("dig"); if(state.room!==room) return;
    const h=document.createElement("img"); h.className="dughole"; h.src="assets/npc/dighole.png"+BUST;     // the hole stays a while
    h.style.cssText=`left:${x}%;top:${y}%;width:${5.8*scaleAt(y)}%`; $("npcs").appendChild(h); setTimeout(()=>h.classList.add("gone"),45000); setTimeout(()=>h.remove(),47000);
    const r=Math.random(), id = r<.04 ? "bee_seed" : r<.28 ? pick(SEEDS()) : null, lv=petLv((state.petXP||{})[state.pet]||0)[0], o=Math.round((10+Math.floor(Math.random()*11)*5)*(1+(lv-1)*.08));   // higher levels dig up more
    const up=document.createElement("div"); up.className="digup"; up.style.cssText=`left:${x}%;top:${y}%;width:${3.4*scaleAt(y)}%`;   // what it found pops out
    up.innerHTML = id ? iconOf(id) : `<span class="orb"></span>`; $("npcs").appendChild(up); setTimeout(()=>up.remove(),1500);
    setTimeout(()=>{ if(id){ giveItem(id); found("Your pet dug something up!",id); } else { state.orbs+=o; refreshHUD(); found("Your pet dug up orbs!",null,o); } save(); petXP(15); },1100); }, 2300); }
setInterval(()=>{ if(pet && !traveling && state.room && Math.random()<.35 && Math.hypot(state.tx-state.x,state.ty-state.y)<.5) petDig(true); }, 20000);

// ---- the conker up in the Jungle Falls tree: it grows back a while after it's taken; only a bee can fly up to it ----
const CONKER_AT=[24,14.4], conkerSVG=`<svg viewBox="0 0 60 60"><defs><radialGradient id="ckg" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#b86a3a"/><stop offset=".6" stop-color="#6e3416"/><stop offset="1" stop-color="#3a1808"/></radialGradient></defs>
 <path d="M30 4c14 0 25 11 25 26S44 57 30 57 5 45 5 30 16 4 30 4z" fill="url(#ckg)" stroke="#2a1206" stroke-width="2"/>
 <path d="M12 22c6-10 30-12 38 0-4 14-34 14-38 0z" fill="#e8dcae" stroke="#a89a6a" stroke-width="1.5"/><ellipse cx="22" cy="36" rx="5" ry="8" fill="#fff" opacity=".28" transform="rotate(25 22 36)"/></svg>`;
function conkerCheck(){ if(state.room!=="jungle"||document.querySelector(".conker")||Date.now()<state.conkerAt) return;
  const d=document.createElement("div"); d.className="conker"; d.style.cssText=`left:${CONKER_AT[0]}%;top:${CONKER_AT[1]}%`;
  d.innerHTML=conkerSVG+`<span class="tip">A shiny conker, high up in the tree</span>`;
  d.onclick=ev=>{ ev.stopPropagation(); if(!isBee()) return toast("It's way up in the tree! Only a bee could fly up there. (Wear a Bee Costume)");
    state.tx=CONKER_AT[0]+1; state.ty=CONKER_AT[1]+16; conkerGrab=d; }; $("npcs").appendChild(d); }
let conkerGrab=null;
setInterval(()=>{ conkerCheck();
  if(conkerGrab&&conkerGrab.isConnected&&Math.hypot(state.x-CONKER_AT[0]-1,state.y-CONKER_AT[1]-16)<1.5){ const d=conkerGrab; conkerGrab=null;
    d.classList.add("got"); setTimeout(()=>d.remove(),500); state.conkerAt=Date.now()+(4+Math.random()*4)*60000;
    giveItem("conker"); state.orbs+=25; refreshHUD(); save(); found("You grabbed the conker! +25 orbs","conker"); } },250);

// ---- Busy Bee: only bees fly in; it opens seamlessly, full screen, and you leave through the tree trunk ----
const BB={w:790,h:510, play:[392,170], trunk:[655,300,790,490]};
// BusyBeez lobby: the Queen Bee asks for help ("WOULD YOU LIKE TO HELP ME BY COLLECTING HONEY? CLICK ON ME TO BEGIN."),
// then you pick Game 1, 2 or 3. The rooms use the game's own three backgrounds (BeeGameRoom1/2/3). Offline there are no
// other bees to share a room with, so the choice sets the scene around the game; the game itself is the original SWF.
const BB_ROOMS = [["Game 1","Sunny Meadow"],["Game 2","Sunset Hive"],["Game 3","Moonlight Garden"]];
function openBusyBee(){ if(!isBee()) return toast("Only bees can fly into BusyBeez! Grow a Bee Costume from a Bee Seed and wear it.");
  closePanels(); circleWipe(()=>{ const o=$("bbov"); o.classList.remove("hidden"); o.style.backgroundImage=""; o.querySelector(".bbstage").classList.add("hidden");
    let L=o.querySelector(".bblobby"); if(!L){ L=document.createElement("div"); L.className="bblobby"; o.appendChild(L); }
    L.classList.remove("hidden"); L.innerHTML=`<div class="bbsign">BusyBeez</div>
      <div class="bbqueen"><img src="assets/bee/queen.png" alt="Queen Bee"><div class="bbsay">WOULD YOU LIKE TO HELP ME BY COLLECTING HONEY? CLICK ON ME TO BEGIN.</div></div>
      <div class="bbrooms hidden">${BB_ROOMS.map(([g,n],i)=>`<button class="bbroom" data-i="${i+1}"><img src="assets/bee/room${i+1}.jpg" alt=""><b>${g}</b><small>${n}</small></button>`).join("")}</div>
      <button class="hbtn bbleave">Leave BusyBeez</button>`;
    L.querySelector(".bbqueen").onclick=()=>{ L.querySelector(".bbsay").textContent="Splendid! Pick a game room, and fill my honey pot!"; L.querySelector(".bbrooms").classList.remove("hidden"); };
    L.querySelectorAll(".bbroom").forEach(b=>b.onclick=()=>startBusyBee(+b.dataset.i));
    L.querySelector(".bbleave").onclick=()=>circleWipe(()=>o.classList.add("hidden"),()=>{}); }, ()=>{}); }
function startBusyBee(room){ circleWipe(()=>{ const o=$("bbov"); o.querySelector(".bblobby").classList.add("hidden"); o.style.backgroundImage=`url(assets/bee/room${room}.jpg)`;
    o.querySelector(".bbstage").classList.remove("hidden"); const box=o.querySelector(".bbstage"), r=o.getBoundingClientRect(), k=Math.min(r.width/BB.w, r.height/BB.h);
    box.style.width=BB.w*k+"px"; box.style.height=BB.h*k+"px"; box.querySelectorAll("ruffle-player").forEach(p=>p.remove());
    const [x1,y1,x2,y2]=BB.trunk, ex=o.querySelector(".bbexit"); ex.style.cssText=`left:${x1/BB.w*100}%;top:${y1/BB.h*100}%;width:${(x2-x1)/BB.w*100}%;height:${(y2-y1)/BB.h*100}%`;
    withRuffle(()=>{ const p=window.RufflePlayer.newest().createPlayer(); box.prepend(p); p.volume=state.sound?1:0; bbT0=Date.now();
      p.load({url:GAMES.busybee.swf, autoplay:"on", unmuteOverlay:"hidden", splashScreen:false}).then(()=>{
        // skip the title card: press its PLAY NOW! button as soon as the movie is up
        const press=()=>{ const t=p.shadowRoot&&p.shadowRoot.querySelector("canvas")||p, rr=p.getBoundingClientRect(), cx=rr.left+BB.play[0]/BB.w*rr.width, cy=rr.top+BB.play[1]/BB.h*rr.height;
          for(const ty of ["pointermove","pointerdown","pointerup"]) t.dispatchEvent(new PointerEvent(ty,{bubbles:true,clientX:cx,clientY:cy,pointerId:1,pointerType:"mouse",isPrimary:true,button:0,buttons:ty==="pointerdown"?1:0})); };
        [700,1400,2200].forEach(ms=>setTimeout(()=>{ if(!o.classList.contains("hidden")) press(); },ms)); }); }); }, ()=>toast(`${BB_ROOMS[room-1][0]}: ${BB_ROOMS[room-1][1]}. Bzzz!`)); }
let bbT0=0;
function closeBusyBee(){ const got=playPay(bbT0); bbT0=0;
  circleWipe(()=>{ const o=$("bbov"); o.querySelectorAll("ruffle-player").forEach(p=>p.remove()); o.classList.add("hidden"); }, ()=>{ if(got) toast(`+${got} orbs for collecting honey in Busy Bee!`); }); }

// ---- tomato monsters: when the meter bursts, mini tomato monsters hop out of the Tomato Dungeon, chase anyone close for
//      a while (they grab a tomato back), then go home through the gate. They stay on the ground floor. ----
// the original Tomato Monster, cut frame by frame from footage of the real game (1:17-1:27 of the reference video):
// standing (front), walking towards you, walking away (back) and walking sideways (faces right; mirrored for left).
// Each is a strip of frames that plays in a loop; the class d-idle/d-down/d-up/d-side on the element picks one.
const TMON_N={idle:4,down:4,up:4,side:4};
const tmonHTML=()=>`<div class="tms">${Object.entries(TMON_N).map(([k,n])=>`<img class="tm-${k}" src="assets/npc/tmon_${k}.png${window.BUST||""}" style="width:${n*100}%;--n:${n}" alt="">`).join("")}</div>`;
// which strip fits a move of (dx,dy) in room % (y is squashed to screen proportions)
const tmonDir=(dx,dy)=>Math.hypot(dx,dy*.5625)<.05 ? "idle" : Math.abs(dx)>Math.abs(dy*.5625)*1.1 ? "side" : dy>0 ? "down" : "up";
function tmonSet(el,dir,left){ for(const k in TMON_N) el.classList.toggle("d-"+k, k===dir); el.classList.toggle("left", !!left); }
function spawnMonster(i){ const d=document.createElement("div"); d.className="tmon pop d-idle"; d.innerHTML=tmonHTML()+`<span class="tip">Tomato Monster! Click to squish it</span>`;
  const m={el:d, mon:true, x:36.2, y:48, tx:30+i*9, ty:72, stunUntil:0, coolUntil:0, until:Date.now()+28000+i*900};
  d.onclick=ev=>{ ev.stopPropagation(); if(Date.now()<m.stunUntil) return; m.stunUntil=Date.now()+2600; stat("monsters"); d.classList.remove("squash","pop"); void d.offsetWidth; d.classList.add("squash"); toast("SQUISH! The tomato monster is dizzy."); };
  d.addEventListener("animationend", e=>{ if(e.animationName==="tmPop"||e.animationName==="tmSquash") d.classList.remove("pop","squash"); });
  $("npcs").appendChild(d); npcs.push(m); }
setInterval(()=>{ if(traveling||!state.room) return; const now=Date.now(), R=ROOMS[state.room];
  for(const n of npcs){ if(!n.el.isConnected) continue;
    if(!n.mon){ n.el.style.zIndex = state.y < n.feet ? 5 : 3; continue; } // Grandma: in front of you when you stand behind her
    if(now<n.stunUntil){ tmonSet(n.el,"idle"); continue; }
    const home=now>n.until, FL=R.zones ? R.zones[R.zones.length-1] : R.walk;   // monsters keep to the ground
    if(home){ n.tx=36.2; n.ty=48; if(Math.hypot(n.x-36.2,n.y-48)<1){ n.el.remove(); continue; } }
    const pdx=state.x-n.x, pdy=state.y-n.y, pd=Math.hypot(pdx,pdy), chase=!home&&pd<20&&now>n.coolUntil&&!flying()&&now>(state.giantUntil||0)&&inPoly(state.x,state.y,FL);
    n.el.classList.toggle("chase", chase);
    if(chase){ n.tx=state.x; n.ty=state.y; }
    const dx=n.tx-n.x, dy=n.ty-n.y, d=Math.hypot(dx,dy), sp=chase?.42:.22;
    if(d<.6){ if(!chase&&!home){ do{ n.tx=10+Math.random()*80; n.ty=62+Math.random()*34; } while(!inPoly(n.tx,n.ty,FL)); } }
    else { n.x+=dx/d*Math.min(d,sp); n.y+=dy/d*Math.min(d,sp); }
    tmonSet(n.el, d<.6?"idle":tmonDir(dx,dy), dx<0);
    if(chase && pd<3.2){ n.coolUntil=now+4000; monsterGotYou(n); }
    const w=6.4*scaleAt(n.y); n.el.style.cssText=`left:${n.x}%;top:${n.y}%;width:${w}%;z-index:${n.y>state.y?5:3}`; } },30);
function monsterGotYou(n){ const i=state.inv.findIndex(x=>x.id==="tomato");
  if(i>=0){ state.inv.splice(i,1); state.orbs=Math.max(0,state.orbs-5); refreshHUD(); save(); }
  toast(i>=0?"SPLAT! A tomato monster got you and grabbed a tomato back (-5 orbs)!":"SPLAT! A tomato monster got you!");
  const a=Math.atan2(state.y-n.y, state.x-n.x), bx=state.x+Math.cos(a)*10, by=state.y+Math.sin(a)*10; // you stumble back
  if(inPoly(bx,by,ROOMS[state.room].walk)){ state.tx=bx; state.ty=by; }
  const R=ROOMS[state.room], FL=R.zones ? R.zones[R.zones.length-1] : R.walk;
  do{ n.tx=10+Math.random()*80; n.ty=62+Math.random()*34; } while(!inPoly(n.tx,n.ty,FL)); }

// ---- the Tomato Cave meter: the thermometer by the dungeon gate. Every tomato stolen here fills it (shared by everyone in
//      the cave through the server; alone offline). Full: the mini monsters come out and whoever stole the last tomato
//      turns into a Tomato Monster for a while, as in the original (no picking; the monsters leave their own alone). ----
const TMETER={n:0, max:12}, GIANT_MS=15000;
function drawMeter(){ if(state.room!=="tomatocave") return; let d=document.querySelector(".tmeter");
  if(!d){ d=document.createElement("div"); d.className="tmeter"; d.style.cssText=`left:${481/10}%;top:${96/5.625}%;width:${11/10}%;height:${88/5.625}%`;
    d.innerHTML=`<i></i><span class="tip"></span>`; $("npcs").appendChild(d); }
  const f=Math.min(1,TMETER.n/TMETER.max); d.querySelector("i").style.height=f*100+"%"; d.classList.toggle("hot", f>=.75);
  d.querySelector(".tip").textContent=`Tomato meter ${TMETER.n}/${TMETER.max}: steal too many tomatoes and the monsters get out!`; }
function meterSteal(){ if(NET.on && NET.me) return netSend({t:"steal"});   // the server counts for everyone and tells us
  if(++TMETER.n>=TMETER.max){ TMETER.n=TMETER.max; drawMeter(); meterBurst(NET.me||state.name||"you", true); } else drawMeter(); }
function netMeter(m){ TMETER.max=m.max; TMETER.n=m.n; drawMeter(); if(m.burst) meterBurst(m.burst, m.burst===NET.me); }
function meterBurst(who, mine){ if(state.room!=="tomatocave") return; const d=document.querySelector(".tmeter"); d?.classList.add("burst");
  toast(mine ? "Uh oh! One tomato too many... the monsters are out, and you've turned into a TOMATO MONSTER!" : `${who} stole one tomato too many! The tomato monsters are out!`);
  for(let i=0;i<5;i++) setTimeout(()=>{ if(state.room==="tomatocave") spawnMonster(i); }, 700+i*450);
  if(mine){ state.giantUntil=Date.now()+GIANT_MS; giantOn($("avatar")); } else { const r=NET.players.get(who); if(r) giantOn(r.el); }
  setTimeout(()=>{ d?.classList.remove("burst"); TMETER.n=0; drawMeter(); }, 1600); }
// a player turned Tomato Monster: the strip follows the way they walk (your own avatar is already mirrored when facing left)
function giantOn(el){ let g=el.querySelector(":scope > .gtom"); if(!g){ g=document.createElement("div"); g.className="gtom d-idle"; g.innerHTML=tmonHTML(); el.appendChild(g); }
  el.classList.remove("giant-off"); el.classList.add("giant"); clearTimeout(el._gt); clearInterval(el._gw);
  let px=parseFloat(el.style.left), py=parseFloat(el.style.top), still=0;
  el._gw=setInterval(()=>{ const x=parseFloat(el.style.left), y=parseFloat(el.style.top), dx=x-px, dy=y-py; px=x; py=y;
    if(!(Math.hypot(dx,dy)>=.05)){ if(++still>3) tmonSet(g,"idle"); return; } still=0;
    tmonSet(g, tmonDir(dx,dy), el.id!=="avatar" && dx<0); }, 90);
  el._gt=setTimeout(()=>{ el.classList.add("giant-off"); setTimeout(()=>{ el.classList.remove("giant","giant-off"); clearInterval(el._gw); }, 650); }, GIANT_MS); }
// a door in the Tomato Cave: in you go, and out of a random other door
function tomatoDoor(e){ const R=ROOMS[state.room], t=pick(R.exits.filter(x=>x.act==="tdoor"&&x!==e)), f=$("fade");
  f.classList.add("on"); setTimeout(()=>{ const [x,y]=exitSpot(t); state.x=state.tx=x; state.y=state.ty=y; f.classList.remove("on"); }, 380); }

// ---- the Jigsaw board on the Jigsaw Cavern wall: shows the picture you're putting together, the empty places dark ----
function drawJigBoard(){ document.querySelector(".jigboard")?.remove(); if(state.room!=="jigsaw") return;
  const J=MG.jigState(), P=MG.JIG_PICS[J.i%MG.JIG_PICS.length], n=P.n, d=document.createElement("div"); d.className="jigboard";
  d.style.cssText=`left:${1316/19.2}%;top:${442/10.8}%;width:${312/19.2}%;height:${378/10.8}%;background-image:url(assets/jigsaw/${P.f}.jpg${BUST});grid-template-columns:repeat(${n},1fr)`;
  d.innerHTML=[...Array(n*n)].map((_,i)=>`<i class="${J.placed.includes(i)?"":"empty"}"></i>`).join(""); $("npcs").appendChild(d); }
// ---- jigsaw pieces hidden around the world: up to 3 lie in rooms at a time. Click one and you walk over to pick it up;
// it floats above your head (you can only carry ONE), and after JIG_CARRY_MS it floats away (back out into the world).
// Take it to the Jigsaw Cavern and click the picture on the wall: it fills in its spot. Fill them all for orbs and a new picture.
const JIG_ROOMS=["town","market","lagoon","jungle","disco","cave","tunnel","corridor","boatdrop","toptree","treetop","launchpad","moonbase","alien","hut","tomatocave","paint","jigsaw"];
const JIG_PATH="M0 0H35C33-14 67-14 65 0H100V35C114 33 114 67 100 65V100H65C67 86 33 86 35 100H0V65C14 67 14 33 0 35Z";
const JIG_CARRY_MS = 2*60*1000;
function jigLoad(){ const J=MG.jigState();
  if(J.found.length){ J.carry ||= {id:J.found[0], until:Date.now()+JIG_CARRY_MS}; J.found=[]; }    // old saves kept a pocketful: now you carry one
  if(J.carry && J.carry.until<Date.now()) J.carry=null;
  return J; }
const jigPut = J => localStorage.setItem("gpw_jig",JSON.stringify(J));
function jigTopUp(J){ const P=MG.JIG_PICS[J.i%MG.JIG_PICS.length], all=[...Array(P.n*P.n).keys()];
  const free=all.filter(i=>!J.placed.includes(i)&&J.carry?.id!==i&&!J.out.some(o=>o.id===i));
  while(J.out.length<3 && free.length){ const id=free.splice(Math.floor(Math.random()*free.length),1)[0];
    const busy=new Set(J.out.map(o=>o.room)), rooms=JIG_ROOMS.filter(r=>r!==state.room&&!busy.has(r)), room=rooms[Math.floor(Math.random()*rooms.length)];
    J.out.push({id, room, at:randomFloor(room)}); }
  jigPut(J); }
function jigSVG(J, id){ const P=MG.JIG_PICS[J.i%MG.JIG_PICS.length], n=P.n, r=Math.floor(id/n), k=id%n, uid="jc"+id+Math.random().toString(36).slice(2,6);
  return `<svg viewBox="-16 -16 132 132"><defs><clipPath id="${uid}"><path d="${JIG_PATH}"/></clipPath></defs>
      <path d="${JIG_PATH}" fill="#fff" stroke="#9a8a6a" stroke-width="4"/>
      <g clip-path="url(#${uid})"><image href="assets/jigsaw/${P.f}.jpg${BUST}" x="${-k*100}" y="${-r*100}" width="${n*100}" height="${n*100}" preserveAspectRatio="none"/></g>
      <path d="${JIG_PATH}" fill="none" stroke="#fff" stroke-width="16" clip-path="url(#${uid})"/></svg>`; }
function placeJigPiece(key){ document.querySelectorAll(".jigpiece").forEach(e=>e.remove());
  const J=jigLoad(); jigTopUp(J);
  for(const o of J.out.filter(o=>o.room===key)){ const [x,y]=o.at, d=document.createElement("div");
    d.className="jigpiece"; const w=3.4*scaleAt(y)*1.6; d.style.cssText=`left:${x-w/2}%;top:${y-w*1.78*.8}%;width:${w}%`;
    d.innerHTML=jigSVG(J,o.id)+`<span class="tip">A jigsaw piece!</span>`;
    d.onclick=ev=>{ ev.stopPropagation();
      if(jigLoad().carry) return toast("You can only carry one jigsaw piece! Take yours to the Jigsaw Cavern first.");
      state.tx=x; state.ty=y;                                                 // walk over; pick it up when you get there
      const w=setInterval(()=>{ if(state.tx!==x||state.ty!==y||state.room!==key){ clearInterval(w); return; }   // you went somewhere else
        if(Math.hypot(state.x-x,state.y-y)>1.2) return; clearInterval(w);
        const J2=jigLoad(); if(J2.carry) return;
        J2.out=J2.out.filter(q=>q.id!==o.id); J2.carry={id:o.id, until:Date.now()+JIG_CARRY_MS}; jigPut(J2);
        d.classList.add("got"); setTimeout(()=>d.remove(),500); drawJigCarry();
        toast("You picked up a jigsaw piece! Take it to the Jigsaw Cavern and click the picture on the wall, before it floats away."); },60); };
    $("npcs").appendChild(d); }
  drawJigCarry(); }
// the piece you carry floats over your head; when its time is up it floats away
function drawJigCarry(){ const J=jigLoad(); let c=$("jigcarry");
  if(!J.carry){ c?.remove(); return; }
  if(!c || c._id!==J.carry.id){ c?.remove(); c=document.createElement("div"); c.id="jigcarry"; c._id=J.carry.id; c.innerHTML=jigSVG(J,J.carry.id); $("room").appendChild(c); } }
setInterval(()=>{ const c=$("jigcarry"); if(!c) return;
  const J=MG.jigState();
  if(!J.carry || J.carry.until<Date.now()){ if(J.carry){ J.carry=null; jigPut(J); toast("Oh no, your jigsaw piece floated away! Find another one."); }
    c.id=""; c.classList.add("gone"); setTimeout(()=>c.remove(),700); return; }
  const h=avatarH(state.y); c.style.left=state.x+"%"; c.style.top=(state.y-h*1.08)+"%";
  c.classList.toggle("fading", J.carry.until-Date.now()<15000); }, 30);
// the picture on the Jigsaw Cavern wall (you walk up to it first): the piece you carry goes into its spot
function jigWall(){ const J=jigLoad();
  if(!J.carry) return toast("Find a jigsaw piece somewhere in the world, then bring it here and click the picture to put it in!");
  const P=MG.JIG_PICS[J.i%MG.JIG_PICS.length], n=P.n, id=J.carry.id; J.carry=null;
  if(!J.placed.includes(id)) J.placed.push(id); stat("jigsaw");
  if(J.placed.length>=n*n){ J.i++; J.placed=[]; J.out=[]; jigPut(J); drawJigCarry();
    const c=document.querySelectorAll(".jigboard i")[id]; c?.classList.remove("empty"); c?.classList.add("new");
    setTimeout(drawJigBoard, 9000);                                           // the finished picture stays up a while
    orbFlowerBloom(n);
    return toast("You finished the picture! The Orb Flower is opening: catch the flying orbs!"); }
  jigPut(J); drawJigBoard(); drawJigCarry(); orbFlower(ofStage(J));
  document.querySelectorAll(".jigboard i")[id]?.classList.add("new");
  toast(`The piece fits! ${J.placed.length} of ${n*n} done. The Orb Flower grew!`); }

// ---- the Orb Flower in the Jigsaw Cavern: it grows one stage (0 to 9) as the jigsaw fills in. At 9 it opens and lets out
// orbs that fly around the cavern: walk into the low ones; the high ones you can only catch by flying (as a bee).
const OF={x:840.5/19.2, y:873/10.8, w:161/19.2, bulb:700/10.8}, FLORB=5;
const ofStage = J => { const P=MG.JIG_PICS[J.i%MG.JIG_PICS.length], t=P.n*P.n; return J.placed.length>=t ? 9 : Math.floor(J.placed.length*9/t); };
function orbFlower(s){ if(state.room!=="jigsaw") return null; let d=document.querySelector(".oflower");
  if(!d){ d=document.createElement("div"); d.style.cssText=`left:${OF.x}%;top:${OF.y}%;width:${OF.w}%`;
    d.innerHTML=`<div class="ofg"><i class="body"></i><i class="half l"></i><i class="half r"></i></div><span class="tip"></span>`;
    d.onclick=ev=>{ ev.stopPropagation(); toast(d._s>=9 ? "The Orb Flower is open! Catch the flying orbs!"
      : `The Orb Flower is at stage ${d._s} of 9. Every jigsaw piece you put in makes it grow. At 9 it opens and lets out flying orbs!`); };
    $("npcs").appendChild(d); }
  d._s=s; d.className="oflower s"+s; d.style.setProperty("--k", s>=9 ? 1.1 : s ? .3+.7*s/8 : 0);
  d.querySelector(".tip").textContent=`Orb Flower: stage ${s} of 9`; return d; }
let florbs=[], florbLeft=0, florbGot=0;
function orbFlowerBloom(n){ const d=orbFlower(9); if(!d) return; florbGot=0; florbLeft=n*n+3;
  setTimeout(()=>{ if(!d.isConnected){ florbLeft=0; return; } d.classList.add("open");
    for(let i=0, k=florbLeft; i<k; i++) setTimeout(()=>{ florbLeft--; spawnFlorb(); }, i*110); }, 1400);
  setTimeout(()=>{ if(d.isConnected){ d.classList.remove("open"); orbFlower(0); } }, 9000); }   // then it shrinks back into its hole
function florbTarget(o){ o.tx=6+Math.random()*88; o.ty = o.high ? 16+Math.random()*30 : 62+Math.random()*31; }  // low ones you can walk into; high ones stay out of reach unless you fly
function spawnFlorb(){ if(state.room!=="jigsaw") return; const e=document.createElement("div"); e.className="florb";
  const a=-Math.PI/2+(Math.random()-.5)*2.6, sp=.8+Math.random()*.7, now=Date.now();
  const o={el:e, high:Math.random()<.45, x:OF.x, y:OF.bulb, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, born:now, until:now+40000+Math.random()*10000};
  florbTarget(o); e.style.cssText=`left:${o.x}%;top:${o.y}%`; $("npcs").appendChild(e); florbs.push(o); }
setInterval(()=>{ const f=document.querySelector(".oflower"); if(f) f.style.zIndex = state.y>OF.y ? 3 : 5;   // you can walk behind it
  if(!florbs.length) return; const now=Date.now(), h=avatarH(state.y);
  florbs=florbs.filter(o=>{ if(!o.el.isConnected) return false;
    if(now>o.until){ o.el.classList.add("pop"); setTimeout(()=>o.el.remove(),400); return false; }
    const dx=o.tx-o.x, dy=(o.ty-o.y)*.5625, d=Math.hypot(dx,dy);               // speeds in width-%, so they fly evenly
    if(d<2) florbTarget(o); else { o.vx+=dx/d*.035; o.vy+=dy/d*.035; }
    const v=Math.hypot(o.vx,o.vy); if(v>.36){ o.vx*=.95; o.vy*=.95; }          // the burst slows down to a drift
    o.x=Math.min(98,Math.max(2,o.x+o.vx)); o.y=Math.min(95,Math.max(8,o.y+o.vy/.5625));
    if(now-o.born>700 && Math.abs(o.x-state.x)<3.4 && o.y>state.y-h-1.5 && o.y<state.y+2){   // it touched you
      state.orbs+=FLORB; florbGot++; stat("florbs"); refreshHUD(); save(); o.el.classList.add("got"); setTimeout(()=>o.el.remove(),500);
      const t=document.createElement("b"); t.className="florbup"; t.textContent="+"+FLORB; t.style.cssText=`left:${o.x}%;top:${o.y}%`;
      $("npcs").appendChild(t); setTimeout(()=>t.remove(),900); return false; }
    o.el.style.left=o.x+"%"; o.el.style.top=o.y+"%"; o.el.classList.toggle("fading", o.until-now<8000); return true; });
  if(!florbs.length && !florbLeft && state.room==="jigsaw")
    toast(florbGot ? `You caught ${florbGot} flying orb${florbGot>1?"s":""}: +${florbGot*FLORB} orbs!` : "The flying orbs all got away! Finish the next picture to try again."); }, 30);
