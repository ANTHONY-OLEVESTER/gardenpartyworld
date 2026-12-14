// ---- Buzz Market stalls: the four mossy stump tops. Go in the doorway under them and you're put on a free one; say you're
//      ready and your bag opens: pick a thing and its price, and it shows on your stall's board for everyone in the market.
//      Anyone can buy it, and the orbs go to you. Your game keeps the item while it's up; it comes back if you leave unsold.
//      (server.js: stall / list / unlist / buy) ----
const STALLS = [   // where you stand (your feet) and the board your item shows on [x1,y1,x2,y2], view px
  { at: [586, 288], board: [530, 326, 612, 438] },   // left stump: its front board, under you
  { at: [725, 224], board: [738, 82, 812, 191] },    // top: the board on the wall behind you
  { at: [820, 284], board: [838, 139, 920, 260] },   // right: the board behind you
  { at: [703, 363], board: [647, 404, 725, 518] }];  // front: its front board, under you
let stallList = [null, null, null, null];
const STALL_FACE = `<div class="stallface">🏷️</div>`, stallName = id => (ITEMS[id] || {}).name || id, orbsTxt = n => n + (n === 1 ? " orb" : " orbs");
function stallEnter(){ if (!NET.on || !NET.me) return toast("Sign in to play online, then you can sell your things to other players here!");
  if (state.stallSlot == null) netSend({ t: "stall" }); }
function stallGot(m){ if (m.full) return toast("All four stalls are busy. Try again in a little while!"); if (state.room !== "market") return;
  const f = $("fade"); f.classList.add("on");
  setTimeout(() => { const [x, y] = STALLS[m.slot].at; state.stallSlot = m.slot; state.x = state.tx = x / 10; state.y = state.ty = y / 5.625; state.path = null;
    f.classList.remove("on"); drawStalls();
    openTalk("Market Stall", STALL_FACE, "This is your stall! Are you ready to sell an item?",
      [["Yes!", () => { closeTalk(); stallPick(); }], ["Not yet", closeTalk]]); }, 380); }
function stallPick(){ if (state.stall) return; invSel = null; openInv(); toast("Pick the thing you want to sell, then set its price."); }
// in your bag, while you're at a stall: the price box and the Sell button (game.js renderInvDetail)
function stallSellUI(x){ if (state.stallSlot == null || state.stall) return "";
  return `<div class="sellbox">Price <input id="sellprice" type="number" min="1" max="99999" value="${(ITEMS[x.id] || {}).price || 10}"> orbs
    <button class="hbtn" onclick="stallSell('${x.id}')">Sell it!</button></div>`; }
function stallSell(id){ const p = Math.round(+$("sellprice").value);
  if (!(p >= 1 && p <= 99999)) return toast("Pick a price from 1 to 99999 orbs.");
  if (state.wearing === id || state.hat === id) return toast("You're wearing that! Take it off first.");
  if (state.pet === id || (typeof inKennel === "function" && inKennel(id))) return toast("That pet is out with you or in a kennel. Put it away first.");
  const i = state.inv.findIndex(q => q.id === id); if (i < 0) return;
  const item = state.inv.splice(i, 1)[0]; state.stall = { item, price: p }; save(); refreshHUD();
  netSend({ t: "list", item, price: p }); $("inv").classList.add("hidden"); toast(`Your ${stallName(id)} is on your stall for ${orbsTxt(p)}!`); }
function stallTakeBack(quiet){ if (!state.stall) return; state.inv.push(state.stall.item); state.stall = null; save(); refreshHUD();
  if (NET.me) netSend({ t: "unlist" }); if (!quiet) toast("You took your thing back off the stall."); }
// off the stall: your unsold thing comes back, and you hop down by the doorway
function stallDown(){ if (state.stallSlot == null) return; stallTakeBack(true); if (NET.me) netSend({ t: "unstall" }); state.stallSlot = null;
  const R = ROOMS[state.room], e = R && R.exits.find(q => q.act === "stalls");
  if (e) { const [x, y] = exitSpot(e); state.x = state.tx = x; state.y = state.ty = y; state.path = null; }
  drawStalls(); toast("You hopped down from your stall."); }
function stallBuy(i){ const s = stallList[i]; if (!s || !s.item) return;
  if (state.orbs < s.price) return toast(`You need ${orbsTxt(s.price)} to buy that. You have ${state.orbs}.`);
  if (state.inv.length >= 200) return toast("Your bag is full (200)!");
  openTalk("Market Stall", STALL_FACE, `Buy <b>${stallName(s.item.id)}</b> from ${s.id} for <b>${orbsTxt(s.price)}</b>?`,
    [["Buy it!", () => { closeTalk(); netSend({ t: "buy", slot: i, id: s.item.id, price: s.price }); }], ["No thanks", closeTalk]]); }
function netStall(m){
  if (m.t === "stall") return stallGot(m);
  if (m.t === "stalls") { stallList = m.stalls;
    stallList.forEach((s, i) => { const r = s && NET.players.get(s.id); if (r) { const [x, y] = STALLS[i].at; r.x = r.tx = x / 10; r.y = r.ty = y / 5.625; } });
    if (state.stallSlot != null && !(stallList[state.stallSlot] && stallList[state.stallSlot].id === NET.me)) { stallTakeBack(true); state.stallSlot = null; }
    return drawStalls(); }
  if (m.t === "sold") { state.orbs += m.price; state.stall = null; refreshHUD(); save();
    return toast(`${m.buyer} bought your ${stallName(m.item.id)} for ${orbsTxt(m.price)}!`); }
  if (m.t === "bought") { if (!m.ok) return toast("Too late! Someone else bought it, or it was taken back.");
    state.orbs -= m.price; state.inv.push(m.item); refreshHUD(); save(); toast(`You bought ${stallName(m.item.id)} from ${m.seller} for ${orbsTxt(m.price)}!`); } }
function drawStalls(){ document.querySelectorAll(".sboard").forEach(e => e.remove()); if (state.room !== "market") return;
  stallList.forEach((s, i) => { if (!s) return; const [x1, y1, x2, y2] = STALLS[i].board, mine = s.id === NET.me, d = document.createElement("div");
    d.className = "sboard"; d.style.cssText = `left:${x1 / 10}%;top:${y1 / 5.625}%;width:${(x2 - x1) / 10}%;height:${(y2 - y1) / 5.625}%`;
    d.innerHTML = `<b class="sname">${s.id}</b>` + (s.item
      ? `<div class="slot sitem">${iconOf(s.item.id)}</div><div class="sprice"><span class="orb"></span>${s.price}</div>
         <button class="hbtn" data-a="${mine ? "back" : "buy"}">${mine ? "Take back" : "Buy"}</button><span class="tip">${stallName(s.item.id)}: ${orbsTxt(s.price)}</span>`
      : mine ? `<button class="hbtn" data-a="sell">Sell something</button>` : `<small>Getting ready...</small>`);
    d.onclick = ev => { ev.stopPropagation(); const a = ev.target.closest("button")?.dataset.a;
      if (a === "buy") stallBuy(i); else if (a === "back") stallTakeBack(); else if (a === "sell") stallPick(); };
    $("npcs").appendChild(d); }); }
