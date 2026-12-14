// Garden Party mini-games, written from scratch to the mechanics seen in the 2010 gameplay video:
// Fishing (Lazy Lagoon), Rock-Paper-Scissors and Conkers (Tree Top), Disco Dance (Disco).
// Everything is drawn in code; sounds are synthesised (WebAudio) and follow the game's sound setting.
const MG = (() => {
  const $id = id => document.getElementById(id);
  let cur = null;            // running game: {id, stop(), vs}
  let netH = null;           // a game against another player: what to do with their moves
  let ac = null;             // shared AudioContext
  const audio = () => (ac = ac || new (window.AudioContext || window.webkitAudioContext)());
  function tone(freq, dur = .08, type = "sine", vol = .12, when = 0) {
    if (!state.sound) return; const a = audio(), t = a.currentTime + when;
    const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02);
  }
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---- shared frame: wooden panel with a timer pill, title and close button ----
  function frame(title, cls) {
    $id("mg").classList.remove("hidden"); $id("mgpanel").className = cls;
    $id("mgtitle").textContent = title; $id("mgtime").textContent = ""; $id("mgtime").style.display = "none";
    $id("mgend").classList.add("hidden"); const b = $id("mgbody"); b.innerHTML = ""; return b;
  }
  function canvas(body, w, h) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; body.appendChild(c);
    const pos = e => { const r = c.getBoundingClientRect(), p = e.touches ? e.touches[0] : e;
      return { x: (p.clientX - r.left) * w / r.width, y: (p.clientY - r.top) * h / r.height }; };
    return { c, g: c.getContext("2d"), pos };
  }
  function loop(step) { let on = true, last = performance.now();
    const f = now => { if (!on) return; const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt, now / 1000); requestAnimationFrame(f); };
    requestAnimationFrame(f); return () => { on = false; }; }
  function timer(sec) { const t = $id("mgtime"); t.style.display = ""; t.textContent = Math.ceil(sec); }

  // ---- high scores ("Today's top ...") kept in this browser ----
  const tops = id => JSON.parse(localStorage.getItem("gpw_top_" + id) || "[]");
  function addTop(id, score) { const t = tops(id); t.push({ s: score, d: new Date().toLocaleDateString() });
    t.sort((a, b) => b.s - a.s); localStorage.setItem("gpw_top_" + id, JSON.stringify(t.slice(0, 5))); }
  function finish(id, head, line, orbs, score) {
    if (cur && cur.vs && !cur.over) { cur.over = true; netH = null; netSend({ t: "gdone" }); }
    if (score !== undefined) addTop(id, score);
    state.orbs += orbs; refreshHUD(); save();
    const e = $id("mgend"); e.classList.remove("hidden");
    const board = score === undefined ? "" : "<div class='mgtop'><b>Your top scores</b>" +
      tops(id).map((t, i) => `<div><span>${i + 1}</span> ${t.s} <small>${t.d}</small></div>`).join("") + "</div>";
    e.innerHTML = `<h3>${head}</h3><p>${line}</p><p class="mgorbs">+${orbs} orbs</p>${board}
      <div><button class="hbtn" onclick="MG.open('${id}')">Play again</button> <button class="hbtn" onclick="MG.close()">Close</button></div>`;
    tone(880, .12, "triangle", .12); tone(1320, .18, "triangle", .1, .12);
  }

  // =====================================================================
  // FISHING: lower the hook (mouse up/down), touch a fish to hook it, it reels up by itself.
  // The dark biter snaps your line. 60 seconds.
  // =====================================================================
  const FISH = [
    { kind: "orange", col: "#ff8a1e", fin: "#d4561a", w: 34, h: 20, pts: 1, sp: [55, 90], p: 5 },
    { kind: "green",  col: "#8fae3a", fin: "#5b7a22", w: 42, h: 24, pts: 2, sp: [70, 105], p: 3 },
    { kind: "yellow", col: "#ffd21e", fin: "#e09b12", w: 50, h: 28, pts: 3, sp: [100, 140], p: 2 },
    { kind: "biter",  col: "#2b3444", fin: "#151b26", w: 62, h: 34, pts: 0, sp: [110, 150], p: 1.3 }];
  function fishing() {
    const W = 360, H = 480, SURF = 34, HX = W / 2;
    const { c, g, pos } = canvas(frame("FISHING", "mg-fishing"), W, H);
    let time = 60, hookY = 70, targetY = 70, carry = null, snapT = 0, fish = [], spawnT = 0, pts = 0, caught = 0, fx = [], bubbles = [];
    const move = e => { targetY = clamp(pos(e).y, SURF + 26, H - 40); };
    c.addEventListener("mousemove", move); c.addEventListener("touchmove", e => { e.preventDefault(); move(e); }, { passive: false });
    const key = e => { if (e.key === "ArrowDown") targetY = clamp(targetY + 40, SURF + 26, H - 40); if (e.key === "ArrowUp") targetY = clamp(targetY - 40, SURF + 26, H - 40); };
    document.addEventListener("keydown", key);
    const pick = () => { let r = Math.random() * FISH.reduce((a, f) => a + f.p, 0); for (const f of FISH) if ((r -= f.p) < 0) return f; return FISH[0]; };
    function spawn() { const t = pick(), dir = Math.random() < .5 ? 1 : -1;
      fish.push({ t, dir, x: dir > 0 ? -40 : W + 40, y: rand(SURF + 60, H - 70), v: rand(...t.sp), ph: rand(0, 6) }); }
    function drawFish(f, x, y, ang = 0) { const t = f.t; g.save(); g.translate(x, y); g.rotate(ang); g.scale(f.dir, 1);
      const w = t.w, h = t.h, wig = Math.sin(f.ph * 9) * .25;
      g.fillStyle = t.fin; g.beginPath(); g.moveTo(-w * .42, 0); g.lineTo(-w * .72, -h * .5 + wig * h); g.lineTo(-w * .72, h * .5 + wig * h); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(-w * .1, -h * .45); g.quadraticCurveTo(w * .05, -h * .95, w * .2, -h * .4); g.fill();
      g.fillStyle = t.col; g.beginPath(); g.ellipse(0, 0, w * .5, h * .5, 0, 0, 7); g.fill();
      g.fillStyle = "rgba(255,255,255,.25)"; g.beginPath(); g.ellipse(-w * .05, -h * .18, w * .3, h * .14, 0, 0, 7); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(w * .26, -h * .1, h * .2, 0, 7); g.fill();
      g.fillStyle = "#111"; g.beginPath(); g.arc(w * .3, -h * .1, h * .1, 0, 7); g.fill();
      if (t.kind === "biter") { g.fillStyle = "#fff"; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(w * .28 + i * 4, h * .12); g.lineTo(w * .3 + i * 4, h * .3); g.lineTo(w * .32 + i * 4, h * .12); g.fill(); } }
      g.restore(); }
    function draw(now) {
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#7fd6d0"); sky.addColorStop(.12, "#3fb3b0"); sky.addColorStop(1, "#16615f");
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      g.fillStyle = "rgba(255,255,255,.07)"; for (let i = 0; i < 4; i++) { const x = 40 + i * 90 + Math.sin(now * .4 + i) * 12; g.beginPath(); g.moveTo(x, SURF); g.lineTo(x + 40, SURF); g.lineTo(x + 110, H); g.lineTo(x + 50, H); g.fill(); }
      g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(0, SURF - 2, W, 3);
      g.strokeStyle = "#2f7d3a"; g.lineWidth = 5; for (let i = 0; i < 6; i++) { const x = 20 + i * 64; g.beginPath(); g.moveTo(x, H); for (let y = H; y > H - 90 - (i % 3) * 25; y -= 8) g.lineTo(x + Math.sin(y * .06 + now * 1.6 + i) * 7, y); g.stroke(); }
      g.fillStyle = "#8d9698"; [[30, 465, 50, 26], [110, 472, 46, 22], [200, 468, 58, 28], [300, 470, 52, 26], [250, 476, 30, 16]].forEach(([x, y, a, b]) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); });
      g.fillStyle = "rgba(255,255,255,.5)"; for (const b of bubbles) { g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); }
      for (const f of fish) drawFish(f, f.x, f.y);
      g.strokeStyle = snapT > 0 ? "rgba(90,60,30,.3)" : "#5a3c1e"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(HX, 0); g.lineTo(HX, hookY); g.stroke();
      g.strokeStyle = "#ccc"; g.lineWidth = 3; g.beginPath(); g.moveTo(HX, hookY); g.lineTo(HX, hookY + 12); g.arc(HX - 6, hookY + 12, 6, 0, Math.PI * .9); g.stroke();
      if (!carry) { g.fillStyle = "#ff7fae"; g.beginPath(); g.ellipse(HX - 8, hookY + 13, 4, 7, .4, 0, 7); g.fill(); }
      else drawFish(carry, HX, hookY + 14 + carry.t.w * .4, -Math.PI / 2 * carry.dir + Math.sin(now * 14) * .25);
      for (const p of fx) { g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.col; g.font = "bold 22px GardenParty, Verdana"; g.textAlign = "center";
        if (p.txt) g.fillText(p.txt, p.x, p.y); else { g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); } g.globalAlpha = 1; }
      g.font = "bold 20px GardenParty, Verdana"; g.textAlign = "right"; g.fillStyle = "#fff"; g.fillText(pts + " pts", W - 10, 26);
    }
    function poof(x, y, n, col) { for (let i = 0; i < n; i++) fx.push({ x, y, r: rand(3, 8), vx: rand(-60, 60), vy: rand(-80, 10), life: 1, col }); }
    let ended = false;
    const stop = loop((dt, now) => {
      if (!ended) { time -= dt; timer(Math.max(0, time)); }
      if (time <= 0 && !ended) { ended = true; stat("fish", caught); finish("fishing", "Time's up!", `You caught ${caught} fish for ${pts} points.`, pts * 2, pts); }
      if ((spawnT -= dt) < 0 && fish.length < 7) { spawn(); spawnT = rand(.55, 1.1); }
      if (Math.random() < dt * 3) bubbles.push({ x: rand(0, W), y: H, r: rand(1.5, 4), v: rand(30, 60) });
      bubbles.forEach(b => b.y -= b.v * dt); bubbles = bubbles.filter(b => b.y > SURF);
      for (const f of fish) { f.x += f.dir * f.v * dt; f.ph += dt; f.y += Math.sin(f.ph * 2) * .2; }
      fish = fish.filter(f => f.x > -80 && f.x < W + 80);
      if (snapT > 0) { snapT -= dt; hookY = Math.max(SURF + 10, hookY - 420 * dt); }
      else if (carry) { hookY -= 170 * dt;
        if (hookY <= SURF + 4) { pts += carry.t.pts; caught++; fx.push({ x: HX, y: SURF + 40, txt: "+" + carry.t.pts, life: 1.2, vx: 0, vy: -40, col: "#fff59a" });
          poof(HX, SURF + 10, 14, "rgba(255,255,255,.9)"); tone(700, .07, "triangle"); tone(1050, .1, "triangle", .1, .07); carry = null; } }
      else { hookY += clamp(targetY - hookY, -260 * dt, 260 * dt); }
      if (!ended && snapT <= 0) for (const f of fish) {
        if (Math.abs(f.x - HX) < f.t.w * .45 && Math.abs(f.y - (hookY + 10)) < f.t.h * .6) {
          if (f.t.kind === "biter") { if (carry) poof(HX, hookY + 20, 10, carry.t.col); carry = null; snapT = 1.1;
            fx.push({ x: HX, y: hookY, txt: "SNAP!", life: 1.2, vx: 0, vy: -30, col: "#ff8080" }); tone(140, .25, "sawtooth", .12); }
          else if (!carry) { carry = f; fish.splice(fish.indexOf(f), 1); tone(520, .06); }
          break; } }
      for (const p of fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.4; } fx = fx.filter(p => p.life > 0);
      draw(now);
    });
    return () => { stop(); document.removeEventListener("keydown", key); };
  }

  // =====================================================================
  // ROCK, PAPER, SCISSORS vs the computer: first to 3 wins.
  // =====================================================================
  function rps(vs) {
    const b = frame("ROCK, PAPER, SCISSORS", "mg-rps"), opp = vs ? vs.names[1 - vs.you] : "Computer";
    const HAND = { rock: "✊", paper: "✋", scissors: "✌️" }, BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };
    b.innerHTML = `<div class="rps-banner" id="rpsban">Pick rock, paper or scissors!</div>
      <div class="rps-bar"><div class="rps-side"><b>YOU</b><div id="rpsme"></div></div>
        <div class="rps-btns">${Object.keys(HAND).map(k => `<button class="rps-btn" data-k="${k}" title="${k}">${HAND[k]}</button>`).join("")}</div>
        <div class="rps-side"><b>${opp.toUpperCase()}</b><div id="rpscpu"></div></div></div>
      <div class="rps-stage"><div class="rps-hand me" id="rpsh1">✊</div><div class="rps-hand cpu" id="rpsh2">✊</div></div>`;
    let me = 0, cpu = 0, busy = false, gone = false;
    const lights = (id, n) => { $id(id).innerHTML = [0, 1, 2].map(i => `<span class="rps-light${i < n ? " on" : ""}"></span>`).join(""); };
    lights("rpsme", 0); lights("rpscpu", 0);
    const play = (mine, theirs) => {
      const h1 = $id("rpsh1"), h2 = $id("rpsh2"); h1.textContent = h2.textContent = "✊"; h1.className = "rps-hand me shake"; h2.className = "rps-hand cpu shake";
      $id("rpsban").textContent = "Rock... paper... scissors..."; [0, 1, 2].forEach(i => tone(330 + i * 60, .07, "square", .06, i * .27));
      setTimeout(() => { if (gone) return; h1.className = "rps-hand me"; h2.className = "rps-hand cpu"; h1.textContent = HAND[mine]; h2.textContent = HAND[theirs];
        if (mine === theirs) { $id("rpsban").textContent = `Draw! Both picked ${mine}.`; tone(400, .1); }
        else if (BEATS[mine] === theirs) { me++; $id("rpsban").textContent = `You win with ${mine}!`; h1.classList.add("win"); tone(660, .1, "triangle"); tone(990, .12, "triangle", .1, .1); }
        else { cpu++; $id("rpsban").textContent = `${opp} wins with ${theirs}`; h2.classList.add("win"); tone(220, .18, "sawtooth", .08); }
        lights("rpsme", me); lights("rpscpu", cpu); busy = false;
        if (me === 3 || cpu === 3) { gone = true; setTimeout(() => finish("rps", me === 3 ? "You won the game!" : vs ? `${opp} won this time` : "The computer won this time",
          `Final score ${me} - ${cpu}.`, me === 3 ? 15 : 2), 700); } }, 850); };
    // against a player: your pick goes to the server, which shows both once you've both picked
    if (vs) netH = m => { if (m.picks && !gone) play(m.picks[vs.you], m.picks[1 - vs.you]); };
    b.querySelectorAll(".rps-btn").forEach(btn => btn.onclick = () => {
      if (busy || gone) return; busy = true; const mine = btn.dataset.k;
      if (vs) { netSend({ t: "gmove", v: mine }); $id("rpsban").textContent = `You picked ${mine}. Waiting for ${opp}...`; }
      else play(mine, Object.keys(HAND)[Math.floor(Math.random() * 3)]); });
    return () => { gone = true; };
  }

  // =====================================================================
  // CONKERS vs the computer: stop the sliding marker in the green to strike hard.
  // Take turns until one conker breaks.
  // =====================================================================
  function conkers(vs) {
    if (invCount("conker") < 1) { const b = frame("CONKERS", "mg-conkers");   // you play with your own conker
      b.innerHTML = `<div class="mgneed"><img src="assets/npc/conker_floor.png${window.BUST || ""}" alt=""><p><b>You need a conker to play Conkers!</b></p>
        <p>Pick one up off the floor at Tree Top, then come back to the Conkers stand.</p><button class="hbtn" onclick="MG.close()">OK</button></div>`; return () => {}; }
    const W = 640, H = 330, L = 135, R = 27, PIV = [[250, 58], [392, 58]], opp = vs ? vs.names[1 - vs.you] : "Computer";
    const { c, g } = canvas(frame("CONKERS", "mg-conkers"), W, H);
    let hp = [100, 100], turn = 0, phase = "aim", mark = 0, mdir = 1, mspeed = 1.25, zone = .5, swing = null, msg = "Click or press space to strike!", msgT = 0, shake = [0, 0], rating = "", ratingT = 0, ended = false, wait = 0, fall = null;
    const newZone = () => { zone = rand(.2, .8); };
    newZone();
    function angleToHit(a) { // forward swing angle where attacker touches the other conker
      const d = a === 0 ? 1 : -1, [px, py] = PIV[a], [ox, oy] = PIV[1 - a], tx = ox, ty = oy + L;
      for (let ang = 0; Math.abs(ang) < 1.6; ang += d * .01) { const x = px + L * Math.sin(ang), y = py + L * Math.cos(ang); if (Math.hypot(x - tx, y - ty) <= R * 2) return ang; }
      return d * 1.0; }
    function strike(a, power, dmg) { const back = a === 0 ? -.95 : .95; swing = { a, power, dmg, t: 0, back, hit: angleToHit(a), done: false }; phase = "swing"; }
    function act() { if (ended || phase !== "aim" || turn !== 0) return;
      const power = Math.round(clamp(100 - Math.abs(mark - zone) * 230, 5, 100)), dmg = Math.round(power * .34 + rand(0, 6));
      strike(0, power, dmg); if (vs) netSend({ t: "gmove", power, dmg }); }
    if (vs) { netH = m => { if (m.power !== undefined && !ended) strike(1, clamp(+m.power, 0, 100), clamp(+m.dmg, 0, 45)); };   // their strike
      if (vs.you === 1) { turn = 1; phase = "wait"; wait = Infinity; msg = `${opp} strikes first...`; } }
    c.addEventListener("click", act); const key = e => { if (e.code === "Space") { e.preventDefault(); act(); } }; document.addEventListener("keydown", key);
    function rate(p) { return p >= 95 ? "Perfect!" : p >= 75 ? "Great!" : p >= 45 ? "Good!" : "Poor!"; }
    function conker(x, y, i, ang) { g.save(); g.translate(x, y); g.rotate(ang);
      const dmg = 1 - hp[i] / 100, grd = g.createRadialGradient(-8, -9, 3, 0, 0, R);
      grd.addColorStop(0, "#b8682e"); grd.addColorStop(.55, "#7a3b14"); grd.addColorStop(1, "#4a220b");
      g.fillStyle = grd; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
      g.fillStyle = "#d9c08a"; g.beginPath(); g.ellipse(0, -R * .55, R * .55, R * .3, 0, 0, 7); g.fill();
      g.strokeStyle = "rgba(30,12,2,.85)"; g.lineWidth = 2;
      const cracks = [[[-4, -8], [3, 2], [-2, 10], [5, 18]], [[8, -4], [14, 4], [10, 12]], [[-12, 2], [-6, 9], [-13, 16]], [[2, 4], [12, -2], [20, 3]]];
      cracks.slice(0, Math.ceil(dmg * 4.2)).forEach(cr => { g.beginPath(); cr.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); });
      g.restore(); }
    function hand(x, y, flip) { g.save(); g.translate(x, y); g.scale(flip, 1); g.fillStyle = "#f2c49b"; g.strokeStyle = "#c48a5c"; g.lineWidth = 2;
      g.beginPath(); g.ellipse(-16, -8, 26, 15, -.2, 0, 7); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(6, -2, 9, 7, 0, 0, 7); g.fill(); g.stroke(); g.restore(); }
    function hpbar(x, i, name) { g.fillStyle = "rgba(40,24,8,.85)"; g.fillRect(x, 8, 150, 26); g.fillStyle = "#2a1a0b"; g.fillRect(x + 6, 22, 138, 8);
      g.fillStyle = hp[i] > 50 ? "#5fd35f" : hp[i] > 25 ? "#ffb020" : "#ff4b3b"; g.fillRect(x + 6, 22, 138 * Math.max(0, hp[i]) / 100, 8);
      g.fillStyle = "#ffe9a6"; g.font = "12px GardenParty, Verdana"; g.textAlign = "left"; g.fillText(name, x + 6, 19); }
    let restAng = [0, 0];
    const stop = loop((dt, now) => {
      if (phase === "aim" && turn === 0 && !ended) { mark += mdir * mspeed * dt; if (mark > 1) { mark = 1; mdir = -1; } if (mark < 0) { mark = 0; mdir = 1; } }
      if (phase === "wait" && (wait -= dt) <= 0) { strike(1, Math.round(clamp(rand(30, 96) + rand(-10, 4), 10, 100))); }
      restAng = restAng.map((a, i) => Math.sin(now * 1.7 + i * 2) * .05);
      let ang = [...restAng];
      if (swing) { const s = swing; s.t += dt; const T1 = .35, T2 = .2, T3 = .35;
        if (s.t < T1) ang[s.a] = s.back * (s.t / T1);
        else if (s.t < T1 + T2) ang[s.a] = s.back + (s.hit - s.back) * ((s.t - T1) / T2);
        else { if (!s.done) { s.done = true; const d = 1 - s.a, dmg = s.dmg ?? Math.round(s.power * .34 + rand(0, 6)); hp[d] -= dmg; shake[d] = .4;
            rating = rate(s.power) + "  " + s.power; ratingT = 1.3; tone(180 + s.power * 3, .09, "square", .12); tone(90, .15, "triangle", .14); }
          ang[s.a] = s.hit * (1 - Math.min(1, (s.t - T1 - T2) / T3));
          if (s.t > T1 + T2 + T3) { swing = null;
            if (hp[1 - s.a] <= 0) { ended = true; fall = { i: 1 - s.a, t: 0 }; const won = s.a === 0;
              msg = won ? `${vs ? opp + "'s" : "The computer's"} conker broke!` : "Your conker broke!";
              setTimeout(() => { if (won) state.conkerWins++; else { const k = state.inv.findIndex(x => x.id === "conker"); if (k >= 0) state.inv.splice(k, 1); }
                finish("conkers", won ? "You won Conkers!" : `${vs ? opp : "The computer"} won Conkers`,
                won ? `Conker games won: ${state.conkerWins}` : "Your conker broke! Pick up another one to play again.", won ? 25 : 3); }, 1300); }
            else if (s.a === 0) { turn = 1; phase = "wait"; wait = vs ? Infinity : 1.1; msg = `Waiting for ${opp}...`; }
            else { turn = 0; phase = "aim"; newZone(); mspeed = Math.min(2.4, mspeed + .08); msg = "Your turn! Click or press space"; } } } }
      shake = shake.map(v => Math.max(0, v - dt));
      g.clearRect(0, 0, W, H);
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "rgba(255,244,214,.93)"); bg.addColorStop(1, "rgba(222,190,130,.93)"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      hpbar(20, 0, "YOUR CONKER"); hpbar(W - 170, 1, opp.toUpperCase());
      PIV.forEach(([px, py], i) => { if (fall && fall.i === i) return; const a = ang[i], x = px + L * Math.sin(a) + (shake[i] ? Math.sin(now * 80) * 4 : 0), y = py + L * Math.cos(a);
        g.strokeStyle = "#f4f0e2"; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y - R); g.stroke(); conker(x, y, i, a); hand(px, py, i ? -1 : 1); });
      if (fall) { fall.t += dt; const [px, py] = PIV[fall.i], y = py + L + fall.t * fall.t * 300;
        hand(px, py, fall.i ? -1 : 1); g.save(); g.globalAlpha = Math.max(0, 1 - fall.t);
        [-1, 1].forEach(s => { g.save(); g.translate(px + s * (6 + fall.t * 60), y); g.rotate(s * fall.t * 3); g.fillStyle = "#6a3010"; g.beginPath(); g.arc(0, 0, R, s > 0 ? -1.6 : 1.6, s > 0 ? 1.6 : 4.7); g.fill(); g.restore(); }); g.restore(); }
      // power meter
      const mx = 170, my = H - 52, mw = 300, mh = 18;
      const mg = g.createLinearGradient(mx, 0, mx + mw, 0); mg.addColorStop(0, "#d83a2a"); mg.addColorStop(clamp(zone - .2, 0, 1), "#f6a21c"); mg.addColorStop(zone, "#4fd34a"); mg.addColorStop(clamp(zone + .2, 0, 1), "#f6a21c"); mg.addColorStop(1, "#d83a2a");
      g.fillStyle = "#3a220b"; g.fillRect(mx - 4, my - 4, mw + 8, mh + 8); g.fillStyle = mg; g.fillRect(mx, my, mw, mh);
      if (turn === 0 && phase === "aim") { const x = mx + mark * mw; g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x - 8, my - 12); g.lineTo(x + 8, my - 12); g.lineTo(x, my + 2); g.fill(); }
      g.font = "16px GardenParty, Verdana"; g.textAlign = "center"; g.fillStyle = "#4a2a0c"; g.fillText(msg, W / 2, H - 12);
      if (ratingT > 0) { ratingT -= dt; g.globalAlpha = Math.min(1, ratingT * 2); g.font = "bold 30px GardenParty, Verdana"; g.fillStyle = "#8a2be2"; g.fillText(rating, W / 2, 120); g.globalAlpha = 1; }
    });
    return () => { stop(); document.removeEventListener("keydown", key); };
  }

  // =====================================================================
  // DISCO DANCE: balls drop onto four coloured pads; hit the pad (D F J K, 1-4 or click) as each ball lands.
  // You pick a song on the dance floor (stand on a ring: extras.js discoPop). 4 songs, 3 levels each; a level unlocks
  // when you clear the one before it (60% of the balls hit). "Boogie" and "Marigold" are the two songs named in 2010;
  // the other two, and all the music, are made up (the real tracks are lost). Payout as in the original: score / 100 orbs.
  // =====================================================================
  const SONGS = [
    { name: "Boogie", bpm: 112, root: 110, pent: [0, 3, 5, 7, 10, 12], bass: [0, 0, 5, 7], lead: "square", swing: 0 },
    { name: "Marigold", bpm: 96, root: 131, pent: [0, 2, 4, 7, 9, 12], bass: [0, 4, 7, 4], lead: "triangle", swing: .14 },
    { name: "Bumblebee Bop", bpm: 124, root: 147, pent: [0, 2, 3, 7, 8, 12], bass: [0, 3, 0, 7], lead: "sawtooth", swing: 0 },
    { name: "Moonbase Groove", bpm: 104, root: 98, pent: [0, 3, 5, 6, 7, 10], bass: [0, 0, 10, 7], lead: "square", swing: .1 }];
  const DIFFS = [{ name: "Easy", travel: 2.0, skip: .85, dbl: 0 }, { name: "Medium", travel: 1.6, skip: .55, dbl: .18 }, { name: "Hard", travel: 1.25, skip: .2, dbl: .3 }];
  function dance(si, di) { if (si !== undefined) return danceRun(si, di);
    const b = frame("DISCO DANCE: SONG SELECT", "mg-dance"); let stopRun = null; b.innerHTML = discoGrid(); // from the Games menu
    b.onclick = e => { const t = e.target.closest("button[data-s]:not(:disabled)"); if (!t) return; b.onclick = null; stopRun = danceRun(+t.dataset.s, +t.dataset.d); };
    return () => { b.onclick = null; stopRun && stopRun(); }; }
  function danceRun(si, di) { const SONG = SONGS[si], DIFF = DIFFS[di];
    const W = 640, H = 400, PADY = 342, LANES = [170, 270, 370, 470], COL = ["#3fd23f", "#ffd21e", "#ff3b3b", "#2aa8ff"];
    const KEYS = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
    const { c, g, pos } = canvas(frame(`DISCO DANCE: ${SONG.name.toUpperCase()} (${DIFF.name.toUpperCase()})`, "mg-dance"), W, H);
    const BPM = SONG.bpm, BEAT = 60 / BPM, TRAVEL = DIFF.travel, LEN = 44, a = audio(); if (a.state === "suspended") a.resume();
    const master = a.createGain(); master.gain.value = state.sound ? .5 : 0; master.connect(a.destination);
    // game clock runs on performance.now (an audio clock can stay paused until a real click); music follows it
    const P0 = performance.now() / 1000 + 2.2, now = () => performance.now() / 1000 - P0;
    // chart: notes on beats, eighths later; lane picks avoid long repeats
    const notes = []; let lane = 0;
    for (let b = 4; b * BEAT < LEN - 2; b += .5) { const t = b * BEAT, frac = b % 1, prog = t / LEN;
      if (frac && Math.random() > prog * (1 - DIFF.skip)) continue; if (!frac && Math.random() < .12 + DIFF.skip * .2) continue;
      lane = (lane + 1 + Math.floor(Math.random() * 3)) % 4; notes.push({ t, lane, hit: false, miss: false });
      if (prog > .55 && !frac && Math.random() < DIFF.dbl) notes.push({ t, lane: (lane + 2) % 4, hit: false, miss: false }); }
    // music: synthesised kick / snare / hat / bass + pentatonic hook, scheduled ahead
    const PENT = SONG.pent, ROOT = SONG.root; let nextBeat = 0;
    function noise(t, dur, vol, hp) { const n = a.createBufferSource(), buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = buf; const f = a.createBiquadFilter(); f.type = "highpass"; f.frequency.value = hp;
      const gg = a.createGain(); gg.gain.setValueAtTime(vol, t); gg.gain.exponentialRampToValueAtTime(.001, t + dur); n.connect(f).connect(gg).connect(master); n.start(t); }
    function osc(t, f0, f1, dur, vol, type) { const o = a.createOscillator(), gg = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      gg.gain.setValueAtTime(vol, t); gg.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(gg).connect(master); o.start(t); o.stop(t + dur + .02); }
    function schedule() { if (a.state !== "running") { nextBeat = Math.max(nextBeat, Math.ceil(Math.max(0, now()) / (BEAT / 2))); return; }
      const T0 = a.currentTime - now();
      while (T0 + nextBeat * BEAT / 2 < a.currentTime + .25 && nextBeat * BEAT / 2 < LEN) { const t = T0 + nextBeat * BEAT / 2, i = nextBeat;
        if (i % 2 === 0) osc(t, 150, 45, .22, .9, "sine"); if (i % 4 === 2) noise(t, .16, .35, 1200); noise(t, .04, .12, 7000);
        const bf = ROOT * Math.pow(2, SONG.bass[(i >> 2) % SONG.bass.length] / 12), sw = i % 2 ? SONG.swing * BEAT : 0;
        if (i % 2 === 0) osc(t, bf, bf, BEAT * .9, .18, "triangle");
        if (i % 3 !== 1) { const st = PENT[(i * 7 + (i >> 3) + si) % PENT.length]; osc(t + sw, ROOT * 4 * Math.pow(2, st / 12), ROOT * 4 * Math.pow(2, st / 12), .14, .07, SONG.lead); }
        nextBeat++; } }
    let score = 0, combo = 0, best = 0, hits = 0, judge = "", judgeT = 0, padFlash = [0, 0, 0, 0], ended = false, sparks = [];
    function press(l) { padFlash[l] = .18; const t = now(); let n = null, bestd = 9;
      for (const x of notes) if (x.lane === l && !x.hit && !x.miss) { const d = Math.abs(x.t - t); if (d < bestd) { bestd = d; n = x; } }
      if (!n || bestd > .16) { if (combo) { combo = 0; judge = "Oops"; judgeT = .4; } return; } // stray press breaks the combo
      n.hit = true; hits++; combo++; best = Math.max(best, combo); const base = bestd < .06 ? 100 : bestd < .11 ? 60 : 30;
      if (bestd < .06) stat("perfect");
      judge = bestd < .06 ? "Perfect!" : bestd < .11 ? "Great!" : "Good"; judgeT = .6; score += Math.round(base * (1 + Math.min(2, Math.floor(combo / 10) * .5)));
      for (let i = 0; i < 10; i++) sparks.push({ x: LANES[l], y: PADY, vx: rand(-120, 120), vy: rand(-220, -60), life: .7, col: COL[l] }); }
    const key = e => { if (KEYS[e.code] !== undefined && !e.repeat) { e.preventDefault(); press(KEYS[e.code]); } };
    document.addEventListener("keydown", key);
    c.addEventListener("mousedown", e => { const p = pos(e); LANES.forEach((x, i) => { if (Math.hypot(p.x - x, p.y - PADY) < 44) press(i); }); });
    const stop = loop(dt => { schedule(); const t = now(), spd = (PADY + 30) / TRAVEL;
      if (!ended) timer(clamp(LEN - Math.max(0, t), 0, LEN));
      for (const n of notes) if (!n.hit && !n.miss && t - n.t > .16) { n.miss = true; combo = 0; judge = "Miss"; judgeT = .5; }
      if (t > LEN && !ended) { ended = true; master.gain.setTargetAtTime(0, a.currentTime, .3);
        const acc = Math.round(hits / notes.length * 100); const un = discoResult(si, di, acc, score);
        finish("dance", "Dance over!", `${SONG.name} (${DIFF.name}): Score ${score} · Max Combo ${best} · ${acc}% hit${un ? `<br><b>Unlocked: ${un}!</b>` : acc < 60 ? "<br>Hit 60% to unlock the next level." : ""}`, Math.floor(score / 100), score); }
      g.clearRect(0, 0, W, H);
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "rgba(20,8,30,.86)"); bg.addColorStop(1, "rgba(50,20,10,.9)"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      const beatPulse = t > 0 ? 1 - ((t / BEAT) % 1) : 0;
      LANES.forEach((x, i) => { const lg = g.createLinearGradient(0, 0, 0, PADY); lg.addColorStop(0, "rgba(255,255,255,0)"); lg.addColorStop(1, COL[i] + "33"); g.fillStyle = lg; g.fillRect(x - 34, 0, 68, PADY); });
      LANES.forEach((x, i) => { g.fillStyle = "#1b120a"; g.beginPath(); g.ellipse(x, PADY, 40, 22, 0, 0, 7); g.fill();
        g.lineWidth = 5 + beatPulse * 2; g.strokeStyle = COL[i]; g.globalAlpha = .55 + padFlash[i] * 2.5; g.beginPath(); g.ellipse(x, PADY, 36, 19, 0, 0, 7); g.stroke(); g.globalAlpha = 1;
        if (padFlash[i] > 0) { g.fillStyle = COL[i]; g.globalAlpha = padFlash[i] * 3; g.beginPath(); g.ellipse(x, PADY, 32, 16, 0, 0, 7); g.fill(); g.globalAlpha = 1; padFlash[i] -= dt; }
        g.fillStyle = "#ffe9a6"; g.font = "13px GardenParty, Verdana"; g.textAlign = "center"; g.fillText("DFJK"[i], x, PADY + 40); });
      for (const n of notes) { if (n.hit) continue; const y = PADY - (n.t - t) * spd; if (y < -30 || y > H + 30) continue;
        const x = LANES[n.lane], rg = g.createRadialGradient(x - 6, y - 7, 2, x, y, 20); rg.addColorStop(0, "#fff"); rg.addColorStop(.35, COL[n.lane]); rg.addColorStop(1, "rgba(0,0,0,.6)");
        g.globalAlpha = n.miss ? .3 : 1; g.fillStyle = rg; g.beginPath(); g.arc(x, y, 19, 0, 7); g.fill(); g.globalAlpha = 1; }
      for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 400 * dt; s.life -= dt; g.globalAlpha = Math.max(0, s.life / .7); g.fillStyle = s.col; g.fillRect(s.x, s.y, 4, 4); } g.globalAlpha = 1;
      sparks = sparks.filter(s => s.life > 0);
      g.textAlign = "center"; if (t < 0) { g.font = "bold 40px GardenParty, Verdana"; g.fillStyle = "#fff"; g.fillText(Math.ceil(-t), W / 2, 170);
        g.font = "15px GardenParty, Verdana"; g.fillStyle = "#ffe9a6"; g.fillText("Hit D F J K (or 1-4, or click a pad) as each ball lands", W / 2, 210); }
      if (judgeT > 0) { judgeT -= dt; g.globalAlpha = Math.min(1, judgeT * 3); g.font = "bold 28px GardenParty, Verdana"; g.fillStyle = judge === "Miss" || judge === "Oops" ? "#ff7070" : "#fff59a"; g.fillText(judge, W / 2, 140); g.globalAlpha = 1; }
      g.textAlign = "left"; g.font = "18px GardenParty, Verdana"; g.fillStyle = "#fff"; g.fillText("Score " + score, 14, 26); if (combo > 4) g.fillText("Combo x" + combo, 14, 50);
    });
    return () => { stop(); document.removeEventListener("keydown", key); master.gain.setTargetAtTime(0, a.currentTime, .05); setTimeout(() => master.disconnect(), 400); };
  }


  // =====================================================================
  // HOT TOMATO (Lazy Lagoon): the tomato goes round the circle; when it's yours, click someone to throw it on, fast!
  // It pops after a secret time, and whoever has it then is out. Last one in wins. (Its real rules weren't recorded.)
  // =====================================================================
  function hottomato() {
    const W = 640, H = 400, { c, g, pos } = canvas(frame("HOT TOMATO", "mg-dance"), W, H);
    const P = [{ n: "You", x: 320, y: 330, col: "#ffd21e" }, { n: "SEAFIRE", x: 130, y: 200, col: "#7ad0ff" }, { n: "APPLEBRICE", x: 320, y: 80, col: "#ff9be0" }, { n: "SWANVINE", x: 510, y: 200, col: "#9be07a" }];
    P.forEach(p => p.out = false);
    let hold = 1 + Math.floor(Math.random() * 3), fly = null, pop = 0, botAt = 0, round = 1, ended = false, boom = null, t0 = performance.now() / 1000;
    const alive = () => P.filter(p => !p.out), now = () => performance.now() / 1000 - t0;
    const newFuse = () => { pop = now() + rand(6, 14); botAt = now() + rand(.6, 1.5); }; newFuse();
    function throwTo(i) { if (fly || ended) return; fly = { from: hold, to: i, t: now() }; hold = -1; tone(500, .06, "triangle"); }
    c.addEventListener("mousedown", e => { if (hold !== 0 || ended) return; const p = pos(e);
      P.forEach((q, i) => { if (i && !q.out && Math.hypot(p.x - q.x, p.y - q.y) < 46) throwTo(i); }); });
    function tomato(x, y, r, wob) { g.save(); g.translate(x, y); g.scale(1 + wob, 1 - wob);
      const rg = g.createRadialGradient(-r * .35, -r * .35, 2, 0, 0, r); rg.addColorStop(0, "#ff9a7a"); rg.addColorStop(.5, "#e2261a"); rg.addColorStop(1, "#8c0e06");
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.fillStyle = "#3c8a24";
      for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(Math.cos(k * 1.26) * r * .3, -r * .85 + Math.sin(k * 1.26) * r * .15, r * .32, r * .1, k * 1.26, 0, 7); g.fill(); } g.restore(); }
    const stop = loop(dt => { const t = now();
      if (!ended) {
        if (fly && t - fly.t > .38) { hold = fly.to; fly = null; botAt = t + rand(.5, 1.4); }
        if (hold > 0 && t > botAt) { const others = alive().map(p => P.indexOf(p)).filter(i => i !== hold); throwTo(others[Math.floor(Math.random() * others.length)]); }
        if (t > pop) { const who = fly ? fly.to : hold; fly = null; P[who].out = true; boom = { x: P[who].x, y: P[who].y, t };
          tone(120, .4, "sawtooth", .2); tone(80, .5, "square", .12);
          if (who === 0 || alive().length === 1) { ended = true; const won = !P[0].out, o = won ? 40 : 5 * round;
            setTimeout(() => finish("hottomato", won ? "You're the last one in!" : "SPLAT! The tomato popped on you!", won ? "Nobody could out-throw you." : `You lasted ${round} round${round > 1 ? "s" : ""}.`, o), 900); }
          else { round++; hold = alive().map(p => P.indexOf(p)).filter(i => i)[0]; newFuse(); } } }
      g.clearRect(0, 0, W, H); const bg = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 380); bg.addColorStop(0, "#c7e8a0"); bg.addColorStop(1, "#5c8c3a"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      P.forEach((p, i) => { g.globalAlpha = p.out ? .3 : 1; g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, 34, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = "#4a2a0c"; g.stroke();
        g.fillStyle = "#222"; g.beginPath(); g.arc(p.x - 11, p.y - 6, 4, 0, 7); g.arc(p.x + 11, p.y - 6, 4, 0, 7); g.fill();
        g.beginPath(); g.arc(p.x, p.y + 6, 10, .2, Math.PI - .2); g.stroke();
        g.font = "15px GardenParty, Verdana"; g.textAlign = "center"; g.fillStyle = "#fff"; g.strokeStyle = "#3a2008"; g.lineWidth = 3; g.strokeText(p.n, p.x, p.y + 54); g.fillText(p.n, p.x, p.y + 54);
        if (!p.out && hold === 0 && i) { g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 3; g.setLineDash([6, 6]); g.beginPath(); g.arc(p.x, p.y, 42, 0, 7); g.stroke(); g.setLineDash([]); } g.globalAlpha = 1; });
      const hot = Math.max(0, 1 - (pop - t) / 14), wob = Math.sin(t * (10 + hot * 30)) * .06 * (.4 + hot);
      if (fly) { const u = (t - fly.t) / .38, a = P[fly.from], b = P[fly.to]; tomato(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * 60, 16, wob); }
      else if (hold >= 0 && !ended) tomato(P[hold].x, P[hold].y - 44, 16, wob);
      if (boom && t - boom.t < .8) { const k = (t - boom.t) / .8; g.globalAlpha = 1 - k; g.fillStyle = "#e2261a";
        for (let j = 0; j < 14; j++) { const an = j / 14 * 6.28; g.beginPath(); g.arc(boom.x + Math.cos(an) * k * 70, boom.y - 40 + Math.sin(an) * k * 70, 7 * (1 - k) + 2, 0, 7); g.fill(); } g.globalAlpha = 1; }
      g.font = "18px GardenParty, Verdana"; g.textAlign = "left"; g.fillStyle = "#fff"; g.fillText("Round " + round, 14, 26);
      if (hold === 0 && !ended) { g.textAlign = "center"; g.font = "bold 22px GardenParty, Verdana"; g.fillStyle = "#fff59a"; g.fillText("It's yours! Click someone to throw it!", W / 2, 165); } });
    return stop; }

  // =====================================================================
  // TOMATO CATCH (Tomato Cave lever): ripe tomatoes fall from the vines; catch them in the basket (mouse or arrow keys).
  // Golden ones are worth 5, and a tomato monster that lands in the basket costs a life. 3 lives.
  // =====================================================================
  function tomatocatch() {
    const W = 640, H = 400, { c, g, pos } = canvas(frame("TOMATO CATCH", "mg-dance"), W, H);
    let bx = W / 2, score = 0, lives = 3, drops = [], spawn = 0, t = 0, ended = false, left = 0, right = 0, pops = [];
    c.addEventListener("mousemove", e => { bx = clamp(pos(e).x, 50, W - 50); });
    const key = (e, v) => { if (e.code === "ArrowLeft") left = v; if (e.code === "ArrowRight") right = v; };
    const kd = e => key(e, 1), ku = e => key(e, 0); document.addEventListener("keydown", kd); document.addEventListener("keyup", ku);
    function tom(x, y, r, kind) { const rg = g.createRadialGradient(x - r * .35, y - r * .35, 2, x, y, r);
      if (kind === "gold") { rg.addColorStop(0, "#fff7b0"); rg.addColorStop(.5, "#f0b400"); rg.addColorStop(1, "#8a5a00"); }
      else if (kind === "mon") { rg.addColorStop(0, "#d78aff"); rg.addColorStop(.5, "#8a2bb0"); rg.addColorStop(1, "#3a0a50"); }
      else { rg.addColorStop(0, "#ff9a7a"); rg.addColorStop(.5, "#e2261a"); rg.addColorStop(1, "#8c0e06"); }
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = "#3c8a24"; g.fillRect(x - r * .5, y - r - 2, r, 4);
      if (kind === "mon") { g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 5, y - 2, 4, 0, 7); g.arc(x + 5, y - 2, 4, 0, 7); g.fill(); g.fillStyle = "#000"; g.beginPath(); g.arc(x - 5, y - 1, 2, 0, 7); g.arc(x + 5, y - 1, 2, 0, 7); g.fill(); } }
    const stop = loop(dt => { t += dt;
      if (!ended) { bx = clamp(bx + (right - left) * 420 * dt, 50, W - 50); spawn -= dt;
        if (spawn <= 0) { const r = Math.random(); drops.push({ x: rand(40, W - 40), y: -20, v: 110 + t * 3 + rand(0, 60), k: r < .08 ? "gold" : r < .08 + Math.min(.3, .1 + t / 200) ? "mon" : "red" }); spawn = Math.max(.35, 1.1 - t / 60); }
        for (const d of drops) { d.y += d.v * dt;
          if (!d.done && d.y > 330 && d.y < 360 && Math.abs(d.x - bx) < 52) { d.done = true;
            if (d.k === "mon") { lives--; tone(140, .3, "sawtooth"); pops.push({ x: d.x, y: 340, txt: "OUCH!", col: "#c050ff", life: 1 }); }
            else { const v = d.k === "gold" ? 5 : 1; score += v; tone(d.k === "gold" ? 1200 : 700, .08, "triangle"); pops.push({ x: d.x, y: 330, txt: "+" + v, col: "#fff59a", life: 1 }); } } }
        drops = drops.filter(d => !d.done && d.y < H + 30);
        if (lives <= 0) { ended = true; finish("tomatocatch", "Game over!", `You caught ${score} tomatoes' worth.`, Math.floor(score / 2), score); } }
      g.clearRect(0, 0, W, H); const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#2f4a1c"); bg.addColorStop(1, "#7a8a3a"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.strokeStyle = "#3c8a24"; g.lineWidth = 6; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * 90 + 20, 0); g.quadraticCurveTo(i * 90 + 50, 20, i * 90 + 30, 34); g.stroke(); }
      for (const d of drops) tom(d.x, d.y, 15, d.k);
      g.fillStyle = "#8a5a2b"; g.beginPath(); g.moveTo(bx - 55, 335); g.lineTo(bx + 55, 335); g.lineTo(bx + 42, 380); g.lineTo(bx - 42, 380); g.closePath(); g.fill();
      g.strokeStyle = "#5e3a17"; g.lineWidth = 3; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(bx - 52 + k * 3, 345 + k * 10); g.lineTo(bx + 52 - k * 3, 345 + k * 10); g.stroke(); }
      for (const p of pops) { p.y -= 40 * dt; p.life -= dt; g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.col; g.font = "bold 20px GardenParty, Verdana"; g.textAlign = "center"; g.fillText(p.txt, p.x, p.y); } g.globalAlpha = 1;
      pops = pops.filter(p => p.life > 0);
      g.textAlign = "left"; g.font = "18px GardenParty, Verdana"; g.fillStyle = "#fff"; g.fillText("Tomatoes " + score, 14, 60); g.fillText("Lives " + "❤".repeat(Math.max(0, lives)), 14, 84);
      if (t < 3) { g.textAlign = "center"; g.fillStyle = "#fff59a"; g.fillText("Move the basket (mouse or ← →). Catch red and gold, dodge the purple monsters!", W / 2, 200); } });
    return () => { stop(); document.removeEventListener("keydown", kd); document.removeEventListener("keyup", ku); }; }

  // =====================================================================
  // JIGSAW pictures for the Jigsaw Cavern wall (played in the world: npcs.js placeJigPiece / jigWall).
  // Each finished picture brings a new, harder one: 3x3, then 4x4, then 5x5.
  // =====================================================================
  const JIG_PICS = [{ f: "plant", n: 3 }, { f: "animals", n: 3 }, { f: "flowers", n: 4 }, { f: "treehouse", n: 4 }, { f: "market", n: 5 }, { f: "lagoon", n: 5 }];
  const jigState = () => Object.assign({ i: 0, placed: [], found: [], out: [], carry: null }, JSON.parse(localStorage.getItem("gpw_jig") || "{}"));

  const GAMES = { fishing, rps, conkers, dance, hottomato, tomatocatch };
  function open(id, ...a) { close(); closePanels(); const vs = a[0] && a[0].names ? a[0] : null; cur = { id, vs, stop: null }; cur.stop = GAMES[id](...a); }
  function close() { if (cur) { if (cur.vs && !cur.over) netSend({ t: "gquit" }); netH = null; cur.stop && cur.stop(); cur = null; } $id("mg").classList.add("hidden"); $id("mgbody").innerHTML = ""; }
  // the other player's moves, and the game ending early (they closed it or left the room)
  const netMove = m => netH && netH(m);
  function netEnd(m) { if (!cur || !cur.vs || cur.over) return; finish(cur.id, `${m.by || "The other player"} left the game`, "No winner this time.", 0); }
  return { open, close, has: id => id in GAMES, running: () => !!cur, jigState, JIG_PICS, SONGS, DIFFS, netMove, netEnd };
})();
