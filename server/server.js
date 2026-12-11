// Garden Party World recreation: the game server.
// - Serves the site and the game (the same files the Python dev server serves), with no caching.
// - Accounts: a name and a password (scrypt-hashed). Each account's game save lives on the server, so you can play
//   from any browser, and your house and garden are yours: other players can visit them (unless you lock them).
// - The world is one shared open world: everyone online is in the same rooms, sees each other walk, chat and dress up.
//   Houses and gardens are per player: "garden:SUNNYFOX" is SUNNYFOX's garden.
// Run: node server.js [port]   (default 8123)   Data: server/data/ (accounts.json, saves/<NAME>.json)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { WebSocketServer } from "ws";

const HERE = import.meta.dirname, ROOT = path.resolve(HERE, ".."), DATA = path.join(HERE, "data");
const PORT = +process.argv[2] || +process.env.PORT || 8123;   // 8123: the same address as before, so saves in this browser carry over
fs.mkdirSync(path.join(DATA, "saves"), { recursive: true });

// ---- static files ----
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".swf": "application/x-shockwave-flash", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".wasm": "application/wasm",
  ".ttf": "font/ttf", ".otf": "font/otf", ".woff": "font/woff", ".woff2": "font/woff2", ".xml": "text/xml", ".txt": "text/plain; charset=utf-8" };
// Cloudflare's free plan routes Indian visitors through Paris, so every uncached file crosses the tunnel slowly.
// Pictures, sounds and fonts may sit in Cloudflare's cache for a day (browsers: an hour); pages, scripts and data
// stay fresh. After replacing a picture or sound, purge the cache in Cloudflare (Caching > Purge) or rename the file.
const MEDIA = /\.(png|jpe?g|gif|webp|svg|mp3|ogg|wav|ttf|woff2?|swf)$/i;
const cacheFor = f => MEDIA.test(f) ? "public, max-age=3600, s-maxage=86400" : "no-store";
const server = http.createServer((req, res) => {
  let p; try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { res.writeHead(400); return res.end(); }
  let f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || f.startsWith(HERE) || /(^|[\\/])\./.test(path.relative(ROOT, f))) { res.writeHead(403); return res.end("Forbidden"); }   // never the server's own files, nor hidden ones (.git)
  fs.stat(f, (err, st) => {
    if (!err && st.isDirectory()) { if (!p.endsWith("/")) { res.writeHead(301, { Location: p + "/" }); return res.end(); } f = path.join(f, "index.html"); }
    fs.stat(f, (err2, st2) => {
      if (err2 || !st2.isFile()) { res.writeHead(404); return res.end("Not found"); }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(f).toLowerCase()] || "application/octet-stream", "Content-Length": st2.size, "Cache-Control": cacheFor(f) });
      fs.createReadStream(f).pipe(res); }); }); });

// ---- accounts and saves ----
const ACC_FILE = path.join(DATA, "accounts.json");
const accounts = fs.existsSync(ACC_FILE) ? JSON.parse(fs.readFileSync(ACC_FILE, "utf8")) : {};
const writeAccounts = () => fs.writeFileSync(ACC_FILE, JSON.stringify(accounts, null, 1));
const hash = (pass, salt) => crypto.scryptSync(pass, salt, 32).toString("hex");
const saveFile = name => path.join(DATA, "saves", name + ".json");
const readSave = name => { try { return JSON.parse(fs.readFileSync(saveFile(name), "utf8")); } catch { return null; } };
function newToken(name){ const t = crypto.randomBytes(24).toString("hex"); const a = accounts[name]; a.tokens = [t, ...(a.tokens || [])].slice(0, 5); writeAccounts(); return t; }
const nameOfToken = t => Object.keys(accounts).find(n => (accounts[n].tokens || []).includes(t));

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
const homeOf = owner => { const s = readSave(owner) || {}; return { home: s.home || [], homeLocked: !!s.homeLocked, garden: s.garden || { plants: [] } }; };

// limits: sign-in tries per address (stops password guessing and account spam), chat lines per player
const tries = new Map(), TRY_MAX = 10, TRY_WINDOW = 60000;
function tooMany(ip){ const now = Date.now(), t = (tries.get(ip) || []).filter(x => now - x < TRY_WINDOW); t.push(now); tries.set(ip, t); return t.length > TRY_MAX; }
setInterval(() => { const now = Date.now(); for (const [ip, t] of tries) if (!t.some(x => now - x < TRY_WINDOW)) tries.delete(ip); }, TRY_WINDOW);
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 1 << 20 });
wss.on("connection", (ws, req) => {
  let me = null, chatT = [];
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  const auth = (name, extra = {}) => {
    const old = players.get(name); if (old) { send(old.ws, { t: "kicked", why: "You signed in somewhere else." }); old.ws.close(); leaveRoom(old); }
    me = { ws, name, room: null, x: 50, y: 85, tx: 50, ty: 85, look: {} }; players.set(name, me);
    send(ws, { t: "auth", ok: true, name, save: readSave(name), ...extra }); };
  ws.on("message", buf => {
    let m; try { m = JSON.parse(buf); } catch { return; }
    if (m.t !== "save" && buf.length > 8192) return;
    if (m.t === "register" || m.t === "login" || m.t === "resume") { if (tooMany(ip)) return send(ws, { t: "auth", ok: false, err: "Too many tries. Wait a minute and try again." }); }
    if (m.t === "register" || m.t === "login") {
      const name = String(m.name || "").trim().toUpperCase(), pass = String(m.pass || "");
      if (!/^[A-Z0-9]{3,12}$/.test(name)) return send(ws, { t: "auth", ok: false, err: "Names are 3 to 12 letters and numbers." });
      if (pass.length < 4) return send(ws, { t: "auth", ok: false, err: "Passwords need at least 4 characters." });
      if (m.t === "register") {
        if (accounts[name]) return send(ws, { t: "auth", ok: false, err: "That name is taken. Try another one!" });
        const salt = crypto.randomBytes(16).toString("hex"); accounts[name] = { salt, hash: hash(pass, salt), created: Date.now() };
        return auth(name, { token: newToken(name), isNew: true }); }
      const a = accounts[name];
      if (!a || !crypto.timingSafeEqual(Buffer.from(a.hash, "hex"), Buffer.from(hash(pass, a.salt), "hex"))) return send(ws, { t: "auth", ok: false, err: "That name and password don't match." });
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
        if (!m.emote && (me.safe || CHAT_BAD.test(text) || CHAT_PRIVATE.test(text))) return;
        toRoom(me.room, { t: "say", id: me.name, text, big: !!m.big }, me.name); return; }
      case "who": return send(ws, { t: "who", players: [...players.values()].map(p => ({ name: p.name, room: p.room })) });
      case "homeof": { const owner = String(m.owner || "").toUpperCase(); if (!accounts[owner]) return send(ws, { t: "homeof", owner, err: "Nobody by that name." });
        return send(ws, { t: "homeof", owner, ...homeOf(owner) }); }
    } });
  ws.on("close", () => { if (me && players.get(me.name) === me) { leaveRoom(me); players.delete(me.name); } });
});

// only this computer by default; HOST=0.0.0.0 lets other computers on your network join
const HOST = process.env.HOST || "127.0.0.1";
server.listen(PORT, HOST, () => console.log(`Garden Party World server: http://localhost:${PORT}/play/  on ${HOST}  (${Object.keys(accounts).length} accounts)`));
