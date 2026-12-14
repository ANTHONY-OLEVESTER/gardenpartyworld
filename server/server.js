// Garden Party World recreation: the game server.
// - Serves the site and the game (the same files the Python dev server serves), with no caching.
// - Accounts: a name, an email and a password (scrypt-hashed). Sign in with the name or the email; a forgotten
//   password is reset with a 6-digit code sent to the email (mail settings: data/mail.json, see sendMail).
//   Each account's game save lives on the server, so you can play
//   from any browser, and your house and garden are yours: other players can visit them (unless you lock them).
// - The world is one shared open world: everyone online is in the same rooms, sees each other walk, chat and dress up.
//   Houses and gardens are per player: "garden:SUNNYFOX" is SUNNYFOX's garden.
// - Feedback: the site's Contact page posts to /feedback, which emails feedback@gardenpartyworld.in.
// Run: node server.js [port]   (default 8123)   Data: server/data/ (accounts.json, saves/<NAME>.json)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import tls from "node:tls";
import { WebSocketServer } from "ws";

const HERE = import.meta.dirname, ROOT = path.resolve(HERE, ".."), DATA = path.join(HERE, "data");
const PORT = +process.argv[2] || +process.env.PORT || 8123;   // 8123: the same address as before, so saves in this browser carry over
fs.mkdirSync(path.join(DATA, "saves"), { recursive: true });

// ---- static files ----
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".swf": "application/x-shockwave-flash", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".wasm": "application/wasm",
  ".ttf": "font/ttf", ".otf": "font/otf", ".woff": "font/woff", ".woff2": "font/woff2", ".xml": "text/xml", ".txt": "text/plain; charset=utf-8" };
// Windows ignores case, trailing dots and short names, so a path is checked as the real file it opens, never as typed
const REAL_ROOT = fs.realpathSync.native(ROOT), REAL_HERE = fs.realpathSync.native(HERE);
const under = (f, dir) => (f + path.sep).toLowerCase().startsWith((dir + path.sep).toLowerCase());
const server = http.createServer((req, res) => {
  const no = (code, text = "") => { res.writeHead(code); res.end(text); };
  let p; try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { return no(400); }
  if (p.includes("\0")) return no(400);
  if (p === "/feedback") return feedback(req, res);
  fs.realpath.native(path.join(ROOT, p), (err, f) => {
    if (err) return no(404, "Not found");
    if (!under(f, REAL_ROOT) || under(f, REAL_HERE) || /(^|[\\/])\./.test(path.relative(REAL_ROOT, f))) return no(403, "Forbidden");   // never the server's own files, nor hidden ones (.git)
    fs.stat(f, (err, st) => {
      if (!err && st.isDirectory()) { if (!p.endsWith("/")) { res.writeHead(301, { Location: p + "/" }); return res.end(); } f = path.join(f, "index.html"); }
      fs.stat(f, (err2, st2) => {
        if (err2 || !st2.isFile()) return no(404, "Not found");
        res.writeHead(200, { "Content-Type": TYPES[path.extname(f).toLowerCase()] || "application/octet-stream", "Content-Length": st2.size, "Cache-Control": "no-store" });
        fs.createReadStream(f).pipe(res); }); }); }); });

// ---- accounts and saves ----
const ACC_FILE = path.join(DATA, "accounts.json");
const accounts = fs.existsSync(ACC_FILE) ? JSON.parse(fs.readFileSync(ACC_FILE, "utf8")) : {};
const writeAccounts = () => fs.writeFileSync(ACC_FILE, JSON.stringify(accounts, null, 1));
const hash = (pass, salt) => crypto.scryptSync(pass, salt, 32).toString("hex");
const saveFile = name => path.join(DATA, "saves", name + ".json");
const readSave = name => { try { return JSON.parse(fs.readFileSync(saveFile(name), "utf8")); } catch { return null; } };
function newToken(name){ const t = crypto.randomBytes(24).toString("hex"); const a = accounts[name]; a.tokens = [t, ...(a.tokens || [])].slice(0, 5); writeAccounts(); return t; }
const nameOfToken = t => Object.keys(accounts).find(n => (accounts[n].tokens || []).includes(t));
const EMAIL = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;   // strict on purpose: it also goes into mail headers
const nameOf = who => { who = String(who || "").trim(); return who.includes("@") ? Object.keys(accounts).find(n => accounts[n].email === who.toLowerCase()) : who.toUpperCase(); };
const setPass = (a, pass) => { a.salt = crypto.randomBytes(16).toString("hex"); a.hash = hash(pass, a.salt); };

// ---- email (password reset codes) ----
// data/mail.json: {"host":"smtp.hostinger.com","port":465,"user":"noreply@gardenpartyworld.in","pass":"...","from":"noreply@gardenpartyworld.in"}
// (any mailbox with SMTP over SSL, e.g. a Gmail app password on smtp.gmail.com). Without it, codes are only written to the log: fine for testing.
function sendMail(to, subject, text, headers = {}){
  let cfg; try { cfg = JSON.parse(fs.readFileSync(path.join(DATA, "mail.json"), "utf8")); } catch { console.log(`[mail] no data/mail.json, not sent. To ${to}: ${text}`); return Promise.resolve(); }
  // mail servers want CRLF line ends and lines under 998 bytes: wrap at spaces near 200 letters, cut what's still too long
  const body = text.replace(/\r\n?/g, "\n").replace(/(?![^\n]{1,200}$)([^\n]{1,200})[ \t]/gm, "$1\n").replace(/[^\n]{240}/g, "$&\n").replace(/^\./gm, "..").split("\n");
  const msg = [`From: "Garden Party World" <${cfg.from}>`, `To: <${to}>`, ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`), `Subject: ${subject}`, `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${cfg.from.split("@")[1]}>`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=utf-8", "", ...body, "."].join("\r\n");
  const steps = [`EHLO ${cfg.from.split("@")[1]}`, `AUTH PLAIN ${Buffer.from(`\0${cfg.user}\0${cfg.pass}`).toString("base64")}`, `MAIL FROM:<${cfg.from}>`, `RCPT TO:<${to}>`, "DATA", msg, "QUIT"];
  return new Promise((ok, fail) => {
    const s = tls.connect(cfg.port || 465, cfg.host, { servername: cfg.host }); let buf = "";
    s.setTimeout(20000, () => s.destroy(new Error("mail server timed out")));
    s.on("error", fail);
    s.on("data", d => { buf += d; const m = buf.match(/(?:^|\r\n)(\d{3}) [^\r\n]*\r\n$/); if (!m) return;   // a whole reply (multi-line ones end in "250 ...")
      const reply = buf.trim(); buf = "";
      if (+m[1] >= 400) { s.destroy(); return fail(new Error(reply)); }
      if (!steps.length) { s.end(); return ok(); }
      s.write(steps.shift() + "\r\n"); }); }); }
const resets = new Map();   // name -> {code, exp, tries, sent}

// the same chat rules as the client (extras.js): kind words only, and no personal details
const CHAT_BAD = /\b(stupid|idiot|dumb|loser|shut ?up|hate you|ugly|fu+ck\w*|sh[i1]t\w*|damn|crap|bitch\w*|bastard|arse|asshole|piss\w*|wtf|stfu)\b/i;
const CHAT_PRIVATE = /@|\b\d[\d\s-]{6,}\d\b|www\.|https?:|\.com\b|password|passw/i;

// ---- the shared world ----
const players = new Map();   // name -> {ws, name, room, x, y, tx, ty, look, safe}
const PRIVATE = new Set(["house", "garden"]);
const pub = p => ({ id: p.name, name: p.name, x: p.x, y: p.y, tx: p.tx, ty: p.ty, look: p.look, invite: inviteOf(p) });
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const inRoom = (room, but) => [...players.values()].filter(p => p.room === room && p.name !== but);
const toRoom = (room, m, but) => { const s = JSON.stringify(m);   // turned into text once, not once per player: a busy room has 100+
  for (const p of players.values()) if (p.room === room && p.name !== but && p.ws.readyState === 1) p.ws.send(s); };
// steps go out in bundles: every 100 ms, one message per room with each walker's latest step (not every step to every
// player: in a room of 200 that's 40,000 messages a second). Your own step comes back too; the game ignores it.
const pendingMoves = new Map();   // room -> Map(name -> [tx, ty])
setInterval(() => { for (const [room, ms] of pendingMoves) toRoom(room, { t: "moves", l: [...ms].map(([id, [tx, ty]]) => ({ id, tx, ty })) }); pendingMoves.clear(); }, 100);
// the Tomato Cave meter: every tomato anyone steals there fills it; when it's full the dungeon lets the tomato monsters
// out and whoever stole the last one turns into a giant tomato (the clients draw that), then it starts again
const METER_MAX = 12; let tomatoMeter = 0;
function meterAdd(me){ if (++tomatoMeter < METER_MAX) return toRoom("tomatocave", { t: "meter", n: tomatoMeter, max: METER_MAX });
  tomatoMeter = 0; toRoom("tomatocave", { t: "meter", n: METER_MAX, max: METER_MAX, burst: me.name }); }
// Rock Heights mural, the same for everyone: which parts are painted (and in what colour), who painted how many, and the
// two helper painters (they run here so every player sees them paint the same parts). Finished: 15 s with the door open,
// then the next mural. Region lists come from the game's own files (tools/make_mural.py).
const MURALS = ["flowers", "animals"], MURAL_OPEN = 15000, MURAL_BOTS = ["SUNNYPIP", "BRAMBLEBEAR"];
const MURAL_META = MURALS.map(n => JSON.parse(fs.readFileSync(path.join(ROOT, "play", "assets", "mural", n + ".json"), "utf8")));
const POT_RGB = { red: [220, 40, 40], orange: [245, 140, 30], yellow: [250, 215, 40], green: [80, 190, 50], blue: [40, 90, 230], purple: [150, 60, 200], pink: [245, 120, 180], brown: [140, 85, 40] };
let mural = { m: 0, painted: {}, n: {}, doneAt: 0 };
const muralBots = MURAL_BOTS.map((name, i) => ({ name, next: Date.now() + 1500 + i * 1700, goal: 0, x: i ? 80 : 18, y: i ? 74 : 84 }));
const muralMeta = () => MURAL_META[mural.m % MURALS.length];
const muralView = () => ({ t: "mural", m: mural.m, painted: mural.painted, n: mural.n, doneIn: mural.doneAt ? Math.max(0, mural.doneAt + MURAL_OPEN - Date.now()) : 0, bots: muralBots.map(b => ({ name: b.name, x: b.x, y: b.y })) });
function muralPaint(who, l, rgb, x, y){ if (mural.doneAt) return;
  const first = !mural.painted[l]; mural.painted[l] = rgb; if (first) mural.n[who] = (mural.n[who] || 0) + 1;
  toRoom("paint", { t: "paint", l, rgb, x, y, who, first });
  if (Object.keys(mural.painted).length < muralMeta().length) return;
  mural.doneAt = Date.now(); muralBots.forEach(b => b.goal = 0); toRoom("paint", muralView());
  setTimeout(() => { mural = { m: mural.m + 1, painted: {}, n: {}, doneAt: 0 }; toRoom("paint", muralView()); }, MURAL_OPEN); }
setInterval(() => { const now = Date.now(); if (mural.doneAt || !inRoom("paint").length) return;
  for (const b of muralBots) { if (b.goal || now < b.next) continue;
    const meta = muralMeta(), left = meta.map((r, i) => i + 1).filter(l => !mural.painted[l] && meta[l - 1].a > 0); if (!left.length) continue;
    const l = left[Math.floor(Math.random() * left.length)], r = meta[l - 1]; b.goal = l;
    b.x = Math.min(86, Math.max(14, r.x + (Math.random() * 4 - 2))); b.y = 60 + Math.random() * 6;
    for (const o of muralBots) if (o !== b && Math.abs(o.x - b.x) < 6) b.x += b.x < 50 ? 7 : -7;   // don't stand on each other
    toRoom("paint", { t: "botgo", who: b.name, l, x: b.x, y: b.y });                    // it walks over first (the game shows that), then paints
    setTimeout(() => { if (b.goal !== l) return; b.goal = 0; b.next = Date.now() + 2200 + Math.random() * 3000;
      if (!mural.painted[l]) muralPaint(b.name, l, r.c, r.x, r.y); }, 3200); } }, 500);
// Launch Pad fuel, the same for everyone: the fuel plants on the grass, the three tanks, who threw how many in, the two
// helper throwers, and the rocket's ready time. Players pick and throw in their own game (the timing is theirs) and tell
// us; we keep the score, fill the tanks when a ball gets down the pipes, and say when the rocket is ready and when it goes.
const LP_FLOOR = [[170,305],[420,300],[560,282],[760,292],[820,340],[900,350],[960,400],[950,550],[60,550],[170,420]].map(([x, y]) => [x / 10, y / 5.625]);
const inPolyS = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j];
  if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const lpSpot = (y0 = 68, h = 24) => { for (let i = 0; i < 200; i++) { const x = 8 + Math.random() * 84, y = y0 + Math.random() * h; if (inPolyS(x, y, LP_FLOOR)) return [x, y]; } return [50, 85]; };
const FUEL_C = ["orange", "purple", "green"], LP_READY = 30000, LP_PIPE_MS = 2100;
const lp = { fuel: { orange: 0, purple: 0, green: 0 }, plants: new Map(), score: {}, readyUntil: 0, nextId: 1,
  bots: ["LILACBONDI", "FAIRWOOD"].map((name, i) => ({ name, x: i ? 72 : 24, y: i ? 70 : 80, held: null, busy: 0, next: Date.now() + 2500 + i * 2000 })) };
function lpGrow(delay){ setTimeout(() => { const [x, y] = lpSpot(), p = { id: lp.nextId++, x, y, c: FUEL_C[Math.floor(Math.random() * 3)] };
  lp.plants.set(p.id, p); toRoom("launchpad", { t: "fplant", p }); }, delay); }
for (let i = 0; i < 4; i++) lpGrow(i * 400);
const lpView = () => ({ t: "lp", fuel: lp.fuel, plants: [...lp.plants.values()], readyIn: Math.max(0, lp.readyUntil - Date.now()),
  bots: lp.bots.map(b => ({ name: b.name, x: b.x, y: b.y, held: b.held })) });
function lpPick(who, id){ const p = lp.plants.get(id); if (!p) return null; lp.plants.delete(id);
  toRoom("launchpad", { t: "fpicked", id, who, c: p.c }); lpGrow(5000 + Math.random() * 4000); return p; }
function lpThrow(who, c, ok, off, p, x, y, but){ toRoom("launchpad", { t: "fthrow", who, c, ok, off, p, x, y }, but);
  if (!ok || Date.now() < lp.readyUntil) return; lp.score[who] = (lp.score[who] || 0) + 1;
  setTimeout(() => { if (Date.now() < lp.readyUntil) return; lp.fuel[c] = Math.min(3, lp.fuel[c] + 1);
    if (!FUEL_C.every(k => lp.fuel[k] >= 3)) return toRoom("launchpad", { t: "fuel", fuel: lp.fuel });
    const order = Object.entries(lp.score).sort((a, b) => b[1] - a[1]), ranks = {}; order.slice(0, 3).forEach(([w], i) => ranks[w] = i + 1);
    lp.score = {}; lp.readyUntil = Date.now() + LP_READY; toRoom("launchpad", { t: "lpready", fuel: lp.fuel, ranks, readyIn: LP_READY });
    setTimeout(() => { lp.readyUntil = 0; for (const k of FUEL_C) lp.fuel[k] = 0; toRoom("launchpad", { t: "fuel", fuel: lp.fuel }); }, LP_READY + 3000); }, LP_PIPE_MS); }
// the helpers: walk to a plant, pick it, walk to a throwing spot, throw (7 in 10 go in). They walk at the game's pace.
const LP_BOT_SPEED = 11.6;   // % a second
setInterval(() => { const now = Date.now(); if (!inRoom("launchpad").length) return;
  for (const b of lp.bots) { if (b.busy || now < b.next) continue;
    if (now < lp.readyUntil) { b.next = now + 3000; continue; }
    if (!b.held) { const ps = [...lp.plants.values()].filter(p => !p.claimed); if (!ps.length) { b.next = now + 1500; continue; }
      const p = ps[Math.floor(Math.random() * ps.length)]; p.claimed = b.name; b.busy = 1;
      const ms = Math.hypot(p.x - b.x, p.y - b.y) / LP_BOT_SPEED * 1000; toRoom("launchpad", { t: "fbot", who: b.name, x: p.x, y: p.y });
      setTimeout(() => { b.x = p.x; b.y = p.y; b.busy = 0; b.next = Date.now() + 500; if (lp.plants.get(p.id) === p) { b.held = p.c; lpPick(b.name, p.id); } else p.claimed = null; }, ms + 200); }
    else { const [x, y] = lpSpot(60, 24), ms = Math.hypot(x - b.x, y - b.y) / LP_BOT_SPEED * 1000; b.busy = 1;
      toRoom("launchpad", { t: "fbot", who: b.name, x, y });
      setTimeout(() => { b.x = x; b.y = y; setTimeout(() => { const ok = Math.random() < .7, off = ok ? (Math.random() - .5) * .12 : (Math.random() < .5 ? -.3 : .3);
        lpThrow(b.name, b.held, ok, off, .55, b.x, b.y); b.held = null; b.busy = 0; b.next = Date.now() + 4000 + Math.random() * 4000; }, 800); }, ms + 200); } } }, 300);
// tomatoes, the same for everyone in a room: the picked ones and when each grows back (and whether it comes back golden).
// A tomato not listed is ripe and plain. Times go out as "in so many ms", so clocks that differ don't matter.
const toms = new Map();   // room -> Map(i -> {at, gold})
function tomsOf(room){ let r = toms.get(room); if (!r) toms.set(room, r = new Map()); return r; }
function tomsView(room){ const now = Date.now(), r = tomsOf(room), s = {};
  for (const [i, v] of r) s[i] = { in: Math.max(0, v.at - now), gold: v.gold }; return s; }
function leaveRoom(p){ stallLeave(p); p.held = null; if (p.match) endMatch(p.match, "left", p); p.invite = null; if (p.room) toRoom(p.room, { t: "leave", id: p.name }, p.name); p.room = null; }
// playing together: a player emotes a game (rps or conkers) and a badge shows by them for a minute; someone in the same room
// clicks it and the two play. Rock Paper Scissors picks are held here until both are in; Conkers strikes take turns.
const PGAMES = new Set(["rps", "conkers"]), INVITE_MS = 60000, RPS = new Set(["rock", "paper", "scissors"]);
// Buzz Market stalls (the four stump tops): whoever goes in the doorway under them gets a free one, can put one thing from
// their bag on its board with a price, and anyone in the market can buy it; the orbs go to the seller. The seller's game
// holds the item until it sells, or gives it back when they leave the stall.
const STALL_ROOM = "market", stalls = [null, null, null, null];   // {name, item, price}
const stallView = () => stalls.map(s => s && { id: s.name, item: s.item, price: s.price });
const stallSync = () => toRoom(STALL_ROOM, { t: "stalls", stalls: stallView() });
function stallLeave(p){ const i = stalls.findIndex(s => s && s.name === p.name); if (i >= 0) { stalls[i] = null; stallSync(); } }
const inviteOf = p => p.invite && Date.now() - p.inviteT < INVITE_MS ? p.invite : null;
function endMatch(g, why, by){ for (const q of g.p) if (q.match === g) { q.match = null; if (q !== by) send(q.ws, { t: "gend", why, by: by && by.name }); } }
const clean = v => typeof v === "number" ? (Number.isFinite(v) ? v : 0) : typeof v === "boolean" || v === null ? v
  : typeof v === "string" ? (/^[\w:.#-]{0,40}$/.test(v) ? v : null) : Array.isArray(v) ? v.slice(0, 400).map(clean)
  : typeof v === "object" ? Object.fromEntries(Object.entries(v).slice(0, 40).filter(([k]) => /^\w{1,20}$/.test(k)).map(([k, x]) => [k, clean(x)])) : null;
const homeOf = owner => { const s = readSave(owner) || {}; const g = clean(s.garden || {});
  return { home: Array.isArray(s.home) ? clean(s.home) : [], homeLocked: !!s.homeLocked, garden: { ...g, plants: Array.isArray(g.plants) ? g.plants : [] } }; };
const ROOM_KEY = /^[a-z0-9_]{1,24}$/, NAME = /^[A-Z0-9]{3,12}$/;
const EMOTES = ["😀","😂","😍","😎","😮","😢","😡","😴","👋","❤️","⭐","🌸"];   // = game.js: the only lines that skip the chat filter
const DEVICE = /^(CON|PRN|AUX|NUL|COM\d|LPT\d)$/;   // Windows device names: a save file called NUL.json would never be written

// limits: sign-in tries per address (stops password guessing and account spam), chat lines per player
const tries = new Map(), TRY_MAX = 10, TRY_WINDOW = 60000;
function tooMany(ip){ const now = Date.now(), t = (tries.get(ip) || []).filter(x => now - x < TRY_WINDOW); t.push(now); tries.set(ip, t); return t.length > TRY_MAX; }
setInterval(() => { const now = Date.now(); for (const [ip, t] of tries) if (!t.some(x => now - x < TRY_WINDOW)) tries.delete(ip); }, TRY_WINDOW);
// only the game's own pages may open a connection (other sites can't use a visitor's browser to make accounts or spam)
const OK_ORIGIN = /^https?:\/\/((www\.|server\.)?gardenpartyworld\.in|localhost(:\d+)?|127\.0\.0\.1(:\d+)?)$/;
// the visitor's address: the Cloudflare tunnel runs on this computer and sets cf-connecting-ip itself, so it's only trusted from here
const ipOf = req => String((/^(::ffff:)?127\.|^::1$/.test(req.socket.remoteAddress || "") && req.headers["cf-connecting-ip"]) || req.socket.remoteAddress || "");

// ---- feedback: the site's Contact page posts here; it goes to feedback@ with Reply-To the sender, so a reply reaches them ----
const FEEDBACK_TO = "feedback@gardenpartyworld.in", SUBJECTS = ["General", "Support", "Privacy"];
const fbSent = new Map(), fbAll = [];   // per address: 3 messages per 10 minutes; everyone together: 30 an hour (keeps the mailbox usable)
function feedback(req, res){
  const origin = String(req.headers.origin || "");
  const done = (code, m) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store",
    ...(OK_ORIGIN.test(origin) && { "Access-Control-Allow-Origin": origin, Vary: "Origin" }) }); res.end(JSON.stringify(m)); };
  if (req.method !== "POST" || !OK_ORIGIN.test(origin)) return done(403, { ok: false, err: "Not allowed." });
  let raw = ""; req.setEncoding("utf8");
  req.on("data", d => { raw += d; if (raw.length > 16384) { done(413, { ok: false, err: "That message is too long." }); req.destroy(); } });
  req.on("end", () => {
    if (res.headersSent) return;
    let m; try { m = JSON.parse(raw); } catch {} if (!m || typeof m !== "object") return done(400, { ok: false, err: "Something went wrong. Try again." });
    const email = String(m.email || "").trim().toLowerCase(), text = String(m.message || "").trim();
    const name = String(m.username || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12), subject = SUBJECTS[+m.subject] || "General";
    if (!EMAIL.test(email) || email.length > 80) return done(400, { ok: false, err: "Please type your email so we can answer you." });
    if (!text) return done(400, { ok: false, err: "Please type a message." });
    if (text.length > 3000) return done(400, { ok: false, err: "Please keep it under 3,000 letters." });
    const now = Date.now(), ip = ipOf(req), mine = (fbSent.get(ip) || []).filter(t => now - t < 600000);
    while (fbAll.length && now - fbAll[0] > 3600000) fbAll.shift();
    if (mine.length >= 3 || fbAll.length >= 30) return done(429, { ok: false, err: "Thanks! We've had a lot of messages just now. Try again a bit later." });
    mine.push(now); fbSent.set(ip, mine); fbAll.push(now);
    sendMail(FEEDBACK_TO, `Feedback (${subject})${name ? " from " + name : ""}`,
      `From: ${email}\nPlayer name: ${name || "(not given)"}\nAbout: ${subject}\n\n${text}\n\n(Reply to this email to answer them.)`, { "Reply-To": `<${email}>` })
      .then(() => done(200, { ok: true }), e => { console.log(`[mail] feedback failed: ${e.message}`); done(502, { ok: false, err: "We couldn't send it just now. Try again later." }); });
  }); }
setInterval(() => { const now = Date.now(); for (const [ip, t] of fbSent) if (!t.some(x => now - x < 600000)) fbSent.delete(ip); }, 600000);

const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 1 << 20, verifyClient: ({ origin }) => !origin || OK_ORIGIN.test(origin) });
setInterval(() => wss.clients.forEach(ws => ws.ping()), 30000);   // Cloudflare drops a connection after ~2 idle minutes (a player still typing on Join)
wss.on("connection", (ws, req) => {
  let me = null, chatT = [];
  const ip = ipOf(req);
  const auth = (name, extra = {}) => {
    const old = players.get(name); if (old) { send(old.ws, { t: "kicked", why: "You signed in somewhere else." }); old.ws.close(); leaveRoom(old); }
    me = { ws, name, room: null, x: 50, y: 85, tx: 50, ty: 85, look: {} }; players.set(name, me);
    send(ws, { t: "auth", ok: true, name, save: readSave(name), ...extra }); };
  ws.on("message", buf => {
    let m; try { m = JSON.parse(buf); } catch { return; }
    if (!m || typeof m !== "object") return;
    if (m.t !== "save" && buf.length > 8192) return;
    if (["register", "login", "forgot", "reset"].includes(m.t)) { if (tooMany(ip)) return send(ws, { t: "auth", ok: false, err: "Too many tries. Wait a minute and try again." }); }   // not resume: reconnects aren't guesses
    if (m.t === "register" || m.t === "login") {
      const name = m.t === "login" ? nameOf(m.name) : String(m.name || "").trim().toUpperCase(), pass = String(m.pass || "");
      if (m.t === "login" && String(m.name || "").includes("@") && !name) return send(ws, { t: "auth", ok: false, err: "No account has that email." });
      if (!NAME.test(name)) return send(ws, { t: "auth", ok: false, err: "Names are 3 to 12 letters and numbers." });
      if (pass.length < (m.t === "register" ? 6 : 4)) return send(ws, { t: "auth", ok: false, err: "Passwords need at least 6 characters." });
      if (m.t === "register") {
        if (accounts[name] || DEVICE.test(name)) return send(ws, { t: "auth", ok: false, err: "That name is taken. Try another one!" });
        const email = String(m.email || "").trim().toLowerCase();
        if (!EMAIL.test(email) || email.length > 80) return send(ws, { t: "auth", ok: false, err: "Please type a real email, so you can get your account back." });
        if (Object.values(accounts).some(a => a.email === email)) return send(ws, { t: "auth", ok: false, err: "That email already has an account. Login, or use Forgot password." });
        accounts[name] = { email, created: Date.now() }; setPass(accounts[name], pass);
        return auth(name, { token: newToken(name), isNew: true }); }
      const a = accounts[name];
      if (!a || !crypto.timingSafeEqual(Buffer.from(a.hash, "hex"), Buffer.from(hash(pass, a.salt), "hex"))) return send(ws, { t: "auth", ok: false, err: "That name and password don't match." });
      return auth(name, { token: newToken(name) }); }
    // forgot password: a 6-digit code to the account's email, good for 10 minutes and 5 tries; one email a minute
    if (m.t === "forgot") { const name = nameOf(m.who), a = accounts[name], now = Date.now(), r = resets.get(name);
      const reply = () => send(ws, { t: "forgot", ok: true, msg: "If that account has an email, a code is on its way. Check your inbox (and spam)." });
      if (!a || !a.email || (r && now - r.sent < 60000)) return reply();
      const code = String(crypto.randomInt(1e6)).padStart(6, "0"); resets.set(name, { code, exp: now + 600000, tries: 0, sent: now });
      sendMail(a.email, "Your Garden Party World code", `Hi ${name}!\n\nYour code to make a new password is: ${code}\n\nIt works for 10 minutes. If you didn't ask for it, you can ignore this email.\n\nGarden Party World`)
        .then(reply, e => { console.log(`[mail] failed for ${name}: ${e.message}`); resets.delete(name); send(ws, { t: "auth", ok: false, err: "We couldn't send the email just now. Try again later." }); });
      return; }
    if (m.t === "reset") { const name = nameOf(m.who), a = accounts[name], r = resets.get(name), pass = String(m.pass || "");
      if (!a || !r || Date.now() > r.exp || r.tries >= 5) return send(ws, { t: "auth", ok: false, err: "That code has run out. Ask for a new one." });
      if (String(m.code || "").trim() !== r.code) { r.tries++; return send(ws, { t: "auth", ok: false, err: "That code isn't right. Check the email again." }); }
      if (pass.length < 6) return send(ws, { t: "auth", ok: false, err: "Passwords need at least 6 characters." });
      resets.delete(name); setPass(a, pass); a.tokens = [];   // signs out every other browser
      return auth(name, { token: newToken(name) }); }
    if (m.t === "resume") { const name = nameOfToken(String(m.token || ""));
      if (name && m.soft && players.has(name)) return send(ws, { t: "auth", ok: false, err: "", soft: true });   // a new tab: that account is playing in another one
      return name ? auth(name, { token: m.token }) : send(ws, { t: "auth", ok: false, err: "" }); }
    if (!me) return;
    switch (m.t) {
      case "logout": accounts[me.name].tokens = (accounts[me.name].tokens || []).filter(t => t !== m.token); writeAccounts(); return ws.close();
      case "save": { const d = typeof m.data === "string" ? m.data : ""; if (d.length > 900000) return; try { JSON.parse(d); } catch { return; }
        fs.writeFile(saveFile(me.name), d, () => {}); return; }
      case "look": me.look = m.look || {}; me.safe = !!m.safe; if (me.room) toRoom(me.room, { t: "look", id: me.name, look: me.look }, me.name); return;
      case "enter": {   // room key; for a house or garden, whose (default: your own)
        const key = String(m.room || ""), owner = PRIVATE.has(key) ? String(m.owner || me.name).toUpperCase() : null;
        if (!ROOM_KEY.test(key) || (owner && !NAME.test(owner))) return;   // no made-up keys like "garden:BOB" (past the lock) or HTML in the who list
        const inst = owner ? `${key}:${owner}` : key;
        if (owner && owner !== me.name) { const h = homeOf(owner);
          if (!accounts[owner]) return send(ws, { t: "denied", room: key, why: "Nobody lives there." });
          if ((key === "garden" && h.garden.locked) || (key === "house" && h.homeLocked)) return send(ws, { t: "denied", room: key, why: `${owner}'s ${key} is locked.` }); }
        leaveRoom(me); me.room = inst; me.x = me.tx = +m.x || 50; me.y = me.ty = +m.y || 85;
        send(ws, { t: "room", room: inst, players: inRoom(inst, me.name).map(pub), ...(owner && owner !== me.name ? { owner, ...homeOf(owner) } : {}) });
        toRoom(inst, { t: "join", p: pub(me) }, me.name); if (inst === "tomatocave") send(ws, { t: "meter", n: tomatoMeter, max: METER_MAX });
        if (inst === STALL_ROOM) send(ws, { t: "stalls", stalls: stallView() });
        send(ws, { t: "toms", room: inst, s: tomsView(inst) });
        if (inst === "paint") send(ws, muralView());
        if (inst === "launchpad") send(ws, lpView()); return; }
      case "fpick": { if (me.room !== "launchpad" || me.held) return; const p = lpPick(me.name, Math.floor(+m.id)); if (p) me.held = p.c; return; }
      case "fthrow": { if (me.room !== "launchpad" || !me.held) return; const c = me.held; me.held = null;
        const num = (v, a, b) => Math.max(a, Math.min(b, +v || 0));
        return lpThrow(me.name, c, !!m.ok, num(m.off, -1, 1), num(m.p, 0, 1), num(m.x, 0, 100), num(m.y, 0, 100), me.name); }
      case "paint": { const l = Math.floor(+m.l), rgb = POT_RGB[m.c]; if (me.room !== "paint" || !rgb || !(l >= 1 && l <= muralMeta().length)) return;
        return muralPaint(me.name, l, rgb, Math.max(0, Math.min(100, +m.x || 0)), Math.max(0, Math.min(100, +m.y || 0))); }
      // picking a tomato: only if it's ripe right now, so two players can't both get the same one
      case "pick": { const i = Math.floor(+m.i), now = Date.now(); if (!me.room || !(i >= 0 && i < 40)) return;
        const r = tomsOf(me.room), v = r.get(i);
        if (v && now < v.at) return send(ws, { t: "picked", i, ok: false });
        const gold = !!(v && v.gold), next = { at: now + (28 + Math.random() * 32) * 1000, gold: Math.random() < 1 / 12 }; r.set(i, next);
        send(ws, { t: "picked", i, ok: true, gold });
        toRoom(me.room, { t: "tom", i, in: next.at - now, gold: next.gold });
        if (me.room === "tomatocave") meterAdd(me); return; }
      case "move": me.tx = +m.tx; me.ty = +m.ty; me.x = +m.x || me.tx; me.y = +m.y || me.ty; if (me.room) { let r = pendingMoves.get(me.room); if (!r) pendingMoves.set(me.room, r = new Map()); r.set(me.name, [me.tx, me.ty]); } return;
      case "say": { const text = String(m.text || "").slice(0, 120).trim(); if (!text || !me.room) return;
        const now = Date.now(); chatT = chatT.filter(x => now - x < 1000); if (chatT.length >= 2) return; chatT.push(now);
        const emote = EMOTES.includes(text); if (!emote && (me.safe || CHAT_BAD.test(text) || CHAT_PRIVATE.test(text))) return;
        toRoom(me.room, { t: "say", id: me.name, text, big: emote }, me.name); return; }
      case "stall": { if (me.room !== STALL_ROOM) return; let i = stalls.findIndex(s => s && s.name === me.name);
        if (i < 0) { const free = stalls.map((s, k) => s ? -1 : k).filter(k => k >= 0); if (!free.length) return send(ws, { t: "stall", full: true });
          i = free[Math.floor(Math.random() * free.length)]; stalls[i] = { name: me.name, item: null, price: 0 }; }
        send(ws, { t: "stall", slot: i }); return stallSync(); }
      case "unstall": return stallLeave(me);
      case "list": { const s = stalls.find(s => s && s.name === me.name), item = clean(m.item), price = Math.round(+m.price);
        if (!s || s.item || !item || typeof item !== "object" || Array.isArray(item) || !/^[a-z0-9_]{1,40}$/.test(item.id || "") || !(price >= 1 && price <= 99999)) return;
        s.item = item; s.price = price; return stallSync(); }
      case "unlist": { const s = stalls.find(s => s && s.name === me.name); if (s && s.item) { s.item = null; stallSync(); } return; }
      case "buy": { const s = stalls[Math.floor(+m.slot)], seller = s && players.get(s.name);
        if (!s || !s.item || s.name === me.name || me.room !== STALL_ROOM || s.item.id !== m.id || s.price !== +m.price || !seller) return send(ws, { t: "bought", ok: false });
        const { item, price } = s; s.item = null; send(seller.ws, { t: "sold", item, price, buyer: me.name });
        send(ws, { t: "bought", ok: true, item, price, seller: s.name }); return stallSync(); }
      case "gemote": { const game = m.game === null ? null : String(m.game); if (!me.room || me.match || (game && !PGAMES.has(game))) return;
        me.invite = game; me.inviteT = Date.now(); return toRoom(me.room, { t: "gemote", id: me.name, game }, me.name); }
      case "gjoin": { const o = players.get(String(m.id || ""));
        if (!o || o === me || !me.room || o.room !== me.room || !inviteOf(o) || o.match || me.match) return send(ws, { t: "gend", why: "gone" });
        const g = { game: o.invite, p: [o, me], picks: [null, null], turn: 0 }; o.match = me.match = g;
        for (const q of g.p) { if (q.invite) toRoom(q.room, { t: "gemote", id: q.name, game: null }, q.name); q.invite = null; }
        g.p.forEach((q, i) => send(q.ws, { t: "gstart", game: g.game, you: i, names: g.p.map(x => x.name) })); return; }
      case "gmove": { const g = me.match; if (!g) return; const i = g.p.indexOf(me), o = g.p[1 - i];
        if (g.game === "rps") { const v = String(m.v || ""); if (!RPS.has(v) || g.picks[i]) return; g.picks[i] = v;
          if (g.picks[0] && g.picks[1]) { const picks = g.picks; g.picks = [null, null]; g.p.forEach(q => send(q.ws, { t: "gmove", picks })); } return; }
        if (i !== g.turn) return; g.turn = 1 - i;   // conkers: one strike each, in turn
        return send(o.ws, { t: "gmove", power: Math.max(0, Math.min(100, +m.power || 0)), dmg: Math.max(0, Math.min(45, +m.dmg || 0)) }); }
      case "gquit": if (me.match) endMatch(me.match, "quit", me); return;
      case "gdone": if (me.match) me.match = null; return;
      case "who": return send(ws, { t: "who", players: [...players.values()].map(p => ({ name: p.name, room: p.room })) });
      case "homeof": { const owner = String(m.owner || "").toUpperCase(); if (!accounts[owner]) return send(ws, { t: "homeof", owner, err: "Nobody by that name." });
        return send(ws, { t: "homeof", owner, ...homeOf(owner) }); }
    } });
  ws.on("close", () => { if (me && players.get(me.name) === me) { leaveRoom(me); players.delete(me.name); } });
});

// one bad message must never take the world down for everyone: log it and carry on
process.on("uncaughtException", e => console.log("[error]", e));

// only this computer by default; HOST=0.0.0.0 lets other computers on your network join
const HOST = process.env.HOST || "127.0.0.1";
server.listen(PORT, HOST, () => console.log(`Garden Party World server: http://localhost:${PORT}/play/  on ${HOST}  (${Object.keys(accounts).length} accounts)`));
