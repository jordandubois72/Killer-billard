/* Killer — page d'accueil (IRL / Digital) et Digital Mode : le Killer sur le téléphone, mêmes persos, mêmes vies. */
(function () {
"use strict";
var K = window.KillerCore;
var W = K.W, L = K.L, R = K.R, RAIL = 50;
var STORE = "killer_digital_v1", LASTMODE = "killer_mode_last";
var IMG = window.CHAR_IMAGES || {};
var KIT = window.KillerKit || {};
var COLORS = { 1: "#F2B705", 2: "#1F4FB8", 3: "#D2261B", 4: "#5B2A86", 5: "#EE6A12", 6: "#127A3C", 7: "#7B1E1E", 8: "#111111" };
var BOT_NAMES = ["Doc", "Calamity", "Django", "Buck", "Sundance", "Billy", "Jesse"];
function ballColor(n) { return COLORS[n > 8 ? n - 8 : n] || "#fff"; }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function el(html) { var d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
function reduced() { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }

/* ---------- Données du Digital Mode (séparées des soirées IRL) ---------- */
function irlDb() { try { return JSON.parse(localStorage.getItem("killer_db_v2") || "null"); } catch (e) { return null; } }
function loadStore() {
  var d = null; try { d = JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) {}
  d = d && typeof d === "object" ? d : {};
  var roster = Array.isArray(d.roster) && d.roster.length ? d.roster : defaultRoster();
  var db = irlDb(), irlS = (db && db.settings) || {};
  return { roster: roster.slice(0, 8), level: K.LEVELS[d.level] ? d.level : "normal", wins: d.wins && typeof d.wins === "object" ? d.wins : {}, rounds: d.rounds || 0,
    settings: Object.assign({ sound: irlS.sound !== false, haptics: irlS.haptics !== false, guide: true }, d.settings || {}) };
}
function defaultRoster() {
  var db = irlDb(), h = db && db.history && db.history[db.history.length - 1], me = h && h.players && h.players[0] ? h.players[0].name : "Joueur 1";
  return [{ name: me, bot: false }, { name: "Doc", bot: true }];
}
function saveStore() { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) {} }
var store = loadStore();

/* ---------- Sons ---------- */
var actx = null, lastClick = 0;
function audio() { if (actx) { if (actx.state === "suspended" && actx.resume) actx.resume(); return actx; } try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); } catch (e) {} return actx; }
function soundOn() { return !store || store.settings.sound !== false; }
function buzz(p) { if (!store || store.settings.haptics !== false) vibrate(p); }
function blip(freq, dur, vol, type, slide, delay) {
  var a = audio(); if (!a || !soundOn()) return;
  var t = a.currentTime + (delay || 0), o = a.createOscillator(), gn = a.createGain();
  o.type = type || "sine"; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(Math.min(0.5, vol), t + 0.005); gn.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(gn); gn.connect(a.destination); o.start(t); o.stop(t + dur + 0.03);
}
function gunshot() {
  var a = audio(); if (!a || !soundOn()) return;
  var len = Math.floor(a.sampleRate * 0.35), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  f.type = "lowpass"; f.frequency.value = 1800; g.gain.value = 0.45; s.buffer = buf; s.connect(f); f.connect(g); g.connect(a.destination); s.start();
}
var FX = {
  hit: function (v) { var now = performance.now(); if (now - lastClick < 25 || v < 40) return; lastClick = now; blip(2300 + Math.random() * 800, 0.045, Math.min(0.32, v / 2400), "triangle"); },
  rail: function (v) { if (v > 90) blip(150, 0.08, Math.min(0.22, v / 3000), "sine", 90); },
  pot: function () { blip(420, 0.22, 0.2, "sine", 110); blip(260, 0.08, 0.1, "triangle", null, 0.12); buzz(14); },
  cue: function (p) { blip(900, 0.05, 0.12 + p * 0.25, "square", 300); buzz(10); }
};

/* ---------- Dessins partagés avec l'IRL ---------- */
function bullet(spent) {
  return '<svg class="kBullet' + (spent ? " spent" : "") + '" width="9" height="20" viewBox="0 0 9 20" aria-hidden="true"><path d="M4.5 0.6C2.3 2.4 1.2 4.6 1.2 7.2V8h6.6v-.8C7.8 4.6 6.7 2.4 4.5.6z" class="bTip"/>' +
    '<rect x="1" y="8.4" width="7" height="9.6" rx=".8" class="bCase"/><rect x=".5" y="17.6" width="8" height="1.9" rx=".6" class="bRim"/></svg>';
}
function bullets(n, max, fx) {
  var slots = Math.max(max || 3, n), s = "";
  for (var i = 0; i < slots; i++) {
    var spent = i >= n, cls = "bSlot" + (spent ? " spent" : "") + (fx === "down" && i === n ? " just" : "") + (fx === "up" && i === n - 1 ? " gain" : "");
    s += '<span class="' + cls + '">' + (KIT.bullet ? KIT.bullet(spent) : bullet(spent)) + '</span>';
  }
  return '<span class="lives">' + s + '</span>';
}
function star(size, color) {
  if (KIT.sheriffStar) return KIT.sheriffStar(size, color);
  var pts = [];
  for (var i = 0; i < 12; i++) { var r = i % 2 === 0 ? 11 : 5.2, a = -Math.PI / 2 + i * Math.PI / 6; pts.push((12 + r * Math.cos(a)).toFixed(2) + "," + (12 + r * Math.sin(a)).toFixed(2)); }
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true"><polygon points="' + pts.join(" ") + '" fill="' + color + '"/><circle cx="12" cy="12" r="2.6" fill="rgba(0,0,0,.35)"/></svg>';
}
function crown(size) {
  if (KIT.crown) return KIT.crown(size, "inline");
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 4l4.5 8L21 8l-2 11H5z" fill="#E2B64C" stroke="#7a4f12" stroke-width="1.4" stroke-linejoin="round"/><circle cx="12" cy="4" r="1.6" fill="#f6e3a4"/><path d="M6 16h12" stroke="#7a4f12" stroke-width="1.2"/></svg>';
}
function portrait(ch, cls) {
  var src = IMG[ch];
  return '<span class="kPortrait' + (cls ? " " + cls : "") + '">' + (src ? '<img src="' + src + '" alt="">' : '<b>?</b>') + '</span>';
}
function cardFace(ch, label) {
  return '<span class="kCardFace">' + portrait(ch) + (label ? '<span class="kCardName">' + esc(label) + '</span>' : "") + '</span>';
}
function cardBack() { return '<span class="kCardBack"><span class="kMono">K</span></span>'; }
var ICON_BACK = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
var ICON_X = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
var ICON_BOT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16h6"/></svg>';
var ICON_HUMAN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';

/* =================================================================
   PAGE D'ACCUEIL : deux modes en plein écran, on glisse de l'un à l'autre
   ================================================================= */
var gate = null, gateDemo = null;
function irlNightLive() { var db = irlDb(), ph = db && db.session && db.session.phase; return ph === "game" || ph === "roundEnd" || ph === "dealing"; }
function buildGate() {
  var fan = [2, 4, 8].map(function (c, i) { return '<span class="gFanCard c' + i + '">' + cardFace(c, K.ANIMALS[c - 1]) + '</span>'; }).join("");
  gate = el('<div id="modeGate" class="kGate" role="dialog" aria-label="Choisis ton mode">' +
    '<div class="gBg irl"></div><div class="gBg dig"></div><div class="gDust" aria-hidden="true">' + new Array(14).join("<i></i>") + '</div>' +
    '<header class="gHead"><div class="gStar">' + star(26, "#E0B252") + '</div><h1 class="gLogo">Killer</h1><p class="gTag">Billard entre amis</p>' +
    '<div class="gSwitch" role="tablist"><span class="gThumb"></span><button role="tab" data-go="0">IRL</button><button role="tab" data-go="1">Digital</button></div></header>' +
    '<div class="gTrack">' +
    '<section class="gPanel irl" aria-label="IRL Mode"><div class="gArt"><div class="gFan">' + fan + '</div><div class="gArtBullets">' + bullets(3) + '</div></div>' +
    '<div class="gCopy"><p class="gKicker">IRL Mode</p><h2>Sur une vraie table</h2><p class="gText">Ton téléphone tient la soirée : on pioche les cartes, on compte les vies, et les légendes restent sur le Mur.</p>' +
    '<ul class="gChips"><li>Cartes persos</li><li>3 vies</li><li>Règles maison</li><li>Jokers</li></ul>' +
    '<button class="gCta" data-mode="irl"><span>Entrer au saloon</span><em class="gLive" hidden>Soirée en cours</em></button></div></section>' +
    '<section class="gPanel dig" aria-label="Digital Mode"><div class="gArt"><div class="gDuel">' +
    '<div class="gSide" data-side="0"><span class="gMini">' + cardFace(4, K.ANIMALS[3]) + '</span><span class="gLives"></span></div>' +
    '<div class="gTableWrap"><canvas class="gDemo" aria-hidden="true"></canvas></div>' +
    '<div class="gSide" data-side="1"><span class="gMini">' + cardFace(6, K.ANIMALS[5]) + '</span><span class="gLives"></span></div>' +
    '</div></div>' +
    '<div class="gCopy"><p class="gKicker">Digital Mode</p><h2>Le Killer sur ton téléphone</h2>' +
    '<button class="gCta" data-mode="digital"><span>Jouer</span></button><p class="gSoon">En ligne · bientôt</p></div></section>' +
    '</div>' +
    '<footer class="gFoot"><span class="gDots"><i></i><i></i></span><span class="gHint">Glisse pour changer de mode</span></footer></div>');
  document.body.appendChild(gate);
  var track = $(".gTrack", gate);
  var onScroll = function () {
    var t = track.scrollLeft / Math.max(1, track.clientWidth);
    gate.style.setProperty("--t", Math.max(0, Math.min(1, t)).toFixed(3));
    var idx = t > 0.5 ? 1 : 0;
    if (gate.getAttribute("data-mode") !== String(idx)) {
      gate.setAttribute("data-mode", idx);
      $$(".gSwitch button", gate).forEach(function (b, i) { b.setAttribute("aria-selected", i === idx ? "true" : "false"); });
      try { localStorage.setItem(LASTMODE, idx ? "digital" : "irl"); } catch (e) {}
    }
  };
  track.addEventListener("scroll", onScroll, { passive: true });
  gate.addEventListener("click", function (e) {
    var go = e.target.closest("[data-go]");
    if (go) { track.scrollTo({ left: Number(go.getAttribute("data-go")) * track.clientWidth, behavior: reduced() ? "auto" : "smooth" }); vibrate(8); return; }
    var b = e.target.closest("[data-mode]"); if (!b) return;
    audio(); vibrate(12);
    if (b.getAttribute("data-mode") === "irl") hideGate(); else { hideGate(); openDigital(); }
  });
  window.addEventListener("resize", function () { if (!gate.hidden) { track.scrollLeft = (gate.getAttribute("data-mode") === "1" ? 1 : 0) * track.clientWidth; } });
  gate._scroll = onScroll;
}
function showGate() {
  if (!gate) buildGate();
  closeDigital();
  $(".gLive", gate).hidden = !irlNightLive();
  gate.hidden = false; gate.classList.remove("out"); document.body.classList.add("kLock");
  var last = "irl"; try { last = localStorage.getItem(LASTMODE) || "irl"; } catch (e) {}
  var track = $(".gTrack", gate);
  requestAnimationFrame(function () { track.scrollLeft = (last === "digital" ? 1 : 0) * track.clientWidth; gate._scroll(); });
  startDemo();
}
function hideGate() {
  if (!gate) return;
  stopDemo();
  gate.classList.add("out"); document.body.classList.remove("kLock");
  setTimeout(function () { if (gate.classList.contains("out")) gate.hidden = true; }, 320);
}
/* Petite table animée du panneau Digital */
function startDemo() {
  stopDemo();
  var cv = $(".gDemo", gate); if (!cv) return;
  var ctx = cv.getContext("2d"), felt = null, view = null, last = performance.now(), dprD = 1;
  var g = null, st = null, crownAt = 0;
  var sides = $$(".gSide", gate);
  var newGame = function () {
    g = new K.Killer({ players: [{ id: "a", name: "Lion", char: 4, bot: "normal" }, { id: "b", name: "Loup", char: 6, bot: "easy" }] });
    st = { mode: "wait", t: 0, angle: -Math.PI / 2, power: 0, plan: null };
    paintSides();
  };
  var paintSides = function () {
    sides.forEach(function (sd, i) {
      var p = g.players[i];
      sd.classList.toggle("on", g.phase !== "roundEnd" && g.cur === p.id);
      sd.classList.toggle("win", g.phase === "roundEnd" && g.winner === p.id);
      sd.classList.toggle("out", p.out);
      sd.classList.toggle("last", p.lives === 1 && !p.out);
      $(".gLives", sd).innerHTML = bullets(p.lives);
    });
  };
  var size = function () {
    var w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return false;
    dprD = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dprD) || !felt) {
      cv.width = Math.round(w * dprD); cv.height = Math.round(h * dprD);
      var s = Math.min(w / (W + 2 * RAIL), h / (L + 2 * RAIL));
      view = { s: s, ox: (w - W * s) / 2, oy: (h - L * s) / 2, w: w, h: h };
      felt = document.createElement("canvas"); felt.width = cv.width; felt.height = cv.height;
      var fx = felt.getContext("2d"); fx.scale(dprD, dprD); paintTable(fx, view, w, h);
    }
    return true;
  };
  newGame();
  var loop = function (now) {
    gateDemo = requestAnimationFrame(loop);
    var dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (gate.hidden || (parseFloat(gate.style.getPropertyValue("--t")) || 0) < 0.04) return;
    if (!size()) return;
    // déroulé : attente → visée → tir → résultat
    st.t += dt;
    if (g.phase === "roundEnd") { if (!crownAt) { crownAt = now; paintSides(); } if (now - crownAt > 2600) { crownAt = 0; newGame(); } }
    else if (g.phase === "moving") { g.update(dt * 0.9, null); if (g.phase !== "moving") { st = { mode: "wait", t: 0, angle: st.angle, power: 0 }; paintSides(); } }
    else if (st.mode === "wait" && st.t > 0.7) {
      var pl = K.planBotShot(g, g.current().bot);
      if (pl.cue && !g.placeCue(pl.cue.x, pl.cue.y)) g.freeCueSpot();
      st = { mode: "aim", t: 0, a0: st.angle, angle: st.angle, power: 0, plan: pl };
    } else if (st.mode === "aim") {
      var da = Math.atan2(Math.sin(st.plan.angle - st.a0), Math.cos(st.plan.angle - st.a0));
      if (st.t < 0.6) st.angle = st.a0 + da * ease(st.t / 0.6);
      else if (st.t < 1.0) { st.angle = st.plan.angle; st.power = st.plan.power * ease((st.t - 0.6) / 0.4); }
      else { g.shoot(st.plan.angle, st.plan.power, st.plan.spin); st.mode = "roll"; }
    }
    var v = view, x = ctx;
    x.setTransform(dprD, 0, 0, dprD, 0, 0); x.clearRect(0, 0, v.w, v.h); x.drawImage(felt, 0, 0, v.w, v.h);
    var r = R * v.s;
    g.balls.forEach(function (b) { if (!b.potted) drawBall(x, b, v.ox + b.x * v.s, v.oy + b.y * v.s, r); });
    var c = g.cue();
    if ((st.mode === "aim" || st.mode === "wait") && g.phase === "aim" && !c.potted) drawCue(x, v.ox + c.x * v.s, v.oy + c.y * v.s, st.angle, st.power, v.s);
  };
  gateDemo = requestAnimationFrame(loop);
}
function stopDemo() { if (gateDemo) cancelAnimationFrame(gateDemo); gateDemo = null; }
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

/* =================================================================
   DIGITAL MODE : même charpente que l'IRL (Jouer, Légendes, Aide, Réglages)
   ================================================================= */
var lastKey = "", root = null, tab = "play", phase = "setup", game = null, deal = null, legTab = "mur", nameDraft = "", confirmReset = false;
function openDigital() {
  if (!root) { root = el('<div id="kd" class="kd"></div>'); document.body.appendChild(root); bindRoot(); }
  root.hidden = false; document.body.classList.add("kLock");
  tab = "play"; phase = "setup"; renderApp();
}
function closeDigital() { stopLoop(); clearTimers(); if (root) root.hidden = true; game = null; deal = null; }
var timers = [];
function later(fn, ms) { var id = setTimeout(function () { timers = timers.filter(function (x) { return x !== id; }); fn(); }, ms); timers.push(id); return id; }
function clearTimers() { timers.forEach(clearTimeout); timers = []; }
var toastT = null;
function kToast(msg) {
  var t = $(".kToast", root); if (!t) { t = el('<div class="kToast" role="status"></div>'); root.appendChild(t); }
  t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("show"); }, 2400);
}
function svgI(path, size) { return '<svg class="ico" width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>'; }
var P_PLUS = '<path d="M12 5v14M5 12h14"/>', P_CLOSE = '<path d="M6 6l12 12M18 6L6 18"/>', P_SWAP = '<path d="M7 4L3 8l4 4"/><path d="M3 8h13"/><path d="M17 20l4-4-4-4"/><path d="M21 16H8"/>';
function cues(size) {
  var blade = function (x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, w1 = 1.6, w2 = 0.35;
    return [x1 + nx * w1, y1 + ny * w1, x2 + nx * w2, y2 + ny * w2, x2 - nx * w2, y2 - ny * w2, x1 - nx * w1, y1 - ny * w1].map(function (v) { return v.toFixed(2); }).join(" "); };
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true"><polygon points="' + blade(3, 21, 20.5, 3.5) + '" fill="currentColor"/><polygon points="' + blade(21, 21, 3.5, 3.5) + '" fill="currentColor"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/></svg>';
}
function lens(size) { return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><line x1="15.3" y1="15.3" x2="21" y2="21" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'; }
function gear(size) {
  var t = ""; for (var i = 0; i < 8; i++) { var a = i / 8 * Math.PI * 2, x = 12 + 8 * Math.cos(a), y = 12 + 8 * Math.sin(a); t += '<rect x="-1.3" y="-1.5" width="2.6" height="3" rx=".7" fill="currentColor" transform="translate(' + x.toFixed(2) + ',' + y.toFixed(2) + ') rotate(' + (a * 180 / Math.PI + 90).toFixed(1) + ')"/>'; }
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true">' + t + '<circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/></svg>';
}
function av(ch, size, name) {
  var inner = ch && IMG[ch] ? '<img src="' + IMG[ch] + '" alt="" class="charImg"/>' : '<span class="avInitial">' + esc(String(name || "?").charAt(0).toUpperCase()) + '</span>';
  return '<span class="av" style="width:' + size + 'px;height:' + size + 'px"><span class="avClip">' + inner + '</span></span>';
}
function topBar(title, left, right) { return '<header class="topBar"><div class="tbSide">' + (left || "") + '</div><h1 class="tbTitle">' + title + '</h1><div class="tbSide tbRight">' + (right || "") + '</div></header>'; }
function hero() {
  return '<header class="hero kdHero"><button class="kdSwitch" data-act="gate">' + svgI(P_SWAP, 15) + 'IRL</button><div class="heroBadge">' + star(30, "currentColor") + '</div>' +
    '<h1 class="logo">Killer</h1><div class="logoSub"><span></span>Digital<span></span></div></header>';
}
function nav() {
  var ic = function (f, alt) { return KIT[f] ? KIT[f](24, "currentColor") : alt; };
  var items = [["play", "Jouer", ic("cues", cues(24))], ["legends", "Légendes", star(24, "currentColor")], ["help", "Aide", ic("search", lens(24))], ["settings", "Réglages", ic("gear", gear(24))]];
  return '<nav class="nav kdNav">' + items.map(function (it) {
    var on = tab === it[0];
    return '<button class="navBtn' + (on ? " on" : "") + '" data-tab="' + it[0] + '"' + (on ? ' aria-current="page"' : "") + '><span class="navIco">' + it[2] + '</span><span class="navLabel">' + it[1] + '</span></button>';
  }).join("") + '</nav>';
}
function renderApp() {
  if (phase === "game" && tab === "play") return;
  stopLoop();
  var header, body;
  if (tab === "legends") { header = topBar("Légendes"); body = renderLegends(); }
  else if (tab === "help") { header = topBar("Comment jouer"); body = renderHelp(); }
  else if (tab === "settings") { header = topBar("Réglages"); body = renderSettings(); }
  else if (phase === "deal") { header = topBar('<span class="tbLogo">Killer</span>', '<button class="iconBtn" data-act="setup" aria-label="Retour">' + ICON_BACK + '</button>'); body = renderDeal(); }
  else { header = hero(); body = renderSetup(); }
  var key = tab + ":" + phase + ":" + (tab === "legends" ? legTab : "") + ":" + (deal ? deal.idx : "");
  var still = key === lastKey; lastKey = key;
  var sc = $(".kdScroll", root), top = still && sc ? sc.scrollTop : 0;
  root.innerHTML = '<div class="kdScroll' + (still ? " still" : "") + '"><div class="shell">' + header + '<main class="screen">' + body + '</main></div></div>' + nav();
  if (top) $(".kdScroll", root).scrollTop = top;
  if (phase === "deal" && tab === "play") afterDealRender();
}

/* ---------- Jouer : nouvelle partie ---------- */
function knownNames() {
  var seen = {}, out = [], db = irlDb();
  var add = function (n) { if (n && !seen[n.toLowerCase()]) { seen[n.toLowerCase()] = true; out.push(n); } };
  Object.keys(store.wins).forEach(function (k) { add(store.wins[k].name); });
  if (db && db.history) db.history.slice().reverse().forEach(function (h) { (h.players || []).forEach(function (p) { add(p.name); }); });
  return out;
}
function renderSetup() {
  var r = store.roster, taken = {};
  r.forEach(function (p) { taken[p.name.toLowerCase()] = true; });
  var chips = knownNames().filter(function (n) { return !taken[n.toLowerCase()]; }).slice(0, 10).map(function (n) {
    return '<button class="chip" data-act="add-known" data-name="' + esc(n) + '"' + (r.length >= 8 ? " disabled" : "") + '>' + svgI(P_PLUS, 14) + esc(n) + '</button>'; }).join("");
  var rows = r.map(function (p, i) {
    return '<li class="pRow enter" style="--d:' + i * 30 + 'ms"><span class="pIdx">' + (i + 1) + '</span><span class="pName">' + esc(p.name) + '</span>' +
      '<button class="kdKind' + (p.bot ? " bot" : "") + '" data-act="kind" data-i="' + i + '">' + (p.bot ? ICON_BOT + "Ordi" : ICON_HUMAN + "Joueur") + '</button>' +
      '<button class="iconBtn" data-act="del" data-i="' + i + '" aria-label="Retirer ' + esc(p.name) + '">' + svgI(P_CLOSE, 18) + '</button></li>'; }).join("");
  var hasBot = r.some(function (p) { return p.bot; });
  return '<section class="panel setupPanel"><div class="panelHead"><h2 class="panelTitle">Nouvelle partie</h2>' + (r.length ? '<span class="countPill">' + r.length + ' joueur' + (r.length > 1 ? "s" : "") + '</span>' : "") + '</div>' +
    '<div class="field"><input class="input" id="kdName" value="' + esc(nameDraft) + '" placeholder="Nom du joueur" maxlength="14" enterkeyhint="done" autocapitalize="words" autocomplete="off" autocorrect="off" spellcheck="false"/>' +
    '<button class="addBtn" data-act="add-human" aria-label="Ajouter"' + (r.length >= 8 ? " disabled" : "") + '>' + svgI(P_PLUS, 22) + '</button></div>' +
    '<button class="kdBotAdd" data-act="add-bot"' + (r.length >= 8 ? " disabled" : "") + '>' + ICON_BOT + 'Ajouter l\'ordi</button>' +
    (chips ? '<div class="label">Habitués</div><div class="chips">' + chips + '</div>' : "") +
    (rows ? '<ul class="pList">' + rows + '</ul>' : "") +
    (r.length < 2 ? '<p class="hint">Ajoute au moins 2 joueurs, ou toi et l\'ordi.</p>' : "") +
    (hasBot ? '<div class="label">Niveau de l\'ordi</div><div class="seg small">' + Object.keys(K.LEVELS).map(function (k) {
      return '<button class="segBtn' + (store.level === k ? " on" : "") + '" data-level="' + k + '">' + K.LEVELS[k].label + '</button>'; }).join("") + '</div>' : "") +
    '</section>' +
    '<button class="btn btnPrimary btnLg" data-act="to-deal"' + (r.length >= 2 ? "" : " disabled") + '>Lancer la partie</button>';
}
function botName() {
  var used = store.roster.map(function (p) { return p.name.toLowerCase(); });
  for (var i = 0; i < BOT_NAMES.length; i++) if (used.indexOf(BOT_NAMES[i].toLowerCase()) < 0) return BOT_NAMES[i];
  return "Ordi " + (store.roster.length + 1);
}
function addPlayer(name, bot) {
  name = String(name || "").trim().slice(0, 14);
  if (!name) return;
  if (store.roster.length >= 8) return kToast("8 joueurs maximum");
  if (store.roster.some(function (p) { return p.name.toLowerCase() === name.toLowerCase(); })) return kToast(name + " est déjà dans la partie");
  store.roster.push({ name: name, bot: !!bot }); saveStore();
}
function startDeal() {
  if (store.roster.length < 2) return;
  var chars = K.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, store.roster.length);
  deal = { players: store.roster.map(function (p, i) { return { id: "p" + i, name: p.name, bot: p.bot ? store.level : null, char: null }; }), pool: chars, idx: 0, flipped: null };
  phase = "deal"; renderApp();
}

/* ---------- Pioche des persos ---------- */
function renderDeal() {
  var p = deal.players[deal.idx];
  if (!p) {
    return '<p class="lead center">Chacun a son perso pour la partie.</p><div class="dealGrid">' + deal.players.map(function (q, i) {
      return '<div class="dealt pop" style="animation-delay:' + (i * 0.09).toFixed(2) + 's"><div class="dealtCard"><div class="cardArtWrap">' + (KIT.cardArt ? KIT.cardArt(q.char, q.name, false) : cardFace(q.char, q.name)) + '</div></div></div>';
    }).join("") + '</div><button class="btn btnPrimary btnLg" data-act="start">C\'est parti</button>';
  }
  var steps = deal.players.map(function (q, i) { return '<span class="step' + (i < deal.idx ? " done" : (i === deal.idx ? " now" : "")) + '"></span>'; }).join("");
  var cards = deal.pool.map(function (c, i) {
    var up = deal.flipped === i;
    return '<button class="slot deal" data-act="pick-card" data-i="' + i + '" style="--d:' + i * 45 + 'ms" aria-label="Carte face cachée"' + (deal.flipped !== null ? " disabled" : "") + '>' +
      '<div class="cardPerspective"><div class="cardInner' + (up ? " up" : "") + '"><div class="cardFaceBase cardBackFace">' + (KIT.cardBack ? KIT.cardBack() : cardBack()) + '</div>' +
      '<div class="cardFaceBase cardFrontFace"><div class="cardArtWrap">' + (KIT.cardArt ? KIT.cardArt(c, null, false) : cardFace(c)) + '</div></div></div></div></button>';
  }).join("");
  return '<div class="dealHead"><div class="steps">' + steps + '</div><h2 class="dealWho">' + (p.bot ? esc(p.name) + " pioche sa carte" : "Au tour de " + esc(p.name) + " de choisir sa carte") + '</h2>' +
    '<p class="hint center">' + (p.bot ? "L'ordi choisit…" : "Touche une carte face cachée") + '</p></div><div class="cardGrid">' + cards + '</div>';
}
function afterDealRender() { var p = deal && deal.players[deal.idx]; if (p && p.bot && deal.flipped === null) later(function () { pickCard(Math.floor(Math.random() * deal.pool.length)); }, 1000); }
function pickCard(i) {
  if (!deal || deal.flipped !== null) return;
  var c = deal.pool[i], p = deal.players[deal.idx];
  deal.flipped = i; p.char = c;
  audio(); gunshot(); buzz([10, 30, 10]);
  var slot = $('.slot[data-i="' + i + '"] .cardInner', root); if (slot) slot.classList.add("up");
  $$(".slot.deal", root).forEach(function (b) { b.disabled = true; });
  later(function () {
    var ov = el('<div class="overlay heroOverlay kdHeroOv"><div class="rays" aria-hidden="true"></div><p class="spotKicker">' + esc(p.name) + '</p>' +
      '<div class="bigCard zoomIn">' + (KIT.cardArt ? KIT.cardArt(c, K.ANIMALS[c - 1], false) : cardFace(c, K.ANIMALS[c - 1])) + '</div>' +
      '<button class="btn btnPrimary heroBtn" data-act="deal-next">' + (deal.idx + 1 < deal.players.length ? "Continuer" : "Voir les persos") + '</button></div>');
    root.appendChild(ov);
    if (p.bot) later(dealNext, 1700);
  }, 550);
}
function dealNext() { if (!deal || deal.flipped === null) return; $$(".kdHeroOv", root).forEach(function (o) { o.remove(); }); deal.pool.splice(deal.flipped, 1); deal.flipped = null; deal.idx++; clearTimers(); renderApp(); }

/* ---------- Légendes ---------- */
function statList() { return Object.keys(store.wins).map(function (k) { return store.wins[k]; }).filter(function (s) { return s.w > 0; }).sort(function (a, b) { return (b.w - a.w) || a.name.localeCompare(b.name); }); }
function renderLegends() {
  var seg = '<div class="seg">' + [["mur", "Le Mur"], ["rank", "Classement"], ["world", "Mondial"]].map(function (x) {
    return '<button class="segBtn' + (legTab === x[0] ? " on" : "") + '" data-leg="' + x[0] + '">' + x[1] + '</button>'; }).join("") + '</div>';
  var list = statList(), body;
  if (legTab === "world") {
    body = '<div class="kdWorld enter"><div class="kdGlobe">' + star(54, "currentColor") + '</div><h3>Classement mondial</h3><p>Bientôt, avec le jeu en ligne : affronte des joueurs du monde entier et grimpe dans le classement.</p><span class="kdSoon">Bientôt</span></div>';
  } else if (!list.length) {
    body = '<div class="empty"><span class="emptyIco">' + star(40, "currentColor") + '</span><p>Personne au tableau pour l\'instant. Gagne une manche en digital pour y apparaître.</p></div>';
  } else if (legTab === "mur") {
    body = '<p class="lead center">Les meilleurs tireurs du Digital Mode.</p><div class="posterGrid">' + list.map(function (e, i) {
      var tilt = [-2.2, 1.8, -1.2, 2.4][(i + 1) % 4];
      return '<div class="poster enter" style="--tilt:' + tilt + 'deg;--d:' + Math.min(i, 10) * 50 + 'ms"><span class="posterPin"></span>' +
        (i === 0 ? '<span class="posterCrown">' + crown(14) + 'Roi du billard</span>' : "") + '<span class="posterHeading">Wanted</span><span class="posterRule"></span>' +
        '<span class="posterPortrait">' + (e.ch && IMG[e.ch] ? '<img src="' + IMG[e.ch] + '" alt="" class="charImg"/>' : '<span class="posterInitial">' + esc(e.name.charAt(0)) + '</span>') + '</span>' +
        '<span class="posterName">' + esc(e.name) + '</span><span class="posterBounty"><span class="pbLabel">Prime</span><span class="pbNum">' + e.w + '</span><span class="pbLabel">manche' + (e.w > 1 ? "s" : "") + '</span></span></div>';
    }).join("") + '</div>';
  } else {
    var podium = "";
    if (list.length >= 2) {
      podium = '<div class="podium">' + [1, 0, 2].filter(function (i) { return list[i]; }).map(function (i) {
        var e = list[i];
        return '<div class="podStep p' + (i + 1) + ' enter" style="--d:' + i * 90 + 'ms">' + av(e.ch, i === 0 ? 76 : 60, e.name) + '<span class="podName">' + esc(e.name) + '</span><span class="podBlock"><b>' + e.w + '</b><i>' + (i + 1) + '</i></span></div>';
      }).join("") + '</div>';
    }
    var rest = (list.length >= 2 ? list.slice(3) : list).map(function (e, j) {
      return '<li><div class="rRow enter" style="--d:' + j * 40 + 'ms"><span class="rank">' + (list.length >= 2 ? j + 4 : j + 1) + '</span>' + av(e.ch, 40, e.name) + '<span class="rName">' + esc(e.name) + '</span><span class="rVal">' + e.w + ' manche' + (e.w > 1 ? "s" : "") + '</span></div></li>';
    }).join("");
    body = '<p class="lead center">Classement aux manches gagnées en digital.</p>' + podium + (rest ? '<ul class="rList">' + rest + '</ul>' : "");
  }
  return seg + '<div class="subScreen">' + body + '</div>';
}

/* ---------- Aide ---------- */
var HELP = [
  ["Pour commencer", "Ajoute les joueurs (et l'ordi si tu veux), puis chacun pioche une carte : c'est son perso pour toute la partie. Tout le monde démarre avec 3 vies."],
  ["Qui joue ?", "Chaque tour, l'ordre est tiré au sort et chacun tire une fois. Une carte se retourne sur le nom de celui qui joue."],
  ["La règle", "Peu importe la boule : il faut en rentrer au moins une à son tour. Rien de rentré, ou la blanche dans un trou : tu perds une vie."],
  ["La casse", "Le premier tiré casse depuis derrière la ligne. Si rien ne tombe, il recasse tout de suite."],
  ["La boule 8", "Rentrer la 8 rend une vie. Quand il n'y a plus de boules, le triangle est remis avec une nouvelle 8."],
  ["Fin de la manche", "À 0 vie, tu es éliminé. Le dernier encore en vie remporte la manche, et entre au Mur des Légendes."],
  ["Viser et tirer", "Touche la table pour viser, affine avec la bande « Réglage fin », puis fais glisser la barre de puissance et relâche. Le bouton « Effet » donne du coulé ou du rétro."]
];
function renderHelp() {
  return HELP.map(function (h, i) {
    return '<section class="helpCard enter" style="--d:' + i * 35 + 'ms"><span class="helpNum">' + (i + 1) + '</span><div><h3 class="helpTitle">' + esc(h[0]) + '</h3><p class="helpText">' + esc(h[1]) + '</p></div></section>'; }).join("");
}

/* ---------- Réglages ---------- */
function setting(k) { return store.settings[k] !== false; }
function group(label, inner) { return '<section class="group"><div class="groupLabel">' + esc(label) + '</div><div class="groupCard">' + inner + '</div></section>'; }
function toggleRow(k, label, hint) {
  var on = setting(k);
  return '<div class="sRow"><div class="sText"><div class="sLabel">' + esc(label) + '</div>' + (hint ? '<div class="sHint">' + esc(hint) + '</div>' : "") + '</div>' +
    '<button class="toggle' + (on ? " on" : "") + '" role="switch" aria-checked="' + on + '" aria-label="' + esc(label) + '" data-toggle="' + k + '"><span></span></button></div>';
}
function renderSettings() {
  return group("Mode de jeu", '<div class="sRow"><div class="sText"><div class="sLabel">Digital Mode</div><div class="sHint">Passe à l\'IRL Mode pour jouer sur une vraie table.</div></div><button class="btn btnSmall" data-act="gate">Changer</button></div>') +
    group("Partie", toggleRow("guide", "Ligne de visée", "Montre où partent la boule touchée et la blanche.") +
      '<div class="sRow block"><div class="sText"><div class="sLabel">Niveau de l\'ordi</div></div><div class="seg small inRow">' + Object.keys(K.LEVELS).map(function (k) {
        return '<button class="segBtn' + (store.level === k ? " on" : "") + '" data-level="' + k + '">' + K.LEVELS[k].label + '</button>'; }).join("") + '</div></div>') +
    group("Confort", toggleRow("sound", "Sons", "Chocs des boules et coup de feu") + toggleRow("haptics", "Vibrations", "Retour au toucher")) +
    group("Mes données", '<div class="sRow"><div class="sText"><div class="sLabel">Statistiques digitales</div><div class="sHint">' + statList().length + ' joueur(s) au Mur · ' + (store.rounds || 0) + ' manche(s) jouée(s). Séparées de tes soirées IRL.</div></div></div>' +
      '<div class="sRow block">' + (confirmReset ? '<div class="confirm"><p class="hint">Effacer le Mur et le classement du Digital Mode ? Tes soirées IRL ne bougent pas.</p><div class="btnPair"><button class="btn btnDanger" data-act="reset-yes">Effacer</button><button class="btn btnSecondary" data-act="reset-no">Annuler</button></div></div>'
        : '<button class="btn btnText danger" data-act="reset-ask">Effacer les statistiques digitales</button>') + '</div>') +
    '<p class="kdVer">Killer · Digital Mode · v4.3</p>';
}
/* ---------- La partie ---------- */
var cv, ctx, felt = null, scale = 1, ox = 0, oy = 0, dpr = 1, raf = 0, lastT = 0;
var aim = -Math.PI / 2, power = 0, spin = 0, drag = null, bot = null, busy = false;
function startGame() {
  game = new K.Killer({ players: deal.players.map(function (p) { return { id: p.id, name: p.name, char: p.char, bot: p.bot }; }) });
  phase = "game"; tab = "play"; buildGame(); beginTurn(true);
}
function buildGame() {
  root.innerHTML = '<div class="kScreen kGame">' +
    '<header class="kTop"><button class="kIcon sm" data-act="quit" aria-label="Quitter">' + ICON_X + '</button><div class="kRound"><b></b><span></span></div><span class="kIcon sm ghost"></span></header>' +
    '<div class="kStrip"></div>' +
    '<div class="kTable"><canvas class="kCanvas" aria-label="Table de billard"></canvas><div class="kPop" aria-live="polite"></div></div>' +
    '<div class="kCtrl"><div class="kRow1"><button class="kSpin" data-act="spin" aria-label="Effet"><span class="ksBall"><i></i></span><small>Effet</small></button>' +
    '<div class="kFine" aria-label="Réglage fin de la visée"><span>Réglage fin</span></div></div>' +
    '<div class="kPower"><div class="kpFill"></div><span class="kpLbl">Glisse vers la droite, relâche pour tirer</span></div>' +
    '<div class="kSpinPop" hidden><p>Haut : la blanche suit (coulé). Bas : elle revient (rétro).</p><div class="kSpinBig"><i></i></div><button class="kBtn sm ghost" data-act="spin-reset">Sans effet</button></div></div>' +
    '</div>';
  cv = $(".kCanvas", root); ctx = cv.getContext("2d");
  bindGameInput(); renderHud(); resize(); startLoop();
  if (window.ResizeObserver) { var ro = new ResizeObserver(function () { if (phase === "game" && game) resize(); }); ro.observe($(".kTable", root)); }
}
function renderHud(fx) {
  if (!game) return;
  var rd = $(".kRound", root);
  if (rd) { rd.querySelector("b").textContent = "Manche " + game.round; rd.querySelector("span").textContent = game.isBreak ? "La casse" : "Tour " + game.tour; }
  var strip = $(".kStrip", root); if (!strip) return;
  var maxL = Math.max(3, Math.max.apply(null, game.players.map(function (p) { return p.lives; })));
  strip.innerHTML = game.players.map(function (p) {
    var cur = p.id === game.cur && game.phase !== "roundEnd", done = game.played && game.played.indexOf(p.id) >= 0;
    return '<div class="kChip' + (cur ? " cur" : "") + (p.out ? " out" : "") + (done && !p.out ? " done" : "") + (p.lives === 1 && !p.out ? " last" : "") + '" data-id="' + p.id + '">' +
      portrait(p.char, "kpChip") + '<span class="kcName">' + esc(p.name) + '</span>' + bullets(p.lives, Math.min(maxL, 6), fx && fx.id === p.id ? fx.kind : null) + (p.out ? '<span class="kcX">' + ICON_X + '</span>' : "") + '</div>';
  }).join("");
  var c = $(".kChip.cur", strip); if (c && c.scrollIntoView) { try { c.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); } catch (e) {} }
}
/* Annonce du tireur : une carte se retourne */
function beginTurn(first) {
  if (!game) return;
  busy = true; bot = null; spin = 0; drawSpinUi(); renderHud();
  var p = game.current(), last = p.lives === 1;
  var kicker = game.isBreak ? (first ? "La casse" : "Rien n'est tombé · on recasse") : "Tour " + game.tour;
  aim = aimToward();
  var ov = el('<div class="overlay spot kdSpot"><div class="rays" aria-hidden="true"></div><p class="spotKicker">' + esc(kicker) + '</p>' +
    '<div class="bigWrap' + (last ? " lastLife" : "") + '"><div class="bigCard zoomIn">' + (KIT.cardArt ? KIT.cardArt(p.char, null, false) : cardFace(p.char)) + '</div>' + (last ? '<span class="lastTag">Dernière balle !</span>' : "") + '</div>' +
    '<h2 class="spotName">' + esc(p.name) + '</h2>' +
    '<div class="spotTools"><div class="spotLives">' + bullets(p.lives) + '<span>' + p.lives + (p.lives > 1 ? " vies restantes" : " vie restante") + '</span></div></div>' +
    '<p class="spotHint">' + (p.bot ? "L'ordi se prépare…" : "Touche pour jouer") + '</p></div>');
  root.querySelector(".kGame").appendChild(ov);
  later(function () { gunshot(); buzz([8, 30, 8]); }, 250);
  var closed = false;
  var close = function () {
    if (closed) return; closed = true;
    ov.classList.add("closing"); later(function () { ov.remove(); }, 300);
    busy = false;
    if (!p.bot && game.ballInHand) showPop(game.kitchenOnly ? "Place la blanche derrière la ligne" : "Bille en main : déplace la blanche", "info", 2200);
  };
  ov.addEventListener("click", close);
  later(close, p.bot ? 1900 : 3200);
}
function showPop(text, kind, ms, sub) {
  var pop = $(".kPop", root); if (!pop) return;
  pop.className = "kPop " + (kind || "info");
  pop.innerHTML = '<b>' + esc(text) + '</b>' + (sub ? '<span>' + sub + '</span>' : "");
  void pop.offsetWidth; pop.classList.add("show");
  clearTimeout(pop._t); pop._t = setTimeout(function () { pop.classList.remove("show"); }, ms || 1500);
}
function chipFx(id, kind) {
  renderHud(kind === "down" || kind === "up" ? { id: id, kind: kind } : null);
  var c = $('.kChip[data-id="' + id + '"]', root); if (!c) return;
  c.classList.remove("fx-down", "fx-up"); void c.offsetWidth; c.classList.add(kind === "up" ? "fx-up" : "fx-down");
}
function afterShot(res) {
  if (res.delta < 0 || res.out) chipFx(res.id, "down"); else if (res.delta > 0) chipFx(res.id, "up"); else renderHud();
  var p = game.byId(res.id), wait = 1500;
  if (res.rebreak) { showPop("Rien à la casse", "info", 1300, "Tu recasses"); }
  else if (res.out) { showPop(p.name, "out", 2000, '<em class="stamp stampIn kdStamp">Éliminé</em>'); gunshot(); buzz([40, 50, 40]); wait = 2100; }
  else if (res.eight && res.delta > 0) { showPop("La 8 ! +1 vie", "eight", 1600, bullets(p.lives)); blip(660, 0.15, 0.2); blip(880, 0.25, 0.2, "sine", null, 0.12); }
  else if (res.eight) { showPop("La 8… mais la blanche aussi", "info", 1600, bullets(p.lives)); }
  else if (res.delta < 0) { showPop(res.scratch ? "Blanche dans le trou" : "Ratée", "ko", 1500, "−1 vie " + bullets(p.lives)); gunshot(); buzz(40); }
  else { showPop(res.potted.length > 1 ? res.potted.length + " boules !" : "Rentrée !", "ok", 1200); wait = 1250; }
  if (res.rerack) later(function () { showPop("Plus de boules : nouveau triangle", "info", 1400); }, wait - 100), wait += 1300;
  if (game.phase === "roundEnd") later(showRoundEnd, wait + 200);
  else later(function () { beginTurn(false); }, wait);
}
function showRoundEnd() {
  if (!game) return;
  var w = game.byId(game.winner);
  game.players.forEach(function (p) {
    var k = p.name.toLowerCase(), rec = store.wins[k] || { name: p.name, w: 0, played: 0 };
    rec.played = (rec.played || 0) + 1; rec.name = p.name; if (!rec.ch) rec.ch = p.char;
    if (p.id === w.id) { rec.w++; rec.ch = p.char; }
    store.wins[k] = rec;
  });
  store.rounds = (store.rounds || 0) + 1; saveStore();
  var table = game.players.slice().sort(function (a, b) { return b.wins - a.wins; }).map(function (p, i) {
    return '<li class="enter' + (p.id === w.id ? " win" : "") + '" style="--d:' + (500 + i * 60) + 'ms">' + portrait(p.char, "xs") + '<span>' + esc(p.name) + '</span><b>' + p.wins + '</b></li>'; }).join("");
  var ov = el('<div class="overlay winBg kdWin">' + (KIT.confetti ? KIT.confetti() : "") +
    '<div class="winCard pop">' + (KIT.corners ? KIT.corners() : "") +
    '<div class="winAvWrap"><div class="rays small" aria-hidden="true"></div><span class="av winAv" style="width:112px;height:112px"><span class="avClip">' + (IMG[w.char] ? '<img src="' + IMG[w.char] + '" alt="" class="charImg"/>' : "") + '</span><span class="avCrown">' + crown(46) + '</span></span></div>' +
    '<h2 class="winName">' + esc(w.name) + '</h2><p class="winSub">remporte la manche ' + game.round + '</p>' +
    '<ol class="kScore">' + table + '</ol>' +
    '<button class="btn btnPrimary btnLg" data-act="next-round">Manche suivante</button><button class="btn btnText" data-act="end-night">Terminer la partie</button></div></div>');
  root.querySelector(".kGame").appendChild(ov);
  gunshot(); blip(523, 0.18, 0.2, "sine", null, 0.15); blip(659, 0.18, 0.2, "sine", null, 0.3); blip(784, 0.35, 0.22, "sine", null, 0.45); buzz([30, 60, 30]);
}
function quitAsk() {
  if (!game) return backToSetup();
  root.querySelector(".kGame").appendChild(el('<div class="kModal"><div class="kModalIn"><h2>Quitter la partie&nbsp;?</h2><p>La manche en cours ne sera pas comptée.</p>' +
    '<div class="kBtns"><button class="kBtn danger" data-act="quit-yes">Quitter</button><button class="kBtn ghost" data-act="quit-no">Continuer</button></div></div></div>'));
}

/* ---------- Table ---------- */
function resize() {
  var box = $(".kTable", root); if (!box || !cv) return;
  var tw = W + 2 * RAIL, th = L + 2 * RAIL;
  scale = Math.min(box.clientWidth / tw, box.clientHeight / th);
  var cw = Math.floor(tw * scale), ch = Math.floor(th * scale);
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  cv.style.width = cw + "px"; cv.style.height = ch + "px"; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  ox = RAIL * scale; oy = RAIL * scale; felt = drawFelt(cw, ch);
}
function U(v) { return v * scale; }
function drawFelt(cw, ch) {
  var c = document.createElement("canvas"); c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr);
  var x = c.getContext("2d"); x.scale(dpr, dpr); paintTable(x, { s: scale, ox: ox, oy: oy }, cw, ch);
  return c;
}
/* La table : noyer, filet de laiton, tapis vert profond sous une lampe chaude, poches cerclées de laiton */
function seeded(n) { return function () { n = (n * 9301 + 49297) % 233280; return n / 233280; }; }
function paintTable(x, v, cw, ch) {
  var s = v.s, OX = v.ox, OY = v.oy, u = function (k) { return k * s; };
  var fx = OX - u(RAIL), fy = OY - u(RAIL), fw = u(W + 2 * RAIL), fh = u(L + 2 * RAIL), rad = u(28);
  // ombre portée et cadre en noyer
  x.save(); x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = u(30); x.shadowOffsetY = u(10);
  roundRect(x, fx, fy, fw, fh, rad); x.fillStyle = "#2c1608"; x.fill(); x.restore();
  var wood = x.createLinearGradient(fx, 0, fx + fw, 0);
  wood.addColorStop(0, "#2a1406"); wood.addColorStop(0.12, "#4f2a10"); wood.addColorStop(0.5, "#5c3214"); wood.addColorStop(0.88, "#4f2a10"); wood.addColorStop(1, "#2a1406");
  roundRect(x, fx, fy, fw, fh, rad); x.fillStyle = wood; x.fill();
  // veinage
  x.save(); roundRect(x, fx, fy, fw, fh, rad); x.clip();
  var rnd = seeded(7); x.lineWidth = Math.max(0.5, u(0.9));
  for (var i = 0; i < 70; i++) {
    var gx = fx + rnd() * fw, amp = u(2 + rnd() * 5), ph = rnd() * 6;
    x.strokeStyle = rnd() < 0.5 ? "rgba(0,0,0,.10)" : "rgba(255,205,140,.05)";
    x.beginPath(); for (var y = fy; y <= fy + fh; y += u(14)) { var xx = gx + Math.sin(y / u(60) + ph) * amp; if (y === fy) x.moveTo(xx, y); else x.lineTo(xx, y); } x.stroke();
  }
  x.restore();
  // biseau et filet de laiton
  x.lineWidth = 1; x.strokeStyle = "rgba(255,214,150,.22)"; roundRect(x, fx + 0.5, fy + 0.5, fw - 1, fh - 1, rad); x.stroke();
  var brass = x.createLinearGradient(0, fy, 0, fy + fh); brass.addColorStop(0, "#f3d58a"); brass.addColorStop(0.5, "#b98a35"); brass.addColorStop(1, "#f0cf7f");
  x.strokeStyle = brass; x.lineWidth = Math.max(1, u(1.6)); roundRect(x, fx + u(9), fy + u(9), fw - u(18), fh - u(18), rad * 0.72); x.stroke();
  // bandes (cushions)
  var cushionPad = u(13);
  roundRect(x, OX - cushionPad, OY - cushionPad, u(W) + cushionPad * 2, u(L) + cushionPad * 2, u(6)); x.fillStyle = "#0d3227"; x.fill();
  // tapis + lumière de lampe
  var felt = x.createRadialGradient(OX + u(W / 2), OY + u(L * 0.46), u(40), OX + u(W / 2), OY + u(L / 2), u(L * 0.62));
  felt.addColorStop(0, "#22705a"); felt.addColorStop(0.55, "#185544"); felt.addColorStop(1, "#0c3328");
  x.fillStyle = felt; x.fillRect(OX, OY, u(W), u(L));
  var lamp = x.createRadialGradient(OX + u(W / 2), OY + u(L / 2), 0, OX + u(W / 2), OY + u(L / 2), u(L * 0.5));
  lamp.addColorStop(0, "rgba(255,214,140,.12)"); lamp.addColorStop(1, "rgba(255,214,140,0)");
  x.fillStyle = lamp; x.fillRect(OX, OY, u(W), u(L));
  // grain du tapis
  var r2 = seeded(3); x.fillStyle = "rgba(255,255,255,.025)";
  for (var k = 0; k < 900; k++) x.fillRect(OX + r2() * u(W), OY + r2() * u(L), 1, 1);
  // liseré lumineux au bord des bandes
  x.strokeStyle = "rgba(255,255,255,.07)"; x.lineWidth = 1; x.strokeRect(OX + 0.5, OY + 0.5, u(W) - 1, u(L) - 1);
  // emblème au centre
  x.save(); x.globalAlpha = 0.09; x.translate(OX + u(W / 2), OY + u(L / 2));
  x.fillStyle = "#F4CF75"; x.font = u(58) + "px Sancreek, Rye, serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("Killer", 0, u(6));
  x.lineWidth = Math.max(1, u(1.5)); x.strokeStyle = "#F4CF75"; x.beginPath(); x.arc(0, 0, u(118), 0, 7); x.stroke();
  x.restore();
  // ligne de casse (pointillés) et mouche
  x.save(); x.setLineDash([u(6), u(8)]); x.strokeStyle = "rgba(255,240,210,.16)"; x.lineWidth = 1;
  x.beginPath(); x.moveTo(OX, OY + u(K.HEAD_Y)); x.lineTo(OX + u(W), OY + u(K.HEAD_Y)); x.stroke(); x.restore();
  x.fillStyle = "rgba(255,240,210,.28)"; x.beginPath(); x.arc(OX + u(K.FOOT.x), OY + u(K.FOOT.y), Math.max(1.2, u(3)), 0, 7); x.fill();
  // mouches en nacre
  var dia = function (cx, cy) { var a = Math.max(1.3, u(4.2)); x.beginPath(); x.moveTo(cx, cy - a); x.lineTo(cx + a * 0.62, cy); x.lineTo(cx, cy + a); x.lineTo(cx - a * 0.62, cy); x.closePath(); x.fillStyle = "#f3e9d2"; x.fill(); x.strokeStyle = "rgba(185,138,53,.9)"; x.lineWidth = 0.6; x.stroke(); };
  for (var d = 1; d < 4; d++) { dia(OX + u(W * d / 4), OY - u(31)); dia(OX + u(W * d / 4), OY + u(L + 31)); }
  for (var e = 1; e < 8; e++) { if (e === 4) continue; dia(OX - u(31), OY + u(L * e / 8)); dia(OX + u(W + 31), OY + u(L * e / 8)); }
  // poches : coque en laiton, cuir, trou
  K.POCKETS.forEach(function (p) {
    var px = OX + u(p.x), py = OY + u(p.y), pr = u(p.r);
    var g1 = x.createLinearGradient(px - pr, py - pr, px + pr, py + pr); g1.addColorStop(0, "#f6dc95"); g1.addColorStop(0.5, "#b07e2c"); g1.addColorStop(1, "#e9c46a");
    x.beginPath(); x.arc(px, py, pr + u(7), 0, 7); x.fillStyle = g1; x.fill();
    x.beginPath(); x.arc(px, py, pr + u(3.5), 0, 7); x.fillStyle = "#1a0c04"; x.fill();
    var g2 = x.createRadialGradient(px, py - pr * 0.2, pr * 0.1, px, py, pr + u(2)); g2.addColorStop(0, "#000"); g2.addColorStop(0.8, "#050302"); g2.addColorStop(1, "#2a160a");
    x.beginPath(); x.arc(px, py, pr + u(1), 0, 7); x.fillStyle = g2; x.fill();
  });
}
function shade(hex, amt) {
  var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  var f = function (c) { return Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt))); };
  return "rgb(" + f(r) + "," + f(g) + "," + f(b) + ")";
}
/* Bille : ombre de contact, volume, bande, pastille, reflet */
function drawBall(x, b, px, py, r) {
  var sh = x.createRadialGradient(px + r * 0.3, py + r * 0.45, r * 0.2, px + r * 0.3, py + r * 0.45, r * 1.25);
  sh.addColorStop(0, "rgba(0,0,0,.45)"); sh.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = sh; x.beginPath(); x.arc(px + r * 0.3, py + r * 0.45, r * 1.25, 0, 7); x.fill();
  var base = b.n === 0 ? "#f7f2e6" : b.n > 8 ? "#f7f2e6" : ballColor(b.n);
  x.save(); x.beginPath(); x.arc(px, py, r, 0, 7); x.clip();
  var bg = x.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.05, px, py, r * 1.05);
  bg.addColorStop(0, shade(base, 0.35)); bg.addColorStop(0.55, base); bg.addColorStop(1, shade(base, -0.55));
  x.fillStyle = bg; x.fillRect(px - r, py - r, 2 * r, 2 * r);
  if (b.n > 8) {
    var col = ballColor(b.n), sg = x.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.05, px, py, r * 1.05);
    sg.addColorStop(0, shade(col, 0.3)); sg.addColorStop(0.55, col); sg.addColorStop(1, shade(col, -0.55));
    x.fillStyle = sg; x.beginPath(); x.ellipse(px, py, r * 1.2, r * 0.56, 0, 0, 7); x.fill();
  }
  if (b.n && r >= 4.5) {
    x.beginPath(); x.arc(px - r * 0.06, py - r * 0.07, r * 0.42, 0, 7); x.fillStyle = "#fbf7ec"; x.fill();
    if (r >= 7) { x.fillStyle = "#151515"; x.font = "700 " + Math.round(r * 0.58) + "px 'Barlow Condensed', Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(b.n), px - r * 0.06, py - r * 0.03); }
  }
  var rim = x.createRadialGradient(px, py, r * 0.6, px, py, r); rim.addColorStop(0, "rgba(0,0,0,0)"); rim.addColorStop(1, "rgba(0,0,0,.28)");
  x.fillStyle = rim; x.fillRect(px - r, py - r, 2 * r, 2 * r);
  x.restore();
  x.fillStyle = "rgba(255,255,255,.9)"; x.beginPath(); x.ellipse(px - r * 0.36, py - r * 0.42, r * 0.24, r * 0.15, -0.6, 0, 7); x.fill();
  x.fillStyle = "rgba(255,240,215,.22)"; x.beginPath(); x.arc(px - r * 0.2, py - r * 0.25, r * 0.55, 0, 7); x.fill();
  if (b.n === 8 && r >= 4.5) { x.beginPath(); x.arc(px, py, r + Math.max(1.5, r * 0.18), 0, 7); x.strokeStyle = "rgba(244,207,117,.5)"; x.lineWidth = 1.2; x.stroke(); }
}
/* Queue : flèche en érable, bagues, crosse en ébène */
function drawCue(x, cx, cy, a, pw, s) {
  var dx = Math.cos(a), dy = Math.sin(a), r = R * s;
  var pull = s * (10 + pw * 90), start = r + pull, len = s * 470;
  var sx = cx - dx * start, sy = cy - dy * start, ex = cx - dx * (start + len), ey = cy - dy * (start + len);
  x.save(); x.lineCap = "round";
  x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = Math.max(2, s * 9); x.beginPath(); x.moveTo(sx + s * 6, sy + s * 9); x.lineTo(ex + s * 6, ey + s * 9); x.stroke();
  var grad = x.createLinearGradient(sx, sy, ex, ey);
  grad.addColorStop(0, "#5aa0c8"); grad.addColorStop(0.012, "#5aa0c8"); grad.addColorStop(0.016, "#f4ecda"); grad.addColorStop(0.04, "#f4ecda"); grad.addColorStop(0.045, "#ead3a0");
  grad.addColorStop(0.6, "#d0a663"); grad.addColorStop(0.62, "#E0B252"); grad.addColorStop(0.635, "#1a0d05"); grad.addColorStop(0.66, "#E0B252"); grad.addColorStop(0.675, "#2a140a");
  grad.addColorStop(0.9, "#1b0e06"); grad.addColorStop(0.92, "#E0B252"); grad.addColorStop(0.935, "#120904"); grad.addColorStop(1, "#120904");
  x.strokeStyle = grad; x.lineWidth = Math.max(1.6, s * 7); x.beginPath(); x.moveTo(sx, sy); x.lineTo(ex, ey); x.stroke();
  x.strokeStyle = "rgba(255,255,255,.22)"; x.lineWidth = Math.max(0.5, s * 1.6); x.beginPath(); x.moveTo(sx - dy * s * 1.5, sy + dx * s * 1.5); x.lineTo(ex - dy * s * 1.5, ey + dx * s * 1.5); x.stroke();
  x.restore();
}
function humanTurn() { return game && !busy && game.phase === "aim" && !game.current().bot; }
function draw(now) {
  var x = ctx; x.setTransform(dpr, 0, 0, dpr, 0, 0);
  var cw = cv.width / dpr, ch = cv.height / dpr; x.clearRect(0, 0, cw, ch);
  if (felt) x.drawImage(felt, 0, 0, cw, ch);
  var g = game, cue = g.cue(), cx = ox + U(cue.x), cy = oy + U(cue.y), r = U(R);
  if (g.phase === "aim" && g.ballInHand && g.kitchenOnly) { x.fillStyle = "rgba(224,178,82,.08)"; x.fillRect(ox, oy + U(K.HEAD_Y), U(W), U(L - K.HEAD_Y)); }
  g.balls.forEach(function (b) { if (!b.potted && b.n !== 0) drawBall(x, b, ox + U(b.x), oy + U(b.y), r); });
  if (!cue.potted) drawBall(x, cue, cx, cy, r);
  if (g.phase === "aim" && g.ballInHand && !g.current().bot && !busy) {
    x.beginPath(); x.arc(cx, cy, r * 1.9, 0, 7); x.strokeStyle = "rgba(244,207,117," + (0.45 + 0.3 * Math.sin(now / 200)) + ")"; x.lineWidth = 2; x.setLineDash([4, 4]); x.stroke(); x.setLineDash([]);
  }
  if (g.phase === "aim" && !cue.potted && (bot || (!g.current().bot && !busy))) drawAim(x, cx, cy, bot ? bot.angle : aim, bot ? bot.power : power, !!bot);
}
function drawAim(x, cx, cy, a, pw, isBot) {
  var g = game, cue = g.cue(), hit = K.castAim(g.balls, cue.x, cue.y, a), dx = Math.cos(a), dy = Math.sin(a), r = U(R);
  if (!isBot && setting("guide")) {
    x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(cx + dx * r, cy + dy * r); x.lineTo(ox + U(hit.gx), oy + U(hit.gy)); x.stroke();
    x.beginPath(); x.arc(ox + U(hit.gx), oy + U(hit.gy), r, 0, 7); x.strokeStyle = "rgba(255,255,255,.9)"; x.stroke();
    if (hit.ball) {
      var bx = ox + U(hit.ball.x), by = oy + U(hit.ball.y), len = U(40 + 140 * Math.max(0.15, hit.dot));
      x.strokeStyle = hit.ball.n === 8 ? "rgba(244,207,117,.95)" : "rgba(255,255,255,.85)"; x.lineWidth = 1.6;
      x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + hit.nx * len, by + hit.ny * len); x.stroke();
      var tl = Math.sqrt(hit.tx * hit.tx + hit.ty * hit.ty);
      if (tl > 0.05) { x.strokeStyle = "rgba(255,255,255,.32)"; x.lineWidth = 1; x.beginPath(); x.moveTo(ox + U(hit.gx), oy + U(hit.gy)); x.lineTo(ox + U(hit.gx + hit.tx * 70), oy + U(hit.gy + hit.ty * 70)); x.stroke(); }
    }
  }
  drawCue(x, cx, cy, a, pw, scale);
}
function startLoop() { stopLoop(); lastT = performance.now(); raf = requestAnimationFrame(frame); }
function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!game || phase !== "game") return;
  var dt = Math.min(0.033, (now - lastT) / 1000); lastT = now;
  if (game.phase === "moving") { game.update(dt, FX); if (game.phase !== "moving") { busy = true; afterShot(game.last); } }
  if (bot && bot.step) bot.step(now);
  maybeBot();
  draw(now);
}
function aimToward() {
  var c = game.cue(), t = game.onTable().sort(function (a, b) { return Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y); })[0];
  return t ? Math.atan2(t.y - c.y, t.x - c.x) : aim;
}

/* ---------- Commandes ---------- */
function tablePoint(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale }; }
function bindGameInput() {
  cv.addEventListener("pointerdown", function (e) {
    if (!humanTurn()) return;
    audio(); e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    var p = tablePoint(e), c = game.cue();
    if (game.ballInHand && Math.hypot(p.x - c.x, p.y - c.y) < R * 3.4) { drag = { kind: "cue", dx: c.x - p.x, dy: c.y - p.y }; return; }
    drag = { kind: "aim" };
    if (Math.hypot(p.x - c.x, p.y - c.y) > R) aim = Math.atan2(p.y - c.y, p.x - c.x);
  });
  cv.addEventListener("pointermove", function (e) {
    if (!drag || !humanTurn()) return;
    var p = tablePoint(e), c = game.cue();
    if (drag.kind === "cue") game.placeCue(p.x + drag.dx, p.y + drag.dy);
    else if (Math.hypot(p.x - c.x, p.y - c.y) > R) aim = Math.atan2(p.y - c.y, p.x - c.x);
  });
  var end = function () { drag = null; }; cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);

  var fine = $(".kFine", root), fx0 = null, shift = 0;
  fine.addEventListener("pointerdown", function (e) { if (!humanTurn()) return; fx0 = e.clientX; try { fine.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); });
  fine.addEventListener("pointermove", function (e) { if (fx0 === null) return; var d = e.clientX - fx0; fx0 = e.clientX; aim += d * 0.0018; shift += d; fine.style.backgroundPosition = shift + "px 0"; });
  var fend = function () { fx0 = null; }; fine.addEventListener("pointerup", fend); fine.addEventListener("pointercancel", fend);

  var pw = $(".kPower", root), fill = $(".kpFill", root), px0 = null;
  var setP = function (v) { power = v; fill.style.transform = "scaleX(" + v + ")"; pw.classList.toggle("hot", v > 0.85); };
  pw.addEventListener("pointerdown", function (e) { if (!humanTurn() || game.cue().potted) return; audio(); px0 = e.clientX; try { pw.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); pw.classList.add("drag"); });
  pw.addEventListener("pointermove", function (e) { if (px0 === null) return; setP(Math.max(0, Math.min(1, (e.clientX - px0) / (pw.getBoundingClientRect().width * 0.78)))); });
  var pend = function () {
    if (px0 === null) return; px0 = null; pw.classList.remove("drag");
    var p = power; setP(0);
    if (p < 0.02 || !humanTurn()) return;
    hideSpin();
    if (game.shoot(aim, p, spin) === "ok") { FX.cue(p); spin = 0; drawSpinUi(); }
  };
  pw.addEventListener("pointerup", pend); pw.addEventListener("pointercancel", pend);

  var big = $(".kSpinBig", root);
  big.addEventListener("pointerdown", function (e) {
    var r = big.getBoundingClientRect(), y = (e.clientY - r.top - r.height / 2) / (r.height / 2 * 0.8);
    spin = Math.max(-1, Math.min(1, -y)); if (Math.abs(spin) < 0.12) spin = 0; drawSpinUi(); buzz(8);
  });
}
function drawSpinUi() {
  if (!root) return;
  $$(".kSpinBig i", root).forEach(function (i) { i.style.transform = "translate(-50%,-50%) translateY(" + (-spin * 34) + "px)"; });
  $$(".ksBall i", root).forEach(function (i) { i.style.transform = "translate(-50%,-50%) translateY(" + (-spin * 7) + "px)"; });
  var b = $(".kSpin small", root); if (b) b.textContent = spin > 0 ? "Coulé" : spin < 0 ? "Rétro" : "Effet";
}
function toggleSpin() { var p = $(".kSpinPop", root); if (p) p.hidden = !p.hidden; }
function hideSpin() { var p = $(".kSpinPop", root); if (p) p.hidden = true; }

/* ---------- L'ordi ---------- */
function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
function maybeBot() {
  if (bot || busy || !game || game.phase !== "aim") return;
  var p = game.current(); if (!p.bot) return;
  bot = { angle: aim, power: 0, step: null };
  var t0 = performance.now();
  bot.step = function (now) { if (now - t0 > 400) { bot.step = null; think(); } };
}
function think() {
  var plan = K.planBotShot(game, game.current().bot);
  var c = game.cue(), from = { x: c.x, y: c.y }, a0 = bot.angle, t0 = performance.now();
  var da = Math.atan2(Math.sin(plan.angle - a0), Math.cos(plan.angle - a0)), placed = false;
  bot.step = function (now) {
    var t = (now - t0) / 1000, lead = plan.cue ? 0.5 : 0;
    if (plan.cue && t < lead) { var k = ease(t / lead); c.x = from.x + (plan.cue.x - from.x) * k; c.y = from.y + (plan.cue.y - from.y) * k; return; }
    if (plan.cue && !placed) { placed = true; c.x = from.x; c.y = from.y; if (!game.placeCue(plan.cue.x, plan.cue.y)) game.freeCueSpot(); }
    var ta = t - lead;
    if (ta < 0.8) { bot.angle = a0 + da * ease(Math.max(0, ta) / 0.8); return; }
    bot.angle = plan.angle;
    if (ta < 1.35) { bot.power = plan.power * ease((ta - 0.8) / 0.55); return; }
    var res = game.shoot(plan.angle, plan.power, plan.spin);
    aim = plan.angle; bot = null;
    if (res === "ok") FX.cue(plan.power);
  };
}

/* ---------- Clics ---------- */
function backToSetup() { stopLoop(); clearTimers(); game = null; deal = null; phase = "setup"; tab = "play"; renderApp(); }
function bindRoot() {
  root.addEventListener("click", function (e) {
    var t = e.target.closest("[data-act],[data-level],[data-tab],[data-leg],[data-toggle]"); if (!t || t.disabled) return;
    audio();
    if (t.hasAttribute("data-tab")) { var nt = t.getAttribute("data-tab"); if (nt !== tab) { tab = nt; confirmReset = false; renderApp(); var sc = $(".kdScroll", root); if (sc) sc.scrollTop = 0; } return; }
    if (t.hasAttribute("data-leg")) { legTab = t.getAttribute("data-leg"); renderApp(); return; }
    if (t.hasAttribute("data-level")) { store.level = t.getAttribute("data-level"); saveStore(); $$("[data-level]", root).forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-level") === store.level); }); return; }
    if (t.hasAttribute("data-toggle")) { var k = t.getAttribute("data-toggle"); store.settings[k] = !setting(k); saveStore(); renderApp(); return; }
    var act = t.getAttribute("data-act"), i = Number(t.getAttribute("data-i"));
    if (act === "gate") showGate();
    else if (act === "add-human") { var inp = $("#kdName", root); addPlayer(inp ? inp.value : nameDraft); nameDraft = ""; renderApp(); var ni = $("#kdName", root); if (ni) ni.focus(); }
    else if (act === "add-known") { addPlayer(t.getAttribute("data-name")); renderApp(); }
    else if (act === "add-bot") { addPlayer(botName(), true); renderApp(); }
    else if (act === "kind") { var p = store.roster[i]; if (p) { p.bot = !p.bot; saveStore(); renderApp(); } }
    else if (act === "del") { store.roster.splice(i, 1); saveStore(); renderApp(); }
    else if (act === "to-deal") startDeal();
    else if (act === "setup") { clearTimers(); deal = null; phase = "setup"; renderApp(); }
    else if (act === "pick-card") pickCard(i);
    else if (act === "deal-next") dealNext();
    else if (act === "start") startGame();
    else if (act === "quit") quitAsk();
    else if (act === "quit-yes") backToSetup();
    else if (act === "quit-no") $$(".kModal", root).forEach(function (m) { m.remove(); });
    else if (act === "next-round") { $$(".kdWin", root).forEach(function (m) { m.remove(); }); game.startRound(); beginTurn(true); }
    else if (act === "end-night") { backToSetup(); kToast("Partie terminée : les manches sont au Mur des Légendes"); }
    else if (act === "spin") toggleSpin();
    else if (act === "spin-reset") { spin = 0; drawSpinUi(); }
    else if (act === "reset-ask") { confirmReset = true; renderApp(); }
    else if (act === "reset-no") { confirmReset = false; renderApp(); }
    else if (act === "reset-yes") { store.wins = {}; store.rounds = 0; confirmReset = false; saveStore(); renderApp(); kToast("Statistiques digitales effacées"); }
  });
  root.addEventListener("input", function (e) { if (e.target.id === "kdName") nameDraft = e.target.value; });
  root.addEventListener("keydown", function (e) { if (e.target.id === "kdName" && e.key === "Enter") { e.preventDefault(); addPlayer(e.target.value); nameDraft = ""; renderApp(); var ni = $("#kdName", root); if (ni) ni.focus(); } });
}

/* ---------- Démarrage ---------- */
window.addEventListener("resize", function () { if (phase === "game" && game) resize(); });
window.KillerModes = { showGate: showGate, openDigital: openDigital };
window.KillerDigital = { get game() { return game; }, get deal() { return deal; }, startGame: startGame, backToSetup: backToSetup };
showGate();
})();
