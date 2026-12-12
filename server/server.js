// Garden Party World recreation: the game server.
// - Serves the site and the game (the same files the Python dev server serves), with no caching.
// - Accounts: a name, an email and a password (scrypt-hashed). Sign in with the name or the email; a forgotten
//   password is reset with a 6-digit code sent to the email (mail settings: data/mail.json, see sendMail).
//   Each account's game save lives on the server, so you can play
//   from any browser, and your house and garden are yours: other players can visit them (unless you lock them).
// - The world is one shared open world: everyone online is in the same rooms, sees each other walk, chat and dress up.
//   Houses and gardens are per player: "garden:SUNNYFOX" is SUNNYFOX's garden.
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
function sendMail(to, subject, text){
  let cfg; try { cfg = JSON.parse(fs.readFileSync(path.join(DATA, "mail.json"), "utf8")); } catch { console.log(`[mail] no data/mail.json, not sent. To ${to}: ${text}`); return Promise.resolve(); }
  const msg = [`From: "Garden Party World" <${cfg.from}>`, `To: <${to}>`, `Subject: ${subject}`, `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${cfg.from.split("@")[1]}>`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=utf-8", "", text.replace(/^\./gm, ".."), "."].join("\r\n");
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
const pub = p => ({ id: p.name, name: p.name, x: p.x, y: p.y, tx: p.tx, ty: p.ty, look: p.look });
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const inRoom = (room, but) => [...players.values()].filter(p => p.room === room && p.name !== but);
const toRoom = (room, m, but) => inRoom(room, but).forEach(p => send(p.ws, m));
function leaveRoom(p){ if (p.room) toRoom(p.room, { t: "leave", id: p.name }, p.name); p.room = null; }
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
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 1 << 20, verifyClient: ({ origin }) => !origin || OK_ORIGIN.test(origin) });
wss.on("connection", (ws, req) => {
  let me = null, chatT = [];
  const local = /^(::ffff:)?127\.|^::1$/.test(req.socket.remoteAddress || "");   // the Cloudflare tunnel runs on this computer and sets cf-connecting-ip itself
  const ip = String((local && req.headers["cf-connecting-ip"]) || req.socket.remoteAddress || "");
  const auth = (name, extra = {}) => {
    const old = players.get(name); if (old) { send(old.ws, { t: "kicked", why: "You signed in somewhere else." }); old.ws.close(); leaveRoom(old); }
    me = { ws, name, room: null, x: 50, y: 85, tx: 50, ty: 85, look: {} }; players.set(name, me);
    send(ws, { t: "auth", ok: true, name, save: readSave(name), ...extra }); };
  ws.on("message", buf => {
    let m; try { m = JSON.parse(buf); } catch { return; }
    if (!m || typeof m !== "object") return;
    if (m.t !== "save" && buf.length > 8192) return;
    if (["register", "login", "resume", "forgot", "reset"].includes(m.t)) { if (tooMany(ip)) return send(ws, { t: "auth", ok: false, err: "Too many tries. Wait a minute and try again." }); }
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
    if (m.t === "resume") { const name = nameOfToken(String(m.token || "")); return name ? auth(name, { token: m.token }) : send(ws, { t: "auth", ok: false, err: "" }); }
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
        toRoom(inst, { t: "join", p: pub(me) }, me.name); return; }
      case "move": me.tx = +m.tx; me.ty = +m.ty; me.x = +m.x || me.tx; me.y = +m.y || me.ty; if (me.room) toRoom(me.room, { t: "move", id: me.name, tx: me.tx, ty: me.ty }, me.name); return;
      case "say": { const text = String(m.text || "").slice(0, 120).trim(); if (!text || !me.room) return;
        const now = Date.now(); chatT = chatT.filter(x => now - x < 1000); if (chatT.length >= 2) return; chatT.push(now);
        const emote = EMOTES.includes(text); if (!emote && (me.safe || CHAT_BAD.test(text) || CHAT_PRIVATE.test(text))) return;
        toRoom(me.room, { t: "say", id: me.name, text, big: emote }, me.name); return; }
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
