/* Killer — page d'accueil (IRL / Digital) et Digital Mode : le Killer sur le téléphone, mêmes persos, mêmes vies. */
(function () {
"use strict";
var K = window.KillerCore;
var W = K.W, L = K.L, R = K.R, RAIL = 36;
var STORE = "killer_digital_v1", LASTMODE = "killer_mode_last";
var IMG = window.CHAR_IMAGES || {};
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
  return { roster: roster.slice(0, 8), level: K.LEVELS[d.level] ? d.level : "normal", wins: d.wins && typeof d.wins === "object" ? d.wins : {}, rounds: d.rounds || 0 };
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
function soundOn() { var db = irlDb(); return !(db && db.settings && db.settings.sound === false); }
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
  pot: function () { blip(420, 0.22, 0.2, "sine", 110); blip(260, 0.08, 0.1, "triangle", null, 0.12); vibrate(14); },
  cue: function (p) { blip(900, 0.05, 0.12 + p * 0.25, "square", 300); vibrate(10); }
};

/* ---------- Dessins partagés avec l'IRL ---------- */
function bullet(spent) {
  return '<svg class="kBullet' + (spent ? " spent" : "") + '" width="9" height="20" viewBox="0 0 9 20" aria-hidden="true"><path d="M4.5 0.6C2.3 2.4 1.2 4.6 1.2 7.2V8h6.6v-.8C7.8 4.6 6.7 2.4 4.5.6z" class="bTip"/>' +
    '<rect x="1" y="8.4" width="7" height="9.6" rx=".8" class="bCase"/><rect x=".5" y="17.6" width="8" height="1.9" rx=".6" class="bRim"/></svg>';
}
function bullets(n, max) { var s = ""; max = Math.max(max || 3, n); for (var i = 0; i < max; i++) s += bullet(i >= n); return '<span class="kBullets">' + s + '</span>'; }
function star(size, color) {
  var pts = [];
  for (var i = 0; i < 12; i++) { var r = i % 2 === 0 ? 11 : 5.2, a = -Math.PI / 2 + i * Math.PI / 6; pts.push((12 + r * Math.cos(a)).toFixed(2) + "," + (12 + r * Math.sin(a)).toFixed(2)); }
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" aria-hidden="true"><polygon points="' + pts.join(" ") + '" fill="' + color + '"/><circle cx="12" cy="12" r="2.6" fill="rgba(0,0,0,.35)"/></svg>';
}
function crown(size) {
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
    '<section class="gPanel dig" aria-label="Digital Mode"><div class="gArt"><div class="gScreen"><canvas class="gDemo" aria-hidden="true"></canvas>' +
    '<span class="gBubble b1">' + portrait(4) + bullets(3) + '</span><span class="gBubble b2">' + portrait(6) + bullets(1) + '</span></div></div>' +
    '<div class="gCopy"><p class="gKicker">Digital Mode</p><h2>Le Killer sur ton téléphone</h2><p class="gText">Mêmes persos, mêmes vies. Vise, tire, rentre une boule à chaque tour… ou perds une cartouche.</p>' +
    '<ul class="gChips"><li>Contre l\'ordi</li><li>À plusieurs</li><li>La 8 = +1 vie</li><li class="soon">En ligne bientôt</li></ul>' +
    '<button class="gCta" data-mode="digital"><span>Jouer en digital</span></button></div></section>' +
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
  var ctx = cv.getContext("2d"), state = null, wait = 0, last = performance.now();
  var reset = function () {
    var g = new K.Killer({ players: [{ name: "a" }, { name: "b" }] });
    g.balls[0].x = W / 2 + (Math.random() - 0.5) * 80; g.balls[0].y = L * 0.82;
    var ang = Math.atan2(K.FOOT.y - g.balls[0].y, W / 2 - g.balls[0].x) + (Math.random() - 0.5) * 0.02;
    g.balls[0].vx = Math.cos(ang) * 2500; g.balls[0].vy = Math.sin(ang) * 2500;
    state = g.balls; wait = 0;
  };
  reset();
  var loop = function (now) {
    gateDemo = requestAnimationFrame(loop);
    var dt = Math.min(0.033, (now - last) / 1000); last = now;
    if (gate.hidden || gate.getAttribute("data-mode") !== "1" && (parseFloat(gate.style.getPropertyValue("--t")) || 0) < 0.05) return;
    var w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    if (K.moving(state)) K.simulate(state, dt * 0.8, null); else if ((wait += dt) > 1.6) reset();
    var s = Math.min(w / (W + 60), h / (L + 60)), ox = (w - W * s) / 2, oy = (h - L * s) / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#4a2a10"; roundRect(ctx, ox - 22 * s, oy - 22 * s, (W + 44) * s, (L + 44) * s, 18 * s); ctx.fill();
    var gr = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, h * 0.6); gr.addColorStop(0, "#1b8c64"); gr.addColorStop(1, "#0b4a35");
    ctx.fillStyle = gr; ctx.fillRect(ox, oy, W * s, L * s);
    ctx.fillStyle = "#050302"; K.POCKETS.forEach(function (p) { ctx.beginPath(); ctx.arc(ox + p.x * s, oy + p.y * s, p.r * s, 0, 7); ctx.fill(); });
    state.forEach(function (b) {
      if (b.potted) return;
      var x = ox + b.x * s, y = oy + b.y * s, r = Math.max(2.4, R * s);
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = b.n === 0 ? "#f6f1e6" : b.n > 8 ? "#f4efe4" : ballColor(b.n); ctx.fill();
      if (b.n > 8) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip(); ctx.fillStyle = ballColor(b.n); ctx.fillRect(x - r, y - r * 0.55, 2 * r, r * 1.1); ctx.restore(); }
    });
  };
  gateDemo = requestAnimationFrame(loop);
}
function stopDemo() { if (gateDemo) cancelAnimationFrame(gateDemo); gateDemo = null; }
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

/* =================================================================
   DIGITAL MODE
   ================================================================= */
var root = null, view = "setup", game = null, deal = null;
function openDigital() {
  if (!root) { root = el('<div id="kd" class="kd"></div>'); document.body.appendChild(root); bindRoot(); }
  root.hidden = false; document.body.classList.add("kLock");
  showSetup();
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

/* ---------- Préparation ---------- */
function showSetup() {
  view = "setup"; stopLoop(); clearTimers();
  var rows = store.roster.map(function (p, i) {
    return '<li class="kRow" data-i="' + i + '"><span class="kNum">' + (i + 1) + '</span>' +
      '<input class="kName" data-i="' + i + '" value="' + esc(p.name) + '" maxlength="14" aria-label="Nom du joueur ' + (i + 1) + '" autocomplete="off">' +
      '<button class="kKind' + (p.bot ? " bot" : "") + '" data-act="kind" data-i="' + i + '" aria-label="' + (p.bot ? "Ordi" : "Humain") + '">' + (p.bot ? ICON_BOT + "Ordi" : ICON_HUMAN + "Toi") + '</button>' +
      '<button class="kDel" data-act="del" data-i="' + i + '" aria-label="Retirer">' + ICON_X + '</button></li>';
  }).join("");
  var hasBot = store.roster.some(function (p) { return p.bot; });
  var wins = Object.keys(store.wins).map(function (k) { return store.wins[k]; }).sort(function (a, b) { return b.w - a.w; }).slice(0, 5);
  root.innerHTML = '<div class="kScreen kSetup">' +
    '<header class="kBar"><button class="kIcon" data-act="gate" aria-label="Retour à l\'accueil">' + ICON_BACK + '</button><span class="kBarT">Digital Mode</span><span class="kIcon ghost"></span></header>' +
    '<div class="kHero"><div class="kHeroStar">' + star(22, "#E0B252") + '</div><h1>Killer</h1><p>Chacun son tour, une boule à rentrer.<br>Rate, et tu perds une cartouche.</p></div>' +
    '<section class="kPanel"><div class="kPanelHead"><h2>Les joueurs</h2><span class="kCount">' + store.roster.length + ' / 8</span></div>' +
    '<ul class="kList">' + rows + '</ul>' +
    '<div class="kAddRow"><button class="kAdd" data-act="add-human">' + ICON_HUMAN + 'Ajouter un joueur</button><button class="kAdd" data-act="add-bot">' + ICON_BOT + 'Ajouter l\'ordi</button></div>' +
    (hasBot ? '<div class="kLevel"><span>Niveau de l\'ordi</span><div class="kSeg">' + Object.keys(K.LEVELS).map(function (k) {
      return '<button class="' + (store.level === k ? "on" : "") + '" data-level="' + k + '">' + K.LEVELS[k].label + '</button>'; }).join("") + '</div></div>' : "") +
    '</section>' +
    '<section class="kPanel kRules"><h2>Les règles</h2><ul>' +
    '<li>' + bullets(3) + '<span>Tout le monde commence avec <b>3 vies</b>.</span></li>' +
    '<li><i class="rb ok"></i><span>À ton tour, <b>rentre au moins une boule</b>, peu importe laquelle.</span></li>' +
    '<li><i class="rb ko"></i><span>Rien de rentré ou <b>blanche dans un trou</b> : −1 vie.</span></li>' +
    '<li><i class="rb eight">8</i><span>Rentrer la <b>8</b> : +1 vie.</span></li>' +
    '<li><span class="rbCrown">' + crown(18) + '</span><span>À 0 vie, tu es éliminé. <b>Le dernier en vie</b> gagne la manche.</span></li></ul></section>' +
    (wins.length ? '<section class="kPanel"><h2>Manches gagnées en digital</h2><ol class="kWins">' + wins.map(function (w, i) {
      return '<li><span class="kwR">' + (i + 1) + '</span>' + (w.ch ? portrait(w.ch, "xs") : "") + '<span class="kwN">' + esc(w.name) + '</span><b>' + w.w + '</b></li>'; }).join("") + '</ol></section>' : "") +
    '<div class="kStick"><button class="kBtn" data-act="to-deal">Piocher les persos</button></div>' +
    '</div>';
}
function readRoster() {
  $$(".kName", root).forEach(function (inp) { var i = Number(inp.getAttribute("data-i")); if (store.roster[i]) store.roster[i].name = inp.value.trim().slice(0, 14); });
}
function botName() {
  var used = store.roster.map(function (p) { return p.name.toLowerCase(); });
  for (var i = 0; i < BOT_NAMES.length; i++) if (used.indexOf(BOT_NAMES[i].toLowerCase()) < 0) return BOT_NAMES[i];
  return "Ordi " + (store.roster.length + 1);
}
function setupAction(act, t) {
  readRoster();
  var i = Number(t.getAttribute("data-i"));
  if (act === "kind") { var p = store.roster[i]; p.bot = !p.bot; if (p.bot && !p.name) p.name = botName(); }
  else if (act === "del") { if (store.roster.length <= 2) { kToast("Il faut au moins 2 joueurs"); return; } store.roster.splice(i, 1); }
  else if (act === "add-human") { if (store.roster.length >= 8) { kToast("8 joueurs maximum"); return; } store.roster.push({ name: "", bot: false }); }
  else if (act === "add-bot") { if (store.roster.length >= 8) { kToast("8 joueurs maximum"); return; } store.roster.push({ name: botName(), bot: true }); }
  saveStore(); showSetup();
  if (act === "add-human") { var ins = $$(".kName", root); var last = ins[ins.length - 1]; if (last) last.focus(); }
}
function startDeal() {
  readRoster();
  var names = {}, bad = false;
  store.roster.forEach(function (p, i) {
    if (!p.name) p.name = p.bot ? botName() : "Joueur " + (i + 1);
    var k = p.name.toLowerCase(); if (names[k]) bad = true; names[k] = true;
  });
  saveStore();
  if (bad) { kToast("Deux joueurs ont le même nom"); showSetup(); return; }
  var chars = K.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, store.roster.length);
  deal = { players: store.roster.map(function (p, i) { return { id: "p" + i, name: p.name, bot: p.bot ? store.level : null, char: null }; }), pool: chars, idx: 0, flipped: null };
  view = "deal"; renderDeal();
}

/* ---------- Pioche des persos (comme en IRL) ---------- */
function renderDeal() {
  clearTimers();
  var p = deal.players[deal.idx], done = deal.idx >= deal.players.length;
  if (done) {
    root.innerHTML = '<div class="kScreen kDeal">' +
      '<header class="kBar"><button class="kIcon" data-act="setup" aria-label="Retour">' + ICON_BACK + '</button><span class="kBarT">Les persos</span><span class="kIcon ghost"></span></header>' +
      '<h1 class="kDealT">Tout le monde est prêt</h1><p class="kDealS">Le premier tiré au sort casse.</p>' +
      '<div class="kRoster">' + deal.players.map(function (q, i) {
        return '<div class="kRosterCard" style="--d:' + i * 70 + 'ms">' + '<span class="kCard up">' + cardFace(q.char, q.name) + '</span>' + bullets(3) + '</div>'; }).join("") + '</div>' +
      '<div class="kStick"><button class="kBtn" data-act="start">Lancer la partie</button></div></div>';
    return;
  }
  var cards = deal.pool.map(function (c, i) {
    var flipped = deal.flipped === i;
    return '<button class="kCard pick' + (flipped ? " up" : "") + '" data-act="pick-card" data-i="' + i + '" style="--d:' + i * 50 + 'ms" aria-label="Carte face cachée">' +
      '<span class="kCardIn"><span class="kCardSide back">' + cardBack() + '</span><span class="kCardSide front">' + cardFace(c, K.ANIMALS[c - 1]) + '</span></span></button>';
  }).join("");
  root.innerHTML = '<div class="kScreen kDeal">' +
    '<header class="kBar"><button class="kIcon" data-act="setup" aria-label="Retour">' + ICON_BACK + '</button><span class="kBarT">Pioche ' + (deal.idx + 1) + ' / ' + deal.players.length + '</span><span class="kIcon ghost"></span></header>' +
    '<h1 class="kDealT">' + esc(p.name) + (p.bot ? '<small>ordi</small>' : "") + '</h1><p class="kDealS">' + (deal.flipped === null ? (p.bot ? "L'ordi pioche sa carte…" : "Pioche ta carte : c'est ton perso pour la partie.") : "Voilà ton perso !") + '</p>' +
    '<div class="kCards n' + deal.pool.length + '">' + cards + '</div>' +
    '<div class="kStick">' + (deal.flipped !== null ? '<button class="kBtn" data-act="deal-next">' + (deal.idx + 1 < deal.players.length ? "Joueur suivant" : "C'est parti") + '</button>' : "") + '</div></div>';
  if (p.bot && deal.flipped === null) later(function () { pickCard(Math.floor(Math.random() * deal.pool.length)); }, 900);
}
function pickCard(i) {
  if (!deal || deal.flipped !== null) return;
  deal.flipped = i; deal.players[deal.idx].char = deal.pool[i];
  audio(); gunshot(); vibrate([10, 30, 10]);
  var b = $('.kCard.pick[data-i="' + i + '"]', root); if (b) b.classList.add("up");
  $$(".kCard.pick", root).forEach(function (c) { if (c !== b) c.classList.add("dim"); });
  var s = $(".kDealS", root); if (s) s.textContent = "Voilà ton perso : " + K.ANIMALS[deal.pool[i] - 1] + " !";
  var st = $(".kStick", root);
  if (st) st.innerHTML = '<button class="kBtn" data-act="deal-next">' + (deal.idx + 1 < deal.players.length ? "Joueur suivant" : "C'est parti") + '</button>';
  if (deal.players[deal.idx].bot) later(dealNext, 1300);
}
function dealNext() { if (!deal || deal.flipped === null) return; deal.pool.splice(deal.flipped, 1); deal.flipped = null; deal.idx++; renderDeal(); }

/* ---------- La partie ---------- */
var cv, ctx, felt = null, scale = 1, ox = 0, oy = 0, dpr = 1, raf = 0, lastT = 0;
var aim = -Math.PI / 2, power = 0, spin = 0, drag = null, bot = null, busy = false;
function startGame() {
  game = new K.Killer({ players: deal.players.map(function (p) { return { id: p.id, name: p.name, char: p.char, bot: p.bot }; }) });
  view = "game"; buildGame(); beginTurn(true);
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
  if (window.ResizeObserver) { var ro = new ResizeObserver(function () { if (view === "game" && game) resize(); }); ro.observe($(".kTable", root)); }
}
function renderHud() {
  if (!game) return;
  var rd = $(".kRound", root);
  if (rd) { rd.querySelector("b").textContent = "Manche " + game.round; rd.querySelector("span").textContent = game.isBreak ? "La casse" : "Tour " + game.tour; }
  var strip = $(".kStrip", root); if (!strip) return;
  var maxL = Math.max(3, Math.max.apply(null, game.players.map(function (p) { return p.lives; })));
  strip.innerHTML = game.players.map(function (p) {
    var cur = p.id === game.cur && game.phase !== "roundEnd", done = game.played && game.played.indexOf(p.id) >= 0;
    return '<div class="kChip' + (cur ? " cur" : "") + (p.out ? " out" : "") + (done && !p.out ? " done" : "") + (p.lives === 1 && !p.out ? " last" : "") + '" data-id="' + p.id + '">' +
      portrait(p.char, "chip") + '<span class="kcName">' + esc(p.name) + '</span>' + bullets(p.lives, Math.min(maxL, 6)) + (p.out ? '<span class="kcX">' + ICON_X + '</span>' : "") + '</div>';
  }).join("");
  var c = $(".kChip.cur", strip); if (c && c.scrollIntoView) { try { c.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); } catch (e) {} }
}
/* Annonce du tireur : une carte se retourne */
function beginTurn(first) {
  if (!game) return;
  busy = true; bot = null; spin = 0; drawSpinUi(); renderHud();
  var p = game.current(), why = game.isBreak ? (first ? p.name + " casse" : "Rien n'est tombé : " + p.name + " recasse") : (game.ballInHand ? "Bille en main" : "Tour " + game.tour);
  aim = aimToward();
  var ov = el('<div class="kIntro"><div class="kIntroIn"><p class="kiWhy">' + esc(why) + '</p>' +
    '<div class="kCard big flip' + (p.lives === 1 ? " last" : "") + '"><span class="kCardIn"><span class="kCardSide back">' + cardBack() + '</span><span class="kCardSide front">' + cardFace(p.char, p.name) + '</span></span></div>' +
    '<p class="kiWho">' + (p.bot ? "Au tour de " + esc(p.name) : "À toi, " + esc(p.name) + "&nbsp;!") + '</p>' + bullets(p.lives) +
    (p.lives === 1 ? '<p class="kiLast">Dernière cartouche</p>' : "") + '</div></div>');
  root.querySelector(".kGame").appendChild(ov);
  requestAnimationFrame(function () { requestAnimationFrame(function () { ov.classList.add("on"); }); });
  later(function () { gunshot(); vibrate([8, 30, 8]); }, 380);
  var close = function () {
    if (!ov.parentNode) return;
    ov.classList.add("off"); later(function () { ov.remove(); }, 260);
    busy = false;
    if (!p.bot && game.ballInHand) showPop(game.kitchenOnly ? "Place la blanche derrière la ligne" : "Bille en main : déplace la blanche", "info", 2200);
  };
  ov.addEventListener("click", close);
  later(close, p.bot ? 1500 : 1900);
}
function showPop(text, kind, ms, sub) {
  var pop = $(".kPop", root); if (!pop) return;
  pop.className = "kPop " + (kind || "info");
  pop.innerHTML = '<b>' + esc(text) + '</b>' + (sub ? '<span>' + sub + '</span>' : "");
  void pop.offsetWidth; pop.classList.add("show");
  clearTimeout(pop._t); pop._t = setTimeout(function () { pop.classList.remove("show"); }, ms || 1500);
}
function afterShot(res) {
  renderHud();
  var p = game.byId(res.id), wait = 1500;
  if (res.rebreak) { showPop("Rien à la casse", "info", 1300, "Tu recasses"); }
  else if (res.out) { showPop(p.name + " est éliminé", "ko", 1900, bullets(0)); gunshot(); vibrate([40, 50, 40]); wait = 2000; }
  else if (res.eight && res.delta > 0) { showPop("La 8 ! +1 vie", "eight", 1600, bullets(p.lives)); blip(660, 0.15, 0.2); blip(880, 0.25, 0.2, "sine", null, 0.12); }
  else if (res.eight) { showPop("La 8… mais la blanche aussi", "info", 1600, bullets(p.lives)); }
  else if (res.delta < 0) { showPop(res.scratch ? "Blanche dans le trou" : "Ratée", "ko", 1500, "−1 vie " + bullets(p.lives)); gunshot(); vibrate(40); }
  else { showPop(res.potted.length > 1 ? res.potted.length + " boules !" : "Rentrée !", "ok", 1200); wait = 1250; }
  if (res.rerack) later(function () { showPop("Plus de boules : nouveau triangle", "info", 1400); }, wait - 100), wait += 1300;
  if (game.phase === "roundEnd") later(showRoundEnd, wait + 200);
  else later(function () { beginTurn(false); }, wait);
}
function showRoundEnd() {
  if (!game) return;
  var w = game.byId(game.winner);
  var rec = store.wins[w.name.toLowerCase()] || { name: w.name, w: 0, ch: w.char };
  rec.w++; rec.ch = w.char; rec.name = w.name; store.wins[w.name.toLowerCase()] = rec; store.rounds++; saveStore();
  var table = game.players.slice().sort(function (a, b) { return b.wins - a.wins; }).map(function (p) {
    return '<li class="' + (p.id === w.id ? "win" : "") + '">' + portrait(p.char, "xs") + '<span>' + esc(p.name) + '</span><b>' + p.wins + '</b></li>'; }).join("");
  var ov = el('<div class="kEnd"><div class="kRays" aria-hidden="true"></div><div class="kEndIn">' +
    '<p class="kiWhy">Fin de la manche ' + game.round + '</p>' +
    '<div class="kCard big up winner"><span class="kCrown">' + crown(44) + '</span>' + cardFace(w.char, w.name) + '</div>' +
    '<h2>' + esc(w.name) + ' remporte la manche&nbsp;!</h2>' +
    '<ol class="kScore">' + table + '</ol>' +
    '<div class="kBtns"><button class="kBtn" data-act="next-round">Manche suivante</button><button class="kBtn ghost" data-act="end-night">Terminer la partie</button></div></div></div>');
  root.querySelector(".kGame").appendChild(ov);
  requestAnimationFrame(function () { ov.classList.add("on"); });
  gunshot(); blip(523, 0.18, 0.2, "sine", null, 0.15); blip(659, 0.18, 0.2, "sine", null, 0.3); blip(784, 0.35, 0.22, "sine", null, 0.45); vibrate([30, 60, 30]);
}
function quitAsk() {
  if (!game) return showSetup();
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
  var x = c.getContext("2d"); x.scale(dpr, dpr);
  var wood = x.createLinearGradient(0, 0, cw, 0); wood.addColorStop(0, "#3a1f0b"); wood.addColorStop(0.5, "#603716"); wood.addColorStop(1, "#3a1f0b");
  roundRect(x, 0, 0, cw, ch, U(30)); x.fillStyle = wood; x.fill();
  x.strokeStyle = "rgba(224,178,82,.6)"; x.lineWidth = 1.2; roundRect(x, U(6), U(6), cw - U(12), ch - U(12), U(24)); x.stroke();
  var g = x.createRadialGradient(cw / 2, ch * 0.45, U(80), cw / 2, ch / 2, U(640)); g.addColorStop(0, "#1a8a63"); g.addColorStop(1, "#0a4532");
  x.fillStyle = g; x.fillRect(ox - U(14), oy - U(14), U(W + 28), U(L + 28));
  x.fillStyle = "#093a29";
  [[ox - U(14), oy - U(14), U(W + 28), U(14)], [ox - U(14), oy + U(L), U(W + 28), U(14)], [ox - U(14), oy - U(14), U(14), U(L + 28)], [ox + U(W), oy - U(14), U(14), U(L + 28)]].forEach(function (r) { x.fillRect(r[0], r[1], r[2], r[3]); });
  K.POCKETS.forEach(function (p) {
    var px = ox + U(p.x), py = oy + U(p.y);
    x.beginPath(); x.arc(px, py, U(p.r + 3), 0, 7); x.fillStyle = "#2a1808"; x.fill();
    x.beginPath(); x.arc(px, py, U(p.r), 0, 7); var pg = x.createRadialGradient(px, py, 1, px, py, U(p.r)); pg.addColorStop(0, "#000"); pg.addColorStop(1, "#171008"); x.fillStyle = pg; x.fill();
  });
  x.fillStyle = "#E0B252";
  var dia = function (cx, cy) { var s = U(5); x.beginPath(); x.moveTo(cx, cy - s); x.lineTo(cx + s * 0.6, cy); x.lineTo(cx, cy + s); x.lineTo(cx - s * 0.6, cy); x.closePath(); x.fill(); };
  for (var i = 1; i < 4; i++) { dia(ox + U(W * i / 4), oy - U(25)); dia(ox + U(W * i / 4), oy + U(L + 25)); }
  for (var j = 1; j < 8; j++) { if (j === 4) continue; dia(ox - U(25), oy + U(L * j / 8)); dia(ox + U(W + 25), oy + U(L * j / 8)); }
  x.strokeStyle = "rgba(255,255,255,.14)"; x.lineWidth = 1; x.beginPath(); x.moveTo(ox, oy + U(K.HEAD_Y)); x.lineTo(ox + U(W), oy + U(K.HEAD_Y)); x.stroke();
  x.fillStyle = "rgba(255,255,255,.2)"; x.beginPath(); x.arc(ox + U(K.FOOT.x), oy + U(K.FOOT.y), U(3), 0, 7); x.fill();
  x.globalAlpha = 0.08; x.fillStyle = "#F4CF75"; x.font = U(54) + "px Sancreek, Rye, serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText("Killer", ox + U(W / 2), oy + U(L / 2)); x.globalAlpha = 1;
  return c;
}
function drawBall(x, b, px, py, r) {
  x.beginPath(); x.arc(px + r * 0.18, py + r * 0.24, r, 0, 7); x.fillStyle = "rgba(0,0,0,.32)"; x.fill();
  x.save(); x.beginPath(); x.arc(px, py, r, 0, 7); x.clip();
  if (b.n === 0) { x.fillStyle = "#f6f1e6"; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
  else if (b.n > 8) { x.fillStyle = "#f4efe4"; x.fillRect(px - r, py - r, 2 * r, 2 * r); x.fillStyle = ballColor(b.n); x.fillRect(px - r, py - r * 0.56, 2 * r, r * 1.12); }
  else { x.fillStyle = ballColor(b.n); x.fillRect(px - r, py - r, 2 * r, 2 * r); }
  if (b.n) {
    x.beginPath(); x.arc(px, py, r * 0.47, 0, 7); x.fillStyle = "#fbf8f1"; x.fill();
    x.fillStyle = "#111"; x.font = "700 " + Math.max(6, r * 0.62) + "px 'Barlow Condensed', Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(b.n), px, py + r * 0.04);
  }
  var hl = x.createRadialGradient(px - r * 0.4, py - r * 0.45, r * 0.05, px, py, r * 1.05);
  hl.addColorStop(0, "rgba(255,255,255,.75)"); hl.addColorStop(0.25, "rgba(255,255,255,.12)"); hl.addColorStop(0.7, "rgba(0,0,0,0)"); hl.addColorStop(1, "rgba(0,0,0,.35)");
  x.fillStyle = hl; x.fillRect(px - r, py - r, 2 * r, 2 * r); x.restore();
  if (b.n === 8) { x.beginPath(); x.arc(px, py, r + 2.5, 0, 7); x.strokeStyle = "rgba(244,207,117,.55)"; x.lineWidth = 1.5; x.stroke(); }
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
  if (!isBot) {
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
  var pull = U(10 + pw * 90), start = r + pull, len2 = U(470);
  var sx = cx - dx * start, sy = cy - dy * start, ex = cx - dx * (start + len2), ey = cy - dy * (start + len2);
  x.save(); x.lineCap = "round";
  x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = U(9); x.beginPath(); x.moveTo(sx + 3, sy + 4); x.lineTo(ex + 3, ey + 4); x.stroke();
  var grad = x.createLinearGradient(sx, sy, ex, ey);
  grad.addColorStop(0, "#f3ead8"); grad.addColorStop(0.025, "#f3ead8"); grad.addColorStop(0.03, "#1d1d1d"); grad.addColorStop(0.05, "#e9cf96");
  grad.addColorStop(0.62, "#c79b55"); grad.addColorStop(0.64, "#2a160a"); grad.addColorStop(0.72, "#E0B252"); grad.addColorStop(0.74, "#3b1f0c"); grad.addColorStop(1, "#24130a");
  x.strokeStyle = grad; x.lineWidth = U(7); x.beginPath(); x.moveTo(sx, sy); x.lineTo(ex, ey); x.stroke(); x.restore();
}
function startLoop() { stopLoop(); lastT = performance.now(); raf = requestAnimationFrame(frame); }
function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!game || view !== "game") return;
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
    spin = Math.max(-1, Math.min(1, -y)); if (Math.abs(spin) < 0.12) spin = 0; drawSpinUi(); vibrate(8);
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
function bindRoot() {
  root.addEventListener("click", function (e) {
    var t = e.target.closest("[data-act],[data-level]"); if (!t) return;
    audio();
    if (t.hasAttribute("data-level")) { readRoster(); store.level = t.getAttribute("data-level"); saveStore(); $$("[data-level]", root).forEach(function (b) { b.classList.toggle("on", b === t); }); return; }
    var act = t.getAttribute("data-act");
    if (act === "gate") { readRoster(); saveStore(); showGate(); }
    else if (act === "kind" || act === "del" || act === "add-human" || act === "add-bot") setupAction(act, t);
    else if (act === "to-deal") startDeal();
    else if (act === "setup") showSetup();
    else if (act === "pick-card") pickCard(Number(t.getAttribute("data-i")));
    else if (act === "deal-next") dealNext();
    else if (act === "start") startGame();
    else if (act === "quit") quitAsk();
    else if (act === "quit-yes") { game = null; showSetup(); }
    else if (act === "quit-no") $$(".kModal", root).forEach(function (m) { m.remove(); });
    else if (act === "next-round") { $$(".kEnd", root).forEach(function (m) { m.remove(); }); game.startRound(); beginTurn(true); }
    else if (act === "end-night") { game = null; showSetup(); kToast("Partie terminée. Les manches sont gardées."); }
    else if (act === "spin") toggleSpin();
    else if (act === "spin-reset") { spin = 0; drawSpinUi(); }
  });
  root.addEventListener("change", function (e) { if (e.target.classList.contains("kName")) { readRoster(); saveStore(); } });
}

/* ---------- Démarrage ---------- */
window.addEventListener("resize", function () { if (view === "game" && game) resize(); });
window.KillerModes = { showGate: showGate, openDigital: openDigital };
window.KillerDigital = { get game() { return game; }, get deal() { return deal; }, startGame: startGame, showSetup: showSetup };
showGate();
})();
