// Mole (Moley) lives under Lazy Lagoon and pops out of his molehill on the sand. Click the molehill and he shows his
// quests: a paged list with Difficulty dots and Completed ticks ("Previous 1/3 Next"), as in the original. Progress is
// counted as you play (state.stats); when a quest is done, go back to Mole for the reward. Click a quest to track it
// on the quest bar. Finish every page and he gives you the Petal Dress.
const MOLE_PER = 4;
const st = k => (state.stats || {})[k] || 0;
const invCount = id => state.inv.filter(x => x.id === id).length;
const MOLE_Q = [
 {id:"sports",  name:"Sports Fans",   d:1, txt:"Win 5 Conker games", goal:5, n:()=>state.conkerWins, gift:{orbs:100}},
 {id:"fisher",  name:"King Fisher",   d:2, txt:"Catch 15 fish", goal:15, n:()=>st("fish"), gift:{item:"fish_costume"}},
 {id:"cuckoo",  name:"Cuckoo!",       d:2, txt:"Find Pepe the owl in 8 places", goal:8, n:()=>state.pepeFound.size, gift:{orbs:100}},
 {id:"baddude", name:"Bad Dude",      d:2, txt:"Squish 10 tomato monsters in the Tomato Cave", goal:10, n:()=>st("monsters"), gift:{orbs:100}},
 {id:"puzzle",  name:"Puzzle Pro",    d:3, txt:"Put 30 jigsaw pieces into the Jigsaw Cavern wall", goal:30, n:()=>st("jigsaw"), gift:{orbs:200}},
 {id:"poise",   name:"Perfect Poise", d:3, txt:"Dance 10 Perfect! moves at the Disco", goal:10, n:()=>st("perfect"), gift:{orbs:200}},
 {id:"tomato",  name:"Tomato Catch",  d:1, txt:"Bring me 5 tomatoes", goal:5, n:()=>invCount("tomato"), take:"tomato", gift:{item:"trilby_hat"}},
 {id:"fuel",    name:"Fuel Up!",      d:2, txt:"Throw 10 fuel plants into the nest at the Launch Pad", goal:10, n:()=>st("fuel"), gift:{item:"admiral_hat"}},
 {id:"cowboy",  name:"Yee-Haw!",      d:1, txt:"Bring me a Cowboy Hat", goal:1, n:()=>invCount("cowboy_hat"), take:"cowboy_hat", gift:{orbs:150}},
 {id:"fez",     name:"Fez!",          d:2, txt:"Bring me a Fez (grow one from a Hat Seed)", goal:1, n:()=>invCount("fez"), take:"fez", gift:{item:"cake_hat"}},
 {id:"where",   name:"Where's...?",   d:3, txt:"Follow the riddles and find 3 golden stones", goal:3, n:()=>st("stones"), gift:{orbs:200}},
 {id:"painter", name:"Splish Splash", d:2, txt:"Paint 25 parts of the Rock Heights mural", goal:25, n:()=>st("paint"), gift:{item:"dragon_costume"}}];
const moleDone = q => (state.moleDone || []).includes(q.id);
const moleReady = q => !moleDone(q) && q.n() >= q.goal;
const giftText = g => g.orbs ? g.orbs + " orbs" : ITEMS[g.item].name;

function stat(k, n = 1){ (state.stats ||= {})[k] = st(k) + n; save(); moleCheck(); refreshHUD(); }
// tell the player once when a quest is done and Mole is waiting with the reward
function moleCheck(){ const told = state.moleTold ||= [];
  for (const q of MOLE_Q) if (moleReady(q) && !told.includes(q.id)) { told.push(q.id); save();
    toast(`Quest done: ${q.name}! Go and see Mole in Lazy Lagoon for your reward.`); } }
setInterval(() => { if (state.room) moleCheck(); }, 5000);
// the quest bar shows the quest you track (until it's handed in), otherwise Pepe's
function moleBar(){ const q = MOLE_Q.find(q => q.id === state.track); if (!q || moleDone(q)) return "";
  return `Mole's quest: ${q.txt}  ${Math.min(q.n(), q.goal)}/${q.goal}`; }

// Mole as he looks in the original Lazy Lagoon frame: brown, round red-rimmed glasses, big yellow claws (and a Santa hat
// at Christmas). He sits in the speckled dirt mound painted into the Lagoon picture (plate px, 1920x1080).
const MOLE_HILL = [618, 594, 762, 664], MOLE_PIT = [650, 500, 726, 611];
const moleSVG = () => `<svg viewBox="0 0 100 100"><defs><radialGradient id="mlb" cx="42%" cy="35%" r="70%"><stop offset="0" stop-color="#9a7350"/><stop offset=".75" stop-color="#6b4a2e"/><stop offset="1" stop-color="#4a301c"/></radialGradient></defs>
 <path d="M14 100Q10 36 50 32t36 68z" fill="url(#mlb)" stroke="#2e1d0f" stroke-width="2.5"/>
 <ellipse cx="50" cy="64" rx="19" ry="14" fill="#c9a07a" opacity=".6"/>
 <g stroke="#c4261c" stroke-width="4" fill="#fff"><circle cx="37" cy="50" r="10"/><circle cx="63" cy="50" r="10"/></g><path d="M47 50h6" stroke="#c4261c" stroke-width="4"/>
 <g fill="#111"><circle cx="39" cy="52" r="4"/><circle cx="61" cy="52" r="4"/></g><g fill="#fff"><circle cx="40" cy="50.5" r="1.4"/><circle cx="62" cy="50.5" r="1.4"/></g>
 <ellipse cx="50" cy="66" rx="6" ry="4.5" fill="#ff8fb0" stroke="#a8436a" stroke-width="1.5"/>
 <path d="M44 74q6 4 12 0" fill="none" stroke="#2e1d0f" stroke-width="2" stroke-linecap="round"/>
 <g fill="#ffd21e" stroke="#b07a00" stroke-width="1.8"><path d="M20 100q-4-16 6-20 10-3 14 6 2 8-4 14z"/><path d="M80 100q4-16-6-20-10-3-14 6-2 8 4 14z"/></g>
 <g stroke="#b07a00" stroke-width="1.3"><path d="M27 84l2 8M33 83l1 9M73 84l-2 8M67 83l-1 9"/></g>
 ${typeof curEvent === "function" && curEvent() === "christmas" ? `<path d="M22 40Q30 4 62 8q18 4 22 26l-8 2q-4-14-14-16-22-2-30 22z" fill="#d42a2a" stroke="#7a1010" stroke-width="2"/><circle cx="82" cy="38" r="6" fill="#fff"/><path d="M18 40q32-12 64-4" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round"/>` : ""}</svg>`;

function moleEnter(key){ if (key !== "lagoon") return;
  const box = b => `left:${b[0] / 19.2}%;top:${b[1] / 10.8}%;width:${(b[2] - b[0]) / 19.2}%;height:${(b[3] - b[1]) / 10.8}%`;
  const pit = document.createElement("div"); pit.className = "molepit"; pit.style.cssText = box(MOLE_PIT); pit.innerHTML = `<div class="mole">${moleSVG()}</div>`;
  const d = document.createElement("div"); d.className = "molehill"; d.style.cssText = box(MOLE_HILL); d.innerHTML = `<span class="tip">Mole's hole: quests!</span>`;
  const up = on => pit.classList.toggle("up", on || !$("molewin")?.classList.contains("hidden") && !!$("molewin"));
  for (const el of [d, pit]) { el.onmouseenter = () => up(true); el.onmouseleave = () => up(false);
    el.onclick = ev => { ev.stopPropagation(); const [tx, ty] = nearestFloor(ROOMS.lagoon, 44, 63); state.tx = tx; state.ty = ty; const t0 = Date.now();
      const w8 = setInterval(() => { if (state.tx !== tx || state.room !== "lagoon" || Date.now() - t0 > 6000) return clearInterval(w8);
        if (Math.hypot(state.x - tx, state.y - ty) > 1.2) return; clearInterval(w8); state.facing = -1; pit.classList.add("up"); openMole(); }, 60); }; }
  $("npcs").append(pit, d); }

let molePage = 0;
function openMole(page){ closePanels(); let w = $("molewin");
  if (!w) { w = document.createElement("div"); w.id = "molewin"; w.className = "panel-float"; $("quests").after(w); }
  w.classList.remove("hidden");
  const pages = Math.ceil(MOLE_Q.length / MOLE_PER); if (page === undefined) { const i = MOLE_Q.findIndex(moleReady); molePage = i >= 0 ? Math.floor(i / MOLE_PER) : molePage; } else molePage = (page + pages) % pages;
  const done = MOLE_Q.filter(moleDone).length;
  w.innerHTML = `<button class="x" onclick="closeMole()">X</button><div class="mhead">${moleSVG()}<div><h2>Mole's Quests</h2>
    <p>${done === MOLE_Q.length ? "You've done them all! You're my best digger." : "Help me out and I'll make it worth your while! Click a quest to follow it."}</p></div></div>
    <div class="mqhead"><span>Quest</span><span>Difficulty</span><span>Completed</span></div>` +
    MOLE_Q.slice(molePage * MOLE_PER, molePage * MOLE_PER + MOLE_PER).map(q => { const n = Math.min(q.n(), q.goal), ok = moleDone(q), rd = moleReady(q);
      return `<div class="mq${ok ? " done" : ""}${state.track === q.id ? " track" : ""}" onclick="moleTrack('${q.id}')">
        <div><b>${q.name}</b><small>${q.txt}</small><small class="gift">Reward: ${giftText(q.gift)}${ok ? "" : ` · ${n}/${q.goal}`}</small></div>
        <span class="dots">${"●".repeat(q.d)}${"○".repeat(3 - q.d)}</span>
        <span>${ok ? "✔" : rd ? `<button class="hbtn" onclick="event.stopPropagation();moleClaim('${q.id}')">${q.take ? "Give" : "Reward!"}</button>` : ""}</span></div>`; }).join("") +
    `<div class="mqpage"><button class="hbtn" onclick="openMole(${molePage - 1})">Previous</button> ${molePage + 1}/${pages} <button class="hbtn" onclick="openMole(${molePage + 1})">Next</button></div>`; }
function closeMole(){ $("molewin")?.classList.add("hidden"); document.querySelector(".molepit")?.classList.remove("up"); }
function moleTrack(id){ state.track = state.track === id ? null : id; save(); refreshHUD(); openMole(molePage); }
function moleClaim(id){ const q = MOLE_Q.find(q => q.id === id); if (!q || !moleReady(q)) return;
  if (q.take) for (let i = 0; i < q.goal; i++) { const k = state.inv.findIndex(x => x.id === q.take); if (k >= 0) state.inv.splice(k, 1);
    if (state.hat === q.take && !invCount(q.take)) { state.hat = null; setChar(state.char); } }
  (state.moleDone ||= []).push(q.id); if (state.track === q.id) state.track = null;
  if (q.gift.orbs) state.orbs += q.gift.orbs; else giveItem(q.gift.item);
  let msg = `Thank you! Here's your reward: ${giftText(q.gift)}.`;
  if (MOLE_Q.every(moleDone) && !invCount("petal_dress")) { giveItem("petal_dress"); msg += " And for finishing ALL my quests: the Petal Dress!"; }
  refreshHUD(); save(); toast(msg); openMole(molePage); }
