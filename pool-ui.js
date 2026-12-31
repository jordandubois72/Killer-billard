/* Killer — écran de choix IRL / Digital, et Digital Mode (8-ball sur le téléphone). */
(function () {
"use strict";
var C = window.KillerPoolCore;
var W = C.W, L = C.L, R = C.R, RAIL = 36;
var STORE = "killer_pool_v1";
var COLORS = { 1: "#F2B705", 2: "#1F4FB8", 3: "#D2261B", 4: "#5B2A86", 5: "#EE6A12", 6: "#127A3C", 7: "#7B1E1E", 8: "#111111" };
function ballColor(n) { return COLORS[n > 8 ? n - 8 : n] || "#fff"; }

function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function el(html) { var d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }
function $(sel, root) { return (root || document).querySelector(sel); }
function vibrate(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

/* ---------- Données locales du Digital Mode (séparées de l'IRL) ---------- */
function loadStore() {
  var d = null;
  try { d = JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) {}
  d = d && typeof d === "object" ? d : {};
  return { me: d.me || guessName(), p2: d.p2 || "", level: C.LEVELS[d.level] ? d.level : "normal", ratings: d.ratings && typeof d.ratings === "object" ? d.ratings : {}, games: Array.isArray(d.games) ? d.games : [] };
}
function saveStore() { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) {} }
function guessName() {
  try { var db = JSON.parse(localStorage.getItem("killer_db_v2") || "null"); var h = db && db.history && db.history[db.history.length - 1]; if (h && h.players && h.players[0]) return h.players[0].name; } catch (e) {}
  return "Joueur 1";
}
var store = loadStore();
function rating(name) { var r = store.ratings[(name || "").toLowerCase()]; return r ? r.r : 1200; }
function rec(name) { return store.ratings[(name || "").toLowerCase()] || { name: name, r: 1200, w: 0, l: 0 }; }
function recordGame(g, level) {
  var A = g.players[0], B = g.players[1], aWon = g.winner === 0;
  var ra = rec(A.name), rb = B.bot ? { name: B.name, r: C.LEVELS[level].rating, w: 0, l: 0 } : rec(B.name);
  var res = C.eloUpdate(ra.r, rb.r, aWon, 32);
  ra.r = res[0]; ra.w += aWon ? 1 : 0; ra.l += aWon ? 0 : 1; ra.name = A.name; store.ratings[A.name.toLowerCase()] = ra;
  if (!B.bot) { rb.r = res[1]; rb.w += aWon ? 0 : 1; rb.l += aWon ? 1 : 0; rb.name = B.name; store.ratings[B.name.toLowerCase()] = rb; }
  store.games.push({ at: Date.now(), a: A.name, b: B.name, bot: B.bot || null, w: g.winner });
  if (store.games.length > 300) store.games = store.games.slice(-300);
  saveStore();
  return res[2];
}

/* ---------- Sons ---------- */
var actx = null;
function audio() {
  if (actx) return actx;
  try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); } catch (e) {}
  return actx;
}
function soundOn() { try { var db = JSON.parse(localStorage.getItem("killer_db_v2") || "null"); return !(db && db.settings && db.settings.sound === false); } catch (e) { return true; } }
var lastClick = 0;
function blip(freq, dur, vol, type, slide) {
  var a = audio(); if (!a || !soundOn()) return;
  var t = a.currentTime, o = a.createOscillator(), gn = a.createGain();
  o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  gn.gain.setValueAtTime(Math.min(0.5, vol), t); gn.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(gn); gn.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
var FX = {
  hit: function (v) { var now = performance.now(); if (now - lastClick < 25 || v < 40) return; lastClick = now; blip(2400 + Math.random() * 700, 0.045, Math.min(0.35, v / 2400), "triangle"); },
  rail: function (v) { if (v < 80) return; blip(150, 0.08, Math.min(0.25, v / 3000), "sine", 90); },
  pot: function () { blip(420, 0.22, 0.22, "sine", 110); setTimeout(function () { blip(260, 0.08, 0.12, "triangle"); }, 120); vibrate(15); },
  cue: function (p) { blip(900, 0.05, 0.12 + p * 0.25, "square", 300); vibrate(10); }
};

/* ---------- Petits dessins ---------- */
function star(size, color) {
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 40 40" aria-hidden="true"><path fill="' + color + '" d="M20 2l4.2 9.4 10.2-1.8-6 8.4 6 8.4-10.2-1.8L20 38l-4.2-9.4-10.2 1.8 6-8.4-6-8.4 10.2 1.8z"/><circle cx="20" cy="20" r="5" fill="rgba(0,0,0,.35)"/></svg>';
}
function miniBall(n, gone) {
  var c = ballColor(n), stripe = n > 8;
  var bg = stripe ? "linear-gradient(180deg,#f4efe4 0 26%," + c + " 26% 74%,#f4efe4 74%)" : c;
  return '<span class="mb' + (gone ? " gone" : "") + '" style="background:' + bg + '"><i>' + n + '</i></span>';
}
var ART_IRL = '<svg viewBox="0 0 120 90" aria-hidden="true"><rect x="6" y="14" width="108" height="64" rx="10" fill="#5a3416"/><rect x="14" y="22" width="92" height="48" rx="4" fill="#106349"/>' +
  '<circle cx="16" cy="24" r="4" fill="#0b0704"/><circle cx="104" cy="24" r="4" fill="#0b0704"/><circle cx="16" cy="68" r="4" fill="#0b0704"/><circle cx="104" cy="68" r="4" fill="#0b0704"/><circle cx="60" cy="22" r="3.6" fill="#0b0704"/><circle cx="60" cy="70" r="3.6" fill="#0b0704"/>' +
  '<circle cx="78" cy="46" r="4" fill="#F2B705"/><circle cx="84.5" cy="42.3" r="4" fill="#D2261B"/><circle cx="84.5" cy="49.7" r="4" fill="#1F4FB8"/><circle cx="91" cy="38.6" r="4" fill="#127A3C"/><circle cx="91" cy="46" r="4" fill="#111"/><circle cx="91" cy="53.4" r="4" fill="#EE6A12"/>' +
  '<circle cx="36" cy="46" r="4" fill="#f4efe4"/><path d="M31 47L-6 60" stroke="#d9b36a" stroke-width="3" stroke-linecap="round"/>' +
  '<g fill="#E0B252"><circle cx="30" cy="8" r="4"/><circle cx="46" cy="6" r="4"/><circle cx="74" cy="6" r="4"/><circle cx="90" cy="8" r="4"/></g></svg>';
var ART_DIG = '<svg viewBox="0 0 120 90" aria-hidden="true"><rect x="38" y="4" width="44" height="82" rx="9" fill="#1b120a" stroke="#E0B252" stroke-width="2"/><rect x="43" y="13" width="34" height="62" rx="3" fill="#106349"/>' +
  '<circle cx="45" cy="15" r="2.4" fill="#0b0704"/><circle cx="75" cy="15" r="2.4" fill="#0b0704"/><circle cx="45" cy="73" r="2.4" fill="#0b0704"/><circle cx="75" cy="73" r="2.4" fill="#0b0704"/><circle cx="44" cy="44" r="2.2" fill="#0b0704"/><circle cx="76" cy="44" r="2.2" fill="#0b0704"/>' +
  '<circle cx="60" cy="27" r="3" fill="#111"/><circle cx="56.8" cy="31" r="3" fill="#F2B705"/><circle cx="63.2" cy="31" r="3" fill="#1F4FB8"/><circle cx="60" cy="60" r="3" fill="#f4efe4"/>' +
  '<path d="M60 57V34" stroke="#f4efe4" stroke-width="1" stroke-dasharray="2 2" opacity=".8"/><path d="M60 64l2 26" stroke="#d9b36a" stroke-width="2.4" stroke-linecap="round"/>' +
  '<g fill="#E0B252" opacity=".85"><path d="M14 30h16v3H14zM10 40h20v3H10zM16 50h14v3H16z"/><path d="M90 30h16v3H90zM90 40h20v3H90zM90 50h14v3H90z"/></g></svg>';

/* ---------- Écran de choix ---------- */
var gate = null;
function irlNightLive() {
  try { var db = JSON.parse(localStorage.getItem("killer_db_v2") || "null"); var ph = db && db.session && db.session.phase; return ph === "game" || ph === "roundEnd" || ph === "dealing"; } catch (e) { return false; }
}
function buildGate() {
  gate = el('<div id="modeGate" class="gate" role="dialog" aria-label="Choix du mode">' +
    '<div class="gateIn">' +
    '<div class="gateHead"><div class="gStar">' + star(30, "#E0B252") + '</div><h1>Killer</h1><p class="gSub">Billard entre amis</p></div>' +
    '<p class="gateQ">Comment on joue&nbsp;?</p>' +
    '<button class="modeCard irl" data-mode="irl"><span class="mcArt">' + ART_IRL + '</span><span class="mcTxt"><b>IRL Mode</b>' +
    '<small>Sur une vraie table, entre potes. Cartes, vies, règles maison, jokers et Mur des Légendes.</small><em class="mcLive" hidden>Soirée en cours</em></span></button>' +
    '<button class="modeCard dig" data-mode="digital"><span class="mcArt">' + ART_DIG + '</span><span class="mcTxt"><b>Digital Mode</b>' +
    '<small>Le 8-ball sur ton téléphone : contre l\'ordi ou à deux.</small><em class="mcSoon">En ligne et classement international bientôt</em></span></button>' +
    '<p class="gateVer">v4.0</p></div></div>');
  document.body.appendChild(gate);
  gate.addEventListener("click", function (e) {
    var b = e.target.closest("[data-mode]"); if (!b) return;
    audio();
    if (b.getAttribute("data-mode") === "irl") hideGate(); else { hideGate(); openDigital(); }
  });
}
function showGate() {
  if (!gate) buildGate();
  closeDigital(true);
  var live = $(".mcLive", gate); if (live) live.hidden = !irlNightLive();
  gate.classList.remove("out"); gate.hidden = false; document.body.classList.add("gateOpen");
}
function hideGate() {
  if (!gate) return;
  gate.classList.add("out"); document.body.classList.remove("gateOpen");
  setTimeout(function () { if (gate.classList.contains("out")) gate.hidden = true; }, 260);
}

/* ---------- Digital Mode : accueil ---------- */
var root = null, view = "home", game = null, level = "normal", vsBot = true;
function openDigital() {
  if (!root) { root = el('<div id="pool" class="pool"></div>'); document.body.appendChild(root); bindRoot(); }
  root.hidden = false; document.body.classList.add("poolOpen");
  showHome();
}
function closeDigital(silent) {
  stopLoop();
  if (root) root.hidden = true;
  document.body.classList.remove("poolOpen");
  game = null; void silent;
}
function leaderboard() {
  return Object.keys(store.ratings).map(function (k) { return store.ratings[k]; }).filter(function (r) { return r.w + r.l > 0; })
    .sort(function (a, b) { return b.r - a.r; }).slice(0, 8);
}
function showHome() {
  view = "home"; stopLoop();
  var me = rec(store.me), lb = leaderboard();
  root.innerHTML =
    '<div class="pHome">' +
    '<header class="pBar"><button class="pIcon" data-act="gate" aria-label="Retour au choix du mode"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>' +
    '<span class="pBarT">Digital Mode</span><span class="pIcon ghost"></span></header>' +
    '<section class="pHero"><h1>8-Ball</h1><p>Pleines contre rayées. Rentre tout ton groupe, puis la 8 dans la poche que tu annonces.</p></section>' +
    '<section class="pCard me"><div class="meRow"><label class="pField"><span>Ton pseudo</span><input id="pMe" maxlength="16" value="' + esc(store.me) + '" autocomplete="off"></label>' +
    '<div class="meElo"><b>' + me.r + '</b><span>cote</span></div></div>' +
    '<div class="meStats">' + me.w + ' victoire' + (me.w > 1 ? "s" : "") + ' · ' + me.l + ' défaite' + (me.l > 1 ? "s" : "") + '</div></section>' +
    '<section class="pCard"><h2>Contre l\'ordi</h2><div class="pSeg" role="group">' + Object.keys(C.LEVELS).map(function (k) {
      return '<button class="' + (store.level === k ? "on" : "") + '" data-level="' + k + '">' + esc(C.LEVELS[k].label) + '</button>';
    }).join("") + '</div><button class="pBtn" data-act="play-bot">Jouer</button></section>' +
    '<section class="pCard"><h2>À deux sur ce téléphone</h2><label class="pField"><span>Joueur 2</span><input id="pP2" maxlength="16" placeholder="Son pseudo" value="' + esc(store.p2) + '" autocomplete="off"></label>' +
    '<button class="pBtn" data-act="play-duo">Jouer</button></section>' +
    '<section class="pSoonRow"><button class="pCard soon" data-act="soon"><b>En ligne</b><small>Joue contre tes potes à distance</small><em>Bientôt</em></button>' +
    '<button class="pCard soon" data-act="soon"><b>Classement international</b><small>Ta cote locale servira de départ</small><em>Bientôt</em></button></section>' +
    (lb.length ? '<section class="pCard"><h2>Classement local</h2><ol class="pLb">' + lb.map(function (r, i) {
      return '<li><span class="lbR">' + (i + 1) + '</span><span class="lbN">' + esc(r.name) + '</span><span class="lbW">' + r.w + 'V · ' + r.l + 'D</span><b>' + r.r + '</b></li>';
    }).join("") + '</ol></section>' : "") +
    '<details class="pCard pRules"><summary>Les règles du 8-ball</summary><ol>' +
    '<li><b>La casse</b> : la blanche se place derrière la ligne. Si tu rentres une bille, tu rejoues.</li>' +
    '<li><b>Table ouverte</b> : après la casse, la première bille que tu rentres te donne ton groupe (pleines 1-7 ou rayées 9-15).</li>' +
    '<li><b>Ton tour</b> : touche d\'abord une bille de ton groupe. Tu rejoues tant que tu en rentres.</li>' +
    '<li><b>Fautes</b> : blanche dans la poche, aucune bille touchée, mauvaise bille touchée en premier, ou aucune bande après le contact. L\'adversaire a la bille en main, n\'importe où.</li>' +
    '<li><b>La 8</b> : une fois ton groupe rentré, annonce la poche et rentre la 8. La 8 trop tôt, dans une autre poche ou avec une faute = défaite.</li></ol></details>' +
    '<p class="pFoot">Tes parties Digital sont séparées de tes soirées IRL.</p>' +
    '</div>';
}
function bindRoot() {
  root.addEventListener("click", function (e) {
    var t = e.target.closest("[data-act],[data-level]"); if (!t) return;
    audio();
    if (t.hasAttribute("data-level")) { store.level = t.getAttribute("data-level"); saveStore(); root.querySelectorAll("[data-level]").forEach(function (b) { b.classList.toggle("on", b === t); }); return; }
    var act = t.getAttribute("data-act");
    if (act === "gate") showGate();
    else if (act === "soon") pToast("Bientôt disponible. Entraîne-toi en attendant, ta cote te suivra.");
    else if (act === "play-bot") { readNames(); startGame(true); }
    else if (act === "play-duo") { readNames(); if (!store.p2 || store.p2.toLowerCase() === store.me.toLowerCase()) { pToast("Donne un pseudo différent au joueur 2"); var i = $("#pP2"); if (i) i.focus(); return; } startGame(false); }
    else if (act === "quit") askQuit();
    else if (act === "quit-yes") { hideModal(); showHome(); }
    else if (act === "quit-no") hideModal();
    else if (act === "again") startGame(vsBot);
    else if (act === "home") showHome();
    else if (act === "spin") toggleSpin();
    else if (act === "spin-reset") { spin = 0; drawSpinUi(); }
  });
}
function readNames() {
  var a = $("#pMe"), b = $("#pP2");
  if (a) store.me = a.value.trim().slice(0, 16) || "Joueur 1";
  if (b) store.p2 = b.value.trim().slice(0, 16);
  saveStore();
}
var toastTimer = null;
function pToast(msg) {
  var t = $(".pToast", root);
  if (!t) { t = el('<div class="pToast" role="status"></div>'); root.appendChild(t); }
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2600);
}

/* ---------- Partie ---------- */
var cv, ctx, felt = null, scale = 1, ox = 0, oy = 0, dpr = 1;
var aim = -Math.PI / 2, power = 0, spin = 0, drag = null, bot = null, recorded = false, eloDelta = 0, lastT = 0, raf = 0, bannerTimer = null;
function startGame(withBot) {
  vsBot = withBot; level = store.level;
  var players = [{ name: store.me || "Joueur 1" }, withBot ? { name: "L'ordi · " + C.LEVELS[level].label, bot: level } : { name: store.p2 || "Joueur 2" }];
  game = new C.Game({ players: players, first: withBot ? 0 : Math.round(Math.random()) });
  aim = -Math.PI / 2; power = 0; spin = 0; drag = null; bot = null; recorded = false;
  view = "game";
  root.innerHTML =
    '<div class="pGame">' +
    '<header class="pTop"><button class="pIcon" data-act="quit" aria-label="Quitter la partie"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
    '<div class="pPlayers"><div class="pp" data-p="0"></div><span class="ppVs">VS</span><div class="pp" data-p="1"></div></div></header>' +
    '<div class="pBanner" aria-live="polite"></div>' +
    '<div class="pTable"><canvas class="pCanvas" aria-label="Table de billard"></canvas></div>' +
    '<div class="pCtrl">' +
    '<div class="pRow1"><button class="spinBtn" data-act="spin" aria-label="Effet"><span class="sbBall"><i></i></span><small>Effet</small></button>' +
    '<div class="fine" aria-label="Réglage fin de la visée"><span>Réglage fin</span></div></div>' +
    '<div class="power"><div class="pwFill"></div><span class="pwLbl">Glisse vers la droite puis relâche pour tirer</span><span class="pwCue"></span></div>' +
    '<div class="spinPop" hidden><p>Touche la blanche : en haut = coulé (elle suit), en bas = rétro (elle revient).</p><div class="spinBig"><i></i></div><button class="pBtn small" data-act="spin-reset">Sans effet</button></div>' +
    '</div></div>';
  cv = $(".pCanvas", root); ctx = cv.getContext("2d");
  bindGameInput();
  resize(); renderHud(); showBanner(game.players[game.cur].name + " casse. Place la blanche derrière la ligne.", "info");
  startLoop();
}
function resize() {
  var box = $(".pTable", root); if (!box || !cv) return;
  var bw = box.clientWidth, bh = box.clientHeight;
  var tw = W + 2 * RAIL, th = L + 2 * RAIL;
  scale = Math.min(bw / tw, bh / th);
  var cw = Math.floor(tw * scale), ch = Math.floor(th * scale);
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  cv.style.width = cw + "px"; cv.style.height = ch + "px";
  cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
  ox = RAIL * scale; oy = RAIL * scale;
  felt = drawFelt(cw, ch);
}
function U(v) { return v * scale; }
function drawFelt(cw, ch) {
  var c = document.createElement("canvas"); c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr);
  var x = c.getContext("2d"); x.scale(dpr, dpr);
  // cadre en bois
  var wood = x.createLinearGradient(0, 0, cw, 0); wood.addColorStop(0, "#3b200c"); wood.addColorStop(0.5, "#5e3615"); wood.addColorStop(1, "#3b200c");
  roundRect(x, 0, 0, cw, ch, U(30)); x.fillStyle = wood; x.fill();
  x.strokeStyle = "rgba(224,178,82,.55)"; x.lineWidth = 1.2; roundRect(x, U(6), U(6), cw - U(12), ch - U(12), U(24)); x.stroke();
  // tapis
  var g = x.createRadialGradient(cw / 2, ch * 0.45, U(80), cw / 2, ch / 2, U(620));
  g.addColorStop(0, "#1a8a63"); g.addColorStop(1, "#0b4a35");
  x.fillStyle = g; x.fillRect(ox - U(14), oy - U(14), U(W + 28), U(L + 28));
  // bandes (cushions) : liseré sombre
  x.fillStyle = "#0a3b2a";
  [[ox - U(14), oy - U(14), U(W + 28), U(14)], [ox - U(14), oy + U(L), U(W + 28), U(14)], [ox - U(14), oy - U(14), U(14), U(L + 28)], [ox + U(W), oy - U(14), U(14), U(L + 28)]].forEach(function (r) { x.fillRect(r[0], r[1], r[2], r[3]); });
  // poches
  C.POCKETS.forEach(function (p) {
    var px = ox + U(p.x), py = oy + U(p.y);
    x.beginPath(); x.arc(px, py, U(p.r + 3), 0, 7); x.fillStyle = "#2a1808"; x.fill();
    x.beginPath(); x.arc(px, py, U(p.r), 0, 7); var pg = x.createRadialGradient(px, py, 1, px, py, U(p.r)); pg.addColorStop(0, "#000"); pg.addColorStop(1, "#171008"); x.fillStyle = pg; x.fill();
  });
  // mouches (diamants)
  x.fillStyle = "#E0B252";
  for (var i = 1; i < 4; i++) { diamond(x, ox + U(W * i / 4), oy - U(25)); diamond(x, ox + U(W * i / 4), oy + U(L + 25)); }
  for (var j = 1; j < 8; j++) { if (j === 4) continue; diamond(x, ox - U(25), oy + U(L * j / 8)); diamond(x, ox + U(W + 25), oy + U(L * j / 8)); }
  // ligne de casse et mouche du triangle
  x.strokeStyle = "rgba(255,255,255,.16)"; x.lineWidth = 1; x.beginPath(); x.moveTo(ox, oy + U(C.HEAD_Y)); x.lineTo(ox + U(W), oy + U(C.HEAD_Y)); x.stroke();
  x.fillStyle = "rgba(255,255,255,.22)"; x.beginPath(); x.arc(ox + U(C.FOOT.x), oy + U(C.FOOT.y), U(3), 0, 7); x.fill();
  // marque Killer au centre
  x.globalAlpha = 0.07; x.fillStyle = "#fff"; x.font = "700 " + U(46) + "px Sancreek, Rye, serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText("Killer", ox + U(W / 2), oy + U(L / 2)); x.globalAlpha = 1;
  return c;
}
function diamond(x, cx, cy) { var s = U(5); x.beginPath(); x.moveTo(cx, cy - s); x.lineTo(cx + s * 0.6, cy); x.lineTo(cx, cy + s); x.lineTo(cx - s * 0.6, cy); x.closePath(); x.fill(); }
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

function drawBall(x, b, px, py, r) {
  x.beginPath(); x.arc(px + r * 0.18, py + r * 0.24, r, 0, 7); x.fillStyle = "rgba(0,0,0,.32)"; x.fill();
  x.save(); x.beginPath(); x.arc(px, py, r, 0, 7); x.clip();
  if (b.n === 0) { x.fillStyle = "#f6f1e6"; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
  else if (b.n > 8) { x.fillStyle = "#f4efe4"; x.fillRect(px - r, py - r, 2 * r, 2 * r); x.fillStyle = ballColor(b.n); x.fillRect(px - r, py - r * 0.56, 2 * r, r * 1.12); }
  else { x.fillStyle = ballColor(b.n); x.fillRect(px - r, py - r, 2 * r, 2 * r); }
  if (b.n) {
    x.beginPath(); x.arc(px, py, r * 0.47, 0, 7); x.fillStyle = "#fbf8f1"; x.fill();
    x.fillStyle = "#111"; x.font = "700 " + Math.max(6, r * 0.62) + "px 'Barlow Condensed', Arial, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillText(String(b.n), px, py + r * 0.04);
  }
  var hl = x.createRadialGradient(px - r * 0.4, py - r * 0.45, r * 0.05, px, py, r * 1.05);
  hl.addColorStop(0, "rgba(255,255,255,.75)"); hl.addColorStop(0.25, "rgba(255,255,255,.12)"); hl.addColorStop(0.7, "rgba(0,0,0,0)"); hl.addColorStop(1, "rgba(0,0,0,.35)");
  x.fillStyle = hl; x.fillRect(px - r, py - r, 2 * r, 2 * r);
  x.restore();
}
function myTurnHuman() { return game && game.phase === "aim" && game.winner === null && !game.players[game.cur].bot; }
function draw(now) {
  var x = ctx; x.setTransform(dpr, 0, 0, dpr, 0, 0);
  var cw = cv.width / dpr, ch = cv.height / dpr;
  x.clearRect(0, 0, cw, ch);
  if (felt) x.drawImage(felt, 0, 0, cw, ch);
  var g = game, cue = g.cue(), cx = ox + U(cue.x), cy = oy + U(cue.y), r = U(R);
  // zone de placement
  if (g.phase === "aim" && g.ballInHand && g.kitchenOnly) { x.fillStyle = "rgba(224,178,82,.07)"; x.fillRect(ox, oy + U(C.HEAD_Y), U(W), U(L - C.HEAD_Y)); }
  // poches à annoncer
  if (g.phase === "aim" && g.needsCall()) {
    var pulse = 0.5 + 0.5 * Math.sin(now / 220);
    C.POCKETS.forEach(function (p, i) {
      var px = ox + U(p.ax), py = oy + U(p.ay), on = g.calledPocket === i;
      x.beginPath(); x.arc(px, py, U(on ? 20 : 17 + pulse * 4), 0, 7);
      x.strokeStyle = on ? "#F4CF75" : "rgba(244,207,117," + (0.35 + pulse * 0.4) + ")"; x.lineWidth = on ? 3 : 2; x.stroke();
      if (on) { x.fillStyle = "rgba(244,207,117,.25)"; x.fill(); }
    });
  }
  // billes
  g.balls.forEach(function (b) { if (!b.potted && b.n !== 0) drawBall(x, b, ox + U(b.x), oy + U(b.y), r); });
  if (!cue.potted) drawBall(x, cue, cx, cy, r);
  if (g.phase === "aim" && g.ballInHand && !g.players[g.cur].bot) {
    x.beginPath(); x.arc(cx, cy, r * 1.9, 0, 7); x.strokeStyle = "rgba(244,207,117," + (0.45 + 0.3 * Math.sin(now / 200)) + ")"; x.lineWidth = 2; x.setLineDash([4, 4]); x.stroke(); x.setLineDash([]);
  }
  if (g.phase === "aim" && g.winner === null && !cue.potted) {
    var a = bot ? bot.angle : aim, pw = bot ? bot.power : power;
    if (!g.players[g.cur].bot || bot) drawAim(x, cx, cy, a, pw);
  }
}
function drawAim(x, cx, cy, a, pw) {
  var g = game, cue = g.cue(), hit = C.castAim(g.balls, cue.x, cue.y, a), dx = Math.cos(a), dy = Math.sin(a), r = U(R);
  var legal = !hit.ball || g.legalTargets().indexOf(hit.ball.n) >= 0;
  if (!g.players[g.cur].bot) {
    x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(cx + dx * r, cy + dy * r); x.lineTo(ox + U(hit.gx), oy + U(hit.gy)); x.stroke();
    x.beginPath(); x.arc(ox + U(hit.gx), oy + U(hit.gy), r, 0, 7); x.strokeStyle = legal ? "rgba(255,255,255,.9)" : "#ff5a4a"; x.stroke();
    if (hit.ball) {
      if (!legal) { var gx = ox + U(hit.gx), gy = oy + U(hit.gy), k = r * 0.5; x.beginPath(); x.moveTo(gx - k, gy - k); x.lineTo(gx + k, gy + k); x.moveTo(gx + k, gy - k); x.lineTo(gx - k, gy + k); x.strokeStyle = "#ff5a4a"; x.lineWidth = 2; x.stroke(); }
      else {
        var bx = ox + U(hit.ball.x), by = oy + U(hit.ball.y), len = U(40 + 140 * Math.max(0.15, hit.dot));
        x.strokeStyle = "rgba(255,255,255,.85)"; x.lineWidth = 1.6; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + hit.nx * len, by + hit.ny * len); x.stroke();
        var tl = Math.sqrt(hit.tx * hit.tx + hit.ty * hit.ty);
        if (tl > 0.05) { x.strokeStyle = "rgba(255,255,255,.35)"; x.lineWidth = 1; x.beginPath(); x.moveTo(ox + U(hit.gx), oy + U(hit.gy)); x.lineTo(ox + U(hit.gx + hit.tx / tl * 70 * tl), oy + U(hit.gy + hit.ty / tl * 70 * tl)); x.stroke(); }
      }
    }
  }
  // queue
  var pull = U(10 + pw * 90), start = r + pull, len2 = U(470);
  var sx = cx - dx * start, sy = cy - dy * start, ex = cx - dx * (start + len2), ey = cy - dy * (start + len2);
  x.save(); x.lineCap = "round";
  x.strokeStyle = "rgba(0,0,0,.35)"; x.lineWidth = U(9); x.beginPath(); x.moveTo(sx + 3, sy + 4); x.lineTo(ex + 3, ey + 4); x.stroke();
  var grad = x.createLinearGradient(sx, sy, ex, ey);
  grad.addColorStop(0, "#f3ead8"); grad.addColorStop(0.025, "#f3ead8"); grad.addColorStop(0.03, "#1d1d1d"); grad.addColorStop(0.05, "#e9cf96");
  grad.addColorStop(0.62, "#c79b55"); grad.addColorStop(0.64, "#2a160a"); grad.addColorStop(0.72, "#E0B252"); grad.addColorStop(0.74, "#3b1f0c"); grad.addColorStop(1, "#24130a");
  x.strokeStyle = grad; x.lineWidth = U(7); x.beginPath(); x.moveTo(sx, sy); x.lineTo(ex, ey); x.stroke();
  x.restore();
}
function startLoop() { stopLoop(); lastT = performance.now(); raf = requestAnimationFrame(frame); }
function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
var prevPhase = null, prevCur = null;
function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!game || view !== "game") return;
  var dt = Math.min(0.033, (now - lastT) / 1000); lastT = now;
  if (game.phase === "moving") {
    game.update(dt, FX);
    if (game.phase !== "moving") afterShot();
  }
  if (bot && bot.step) bot.step(now);
  maybeBot();
  draw(now);
}
function afterShot() {
  renderHud();
  var m = game.message;
  if (game.winner !== null) { setTimeout(showEnd, 700); return; }
  if (m) showBanner(m.text, m.kind);
  if (!game.players[game.cur].bot) {
    if (game.needsCall()) setTimeout(function () { if (game && game.needsCall() && game.calledPocket === null) showBanner("Annonce ta poche : touche la poche où tu vas rentrer la 8.", "info"); }, m ? 1800 : 0);
    else if (game.ballInHand) setTimeout(function () { if (game && game.ballInHand) showBanner("Bille en main : fais glisser la blanche où tu veux.", "info"); }, 1800);
    aim = aimToward();
  }
}
function aimToward() {
  var c = game.cue(), t = game.legalTargets().map(function (n) { return game.ball(n); }).filter(Boolean)
    .sort(function (a, b) { return Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y); })[0];
  return t ? Math.atan2(t.y - c.y, t.x - c.x) : aim;
}
function showBanner(text, kind) {
  var b = $(".pBanner", root); if (!b) return;
  b.textContent = text; b.className = "pBanner show " + (kind || "info");
  clearTimeout(bannerTimer); bannerTimer = setTimeout(function () { b.classList.remove("show"); }, kind === "foul" ? 3600 : 2600);
}
function renderHud() {
  [0, 1].forEach(function (i) {
    var p = game.players[i], box = $('.pp[data-p="' + i + '"]', root); if (!box) return;
    var grp = p.group, balls = "";
    if (grp) {
      var nums = grp === "solid" ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15];
      balls = nums.map(function (n) { return miniBall(n, game.ball(n).potted); }).join("");
      if (game.onEight(i)) balls = miniBall(8, false) + '<span class="mbTxt">sur la 8</span>';
    } else balls = '<span class="mbTxt">' + (game.isBreak ? "Casse" : "Table ouverte") + '</span>';
    var on = game.cur === i && game.winner === null;
    box.className = "pp" + (on ? " on" : "") + (i === 1 ? " right" : "");
    box.innerHTML = '<div class="ppName">' + esc(p.name) + '</div><div class="ppGroup">' + (grp ? (grp === "solid" ? "Pleines" : "Rayées") : "") + '</div><div class="ppBalls">' + balls + '</div>' + (on && game.ballInHand ? '<div class="ppTag">Bille en main</div>' : "");
  });
}
function showEnd() {
  if (!game || view !== "game") return;
  if (!recorded) { recorded = true; eloDelta = recordGame(game, level); }
  var w = game.players[game.winner], meWon = game.winner === 0;
  var deltaTxt = eloDelta === 0 ? "" : '<p class="endElo">' + esc(game.players[0].name) + ' : ' + (eloDelta > 0 ? "+" : "") + eloDelta + ' → cote ' + rating(game.players[0].name) + '</p>';
  var m = el('<div class="pModal end"><div class="pModalIn"><div class="endStar">' + star(44, "#E0B252") + '</div><h2>' + esc(w.name) + ' gagne&nbsp;!</h2><p>' + esc(game.endReason) + '.</p>' + deltaTxt +
    '<div class="pBtns"><button class="pBtn" data-act="again">Revanche</button><button class="pBtn ghost" data-act="home">Menu</button></div></div></div>');
  root.appendChild(m);
  vibrate(meWon || !vsBot ? [30, 60, 30] : 40);
  if (meWon || !vsBot) { blip(523, 0.18, 0.2); setTimeout(function () { blip(659, 0.18, 0.2); }, 150); setTimeout(function () { blip(784, 0.3, 0.22); }, 300); }
}
function askQuit() {
  if (game && game.winner === null && game.turnNo > 0) {
    root.appendChild(el('<div class="pModal"><div class="pModalIn"><h2>Quitter la partie&nbsp;?</h2><p>Elle ne sera pas comptée.</p><div class="pBtns"><button class="pBtn danger" data-act="quit-yes">Quitter</button><button class="pBtn ghost" data-act="quit-no">Continuer</button></div></div></div>'));
  } else showHome();
}
function hideModal() { root.querySelectorAll(".pModal").forEach(function (m) { m.remove(); }); }

/* ---------- Commandes ---------- */
function tablePoint(e) {
  var r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale };
}
function bindGameInput() {
  cv.addEventListener("pointerdown", function (e) {
    if (!myTurnHuman()) return;
    audio(); e.preventDefault(); cv.setPointerCapture(e.pointerId);
    var p = tablePoint(e), c = game.cue();
    if (game.needsCall()) {
      for (var i = 0; i < C.POCKETS.length; i++) {
        var pk = C.POCKETS[i];
        if (Math.hypot(p.x - pk.ax, p.y - pk.ay) < 48) { game.calledPocket = i; vibrate(10); showBanner("Poche annoncée. À toi de jouer la 8.", "good"); drag = { kind: "none" }; return; }
      }
    }
    if (game.ballInHand && Math.hypot(p.x - c.x, p.y - c.y) < R * 3.4) { drag = { kind: "cue", dx: c.x - p.x, dy: c.y - p.y }; return; }
    drag = { kind: "aim" };
    if (Math.hypot(p.x - c.x, p.y - c.y) > R) aim = Math.atan2(p.y - c.y, p.x - c.x);
  });
  cv.addEventListener("pointermove", function (e) {
    if (!drag || !myTurnHuman()) return;
    var p = tablePoint(e), c = game.cue();
    if (drag.kind === "cue") game.placeCue(p.x + drag.dx, p.y + drag.dy);
    else if (drag.kind === "aim" && Math.hypot(p.x - c.x, p.y - c.y) > R) aim = Math.atan2(p.y - c.y, p.x - c.x);
  });
  var end = function () { drag = null; };
  cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);

  var fine = $(".fine", root), fx0 = null, shift = 0;
  fine.addEventListener("pointerdown", function (e) { if (!myTurnHuman()) return; fx0 = e.clientX; fine.setPointerCapture(e.pointerId); e.preventDefault(); });
  fine.addEventListener("pointermove", function (e) {
    if (fx0 === null) return;
    var d = e.clientX - fx0; fx0 = e.clientX; aim += d * 0.0018; shift += d; fine.style.backgroundPosition = shift + "px 0";
  });
  var fend = function () { fx0 = null; }; fine.addEventListener("pointerup", fend); fine.addEventListener("pointercancel", fend);

  var pw = $(".power", root), fill = $(".pwFill", root), px0 = null;
  var setP = function (v) { power = v; fill.style.transform = "scaleX(" + v + ")"; pw.classList.toggle("hot", v > 0.85); };
  pw.addEventListener("pointerdown", function (e) {
    if (!myTurnHuman() || game.cue().potted) return;
    if (game.needsCall() && game.calledPocket === null) { showBanner("Annonce d'abord ta poche : touche la poche visée pour la 8.", "foul"); return; }
    audio(); px0 = e.clientX; pw.setPointerCapture(e.pointerId); e.preventDefault(); pw.classList.add("drag");
  });
  pw.addEventListener("pointermove", function (e) {
    if (px0 === null) return;
    var w = pw.getBoundingClientRect().width;
    setP(Math.max(0, Math.min(1, (e.clientX - px0) / (w * 0.78))));
  });
  var pend = function () {
    if (px0 === null) return;
    px0 = null; pw.classList.remove("drag");
    var p = power; setP(0);
    if (p < 0.02 || !myTurnHuman()) return;
    hideSpin();
    if (game.shoot(aim, p, spin) === "ok") { FX.cue(p); spin = 0; drawSpinUi(); renderHud(); }
  };
  pw.addEventListener("pointerup", pend); pw.addEventListener("pointercancel", pend);

  var big = $(".spinBig", root);
  big.addEventListener("pointerdown", function (e) {
    var r = big.getBoundingClientRect(), y = (e.clientY - r.top - r.height / 2) / (r.height / 2 * 0.8);
    spin = Math.max(-1, Math.min(1, -y)); if (Math.abs(spin) < 0.12) spin = 0; drawSpinUi(); vibrate(8);
  });
  drawSpinUi();
}
function drawSpinUi() {
  if (!root) return;
  var y = -spin * 34;
  root.querySelectorAll(".spinBig i").forEach(function (i) { i.style.transform = "translate(-50%,-50%) translateY(" + y + "px)"; });
  root.querySelectorAll(".sbBall i").forEach(function (i) { i.style.transform = "translate(-50%,-50%) translateY(" + (-spin * 7) + "px)"; });
  var b = $(".spinBtn small", root); if (b) b.textContent = spin > 0 ? "Coulé" : spin < 0 ? "Rétro" : "Effet";
}
function toggleSpin() { var p = $(".spinPop", root); if (p) p.hidden = !p.hidden; }
function hideSpin() { var p = $(".spinPop", root); if (p) p.hidden = true; }

/* ---------- L'ordi joue ---------- */
function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
function maybeBot() {
  if (bot || !game || game.phase !== "aim" || game.winner !== null) return;
  var p = game.players[game.cur]; if (!p.bot) return;
  bot = { angle: aim, power: 0, step: null };
  var t0 = performance.now();
  bot.step = function (now) { if (now - t0 > 650) { bot.step = null; think(); } };
}
function think() {
  var plan = C.planBotShot(game, game.players[game.cur].bot);
  var c = game.cue(), from = { x: c.x, y: c.y }, a0 = bot.angle, t0 = performance.now();
  var da = Math.atan2(Math.sin(plan.angle - a0), Math.cos(plan.angle - a0));
  if (game.needsCall() && plan.pocket !== null) game.calledPocket = plan.pocket;
  bot.step = function (now) {
    var t = (now - t0) / 1000;
    if (plan.cue && t < 0.45) { var k = ease(t / 0.45); c.x = from.x + (plan.cue.x - from.x) * k; c.y = from.y + (plan.cue.y - from.y) * k; return; }
    if (plan.cue && !plan.placed) { plan.placed = true; c.x = from.x; c.y = from.y; if (!game.placeCue(plan.cue.x, plan.cue.y)) game.freeCueSpot(); }
    var ta = t - (plan.cue ? 0.45 : 0);
    if (ta < 0.8) { bot.angle = a0 + da * ease(Math.max(0, ta) / 0.8); return; }
    bot.angle = plan.angle;
    if (ta < 1.35) { bot.power = plan.power * ease((ta - 0.8) / 0.55); return; }
    if (game.needsCall() && game.calledPocket === null) game.calledPocket = 0;
    var res = game.shoot(plan.angle, plan.power, plan.spin);
    aim = plan.angle; bot = null;
    if (res === "ok") { FX.cue(plan.power); renderHud(); }
  };
}

/* ---------- Démarrage ---------- */
window.addEventListener("resize", function () { if (view === "game" && game) resize(); });
window.KillerModes = { showGate: showGate, openDigital: openDigital };
window.KillerPoolUI = { get game() { return game; }, startGame: startGame, showHome: showHome };
showGate();
})();
