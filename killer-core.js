/* Killer — Digital Mode : moteur (physique du billard + règles du Killer + ordi). Sans DOM : testable sous Node. */
(function (root) {
"use strict";

/* ---------- Table (unités : 1 = 2,54 mm ; surface de jeu 500 × 1000) ---------- */
var W = 500, L = 1000, R = 11.25;
var FRICTION = 380;          // décélération du roulé (unités/s²)
var MAX_SPEED = 2700;        // casse à fond
var BALL_E = 0.95, RAIL_E = 0.74;
var CG = 27, SG = 23;        // ouverture des poches de coin / de milieu (le long de la bande)
var HEAD_Y = L * 0.75;       // ligne de casse (zone de la blanche en bas de l'écran)
var FOOT = { x: W / 2, y: L * 0.25 };

var POCKETS = [
  { x: -5, y: -5, r: 21, ax: 8, ay: 8 }, { x: W + 5, y: -5, r: 21, ax: W - 8, ay: 8 },
  { x: -13, y: L / 2, r: 20, ax: 3, ay: L / 2 }, { x: W + 13, y: L / 2, r: 20, ax: W - 3, ay: L / 2 },
  { x: -5, y: L + 5, r: 21, ax: 8, ay: L - 8 }, { x: W + 5, y: L + 5, r: 21, ax: W - 8, ay: L - 8 }
];
function seg(ax, ay, bx, by) { return { ax: ax, ay: ay, bx: bx, by: by }; }
var RAILS = [
  seg(CG, 0, W - CG, 0), seg(CG, L, W - CG, L),
  seg(0, CG, 0, L / 2 - SG), seg(0, L / 2 + SG, 0, L - CG),
  seg(W, CG, W, L / 2 - SG), seg(W, L / 2 + SG, W, L - CG),
  // mâchoires des poches
  seg(CG, 0, CG - 14, -18), seg(W - CG, 0, W - CG + 14, -18), seg(CG, L, CG - 14, L + 18), seg(W - CG, L, W - CG + 14, L + 18),
  seg(0, CG, -18, CG - 14), seg(0, L - CG, -18, L - CG + 14), seg(W, CG, W + 18, CG - 14), seg(W, L - CG, W + 18, L - CG + 14),
  seg(0, L / 2 - SG, -16, L / 2 - SG + 5), seg(0, L / 2 + SG, -16, L / 2 + SG - 5),
  seg(W, L / 2 - SG, W + 16, L / 2 - SG + 5), seg(W, L / 2 + SG, W + 16, L / 2 + SG - 5)
];

function typeOf(n) { return n === 0 ? "cue" : n === 8 ? "eight" : n < 8 ? "solid" : "stripe"; }

/* ---------- Physique ---------- */
function moving(balls) {
  for (var i = 0; i < balls.length; i++) { var b = balls[i]; if (!b.potted && (b.vx !== 0 || b.vy !== 0)) return true; }
  return false;
}
function stepPhysics(balls, dt, ev) {
  var i, j, b, n = balls.length;
  for (i = 0; i < n; i++) {
    b = balls[i];
    if (b.potted || (b.vx === 0 && b.vy === 0)) continue;
    b.x += b.vx * dt; b.y += b.vy * dt;
    var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy), ns = sp - FRICTION * dt;
    if (ns <= 4) { b.vx = 0; b.vy = 0; } else { b.vx *= ns / sp; b.vy *= ns / sp; }
  }
  for (i = 0; i < n; i++) {
    var a = balls[i]; if (a.potted) continue;
    for (j = i + 1; j < n; j++) {
      b = balls[j]; if (b.potted) continue;
      var dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= 4 * R * R || d2 === 0) continue;
      var d = Math.sqrt(d2), nx = dx / d, ny = dy / d, ov = 2 * R - d;
      a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
      var rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rv <= 0) continue;
      var preA = Math.sqrt(a.vx * a.vx + a.vy * a.vy), preB = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      var imp = (1 + BALL_E) / 2 * rv;
      a.vx -= imp * nx; a.vy -= imp * ny; b.vx += imp * nx; b.vy += imp * ny;
      if (ev && ev.hit) ev.hit(a, b, rv, preA, preB);
    }
  }
  for (i = 0; i < n; i++) {
    b = balls[i]; if (b.potted) continue;
    for (j = 0; j < RAILS.length; j++) {
      var s = RAILS[j], sx = s.bx - s.ax, sy = s.by - s.ay;
      var t = ((b.x - s.ax) * sx + (b.y - s.ay) * sy) / (sx * sx + sy * sy);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      var px = s.ax + sx * t, py = s.ay + sy * t, ddx = b.x - px, ddy = b.y - py, dd = ddx * ddx + ddy * ddy;
      if (dd >= R * R || dd === 0) continue;
      var dl = Math.sqrt(dd), rx = ddx / dl, ry = ddy / dl;
      b.x = px + rx * R; b.y = py + ry * R;
      var vn = b.vx * rx + b.vy * ry;
      if (vn < 0) {
        var tx = b.vx - vn * rx, ty = b.vy - vn * ry;
        b.vx = tx * 0.96 - vn * RAIL_E * rx; b.vy = ty * 0.96 - vn * RAIL_E * ry;
        if (ev && ev.rail) ev.rail(b, -vn);
      }
    }
    for (j = 0; j < POCKETS.length; j++) {
      var p = POCKETS[j], qx = b.x - p.x, qy = b.y - p.y;
      if (qx * qx + qy * qy < p.r * p.r) { pot(b, j, ev); break; }
    }
    if (!b.potted && (b.x < -40 || b.x > W + 40 || b.y < -40 || b.y > L + 40)) pot(b, nearestPocket(b.x, b.y), ev);
  }
}
function pot(b, idx, ev) { b.potted = true; b.vx = 0; b.vy = 0; b.pocket = idx; if (ev && ev.pot) ev.pot(b, idx); }
function nearestPocket(x, y) {
  var best = 0, bd = 1e9;
  POCKETS.forEach(function (p, i) { var d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (d < bd) { bd = d; best = i; } });
  return best;
}
function simulate(balls, dt, ev) {
  var max = 0;
  balls.forEach(function (b) { if (!b.potted) max = Math.max(max, Math.abs(b.vx), Math.abs(b.vy)); });
  var steps = Math.max(1, Math.ceil(max * dt / (R * 0.45)));
  for (var k = 0; k < steps; k++) stepPhysics(balls, dt / steps, ev);
}


/* ---------- Visée : première bille touchée sur la ligne de tir ---------- */
function castAim(balls, x, y, angle) {
  var dx = Math.cos(angle), dy = Math.sin(angle), best = null, bt = 1e9;
  balls.forEach(function (b) {
    if (b.potted || b.n === 0) return;
    var fx = b.x - x, fy = b.y - y, proj = fx * dx + fy * dy;
    if (proj <= 0) return;
    var perp2 = fx * fx + fy * fy - proj * proj, rr = 4 * R * R;
    if (perp2 > rr) return;
    var tt = proj - Math.sqrt(rr - perp2);
    if (tt < bt) { bt = tt; best = b; }
  });
  // bandes (approximation : rectangle à R du bord)
  var tw = 1e9;
  if (dx > 0) tw = Math.min(tw, (W - R - x) / dx); if (dx < 0) tw = Math.min(tw, (R - x) / dx);
  if (dy > 0) tw = Math.min(tw, (L - R - y) / dy); if (dy < 0) tw = Math.min(tw, (R - y) / dy);
  if (best && bt < tw) {
    var gx = x + dx * bt, gy = y + dy * bt, nx = (best.x - gx) / (2 * R), ny = (best.y - gy) / (2 * R);
    var dot = dx * nx + dy * ny;
    return { ball: best, t: bt, gx: gx, gy: gy, nx: nx, ny: ny, tx: dx - dot * nx, ty: dy - dot * ny, dot: dot };
  }
  return { ball: null, t: tw, gx: x + dx * tw, gy: y + dy * tw };
}

/* ---------- Le Killer ---------- */
var ANIMALS = ["Chèvre", "Renard", "Panda", "Lion", "Cochon", "Loup", "Ours", "Chat", "Perroquet", "Taureau"];
var LEVELS = {
  easy: { label: "Facile", ang: 0.045, pow: 0.13, pick: 4 },
  normal: { label: "Moyen", ang: 0.016, pow: 0.06, pick: 2 },
  hard: { label: "Fort", ang: 0.005, pow: 0.025, pick: 1 }
};
var START_LIVES = 3;
function shuffle(a, rng) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var k = Math.floor((rng || Math.random)() * (i + 1)); var t = a[i]; a[i] = a[k]; a[k] = t; } return a; }

function Killer(opts) {
  opts = opts || {};
  this.rng = opts.rng || Math.random;
  this.players = (opts.players || []).map(function (p, i) {
    return { id: p.id || "p" + i, name: p.name, char: p.char || null, bot: p.bot || null, lives: START_LIVES, wins: p.wins || 0, out: false };
  });
  this.round = 0;
  this.log = [];
  this.startRound();
}
Killer.prototype.rackBalls = function () {
  var rng = this.rng, nums = shuffle([1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15], rng);
  var slots = [], dy = Math.sqrt(3) * R * 1.002, dx = 2 * R * 1.002, out = [];
  for (var r = 0; r < 5; r++) for (var c = 0; c <= r; c++) slots.push({ x: FOOT.x + (c - r / 2) * dx, y: FOOT.y - r * dy, r: r, c: c });
  slots.forEach(function (s) {
    var n = s.r === 2 && s.c === 1 ? 8 : nums.shift();
    out.push({ n: n, x: s.x + (rng() - 0.5) * 0.02, y: s.y + (rng() - 0.5) * 0.02, vx: 0, vy: 0, potted: false });
  });
  return out;
};
Killer.prototype.startRound = function () {
  this.round++;
  this.players.forEach(function (p) { p.lives = START_LIVES; p.out = false; });
  this.balls = [{ n: 0, x: W / 2, y: L * 0.8, vx: 0, vy: 0, potted: false }].concat(this.rackBalls());
  this.phase = "aim"; this.isBreak = true; this.ballInHand = true; this.kitchenOnly = true;
  this.winner = null; this.tour = 0; this.shot = null; this.last = null; this.shots = 0; this.lastShooter = null;
  this.newTour();
};
Killer.prototype.alive = function () { return this.players.filter(function (p) { return !p.out; }); };
Killer.prototype.byId = function (id) { for (var i = 0; i < this.players.length; i++) if (this.players[i].id === id) return this.players[i]; return null; };
Killer.prototype.current = function () { return this.byId(this.cur); };
Killer.prototype.newTour = function () {
  this.tour++;
  this.order = shuffle(this.alive().map(function (p) { return p.id; }), this.rng);
  // jamais deux fois de suite le même tireur d'un tour à l'autre
  if (this.order.length > 1 && this.order[0] === this.lastShooter) { var t0 = this.order[0]; this.order[0] = this.order[1]; this.order[1] = t0; }
  this.played = [];
  this.cur = this.order.shift();
};
Killer.prototype.cue = function () { return this.balls[0]; };
Killer.prototype.ball = function (n) { for (var i = 0; i < this.balls.length; i++) if (this.balls[i].n === n) return this.balls[i]; return null; };
Killer.prototype.onTable = function () { return this.balls.filter(function (b) { return b.n !== 0 && !b.potted; }); };
Killer.prototype.canPlaceCue = function (x, y) {
  if (x < R || x > W - R || y < R || y > L - R) return false;
  if (this.kitchenOnly && y < HEAD_Y) return false;
  for (var i = 1; i < this.balls.length; i++) {
    var b = this.balls[i]; if (b.potted) continue;
    if ((b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) < 4 * R * R * 1.02) return false;
  }
  return true;
};
Killer.prototype.placeCue = function (x, y) {
  if (!this.ballInHand || this.phase !== "aim") return false;
  x = Math.max(R, Math.min(W - R, x)); y = Math.max(this.kitchenOnly ? HEAD_Y : R, Math.min(L - R, y));
  if (!this.canPlaceCue(x, y)) return false;
  var c = this.cue(); c.x = x; c.y = y; c.potted = false; return true;
};
Killer.prototype.freeCueSpot = function () {
  var c = this.cue(); c.potted = false; c.vx = c.vy = 0;
  for (var y = L * 0.8; y < L - R; y += 2 * R) for (var dx = 0; dx < W / 2; dx += 2 * R) for (var s = -1; s <= 1; s += 2) {
    var x = W / 2 + s * dx; if (this.canPlaceCue(x, y)) { c.x = x; c.y = y; return; }
  }
};
Killer.prototype.shoot = function (angle, power, spin) {
  if (this.phase !== "aim") return "busy";
  power = Math.max(0.01, Math.min(1, power));
  var speed = Math.max(40, MAX_SPEED * Math.pow(power, 1.25)), c = this.cue(), dx = Math.cos(angle), dy = Math.sin(angle);
  c.vx = dx * speed; c.vy = dy * speed;
  this.shot = { potted: [], scratch: false, spin: spin || 0, dx: dx, dy: dy, spun: false, touched: false };
  this.phase = "moving"; this.ballInHand = false;
  return "ok";
};
Killer.prototype.events = function (fx) {
  var g = this;
  return {
    hit: function (a, b, rv, preA, preB) {
      var sh = g.shot, cue = a.n === 0 ? a : b.n === 0 ? b : null;
      if (sh && cue && !sh.touched) {
        sh.touched = true;
        if (sh.spin && !sh.spun) { sh.spun = true; var pre = cue === a ? preA : preB, k = sh.spin * pre * 0.55; cue.vx += sh.dx * k; cue.vy += sh.dy * k; }
      }
      if (fx && fx.hit) fx.hit(rv);
    },
    rail: function (b, v) { if (fx && fx.rail) fx.rail(v); },
    pot: function (b, idx) {
      if (g.shot) { if (b.n === 0) g.shot.scratch = true; else g.shot.potted.push(b.n); }
      if (fx && fx.pot) fx.pot(b.n, idx);
    }
  };
};
Killer.prototype.update = function (dt, fx) {
  if (this.phase !== "moving") return;
  simulate(this.balls, dt, this.events(fx));
  if (!moving(this.balls)) this.resolve();
};
Killer.prototype.resolve = function () {
  var sh = this.shot, p = this.current(), wasBreak = this.isBreak;
  var potted = sh.potted.slice(), eight = potted.indexOf(8) >= 0;
  var res = { id: p.id, name: p.name, potted: potted, eight: eight, scratch: sh.scratch, delta: 0, rebreak: false, out: false, rerack: false, winner: null };
  this.shots++;
  if (wasBreak && !potted.length && !sh.scratch) {
    res.rebreak = true;                         // casse sans rien rentrer : il recasse tout de suite
  } else {
    if (!potted.length || sh.scratch) res.delta -= 1;
    if (eight) res.delta += 1;
    p.lives = Math.max(0, p.lives + res.delta);
    if (p.lives === 0) { p.out = true; res.out = true; }
  }
  this.isBreak = false; this.kitchenOnly = false;
  if (sh.scratch) { this.freeCueSpot(); this.ballInHand = true; }
  if (!this.onTable().length) {                 // tout est rentré : on remet le triangle, avec une nouvelle 8
    res.rerack = true;
    var c = this.cue();
    this.balls = [c].concat(this.rackBalls());
    if (!this.canPlaceCue(c.x, c.y)) { this.freeCueSpot(); }
    this.ballInHand = true;
  }
  this.phase = "aim"; this.shot = null;
  var alive = this.alive();
  if (alive.length <= 1) {
    var w = alive[0] || p;
    w.wins++; this.winner = w.id; res.winner = w.id; this.phase = "roundEnd";
  } else if (!res.rebreak) {
    this.played.push(p.id); this.lastShooter = p.id;
    var self = this;
    this.order = this.order.filter(function (id) { return !self.byId(id).out; });
    if (!this.order.length) this.newTour(); else this.cur = this.order.shift();
  }
  this.last = res; this.log.push(res);
  return res;
};
Killer.prototype.snapshot = function () {
  var keys = ["players", "round", "balls", "phase", "isBreak", "ballInHand", "kitchenOnly", "winner", "tour", "order", "played", "cur", "shots", "lastShooter"], o = {}, self = this;
  keys.forEach(function (k) { o[k] = self[k]; });
  return JSON.parse(JSON.stringify(o));
};
Killer.fromSnapshot = function (s) {
  var g = Object.create(Killer.prototype); Object.assign(g, JSON.parse(JSON.stringify(s)));
  g.rng = Math.random; g.shot = null; g.last = null; g.log = []; return g;
};

/* ---------- L'ordi ---------- */
function pathClear(balls, ax, ay, bx, by, skip) {
  var sx = bx - ax, sy = by - ay, l2 = sx * sx + sy * sy || 1;
  for (var i = 0; i < balls.length; i++) {
    var b = balls[i]; if (b.potted || skip.indexOf(b.n) >= 0) continue;
    var t = ((b.x - ax) * sx + (b.y - ay) * sy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    var px = ax + sx * t - b.x, py = ay + sy * t - b.y;
    if (px * px + py * py < 4 * R * R * 0.98) return false;
  }
  return true;
}
function speedToPower(s) { return Math.max(0.06, Math.min(1, Math.pow(Math.min(s, MAX_SPEED) / MAX_SPEED, 1 / 1.25))); }
function potCandidates(game, cx, cy) {
  var out = [], balls = game.balls;
  game.onTable().forEach(function (t) {
    POCKETS.forEach(function (p, pi) {
      var ox = p.ax - t.x, oy = p.ay - t.y, d2 = Math.sqrt(ox * ox + oy * oy); if (d2 < 1) return;
      var ux = ox / d2, uy = oy / d2, gx = t.x - ux * 2 * R, gy = t.y - uy * 2 * R;
      var vx = gx - cx, vy = gy - cy, d1 = Math.sqrt(vx * vx + vy * vy); if (d1 < 1) return;
      var cos = (vx * ux + vy * uy) / d1;
      if (cos < 0.26) return;
      if (!pathClear(balls, cx, cy, gx, gy, [0, t.n]) || !pathClear(balls, t.x, t.y, p.ax, p.ay, [0, t.n])) return;
      var vObj = Math.sqrt(2 * FRICTION * d2) + 160, vCue = vObj / Math.max(cos, 0.3) / 0.97;
      out.push({ angle: Math.atan2(vy, vx), power: speedToPower(Math.sqrt(vCue * vCue + 2 * FRICTION * d1)), target: t.n,
        score: cos * cos * 1000 / (d1 + d2 * 1.6 + 120) * (t.n === 8 ? 1.25 : 1) });
    });
  });
  return out.sort(function (a, b) { return b.score - a.score; });
}
function evalShot(game, cand, cuePos) {
  var g = Killer.fromSnapshot(game.snapshot()), me = g.cur;
  if (cuePos) { var c = g.cue(); c.x = cuePos.x; c.y = cuePos.y; c.potted = false; }
  if (g.shoot(cand.angle, cand.power, cand.spin || 0) !== "ok") return -999;
  var guard = 0; while (g.phase === "moving" && guard++ < 2400) g.update(1 / 60);
  var r = g.last; if (!r) return -999;
  var v = r.delta * 100 + (r.potted.length && !r.scratch ? 40 : 0) + (r.rebreak ? 50 : 0);
  if (r.out) v -= 200;
  void me; return v;
}
function planBotShot(game, levelKey, rng) {
  rng = rng || Math.random;
  var lv = LEVELS[levelKey] || LEVELS.normal, cuePos = null;
  var gauss = function () { return (rng() + rng() + rng() - 1.5) * 1.4; };
  if (game.isBreak) {
    var bx = W / 2 + (rng() - 0.5) * 120, by = L * 0.8;
    var apex = game.onTable().reduce(function (m, b) { return b.y > m.y ? b : m; }, { x: W / 2, y: -1e9 });
    return { cue: { x: bx, y: by }, angle: Math.atan2(apex.y - by, apex.x - bx) + (rng() - 0.5) * 0.01, power: 0.9 + rng() * 0.1, spin: 0 };
  }
  if (game.ballInHand) {
    var best = null;
    for (var gx = 0; gx < 7; gx++) for (var gy = 0; gy < 13; gy++) {
      var x = R + 10 + gx * (W - 2 * R - 20) / 6, y = R + 10 + gy * (L - 2 * R - 20) / 12;
      if (!game.canPlaceCue(x, y)) continue;
      var cs = potCandidates(game, x, y);
      if (cs.length && (!best || cs[0].score > best.s)) best = { s: cs[0].score, x: x, y: y };
    }
    cuePos = best ? { x: best.x, y: best.y } : { x: game.cue().x, y: game.cue().y };
  }
  var cx = cuePos ? cuePos.x : game.cue().x, cy = cuePos ? cuePos.y : game.cue().y, list = [];
  potCandidates(game, cx, cy).slice(0, 8).forEach(function (c) {
    list.push({ angle: c.angle, power: c.power, spin: 0 }); list.push({ angle: c.angle, power: Math.min(1, c.power + 0.12), spin: -0.3 });
  });
  game.onTable().slice(0, 6).forEach(function (t) { list.push({ angle: Math.atan2(t.y - cy, t.x - cx), power: 0.75, spin: 0 }); });
  list.forEach(function (c) { c.value = evalShot(game, c, cuePos); });
  list.sort(function (a, b) { return b.value - a.value; });
  var pick = list[Math.min(list.length - 1, Math.floor(rng() * lv.pick))] || { angle: rng() * 6.28, power: 0.7, spin: 0 };
  return { cue: cuePos, angle: pick.angle + gauss() * lv.ang, power: Math.max(0.05, Math.min(1, pick.power + gauss() * lv.pow)), spin: pick.spin || 0 };
}

var API = { W: W, L: L, R: R, HEAD_Y: HEAD_Y, FOOT: FOOT, POCKETS: POCKETS, RAILS: RAILS, MAX_SPEED: MAX_SPEED, LEVELS: LEVELS, ANIMALS: ANIMALS, START_LIVES: START_LIVES,
  Killer: Killer, castAim: castAim, planBotShot: planBotShot, simulate: simulate, moving: moving, shuffle: shuffle };
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.KillerCore = API;
})(typeof window !== "undefined" ? window : this);
