// Rock Heights: the painting wall (as in the gameplay video). Pick up a paint pot, click a part of the mural to paint it
// (orbs for every part you paint). Two other painters paint with you. When the whole mural is painted the best painters
// get a 1st / 2nd / 3rd badge over their heads, the stone door at the top of the steps opens for 15 seconds,
// and then a new mural comes in. Region maps and outline plates come from tools/make_mural.py.
const MURALS = ["flowers", "animals"];
const MURAL_OPEN = 15;                                   // seconds the door stays open
const POTS = [["purple",24.8,72],["red",31.9,63.3],["orange",41.9,63.3],["yellow",50,67.5],["green",61.2,63.3],["blue",36,78],["pink",70,70],["brown",55.5,79]];
const POT_RGB = {red:[220,40,40],orange:[245,140,30],yellow:[250,215,40],green:[80,190,50],blue:[40,90,230],purple:[150,60,200],pink:[245,120,180],brown:[140,85,40]};
const BOTS = [{name:"SUNNYPIP", kid:null}, {name:"BRAMBLEBEAR", kid:"bear"}];
let netMuralM = null;   // online: the server's mural (everyone paints the same one); offline: this browser's own
const muralOn = () => { try { return !!(NET.on && NET.me && NET.ws); } catch { return false; } };   // net.js loads after this file
const muralState = () => muralOn() && netMuralM ? netMuralM : JSON.parse(localStorage.getItem("gpw_mural") || '{"m":0,"painted":{},"n":{}}');
const muralSave = M => { if (!muralOn()) localStorage.setItem("gpw_mural", JSON.stringify(M)); };
const meName = () => muralOn() ? NET.me : "You";
const muralPlate = M => `rooms_clean/rock_heights_mural_${MURALS[M.m % MURALS.length]}.png`;
{ const M = muralState(); if (M.doneAt && Date.now() - M.doneAt > MURAL_OPEN * 1000) { M.m++; M.painted = {}; M.n = {}; delete M.doneAt; muralSave(M); }
  ROOMS.paint.img = muralPlate(M); }

let MW = null;   // the live wall while you're in Rock Heights: {M, lab, idx, meta, cv, g, plate, w, h, bots, ...}
function muralEnter(){ muralLeave(); const M = muralState(), name = MURALS[M.m % MURALS.length], w = 960, h = 540;
  const cv = document.createElement("canvas"); cv.className = "mpaint"; cv.width = w; cv.height = h; $("npcs").appendChild(cv);
  MW = {M, name, cv, g: cv.getContext("2d"), w, h, bots: [], brush: null, timers: []};
  const me = MW, load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = src + BUST; });
  Promise.all([load(`assets/mural/${name}_regions.png`), load("assets/" + muralPlate(M)), fetch(`assets/mural/${name}.json${BUST}`).then(r => r.json())])
  .then(([ri, pi, meta]) => { if (MW !== me) return;
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
    g.drawImage(ri, 0, 0, w, h); const rd = g.getImageData(0, 0, w, h).data;
    g.clearRect(0, 0, w, h); g.drawImage(pi, 0, 0, w, h); me.plate = g.getImageData(0, 0, w, h).data;
    const lab = new Int32Array(w * h), cnt = new Int32Array(meta.length + 2);
    for (let i = 0; i < w * h; i++) if (rd[i * 4 + 3] > 128) { const l = rd[i * 4] + rd[i * 4 + 1] * 256; lab[i] = l; cnt[l]++; }
    const start = new Int32Array(cnt.length + 1); for (let l = 0; l < cnt.length; l++) start[l + 1] = start[l] + cnt[l];
    const fill = start.slice(), idx = new Int32Array(w * h); for (let i = 0; i < w * h; i++) if (lab[i]) idx[fill[lab[i]]++] = i;
    Object.assign(me, {lab, idx, start, meta, img: me.g.createImageData(w, h)});
    let x1 = w, y1 = h, x2 = 0, y2 = 0; for (let i = 0; i < w * h; i++) if (lab[i]) { const x = i % w, y = (i / w) | 0; x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); }
    for (const [l, p] of Object.entries(me.M.painted)) fillRegion(+l, p, null, true);   // me.M: the server's, if it came while this loaded
    me.g.putImageData(me.img, 0, 0);
    const wall = document.createElement("div"); wall.className = "mwall"; me.wall = wall;
    wall.style.cssText = `left:${x1 / w * 100}%;top:${y1 / h * 100}%;width:${(x2 - x1) / w * 100}%;height:${(y2 - y1) / h * 100}%`;
    wall.onclick = ev => { ev.stopPropagation(); const r = $("npcs").parentElement.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
      const l = lab[(y * h | 0) * w + (x * w | 0)]; if (!l) return; playerPaint(l, x * 100, y * 100); };
    $("npcs").appendChild(wall);
    POTS.forEach(([col, x, y]) => { const d = document.createElement("div"); d.className = "mpot"; d.dataset.col = col;
      d.style.cssText = `left:${x}%;top:${y}%;width:${5.3 * scaleAt(y) / scaleAt(63)}%`;
      d.innerHTML = `<img src="assets/mural/pot_${col}.png${BUST}" alt=""><span class="tip">${col[0].toUpperCase() + col.slice(1)} paint</span>`;
      d.onclick = ev => { ev.stopPropagation(); me.brush = col; document.querySelectorAll(".mpot").forEach(p => p.classList.toggle("on", p === d));
        tone2(700, .06); toast(`You picked up ${col} paint! Now click the mural to paint it.`); muralBadges(); };
      $("npcs").appendChild(d); });
    const door = document.createElement("div"); door.className = "mdoor"; door.style.cssText = `left:${1346 / 19.2}%;top:${372 / 10.8}%;width:${148 / 19.2}%;height:${176 / 10.8}%`;
    door.innerHTML = `<img src="assets/mural/door.png${BUST}" alt="">`; $("npcs").appendChild(door); me.door = door;
    const cnt_ = document.createElement("div"); cnt_.className = "mcount hidden"; $("npcs").appendChild(cnt_); me.count = cnt_;
    BOTS.forEach((b, i) => me.bots.push(makeBot(b, i)));
    if (muralOn() && netMuralM) (netMuralM.bots || []).forEach(s => { const b = me.bots.find(b => b.name === s.name); if (b) { b.x = s.x; b.y = s.y; placeBot(b); } });   // where they are for everyone
    me.loop = setInterval(muralTick, 100);
    if (me.M.doneAt) muralDone(true);
  }); }
function muralLeave(){ if (!MW) return; clearInterval(MW.loop); MW.timers.forEach(clearTimeout); document.querySelector(".mbadge.me")?.remove(); MW = null; }

const tone2 = (f, d) => { if (!state.sound) return; try { const a = tone2.a ||= new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain();
  o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.08, a.currentTime); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + d);
  o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + d + .02); } catch (e) {} };

// paint region l with colour rgb; with (cx,cy) it spreads out from that point
function fillRegion(l, rgb, from, now){ const {idx, start, w, plate, img} = MW, a = start[l], b = start[l + 1], D = img.data;
  const put = i => { const o = i * 4; D[o] = plate[o] * rgb[0] / 255; D[o + 1] = plate[o + 1] * rgb[1] / 255; D[o + 2] = plate[o + 2] * rgb[2] / 255; D[o + 3] = 255; };
  if (now || !from) { for (let k = a; k < b; k++) put(idx[k]); if (!now) MW.g.putImageData(img, 0, 0); return; }
  const fx = from[0] / 100 * w, fy = from[1] / 100 * MW.h, px = [];
  for (let k = a; k < b; k++) { const i = idx[k]; px.push([Math.hypot(i % w - fx, (i / w | 0) - fy), i]); } px.sort((p, q) => p[0] - q[0]);
  const steps = 8, me = MW; for (let s = 1; s <= steps; s++) MW.timers.push(setTimeout(() => { if (MW !== me) return;
    for (let k = Math.floor(px.length * (s - 1) / steps); k < Math.floor(px.length * s / steps); k++) put(px[k][1]); me.g.putImageData(img, 0, 0); }, s * 40)); }

function paintBy(who, l, rgb, x, y){ const M = MW.M; if (M.doneAt) return false;
  const first = !M.painted[l]; M.painted[l] = rgb; if (first) M.n[who] = (M.n[who] || 0) + 1; muralSave(M);
  fillRegion(l, rgb, [x, y]); splash(x, y, rgb);
  if (Object.keys(M.painted).length >= MW.meta.length) MW.timers.push(setTimeout(() => muralDone(false), 500));
  return first; }
function splash(x, y, [r, g, b]){ for (let i = 0; i < 9; i++) { const p = document.createElement("i"); p.className = "msplash";
  p.style.cssText = `left:${x}%;top:${y}%;background:rgb(${r},${g},${b});--dx:${(Math.random() * 4 - 2).toFixed(2)}cqw;--dy:${(Math.random() * 3 - 2).toFixed(2)}cqw`;
  $("npcs").appendChild(p); setTimeout(() => p.remove(), 600); } }

function playerPaint(l, x, y){ if (MW.M.doneAt) return toast("The mural is finished! A new one is coming in...");
  if (!MW.brush) return toast("Pick up a paint pot first! (the pots on the ground)");
  state.facing = x < state.x ? -1 : 1; tone2(520 + Math.random() * 200, .08);
  if (muralOn()) return netSend({ t: "paint", l, c: MW.brush, x, y });
  if (paintBy("You", l, POT_RGB[MW.brush], x, y)) paintOrbs(x, y); }
function paintOrbs(x, y){ { state.orbs += 2; refreshHUD(); save(); stat("paint"); muralBanner("Gained Orbs for painting!!");
    const p = document.createElement("div"); p.className = "plus"; p.textContent = "+2"; p.style.left = x + "%"; p.style.top = y + "%";
    $("npcs").appendChild(p); setTimeout(() => p.remove(), 1200); } }
function muralBanner(t){ let b = document.querySelector(".mbanner"); if (!b) { b = document.createElement("div"); b.className = "mbanner"; $("npcs").appendChild(b); }
  b.textContent = t; b.classList.remove("show"); void b.offsetWidth; b.classList.add("show"); }

// ---- the other painters: walk under a part that isn't painted yet and paint it its proper colour ----
function makeBot(b, i){ const kidk = b.kid || (kid() === "girl" ? "boy" : "girl"), [rw, rh] = RIG[kidk];
  const d = document.createElement("div"); d.className = "mbot"; d.style.setProperty("--ar", rw + "/" + rh);
  d.innerHTML = `<img class="bd" src="assets/sprites/${kidk}/front.png${BUST}" alt=""><i class="wk"></i><span class="mname">${b.name}</span>`;
  $("npcs").appendChild(d);
  const bot = {name: b.name, kid: kidk, el: d, x: i ? 80 : 18, y: i ? 74 : 84, tx: null, ty: null, next: Date.now() + 1500 + i * 1700, face: 1, view: "front"}; placeBot(bot); return bot; }
function placeBot(b){ const hPct = avatarH(b.y), [rw, rh] = RIG[b.kid];
  b.el.style.cssText = `left:${b.x}%;top:${b.y}%;width:${hPct * rw / rh * .5625}%;z-index:${b.y > state.y ? 5 : 3};--ar:${rw}/${rh}`;
  b.el.querySelector(".bd").style.transform = b.el.querySelector(".wk").style.transform = `scaleX(${b.face})`; }
function botView(b, v){ if (b.view === v) return; b.view = v; b.el.querySelector(".bd").src = `assets/sprites/${b.kid}/${v}.png${BUST}`;
  b.el.querySelector(".wk").style.backgroundImage = `url(assets/sprites/${b.kid}/${v}_walk.png${BUST})`; }
function muralTick(){ if (!MW || !MW.meta || traveling) return; const now = Date.now(), M = MW.M;
  for (const b of MW.bots) {
    if (b.tx !== null) { const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy);
      if (d > .6) { const sp = Math.min(d, 1.1); b.x += dx / d * sp; b.y += dy / d * sp; if (Math.abs(dx) > .2) b.face = dx < 0 ? -1 : 1;
        botView(b, Math.abs(dx) > Math.abs(dy) * .8 ? "side" : dy < 0 ? "back" : "front"); b.el.classList.add("walk"); }
      else { b.el.classList.remove("walk"); botView(b, "back"); const l = b.goal; b.tx = null;
        if (!muralOn() && !M.painted[l] && !M.doneAt) { const r = MW.meta[l - 1]; MW.timers.push(setTimeout(() => { if (MW && !M.painted[l]) { paintBy(b.name, l, r.c, r.x, r.y); muralBadges(); } }, 500)); }
        b.next = now + 2200 + Math.random() * 3000; }
      placeBot(b); continue; }
    if (M.doneAt || now < b.next || muralOn()) continue;
    const left = MW.meta.map((r, i) => i + 1).filter(l => !M.painted[l] && MW.meta[l - 1].a > 0);
    if (!left.length) continue;
    const l = pick(left), r = MW.meta[l - 1]; b.goal = l; b.tx = Math.min(86, Math.max(14, r.x + (Math.random() * 4 - 2))); b.ty = 60 + Math.random() * 6;
    for (const o of MW.bots) if (o !== b && Math.abs((o.tx ?? o.x) - b.tx) < 6) b.tx += b.tx < 50 ? 7 : -7; }   // don't stand on each other
  const me = document.querySelector(".mbadge.me"); if (me) { me.style.left = state.x + "%"; me.style.top = (state.y - avatarH(state.y) * 1.05) + "%"; } }

// ---- badges over the painters' heads: your paint colour while you paint, 1st / 2nd / 3rd when it's done ----
function muralBadges(ranks){ if (!MW) return; document.querySelectorAll(".mbadge").forEach(b => b.remove());
  const add = (host, html, cls) => { const s = document.createElement("span"); s.className = "mbadge " + cls; s.innerHTML = html; host.appendChild(s); return s; };
  const rk = n => ({1: "1<sup>st</sup>", 2: "2<sup>nd</sup>", 3: "3<sup>rd</sup>"})[n];
  if (ranks) { for (const b of MW.bots) if (ranks[b.name]) add(b.el, rk(ranks[b.name]), "rank");
    if (ranks[meName()]) add($("npcs"), rk(ranks[meName()]), "rank me");
    NET.players.forEach(r => { if (ranks[r.id]) add(r.el, rk(ranks[r.id]), "rank"); }); }
  else if (MW.brush) { const [r, g, b] = POT_RGB[MW.brush]; add($("npcs"), "", "drop me").style.background = `rgb(${r},${g},${b})`; }
  muralTick(); }
function muralDone(resumed, fromServer){ const M = MW.M; if (!resumed && !fromServer) { if (M.doneAt) return; M.doneAt = Date.now(); muralSave(M); }
  const order = Object.entries(M.n).sort((a, b) => b[1] - a[1]), ranks = {}; order.slice(0, 3).forEach(([who], i) => ranks[who] = i + 1);
  muralBadges(ranks);
  const mine = ranks[meName()];
  if (!resumed) { const bonus = {1: 30, 2: 20, 3: 10}[mine] || 0;
    if (bonus) { state.orbs += bonus; refreshHUD(); save(); }
    muralBanner(mine ? `Mural finished! You came ${["", "1st", "2nd", "3rd"][mine]}!` + (bonus ? ` +${bonus} orbs` : "") : "Mural finished! Well painted, everyone!");
    tone2(660, .15); setTimeout(() => tone2(880, .15), 150); setTimeout(() => tone2(1320, .25), 300); }
  MW.door.classList.add("open"); MW.count.classList.remove("hidden");
  const me = MW, tick = () => { if (MW !== me) return; const left = Math.ceil(MURAL_OPEN - (Date.now() - M.doneAt) / 1000);
    if (left > 0 || muralOn()) { me.count.textContent = Math.max(1, left); me.timers.push(setTimeout(tick, 250)); return; }
    muralNext(M.m + 1); };
  tick(); }
function muralNext(m){ const M = MW.M;
    M.m = m; M.painted = {}; M.n = {}; delete M.doneAt; muralSave(M); ROOMS.paint.img = muralPlate(M);
    const old = document.createElement("img"); old.className = "mfade"; old.src = $("bg").src; $("npcs").appendChild(old);   // the old mural fades away
    $("bg").src = $("bandbg").src = "assets/" + ROOMS.paint.img + BUST; MW.door.classList.remove("open");
    setTimeout(() => { document.querySelectorAll(".mpaint,.mwall,.mpot,.mbot,.mdoor,.mcount,.mbadge").forEach(e => e.remove());
      muralEnter(); old.classList.add("gone"); setTimeout(() => old.remove(), 1600); }, 60); }
// the server's mural: on entering, when anyone (or a helper) paints, when it's finished, and when the next one comes in
function netMural(m){
  if (m.t === "mural") { const was = netMuralM;
    netMuralM = { m: m.m, painted: m.painted, n: m.n, bots: m.bots, ...(m.doneIn ? { doneAt: Date.now() - (MURAL_OPEN * 1000 - m.doneIn) } : {}) };
    ROOMS.paint.img = muralPlate(netMuralM); if (!MW) return;
    if (MW.M.m !== m.m) return MW.meta && MW.door ? muralNext(m.m) : muralRestart();   // a different mural: the next one fades in (or, still loading, just swap)
    (m.bots || []).forEach(s => { const b = MW.bots.find(b => b.name === s.name); if (b && b.tx === null) { b.x = s.x; b.y = s.y; placeBot(b); } });
    if (!MW.meta) { MW.M = netMuralM; return; }                                // still loading: it uses this when it's ready
    const fresh = !MW.M.doneAt && netMuralM.doneAt; Object.assign(MW.M, netMuralM);
    for (const [l, rgb] of Object.entries(m.painted)) if (!was || JSON.stringify(was.painted[l]) !== JSON.stringify(rgb)) fillRegion(+l, rgb, null);
    if (fresh) muralDone(false, true); return; }
  if (!MW || !MW.meta || !netMuralM) return;
  if (m.t === "botgo") { const b = MW.bots.find(b => b.name === m.who); if (!b) return;
    b.goal = m.l; b.tx = m.x; b.ty = m.y; return; }
  // paint
  const M = MW.M; M.painted[m.l] = m.rgb; if (m.first) M.n[m.who] = (M.n[m.who] || 0) + 1;
  fillRegion(m.l, m.rgb, [m.x, m.y]); splash(m.x, m.y, m.rgb);
  if (m.who === NET.me && m.first) paintOrbs(m.x, m.y);
  if (MURAL_BOTS_OF(m.who)) muralBadges(); }
function muralRestart(){ document.querySelectorAll(".mpaint,.mwall,.mpot,.mbot,.mdoor,.mcount,.mbadge").forEach(e => e.remove());
  $("bg").src = $("bandbg").src = "assets/" + ROOMS.paint.img + BUST; muralEnter(); }
const MURAL_BOTS_OF = who => BOTS.some(b => b.name === who);

