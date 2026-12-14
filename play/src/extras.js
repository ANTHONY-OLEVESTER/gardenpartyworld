// Smaller systems from the original: TIPS pop-ups, the chat filter, trophies, pet levels and the kitchen.

// ---- TIPS: a pop-up with a hint the first time you enter a room (per visit to the site), "Don't show this pop-up
// again" and Next, as in the original ("Colouring in the Painting Game will earn you orbs.") ----
const TIPS = {paint:"Colouring in the Painting Game will earn you orbs.",
  launchpad:"Throw fuel plants into the nest on the stump to fill the rocket. When it's full, climb aboard in a Space Suit!",
  lagoon:"Mole lives in the molehill on the sand. Click it: he has quests for you!",
  jigsaw:"Every jigsaw piece you put in the wall makes the Orb Flower grow. At 9 it opens!",
  disco:"Dance on the dance floor to win orbs. Perfect! moves count for Mole's Perfect Poise quest.",
  garden:"Plant seeds and water them. A thirsty plant shows a water drop.",
  tomatocave:"Every tomato stolen here fills the meter by the gate. When it's full, the tomato monsters get out! The doors take you around the cave.",
  alfs_shop:"Click Alf's shelves to buy seeds. The Special shelf has this week's bargains, and Sell buys back things you don't need.",
  corridor:"The treasure chest needs a Chest Key. Grandma in Timber Town gives one, and so do three golden stones.",
  town:"Click Grandma by the fountain: type the right answer to her question in the chat and she'll give you a Chest Key!",
  house:"Use the toolbar to move, turn and decorate. Click a stove, blender, coffee machine or kettle to cook!",
  cave:"There's a lost treasure chest in here. You need a Chest Key to open it."};
const tipSeen = new Set();
function showTip(key){ $("tips")?.classList.add("hidden"); if (state.noTips || !TIPS[key] || tipSeen.has(key)) return; tipSeen.add(key);
  let t = $("tips"); if (!t) { t = document.createElement("div"); t.id = "tips"; $("room").appendChild(t); }
  const keys = Object.keys(TIPS); let i = keys.indexOf(key);
  const draw = () => { t.innerHTML = `<b>TIPS</b><p>${TIPS[keys[i]]}</p><label><input type="checkbox"> Don't show this pop-up again</label>
    <div><button class="hbtn tnext">Next</button> <button class="hbtn tok">OK</button></div>`;
    t.querySelector(".tnext").onclick = () => { i = (i + 1) % keys.length; draw(); };
    t.querySelector(".tok").onclick = () => { if (t.querySelector("input").checked) { state.noTips = true; save(); } t.classList.add("hidden"); }; };
  draw(); t.classList.remove("hidden"); }

// ---- chat filter: blocked words, and personal details (emails, phone numbers, web addresses, passwords) ----
const CHAT_BAD = /\b(stupid|idiot|dumb|loser|shut ?up|hate you|ugly|fu+ck\w*|sh[i1]t\w*|damn|crap|bitch\w*|bastard|arse|asshole|piss\w*|wtf|stfu)\b/i;
const CHAT_PRIVATE = /@|\b\d[\d\s-]{6,}\d\b|www\.|https?:|\.com\b|password|passw/i;
const chatOK = t => !CHAT_BAD.test(t) && !CHAT_PRIVATE.test(t);
const CHAT_OOPS = "Whoops! I'm afraid that what you've typed isn't quite correct! Please be kind, and never share your personal details.";

// ---- trophies: bronze / silver / gold for each game, on the Trophies page of the Player Card ----
const TROPHIES = [["Fishing", "fish caught", () => st("fish"), [10, 50, 150]], ["Conkers", "games won", () => state.conkerWins, [3, 15, 40]],
  ["Disco", "Perfect! moves", () => st("perfect"), [10, 50, 150]], ["Jigsaw", "pieces put in", () => st("jigsaw"), [9, 30, 90]],
  ["Painting", "parts painted", () => st("paint"), [20, 80, 200]], ["Rocket Fuel", "fuel plants in the nest", () => st("fuel"), [10, 40, 100]],
  ["Tomato Monsters", "monsters squished", () => st("monsters"), [5, 25, 60]], ["Flying Orbs", "orbs caught", () => st("florbs"), [10, 40, 120]],
  ["Pepe", "places found", () => state.pepeFound.size, [5, 10, 15]]];
const MEDAL = ["", "🥉", "🥈", "🥇"], MEDAL_NAME = ["", "Bronze", "Silver", "Gold"];
const trophyLevel = ([, , n, lv]) => lv.filter(v => n() >= v).length;
function trophyCheck(){ const got = state.trophies ||= {};
  for (const t of TROPHIES) { const l = trophyLevel(t); if (l > (got[t[0]] || 0)) { got[t[0]] = l; save();
    toast(`${MEDAL[l]} You won a ${MEDAL_NAME[l]} trophy for ${t[0]}!`); } } }
setInterval(() => { if (state.room) trophyCheck(); }, 4000);
function trophyRows(){ return TROPHIES.map(t => { const [nm, what, n, lv] = t, l = trophyLevel(t), next = lv[l], v = n();
    const pct = next ? Math.min(100, (v - (lv[l - 1] || 0)) / (next - (lv[l - 1] || 0)) * 100) : 100;
    return `<div class="trow"><span class="tmed">${MEDAL[l] || "▫"}</span><div><b>${nm}</b><small>${next ? `${v}/${next} ${what} for ${MEDAL_NAME[l + 1]}` : `Gold! ${v} ${what}`}</small>
      <i class="tbar"><i style="width:${pct}%"></i></i></div></div>`; }).join(""); }

// ---- pet levels: every dig and every meal gives your pet XP; the XP bar fills, it levels up (slower after level 15)
// and finds more. At level 20 it digs up a special surprise once. ----
const petLv = xp => { let l = 1, need = 60; while (xp >= need && l < 20) { xp -= need; l++; need = l < 15 ? 60 + l * 20 : 400 + l * 60; } return [l, xp, need]; };
function petXP(n, id = state.pet){ if (!id) return; const xp = state.petXP ||= {}, before = petLv(xp[id] || 0)[0];
  xp[id] = (xp[id] || 0) + n; const [l] = petLv(xp[id]); save();
  if (l > before) { toast(`Your ${petName(id)} reached level ${l}!`);
    if (l === 20 && !(state.petSurprise ||= []).includes(id)) { state.petSurprise.push(id); giveItem("gold_egg"); save(); found("Level 20! Your pet dug up a special surprise!", "gold_egg"); } }
  const tip = document.querySelector(".pet .tip"); if (tip && state.pet) tip.textContent = petTip(); }
const petName = id => ITEMS[id].name.replace(" Pet", "").replace(" (RARE)", "");
const moodFace = m => m >= 60 ? "😊" : m >= 25 ? "😐" : "😢";
const petTip = () => { const [l, x, need] = petLv((state.petXP || {})[state.pet] || 0);
  return `${moodFace(petMood(state.pet))} ${petName(state.pet)} · Level ${l}` + (l < 20 ? ` · XP ${x}/${need}` : ""); };

// ---- kennels: feed your pet or kennel it to keep it happy (1 to 3 kennels each). A pet out walking with you slowly gets
// tired (sad pets won't dig); in a kennel it cheers up and earns a little XP, even while you're away (up to a day).
// The kennels stand at the back of your Garden; click one, or "Kennels" on a pet in My Stuff. ----
const KENNEL_AT = [[61, 57], [70.5, 56], [80, 57]], KENNEL_PRICE = [0, 200, 400];
const kennels = () => state.kennels ||= [null];
const inKennel = id => kennels().includes(id);
const petMood = id => Math.round((state.petMood || {})[id] ?? 80);
function moodAdd(id, n){ const M = state.petMood ||= {}; M[id] = Math.max(0, Math.min(100, (M[id] ?? 80) + n)); }
function moodTick(){ const now = Date.now(), mins = Math.min(now - (state.moodT || now), 864e5) / 60000; state.moodT = now; if (mins <= 0) return;
  for (const id of kennels()) if (id) { moodAdd(id, mins); state.kXP = (state.kXP || 0) + mins / 2; }   // 1 XP every 2 minutes in a kennel
  if (state.kXP >= 1) { const n = Math.floor(state.kXP); state.kXP -= n; kennels().forEach(id => id && petXP(n, id)); }
  if (state.pet && state.room) moodAdd(state.pet, -Math.min(mins, .5) / 2);                            // walking: -1 every 2 minutes
  save(); if ($("kennelwin") && !$("kennelwin").classList.contains("hidden")) renderKennels(); }
setInterval(moodTick, 15000);
const KENNEL_SVG = (pet) => `<svg viewBox="0 0 120 110"><path d="M6 52L60 8l54 44z" fill="#c4392b" stroke="#6e1a12" stroke-width="3" stroke-linejoin="round"/>
  <path d="M14 48h92v58H14z" fill="#b7803f" stroke="#5e3a17" stroke-width="3"/><path d="M14 64h92M14 80h92M14 96h92" stroke="#8a5a2b" stroke-width="2"/>
  <path d="M38 106V78a22 22 0 0144 0v28z" fill="#2a1a0e"/>${pet ? `<g transform="translate(34 66) scale(.52)">${petSVG(pet)}</g>` : ""}
  <rect x="44" y="30" width="32" height="12" rx="3" fill="#f3dfb0" stroke="#5e3a17" stroke-width="1.5"/></svg>`;
function kennelsEnter(key){ document.querySelectorAll(".kennel").forEach(e => e.remove()); if (key !== "garden") return;
  kennels().forEach((id, i) => { const [x, y] = KENNEL_AT[i], d = document.createElement("div"); d.className = "kennel";
    d.style.cssText = `left:${x}%;top:${y}%;width:${avatarH(y) * .55}%`;
    d.innerHTML = KENNEL_SVG(id) + `<b>${id ? petName(id) : ""}</b><span class="tip">${id ? `${petName(id)} is resting ${moodFace(petMood(id))}` : "An empty kennel"}</span>`;
    d.onclick = ev => { ev.stopPropagation(); openKennels(); }; $("npcs").appendChild(d); }); }
function openKennels(){ closePanels(); let w = $("kennelwin");
  if (!w) { w = document.createElement("div"); w.id = "kennelwin"; w.className = "panel-float"; $("room").appendChild(w); }
  w.classList.remove("hidden"); renderKennels(); }
function renderKennels(){ const w = $("kennelwin"), K = kennels(), pets = [...new Set(state.inv.map(x => x.id))].filter(id => ITEMS[id]?.kind === "pet");
  const bar = id => `<i class="kbar"><i style="width:${petMood(id)}%;background:${petMood(id) >= 60 ? "#58c23a" : petMood(id) >= 25 ? "#f0b400" : "#e0442a"}"></i></i>`;
  w.innerHTML = `<button class="x" onclick="$('kennelwin').classList.add('hidden')">X</button><h2>Kennels</h2>
    <p class="ksub">Pets rest in a kennel and cheer up, and they earn XP while they're in. Out walking they get tired: feed them, or kennel them!</p>
    ${[0, 1, 2].map(i => { if (i >= K.length) return `<div class="krow"><div class="kico">${KENNEL_SVG(null)}</div><div class="kinfo"><b>Kennel ${i + 1}</b><small>Locked</small></div>
        ${i === K.length ? `<button class="hbtn" onclick="buyKennel()">Build it: ${KENNEL_PRICE[i]} orbs</button>` : ""}</div>`;
      const id = K[i]; if (id) { const [l] = petLv((state.petXP || {})[id] || 0);
        return `<div class="krow"><div class="kico">${KENNEL_SVG(id)}</div><div class="kinfo"><b>${petName(id)}</b><small>Level ${l} · ${moodFace(petMood(id))} ${petMood(id)}%</small>${bar(id)}</div>
          <button class="hbtn" onclick="kennelOut(${i})">Take out</button></div>`; }
      const free = pets.filter(p => !inKennel(p));
      return `<div class="krow"><div class="kico">${KENNEL_SVG(null)}</div><div class="kinfo"><b>Kennel ${i + 1}</b><small>${free.length ? "Empty: put a pet in" : "Empty. Grow a pet from a Pet Seed!"}</small></div>
        <div class="kpick">${free.map(p => `<button class="hbtn" onclick="kennelIn(${i},'${p}')">${ICON[p] || ""} ${petName(p)} ${moodFace(petMood(p))}</button>`).join("")}</div></div>`; }).join("")}`; }
function kennelIn(i, id){ moodTick(); const K = kennels(); K[i] = id; if (state.pet === id) { state.pet = null; placePet(); }
  save(); renderKennels(); kennelsEnter(state.room); toast(`${petName(id)} curled up in the kennel for a rest.`); }
function kennelOut(i){ moodTick(); const K = kennels(), id = K[i]; K[i] = null; state.pet = id; placePet(); save(); renderKennels(); kennelsEnter(state.room);
  toast(`${petName(id)} is following you again!`); }
function buyKennel(){ const K = kennels(), p = KENNEL_PRICE[K.length]; if (K.length >= 3) return;
  if (state.orbs < p) return toast(`A new kennel costs ${p} orbs.`); state.orbs -= p; K.push(null); refreshHUD(); save(); renderKennels(); kennelsEnter(state.room);
  toast(`You built kennel ${K.length}! It's in your Garden.`); }

// ---- the kitchen: click a stove, blender, coffee machine or kettle in your house to make something ----
const KITCHEN = {black_stove:{need:"fruit_basket", make:"apple_pie", verb:"baked"}, blender:{need:"fruit_basket", make:"smoothie", verb:"blended"},
  coffee_machine:{make:"coffee_cup", verb:"brewed"}, kettle:{make:"tea_cup", verb:"made"}};
const kitchenReady = {};
function cook(id){ const k = KITCHEN[id];
  if (k.need) { const i = state.inv.findIndex(x => x.id === k.need);
    if (i < 0) return toast(`The ${ITEMS[id].name} needs a ${ITEMS[k.need].name} to cook with. Grow one from a Fruit Seed!`);
    state.inv.splice(i, 1); }
  else if (Date.now() < (kitchenReady[id] || 0)) return toast(`The ${ITEMS[id].name} is still warming up. Try again in a moment!`);
  else kitchenReady[id] = Date.now() + 60000;
  giveItem(k.make); save(); found(`You ${k.verb} a ${ITEMS[k.make].name}!`, k.make); }

// ---- Disco: step onto one of the 8 rings on the dance floor and the song pop-up opens (4 songs x Easy/Medium/Hard).
// Boogie Easy is open from the start; clearing a level (60% hit) unlocks the next level and the next song's Easy. ----
const DISCO_RINGS = [[455,297],[543,310],[620,290],[650,328],[715,305],[795,322],[570,352],[735,350]];   // view px
const discoKey = (s, d) => s + "-" + d;
const discoOpen = (s, d) => (s === 0 && d === 0) || !!(state.disco || {})[discoKey(s, d)];
function discoResult(s, d, acc, score){ const D = state.disco ||= {}, best = state.discoBest ||= {}, k = discoKey(s, d);
  best[k] = Math.max(best[k] || 0, score); const un = [];
  if (acc >= 60) for (const [ns, nd] of [[s, d + 1], [s + 1, 0]]) if (ns < MG.SONGS.length && nd < 3 && !discoOpen(ns, nd)) { D[discoKey(ns, nd)] = 1; un.push(`${MG.SONGS[ns].name} (${MG.DIFFS[nd].name})`); }
  save(); return un.join(" and "); }
function discoGrid(){ return `<div class="songsel"><p>Pick a song and a level! Hit 60% of the balls to unlock the next one.</p>${MG.SONGS.map((sg, i) =>
  `<div class="song"><b>${sg.name}</b>${MG.DIFFS.map((d, j) => { const open = discoOpen(i, j), b = (state.discoBest || {})[discoKey(i, j)];
    return `<button class="hbtn${open ? "" : " locked"}" data-s="${i}" data-d="${j}" ${open ? "" : "disabled"}>${open ? d.name : "🔒 " + d.name}${b ? `<small>${b}</small>` : ""}</button>`; }).join("")}</div>`).join("")}</div>`; }
function discoEnter(key){ document.querySelectorAll(".dring").forEach(e => e.remove()); $("discopop")?.classList.add("hidden"); if (key !== "disco") return;
  DISCO_RINGS.forEach(([x, y]) => { const d = document.createElement("div"); d.className = "dring";
    d.style.cssText = `left:${x / 10}%;top:${y / 5.625}%`; d.innerHTML = `<span class="tip">Dance here!</span>`;
    d.onclick = ev => { ev.stopPropagation(); state.tx = x / 10; state.ty = y / 5.625 + .5; }; $("npcs").appendChild(d); }); }
let ringOn = -1;   // the ring you're standing on (the pop-up opens once each time you step onto one)
setInterval(() => { if (state.room !== "disco" || MG.running()) return ringOn = -1;
  const i = DISCO_RINGS.findIndex(([x, y]) => Math.abs(state.x - x / 10) < 2.4 && Math.abs(state.y - y / 5.625 - .5) < 2.2);
  if (i < 0) return ringOn = -1; if (i === ringOn || Math.hypot(state.x - state.tx, state.y - state.ty) >= .5) return;   // still walking onto it
  ringOn = i; discoPop(); }, 200);
function discoPop(){ let p = $("discopop");
  if (!p) { p = document.createElement("div"); p.id = "discopop"; p.className = "panel-float"; $("room").appendChild(p); }
  p.innerHTML = `<button class="x" onclick="$('discopop').classList.add('hidden')">X</button><h2>Disco Dance</h2>${discoGrid()}`; p.classList.remove("hidden");
  p.onclick = e => { const t = e.target.closest("button[data-s]:not(:disabled)"); if (!t) return; p.classList.add("hidden"); MG.open("dance", +t.dataset.s, +t.dataset.d); }; }

// ---- world music: the loop heard in the archived gameplay videos (assets/music, cut from the user's downloads).
// World music: "garden" is the game's own loop (117.1 s, cut so its end runs straight into its start); Settings > Music
// also offers the two video clips. Web Audio loops the decoded track exactly (an <audio loop> mp3 gaps at the seam).
// Plays in the world (not over a mini-game), follows Sound on/off, and starts on the first click (browsers block it before).
const MUSIC = { ac: null, gain: null, src: null, name: "", bufs: {} };
function musicTick(){ const name = state.music || "garden";
  const want = state.sound !== false && name !== "off" && !!state.room && !MG.running() && $("gameov").classList.contains("hidden");
  if (!want) { if (MUSIC.ac && MUSIC.ac.state === "running") MUSIC.ac.suspend(); return; }
  if (!MUSIC.ac) { MUSIC.ac = new AudioContext(); MUSIC.gain = MUSIC.ac.createGain(); MUSIC.gain.gain.value = .35; MUSIC.gain.connect(MUSIC.ac.destination); }
  if (MUSIC.ac.state === "suspended") MUSIC.ac.resume().catch(() => {});
  if (name === MUSIC.name) return;
  MUSIC.name = name; if (MUSIC.src) { MUSIC.src.stop(); MUSIC.src = null; }
  (MUSIC.bufs[name] ||= fetch(`assets/music/${name}.mp3`).then(r => r.arrayBuffer()).then(b => MUSIC.ac.decodeAudioData(b)))
    .then(buf => { if (MUSIC.name !== name || MUSIC.src) return;
      const s = MUSIC.ac.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(MUSIC.gain); s.start(); MUSIC.src = s; })
    .catch(() => { delete MUSIC.bufs[name]; if (MUSIC.name === name) MUSIC.name = ""; }); }
setInterval(musicTick, 1000); addEventListener("pointerdown", musicTick);
