// Online play (server/server.js). When the page comes from the game server, you sign in, your save lives on the
// server, and the world is shared: everyone online walks, chats and dresses up in the same rooms. Your house and
// garden are your own; click another player to visit theirs (unless it's locked). Served any other way (the Python
// dev server, a file), the game stays offline exactly as before.
const NET = { on: false, ws: null, me: null, players: new Map(), visit: null, sentT: "", saveT: 0 };
const netSend = m => !!(NET.ws && NET.ws.readyState === 1) && (NET.ws.send(JSON.stringify(m)), true);   // true if it went

// no title screen: open on the sign-in panel once we know whether the server is there (offline: straight to servers)
// who you're signed in as is kept per tab (sessionStorage), so two tabs can be two accounts; the browser also keeps the last
// one (localStorage) so a new tab signs you straight in. A tab you logged out of stays out until you sign in again.
const tokGet = () => sessionStorage.getItem("gpw_token") || (sessionStorage.getItem("gpw_out") ? null : localStorage.getItem("gpw_token"));
function tokSet(t){ sessionStorage.setItem("gpw_token", t); sessionStorage.removeItem("gpw_out"); localStorage.setItem("gpw_token", t); }
// the server no longer has you signed in (a reconnect with no sign-in kept, or the same account signed in elsewhere): say so and
// go back to the sign-in screen, rather than carrying on as a player nobody else can see
function netSignedOut(why){ NET.me = null; clearRemotes(); toast(why); setTimeout(() => location.reload(), 2500); }
function tokDel(){ const t = tokGet(); sessionStorage.removeItem("gpw_token"); sessionStorage.setItem("gpw_out", "1");
  if (t && localStorage.getItem("gpw_token") === t) localStorage.removeItem("gpw_token"); }
const netStart = () => { if (["world","servers","chars","signin"].every(id => !$(id) || $(id).classList.contains("hidden"))) toServers(); };
function netConnect(){ let ws; if (NET.sock && NET.sock.readyState < 2) return;   // one connection at a time (connecting or open)
  // the site's files come from GitHub Pages; live play runs on the game server at server.gardenpartyworld.in
  const host = /(^|\.)gardenpartyworld\.in$/.test(location.hostname) ? "server.gardenpartyworld.in" : location.host;
  try { ws = NET.sock = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${host}/ws`); } catch { return netStart(); }
  ws.onopen = () => { NET.on = NET.was = true; NET.ws = ws; netStart(); // a sign-in borrowed from another tab is "soft": it never kicks that account out of a tab where it's playing
    const t = tokGet(); if (t) netSend({ t: "resume", token: t, soft: !sessionStorage.getItem("gpw_token") }); else if (NET.me) netSignedOut("You were signed out. Please sign in again.");
    if (NET.pending) { netSend(NET.pending); NET.pending = null; } };   // a Login/Join pressed while the connection was down
  ws.onmessage = e => netMsg(JSON.parse(e.data));
  // a server restart, a network blip, Cloudflare dropping it: always come back, signed in or not (else Login/Join send into nothing)
  ws.onclose = () => { if (NET.sock !== ws) return;   // an older connection, already replaced
    if (!NET.was) return netStart();   // never reached the server: play offline
    const was = NET.on; NET.on = false; NET.ws = null; if (was) clearRemotes();
    if (was && NET.me) toast("Lost the connection to the server. Reconnecting...");
    setTimeout(netConnect, 3000); };
}
netConnect();

// ---- signing in ----
function signinPanel(){ let p = $("signin"); if (p) return p;
  p = document.createElement("div"); p.id = "signin"; p.className = "panel hidden";
  p.innerHTML = `<div class="gpframe"><div class="gpf-top"><b id="stitle"></b></div><div class="gpf-mid">
      <table><tr><td class="lab" id="snamel"></td><td><input id="sname" autocomplete="username"></td></tr>
        <tr data-m="join"><td class="lab">Your Email</td><td><input id="smail" type="email" maxlength="80" autocomplete="email"></td></tr>
        <tr data-m="reset"><td class="lab">Code</td><td><input id="scode" maxlength="6" inputmode="numeric" autocomplete="one-time-code"></td></tr>
        <tr data-m="login join reset"><td class="lab" id="spassl"></td><td><input id="spass" type="password" maxlength="64"></td></tr>
        <tr><td></td><td><div id="serr"></div><button class="gpf-btn" id="sgo"></button></td></tr></table>
      <div class="gpf-links"></div>
    </div><div class="gpf-btm"></div></div>`;
  $("servers").before(p);
  // one box, four modes, all in the website's Login look: Login, New Account (with an email, to get the account back),
  // Forgot Password (sends a code to that email) and New Password (the code + a new password)
  const MODES = {
    login:  { title: "Login", btn: "Login", name: "Name or Email", pass: "Password", ac: "current-password", links: [["join", "New here? Make an account"], ["forgot", "Forgot your password?"], ["off", "Play offline"]] },
    join:   { title: "New Account", btn: "Join", name: "Username", pass: "Password", ac: "new-password", links: [["login", "Already have an account? Login"], ["off", "Play offline"]] },
    forgot: { title: "Forgot Password", btn: "Send", name: "Name or Email", links: [["login", "Back to Login"]] },
    reset:  { title: "New Password", btn: "Reset", name: "Name or Email", pass: "New Password", ac: "new-password", links: [["forgot", "Send me a new code"], ["login", "Back to Login"]] } };
  p.mode = (k, note) => { const M = MODES[k]; p.dataset.mode = k;
    p.querySelectorAll("tr[data-m]").forEach(tr => tr.hidden = !tr.dataset.m.split(" ").includes(k));
    $("stitle").textContent = M.title; $("snamel").textContent = M.name; $("sname").maxLength = k === "join" ? 12 : 80;
    if (M.pass) { $("spassl").textContent = M.pass; $("spass").autocomplete = M.ac; }
    $("sgo").setAttribute("aria-label", M.btn); $("serr").textContent = note || ""; $("serr").className = note ? "ok" : "";
    p.querySelector(".gpf-links").innerHTML = M.links.map(([to, t]) => `<a data-to="${to}">${t}</a>`).join(" &nbsp;·&nbsp; "); };
  const v = id => $(id).value;
  const go = () => { const k = p.dataset.mode; $("serr").textContent = ""; $("serr").className = "";
    const m = k === "forgot" ? { t: "forgot", who: v("sname") } : k === "reset" ? { t: "reset", who: v("sname"), code: v("scode"), pass: v("spass") }
      : { t: k === "join" ? "register" : "login", name: v("sname"), email: v("smail"), pass: v("spass") };
    if (!netSend(m)) { NET.pending = m; $("serr").textContent = "Connecting to the server..."; netConnect(); } };   // sent as soon as it's back
  p.querySelector(".gpf-links").onclick = e => { const to = e.target.dataset && e.target.dataset.to; if (!to) return;
    if (to === "off") { NET.offline = true; p.classList.add("hidden"); _toServers(); } else p.mode(to); };
  p.querySelector("#sgo").onclick = go;
  p.querySelectorAll("input").forEach(i => i.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") go(); });
  p.mode("login");
  return p; }
const _toServers = toServers;
toServers = function(){ if (NET.on && !NET.me && !NET.offline) { $("menu").classList.add("hidden"); signinPanel().classList.remove("hidden"); return; } _toServers(); };

function netMsg(m){
  switch (m.t) {
    case "auth":
      if (!m.ok) { if (m.soft) return; if (tokGet() && !NET.me) tokDel(); if (NET.me && !m.err) { tokDel(); return netSignedOut("You were signed out. Please sign in again."); } if (m.err && $("serr")) $("serr").textContent = m.err; return; }
      NET.me = m.name; tokSet(m.token);
      localStorage.setItem("gpw_save", m.save ? JSON.stringify(m.save) : FRESH_SAVE); load();   // nothing saved yet (a new account): start empty
      state.name = m.name; save(); refreshHUD();
      if ($("signin") && !$("signin").classList.contains("hidden")) { $("signin").classList.add("hidden"); _toServers(); }
      if (state.room) { netLook(); enterRoom(state.room); }
      toast(m.isNew ? `Welcome to Garden Party World, ${m.name}!` : `Signed in as ${m.name}.`); return;
    case "forgot": signinPanel().mode("reset", m.msg); return;
    case "kicked": sessionStorage.removeItem("gpw_token"); sessionStorage.setItem("gpw_out", "1"); return netSignedOut(m.why);
    case "room": if (m.room !== netRoomKey()) return; clearRemotes(); m.players.forEach(addRemote); return;
    case "join": addRemote(m.p); return;
    case "leave": { const r = NET.players.get(m.id); if (r) { r.el.remove(); NET.players.delete(m.id); } return; }
    case "move": { const r = NET.players.get(m.id); if (r) { r.tx = m.tx; r.ty = m.ty; } return; }
    case "moves": for (const s of m.l) { const r = NET.players.get(s.id); if (r) { r.tx = s.tx; r.ty = s.ty; } } return;   // a bundle of steps (server.js)
    case "look": { const r = NET.players.get(m.id); if (r) { r.look = m.look; drawRemote(r); } return; }
    case "say": { const r = NET.players.get(m.id); if (r) remoteSay(r, m.text, m.big); return; }
    case "denied": toast(m.why); endVisit(); go("town"); return;
    case "homeof": netHome(m); return;
    case "who": showWho(m.players); return;
    case "meter": netMeter(m); return;
    case "toms": case "tom": case "picked": netTomato(m); return;
    case "mural": case "paint": case "botgo": netMural(m); return;
    case "lp": case "fplant": case "fpicked": case "fthrow": case "fbot": case "fuel": case "lpready": netLP(m); return;
    case "gemote": case "gstart": case "gmove": case "gend": netGame(m); return;
    case "stall": case "stalls": case "sold": case "bought": netStall(m); return; } }

// log out (the website's Log out button): your save goes to the server first, then this browser forgets you
function gameWho(){ return NET.me || ""; }
function netLogout(){ if (!NET.me) return; save(); netSend({ t: "logout", token: tokGet() });
  tokDel(); localStorage.removeItem("gpw_save"); NET.me = null; setTimeout(() => location.reload(), 400); }
// ---- what you send: your room, where you walk, how you look, what you say, and your save ----
const netRoomKey = () => !state.room ? "" : (state.room === "house" || state.room === "garden") ? `${state.room}:${NET.visit ? NET.visit.owner : NET.me}` : state.room;
const netLook = () => netSend({ t: "look", safe: !!state.safeServer, look: { char: state.char, wearing: state.wearing, hat: state.hat, look: state.look, pet: state.pet } });
const _enterRoom = enterRoom;
enterRoom = function(key){ if (NET.visit && key !== "house" && key !== "garden") endVisit();
  document.body.classList.toggle("visiting", !!NET.visit); _enterRoom(key);
  if (NET.me) { clearRemotes(); netSend({ t: "enter", room: key, owner: NET.visit ? NET.visit.owner : undefined, x: state.x, y: state.y }); NET.sentT = ""; } };
setInterval(() => { if (!NET.me || !state.room) return; const k = state.tx.toFixed(1) + "," + state.ty.toFixed(1);
  if (k !== NET.sentT) { NET.sentT = k; netSend({ t: "move", tx: state.tx, ty: state.ty, x: state.x, y: state.y }); } }, 120);
const _setChar = setChar;
setChar = function(s){ _setChar(s); if (NET.me) netLook(); };
const _say = say;
say = function(text, big){ _say(text, big); if (NET.me) netSend({ t: "say", text, big: !!big, emote: !!big }); };
const _save = save;
save = function(){ if (NET.visit) { const v = NET.visit, cur = { home: state.home, garden: state.garden, homeLocked: state.homeLocked };   // never save someone else's home as yours
    Object.assign(state, v.mine); _save(); Object.assign(state, cur); } else _save();
  if (NET.me) { const data = localStorage.getItem("gpw_save"); clearTimeout(NET.saveT); NET.saveT = setTimeout(() => netSend({ t: "save", data }), 1500); } };

// ---- visiting someone's house or garden (read-only: you can look, not move their things) ----
function visitHome(owner, room){ if (owner === NET.me) { endVisit(); return go(room); } NET.wantRoom = room; netSend({ t: "homeof", owner }); }
function netHome(m){ if (m.err) return toast(m.err); const room = NET.wantRoom || "garden";
  if (room === "garden" && m.garden.locked || room === "house" && m.homeLocked) return toast(`${m.owner}'s ${room} is locked.`);
  if (!NET.visit) NET.visit = { mine: { home: state.home, garden: state.garden, homeLocked: state.homeLocked } };
  NET.visit.owner = m.owner; Object.assign(state, { home: m.home, garden: m.garden, homeLocked: m.homeLocked });
  closePanels(); $("pcard")?.classList.add("hidden"); go(room); toast(`Welcome to ${m.owner}'s ${room}!`); }
function endVisit(){ if (!NET.visit) return; Object.assign(state, NET.visit.mine); NET.visit = null; document.body.classList.remove("visiting"); }
const visitBlock = () => NET.visit && (toast(`This is ${NET.visit.owner}'s. You can look, but you can't change things!`), true);
const _plantClick = plantClick; plantClick = function(p, d){ if (!visitBlock()) _plantClick(p, d); };
const _furniClick = furniClick; furniClick = function(el){ if (!visitBlock()) _furniClick(el); };
const _kennelsEnter = kennelsEnter; kennelsEnter = function(key){ if (NET.visit) return document.querySelectorAll(".kennel").forEach(e => e.remove()); _kennelsEnter(key); };

// ---- other players: drawn like your avatar (their kid, colours, costume hood, hat, tail), walking where they click ----
const rskins = {};
function remoteLook(look){ const w = look.wearing, k = w === "bear_costume" || w === "polarbear_costume" ? "bear" : KID[look.char] || "boy";
  const L = Object.assign({}, (look.look || {})[k] || {}, COSTUME_LOOK[w] || {}, (look.hat || HOOD_SVG[w]) ? { extra: "hide" } : {});
  return { k, L, sig: k + JSON.stringify(L) }; }
function remoteSrc(r, v){ const { k, L, sig } = remoteLook(r.look || {});
  if (!PART_NAMES[k] || !Object.keys(L).length) return `assets/sprites/${r.look && r.look.wearing === "polarbear_costume" ? "polar" : k}/${v}.png`;
  const c = rskins[sig] ||= {}; if (c[v]) return c[v];
  if (!c["_" + v]) { c["_" + v] = 1; recolor(`assets/sprites/${k}/${v}.png`, `assets/sprites/${k}/${v}_map.png`, L).then(u => { c[v] = u; drawRemote(r); }); }
  return `assets/sprites/${k}/${v}.png`; }
function remotesBox(){ let b = $("remotes"); if (!b) { b = document.createElement("div"); b.id = "remotes"; $("npcs").before(b); } return b; }
function clearRemotes(){ NET.players.forEach(r => r.el.remove()); NET.players.clear(); }
function addRemote(p){ if (p.id === NET.me) return; NET.players.get(p.id)?.el.remove();
  const el = document.createElement("div"); el.className = "ravatar";
  el.innerHTML = `<div class="rig"><div class="tail"></div><img class="bd" alt=""><div class="boatwear"></div><div class="hat"></div><div class="hood"></div></div><b class="rname">${p.name}</b><div class="rbub"></div>`;
  el.onclick = e => { e.stopPropagation(); playerCard(p.id); }; remotesBox().appendChild(el);
  const r = { ...p, el, view: "front", facing: 1 }; NET.players.set(p.id, r); drawRemote(r); if (p.invite) netInvite(r, p.invite); }
function drawRemote(r){ const look = r.look || {}, { k } = remoteLook(look), [w, h] = RIG[k], el = r.el, m = META[k], hood = HOOD_SVG[look.wearing];
  el.style.setProperty("--ar", w + "/" + h); el.querySelector(".bd").src = remoteSrc(r, r.view);
  const hat = el.querySelector(".hat"), [hx, hw, hy] = HAT_AT[k], hh = hw * .8 * w / h;
  hat.innerHTML = look.hat && !hood ? HAT_SVG[look.hat] || "" : ""; hat.style.cssText = `left:${(hx - hw / 2) * 100}%;width:${hw * 100}%;top:${(hy - hh * .82) * 100}%`;
  const hd = el.querySelector(".hood");
  if (hood && m) { const [sw, up] = HOOD_AT[look.wearing], W = m.head_w * sw; hd.innerHTML = hood; hd.style.cssText = `left:${(m.head_cx - W / 2) * 100}%;width:${W * 100}%;top:${(m.head_top + up * m.head_w * w / h) * 100}%`; }
  else hd.innerHTML = "";
  el.querySelector(".tail").innerHTML = TAIL_SVG[look.wearing] || ""; el.querySelector(".boatwear").innerHTML = look.wearing === "boat_costume" ? BOAT_SVG : "";
  for (const [c, on] of [["polar", look.wearing === "polarbear_costume"], ["invis", look.wearing === "invisible_cloak"]]) el.classList.toggle(c, on); }
function remoteSay(r, text, big){ const b = r.el.querySelector(".rbub"); b.textContent = text; b.classList.toggle("big", !!big); b.classList.add("show");
  clearTimeout(b._h); b._h = setTimeout(() => b.classList.remove("show"), 3500); }
setInterval(() => { for (const r of NET.players.values()) { const dx = r.tx - r.x, dy = r.ty - r.y, d = Math.hypot(dx, dy), moving = d > .35;
    if (moving) { const sp = Math.min(d, 1.3); r.x += dx / d * sp; r.y += dy / d * sp; if (Math.abs(dx) > .2) r.facing = dx < 0 ? -1 : 1;
      const v = Math.abs(dy) * 5.625 > Math.abs(dx) * 10 * 1.15 ? (dy < 0 ? "back" : "front") : "side"; if (v !== r.view) { r.view = v; r.el.querySelector(".bd").src = remoteSrc(r, v); } }
    r.el.classList.toggle("walk", moving);
    const k = remoteLook(r.look || {}).k, [rw, rh] = RIG[k], hp = avatarH(r.y);
    r.el.style.cssText = `left:${r.x}%;top:${r.y}%;width:${hp * rw / rh * .5625}%;--ar:${rw}/${rh};z-index:${r.y > state.y ? 5 : 3}`;
    r.el.querySelector(".rig").style.transform = `scaleX(${r.facing})`; } }, 30);

// ---- a player's card (click them) and the list of who's online (Settings) ----
function playerCard(id){ const r = NET.players.get(id); let c = $("pcard");
  if (!c) { c = document.createElement("div"); c.id = "pcard"; c.className = "panel-float"; c.onclick = e => e.stopPropagation(); $("room").appendChild(c); }
  c.innerHTML = `<button class="x" onclick="$('pcard').classList.add('hidden')">X</button><h2>${id}</h2>
    <div class="pbtns"><button class="hbtn" onclick="visitHome('${id}','garden')">Visit ${id}'s garden</button><button class="hbtn" onclick="visitHome('${id}','house')">Visit ${id}'s house</button>
    <button class="hbtn" onclick="say('Hi ${id}!');$('pcard').classList.add('hidden')">Say hi</button></div>`;
  c.classList.remove("hidden"); }
function openWho(){ if (!NET.me) return toast("Playing offline: sign in on the game server to meet other players."); netSend({ t: "who" }); }
function showWho(list){ let c = $("pcard");
  if (!c) { c = document.createElement("div"); c.id = "pcard"; c.className = "panel-float"; c.onclick = e => e.stopPropagation(); $("room").appendChild(c); }
  const where = room => { const [k, o] = String(room || "").split(":"); return !k ? "Choosing a server" : o ? `${o}'s ${k}` : (ROOMS[k] || {}).name || k; };
  c.innerHTML = `<button class="x" onclick="$('pcard').classList.add('hidden')">X</button><h2>Players online (${list.length})</h2>
    ${list.map(p => `<div class="qrow wrow"><b>${p.name}${p.name === NET.me ? " (you)" : ""}</b><small>${where(p.room)}</small>
      ${p.name === NET.me ? "" : `${p.room && !p.room.includes(":") ? `<button class="hbtn" onclick="go('${p.room.split(":")[0]}');$('pcard').classList.add('hidden')">Go there</button>` : ""}
      <button class="hbtn" onclick="visitHome('${p.name}','garden')">Garden</button><button class="hbtn" onclick="visitHome('${p.name}','house')">House</button>`}</div>`).join("")}`;
  c.classList.remove("hidden"); }
