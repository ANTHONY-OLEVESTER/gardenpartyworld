// ---- Tree Top: conkers lie about on the floor. Walk over and pick one up: you need one to play Conkers, and it breaks
//      if you lose. They grow back a couple of minutes after they're taken. ----
const FLOOR_CONKERS = [[435, 348], [700, 470], [160, 505]];   // view px
const floorConk = {};   // spot -> when a conker lies there again
const NEED_CONKER = "You need a conker to play Conkers! Pick one up off the floor at Tree Top.";
function placeFloorConkers(){ if (state.room !== "treetop") return;
  FLOOR_CONKERS.forEach(([x, y], i) => { if (Date.now() < (floorConk[i] || 0) || document.querySelector(`.fconker[data-i="${i}"]`)) return;
    const d = document.createElement("div"); d.className = "fconker"; d.dataset.i = i; d.style.cssText = `left:${x / 10}%;top:${y / 5.625}%`;
    d.innerHTML = `<img src="assets/npc/conker_floor.png${BUST}" alt="Conker"><span class="tip">A conker! Pick it up to play Conkers</span>`;
    d.onclick = ev => { ev.stopPropagation(); reach(d, x / 10, y / 5.625, () => { if (!d.isConnected || d.classList.contains("got")) return;
      d.classList.add("got"); setTimeout(() => d.remove(), 400); floorConk[i] = Date.now() + (90 + Math.random() * 120) * 1000;
      giveItem("conker"); save(); toast(`You picked up a conker! (you have ${invCount("conker")}) Take it to the Conkers stand to play.`); },
      "You can't reach that conker from here."); };
    $("npcs").appendChild(d); }); }
setInterval(placeFloorConkers, 5000);
const _placeNPCs = placeNPCs;
placeNPCs = function(key){ _placeNPCs(key); gameBadge($("avatar"), null); if (key === "treetop") placeFloorConkers();
  if (state.stall) stallTakeBack(true); state.stallSlot = null; drawStalls(); };   // a new room: off any market stall
const _useExit = useExit;
useExit = function(e, el){ if (state.stallSlot != null) stallDown(); return _useExit(e, el); };

// ---- playing together: pick a game in Emotes and its badge (a fist, or a conker) shows by you for a minute. Anyone in
//      the room who clicks it plays that game with you: the server pairs you and passes the moves (server.js gemote/gjoin). ----
const PLAY_GAMES = { rps: { name: "Rock, Paper, Scissors", icon: "rps_fist.png", what: "fist" }, conkers: { name: "Conkers", icon: "conker_floor.png", what: "conker" } };
function gameBadge(el, game, mine){ if (!el) return null; el.querySelector(":scope > .ginv")?.remove(); clearTimeout(el._gi); if (!game || !PLAY_GAMES[game]) return null;
  const G = PLAY_GAMES[game], b = document.createElement("div"); b.className = "ginv" + (mine ? " mine" : "");
  b.innerHTML = `<img src="assets/npc/${G.icon}${BUST}" alt=""><span class="tip">${mine ? `Waiting for someone to play ${G.name}...` : `Click to play ${G.name}!`}</span>`;
  el.appendChild(b); el._gi = setTimeout(() => b.remove(), 60000); return b; }
function gameEmote(game){ $("games").classList.add("hidden");
  if (!NET.on || !NET.me) return toast("Sign in to play online, then you can ask other players to a game!");
  if (game === "conkers" && invCount("conker") < 1) return toast(NEED_CONKER);
  netSend({ t: "gemote", game }); gameBadge($("avatar"), game, true);
  toast(`Anyone here can now click your ${PLAY_GAMES[game].what} to play ${PLAY_GAMES[game].name} with you!`); }
function netInvite(r, game){ if (!r) return; const b = gameBadge(r.el, game, false); if (!b) return;
  b.onclick = e => { e.stopPropagation(); if (game === "conkers" && invCount("conker") < 1) return toast(NEED_CONKER);
    if (MG.running()) return; netSend({ t: "gjoin", id: r.id }); }; }
function netGame(m){
  if (m.t === "gemote") return netInvite(NET.players.get(m.id), m.game);
  if (m.t === "gstart") { gameBadge($("avatar"), null); return MG.open(m.game, { you: m.you, names: m.names }); }
  if (m.t === "gmove") return MG.netMove(m);
  if (m.t === "gend") return m.why === "gone" ? toast("That game isn't open any more.") : MG.netEnd(m); }
