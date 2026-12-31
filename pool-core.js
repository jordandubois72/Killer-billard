/* Killer — Digital Mode : moteur 8-ball (physique, règles, ordi). Sans DOM : testable sous Node. */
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

/* ---------- Partie ---------- */
function rand(rng) { return (rng || Math.random)(); }
function Game(opts) {
  opts = opts || {};
  this.players = (opts.players || [{ name: "Joueur 1" }, { name: "Joueur 2" }]).map(function (p) { return { name: p.name, bot: p.bot || null, group: null }; });
  this.cur = opts.first || 0;
  this.rng = opts.rng || Math.random;
  this.rack();
}
Game.prototype.rack = function () {
  var rng = this.rng, nums = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  for (var i = nums.length - 1; i > 0; i--) { var k = Math.floor(rand(rng) * (i + 1)); var tmp = nums[i]; nums[i] = nums[k]; nums[k] = tmp; }
  // coins du fond : une pleine et une rayée ; la 8 au centre
  var solidIdx = nums.findIndex(function (n) { return n < 8; }), solid = nums.splice(solidIdx, 1)[0];
  var stripeIdx = nums.findIndex(function (n) { return n > 8; }), stripe = nums.splice(stripeIdx, 1)[0];
  var corners = rand(rng) < 0.5 ? [solid, stripe] : [stripe, solid];
  var slots = [], dy = Math.sqrt(3) * R * 1.002, dx = 2 * R * 1.002;
  for (var r = 0; r < 5; r++) for (var c = 0; c <= r; c++) slots.push({ x: FOOT.x + (c - r / 2) * dx, y: FOOT.y - r * dy, r: r, c: c });
  this.balls = [{ n: 0, x: W / 2, y: L * 0.8, vx: 0, vy: 0, potted: false }];
  var self = this;
  slots.forEach(function (s) {
    var n;
    if (s.r === 2 && s.c === 1) n = 8;
    else if (s.r === 4 && s.c === 0) n = corners[0];
    else if (s.r === 4 && s.c === 4) n = corners[1];
    else n = nums.shift();
    self.balls.push({ n: n, x: s.x + (rand(rng) - 0.5) * 0.02, y: s.y + (rand(rng) - 0.5) * 0.02, vx: 0, vy: 0, potted: false });
  });
  this.phase = "aim"; this.isBreak = true; this.ballInHand = true; this.kitchenOnly = true;
  this.calledPocket = null; this.winner = null; this.endReason = ""; this.message = null; this.shot = null; this.turnNo = 0;
  this.players.forEach(function (p) { p.group = null; });
};
Game.prototype.ball = function (n) { for (var i = 0; i < this.balls.length; i++) if (this.balls[i].n === n) return this.balls[i]; return null; };
Game.prototype.cue = function () { return this.balls[0]; };
Game.prototype.remaining = function (group) {
  return this.balls.filter(function (b) { return !b.potted && typeOf(b.n) === group; }).length;
};
Game.prototype.onEight = function (pi) {
  var g = this.players[pi].group;
  return !!g && this.remaining(g) === 0;
};
Game.prototype.legalTargets = function (pi) {
  if (pi === undefined) pi = this.cur;
  var g = this.players[pi].group, self = this;
  if (this.onEight(pi)) return [8];
  return this.balls.filter(function (b) {
    if (b.potted || b.n === 0) return false;
    if (b.n === 8) return self.isBreak;
    return !g || typeOf(b.n) === g;
  }).map(function (b) { return b.n; });
};
Game.prototype.needsCall = function () { return !this.isBreak && this.onEight(this.cur); };
Game.prototype.canPlaceCue = function (x, y) {
  if (x < R || x > W - R || y < R || y > L - R) return false;
  if (this.kitchenOnly && y < HEAD_Y) return false;
  for (var i = 1; i < this.balls.length; i++) {
    var b = this.balls[i]; if (b.potted) continue;
    if ((b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) < 4 * R * R * 1.02) return false;
  }
  return true;
};
Game.prototype.placeCue = function (x, y) {
  if (!this.ballInHand || this.phase !== "aim") return false;
  x = Math.max(R, Math.min(W - R, x)); y = Math.max(this.kitchenOnly ? HEAD_Y : R, Math.min(L - R, y));
  if (!this.canPlaceCue(x, y)) return false;
  var c = this.cue(); c.x = x; c.y = y; c.potted = false;
  return true;
};
Game.prototype.shoot = function (angle, power, spin) {
  if (this.phase !== "aim" || this.winner !== null) return "busy";
  if (this.needsCall() && this.calledPocket === null) return "call";
  power = Math.max(0.01, Math.min(1, power));
  var speed = Math.max(40, MAX_SPEED * Math.pow(power, 1.25));
  var c = this.cue(), dx = Math.cos(angle), dy = Math.sin(angle);
  c.vx = dx * speed; c.vy = dy * speed;
  this.shot = { firstHit: null, rail: false, potted: [], scratch: false, spin: spin || 0, dx: dx, dy: dy, spun: false, wasOnEight: this.onEight(this.cur), called: this.calledPocket };
  this.phase = "moving"; this.ballInHand = false; this.message = null;
  return "ok";
};
Game.prototype.events = function (fx) {
  var g = this;
  return {
    hit: function (a, b, rv, preA, preB) {
      var sh = g.shot; if (!sh) return;
      var cue = a.n === 0 ? a : b.n === 0 ? b : null, other = cue === a ? b : a;
      if (cue && sh.firstHit === null) {
        sh.firstHit = other.n;
        if (sh.spin && !sh.spun) { // effet : coulé (+) ou rétro (−) après le premier contact
          sh.spun = true;
          var pre = cue === a ? preA : preB, k = sh.spin * pre * 0.55;
          cue.vx += sh.dx * k; cue.vy += sh.dy * k;
        }
      }
      if (fx && fx.hit) fx.hit(rv);
    },
    rail: function (b, v) { if (g.shot && g.shot.firstHit !== null) g.shot.rail = true; if (fx && fx.rail) fx.rail(v); },
    pot: function (b, idx) {
      if (!g.shot) return;
      if (b.n === 0) g.shot.scratch = true; else g.shot.potted.push({ n: b.n, pocket: idx });
      if (fx && fx.pot) fx.pot(b.n, idx);
    }
  };
};
Game.prototype.update = function (dt, fx) {
  if (this.phase !== "moving") return;
  simulate(this.balls, dt, this.events(fx));
  if (!moving(this.balls)) this.resolve();
};
Game.prototype.spotBall = function (b) {
  var y = FOOT.y;
  b.potted = false; b.vx = 0; b.vy = 0; b.x = FOOT.x;
  for (var tries = 0; tries < 60; tries++) {
    b.y = y; var ok = true;
    for (var i = 0; i < this.balls.length; i++) { var o = this.balls[i]; if (o === b || o.potted) continue; if ((o.x - b.x) * (o.x - b.x) + (o.y - b.y) * (o.y - b.y) < 4 * R * R) { ok = false; break; } }
    if (ok) return;
    y -= 2 * R + 0.5; if (y < R) y = FOOT.y + 2 * R;
  }
};
Game.prototype.resolve = function () {
  var sh = this.shot, me = this.cur, other = 1 - me, P = this.players, self = this;
  var potted = sh.potted.filter(function (p) { return p.n !== 8; });
  var eight = sh.potted.filter(function (p) { return p.n === 8; })[0];
  var foul = null;
  if (sh.scratch) foul = "La blanche est tombée";
  else if (sh.firstHit === null) foul = "Aucune bille touchée";
  else if (!this.isBreak) {
    var g = P[me].group;
    if (sh.wasOnEight) { if (sh.firstHit !== 8) foul = "Il fallait toucher la 8 en premier"; }
    else if (!g) { if (sh.firstHit === 8) foul = "La 8 touchée en premier"; }
    else if (typeOf(sh.firstHit) !== g) foul = "Première bille touchée : pas la tienne";
    if (!foul && !sh.potted.length && !sh.rail) foul = "Aucune bande touchée après le contact";
  }
  this.phase = "aim"; this.calledPocket = null; this.turnNo++;
  var name = P[me].name;
  // la 8
  if (eight) {
    if (this.isBreak) {
      this.spotBall(this.ball(8));
      this.message = { kind: "info", text: "La 8 tombe à la casse : elle est replacée." };
    } else if (sh.wasOnEight && !foul && eight.pocket === sh.called) {
      return this.finish(me, name + " rentre la 8 dans la poche annoncée");
    } else {
      var why = !sh.wasOnEight ? "a rentré la 8 trop tôt" : foul ? "a rentré la 8 avec une faute" : "a rentré la 8 dans une autre poche";
      return this.finish(other, name + " " + why);
    }
  }
  var wasBreak = this.isBreak;
  this.isBreak = false; this.kitchenOnly = false;
  // attribution des groupes (table ouverte, hors casse, sans faute)
  if (!foul && !wasBreak && !P[me].group && potted.length) {
    var grp = typeOf(potted[0].n);
    P[me].group = grp; P[other].group = grp === "solid" ? "stripe" : "solid";
    this.message = { kind: "info", text: name + " prend les " + (grp === "solid" ? "pleines" : "rayées") };
  }
  if (sh.scratch) { var c = this.cue(); c.potted = false; c.vx = c.vy = 0; c.x = W / 2; c.y = L * 0.8; }
  if (foul) {
    this.cur = other; this.ballInHand = true;
    this.message = { kind: "foul", text: "Faute : " + foul + ". Bille en main pour " + P[other].name };
    if (sh.scratch) { var cc = this.cue(); if (!this.canPlaceCue(cc.x, cc.y)) this.freeCueSpot(); }
    return;
  }
  var keep;
  if (wasBreak) keep = potted.length > 0;
  else keep = potted.some(function (p) { return P[me].group && typeOf(p.n) === P[me].group; });
  if (!keep) { this.cur = other; if (!this.message) this.message = { kind: "turn", text: "À " + P[other].name + " de jouer" }; }
  else if (!this.message) this.message = { kind: "good", text: "Bien joué, " + name + " rejoue" };
  void self;
};
Game.prototype.freeCueSpot = function () {
  var c = this.cue();
  for (var y = L * 0.8; y < L - R; y += 2 * R) for (var x = W / 2; x < W - R; x += 2 * R) if (this.canPlaceCue(x, y)) { c.x = x; c.y = y; return; }
};
Game.prototype.finish = function (winner, reason) {
  this.winner = winner; this.endReason = reason; this.phase = "over";
  this.message = { kind: "end", text: this.players[winner].name + " gagne !" };
};
Game.prototype.snapshot = function () {
  return JSON.parse(JSON.stringify({ players: this.players, cur: this.cur, balls: this.balls, phase: this.phase, isBreak: this.isBreak, ballInHand: this.ballInHand,
    kitchenOnly: this.kitchenOnly, calledPocket: this.calledPocket, winner: this.winner, turnNo: this.turnNo }));
};
Game.fromSnapshot = function (s) {
  var g = Object.create(Game.prototype);
  Object.assign(g, JSON.parse(JSON.stringify(s)));
  g.rng = Math.random; g.message = null; g.shot = null; g.endReason = "";
  return g;
};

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

/* ---------- L'ordi ---------- */
var LEVELS = {
  easy: { label: "Facile", ang: 0.040, pow: 0.12, pick: 4, rating: 900 },
  normal: { label: "Moyen", ang: 0.013, pow: 0.05, pick: 2, rating: 1200 },
  hard: { label: "Fort", ang: 0.0035, pow: 0.02, pick: 1, rating: 1500 }
};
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
  var out = [], targets = game.legalTargets(), balls = game.balls;
  targets.forEach(function (n) {
    var t = game.ball(n); if (!t || t.potted) return;
    POCKETS.forEach(function (p, pi) {
      var ox = p.ax - t.x, oy = p.ay - t.y, d2 = Math.sqrt(ox * ox + oy * oy); if (d2 < 1) return;
      var ux = ox / d2, uy = oy / d2, gx = t.x - ux * 2 * R, gy = t.y - uy * 2 * R;
      var vx = gx - cx, vy = gy - cy, d1 = Math.sqrt(vx * vx + vy * vy); if (d1 < 1) return;
      var cos = (vx * ux + vy * uy) / d1;
      if (cos < 0.26) return;                       // coupe trop fine
      if (!pathClear(balls, cx, cy, gx, gy, [0, n])) return;
      if (!pathClear(balls, t.x, t.y, p.ax, p.ay, [0, n])) return;
      var vObj = Math.sqrt(2 * FRICTION * d2) + 160, vCue = vObj / Math.max(cos, 0.3) / 0.97;
      var speed = Math.sqrt(vCue * vCue + 2 * FRICTION * d1);
      out.push({ angle: Math.atan2(vy, vx), power: speedToPower(speed), pocket: pi, target: n,
        score: cos * cos * 1000 / (d1 + d2 * 1.6 + 120) });
    });
  });
  return out.sort(function (a, b) { return b.score - a.score; });
}
function safetyCandidates(game, cx, cy) {
  var out = [];
  game.legalTargets().forEach(function (n) {
    var t = game.ball(n); if (!t || t.potted) return;
    for (var off = -1; off <= 1; off++) {
      var a = Math.atan2(t.y - cy, t.x - cx) + off * 0.09;
      out.push({ angle: a, power: 0.42, pocket: null, target: n, score: 0 });
    }
  });
  return out;
}
function evalShot(game, cand, cuePos) {
  var g = Game.fromSnapshot(game.snapshot()), me = g.cur;
  if (cuePos) { var c = g.cue(); c.x = cuePos.x; c.y = cuePos.y; c.potted = false; }
  if (g.needsCall()) g.calledPocket = cand.pocket !== null ? cand.pocket : 0;
  if (g.shoot(cand.angle, cand.power, cand.spin || 0) !== "ok") return -9999;
  var guard = 0;
  while (g.phase === "moving" && guard++ < 2400) g.update(1 / 60);
  if (g.winner !== null) return g.winner === me ? 5000 : -5000;
  if (g.ballInHand && g.cur !== me) return -300;
  if (g.cur === me) {
    var next = potCandidates(g, g.cue().x, g.cue().y);
    return 400 + (next.length ? Math.min(next[0].score, 6) * 30 + Math.min(next.length, 6) * 8 : 0);
  }
  // le tour passe : on préfère laisser l'adversaire sans coup facile
  var opp = potCandidates(g, g.cue().x, g.cue().y);
  return 20 - (opp.length ? Math.min(opp[0].score, 6) * 12 : 0);
}
function planBotShot(game, levelKey, rng) {
  rng = rng || Math.random;
  var lv = LEVELS[levelKey] || LEVELS.normal, cuePos = null;
  if (game.isBreak) {
    var bx = W / 2 + (rng() - 0.5) * 120, by = L * 0.8;
    var apex = game.balls.reduce(function (m, b) { return b.n !== 0 && !b.potted && b.y > m.y ? b : m; }, { y: -1e9 });
    return { cue: { x: bx, y: by }, angle: Math.atan2(apex.y - by, apex.x - bx) + (rng() - 0.5) * 0.01, power: 0.92 + rng() * 0.08, spin: 0, pocket: null };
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
  var cx = cuePos ? cuePos.x : game.cue().x, cy = cuePos ? cuePos.y : game.cue().y;
  var cands = potCandidates(game, cx, cy).slice(0, 8), list = [];
  cands.forEach(function (c) {
    [c.power, Math.min(1, c.power + 0.12)].forEach(function (pw, k) { list.push({ angle: c.angle, power: pw, pocket: c.pocket, target: c.target, spin: k ? -0.3 : 0 }); });
  });
  safetyCandidates(game, cx, cy).slice(0, 9).forEach(function (c) { list.push(c); });
  list.forEach(function (c) { c.value = evalShot(game, c, cuePos); });
  list.sort(function (a, b) { return b.value - a.value; });
  var pick = list[Math.min(list.length - 1, Math.floor(rng() * lv.pick))] || { angle: rng() * 6.28, power: 0.5, pocket: 0 };
  var gauss = function () { return (rng() + rng() + rng() - 1.5) * 1.4; };
  return { cue: cuePos, angle: pick.angle + gauss() * lv.ang, power: Math.max(0.05, Math.min(1, pick.power + gauss() * lv.pow)), spin: pick.spin || 0,
    pocket: pick.pocket !== null && pick.pocket !== undefined ? pick.pocket : (game.needsCall() ? nearestPocket(game.ball(8).x, game.ball(8).y) : null) };
}

/* ---------- Cote (Elo) ---------- */
function eloUpdate(ra, rb, aWon, k) {
  k = k || 32;
  var ea = 1 / (1 + Math.pow(10, (rb - ra) / 400));
  var d = Math.round(k * ((aWon ? 1 : 0) - ea));
  return [ra + d, rb - d, d];
}

var API = { W: W, L: L, R: R, HEAD_Y: HEAD_Y, FOOT: FOOT, POCKETS: POCKETS, RAILS: RAILS, MAX_SPEED: MAX_SPEED, LEVELS: LEVELS,
  Game: Game, typeOf: typeOf, castAim: castAim, planBotShot: planBotShot, potCandidates: potCandidates, eloUpdate: eloUpdate, simulate: simulate, moving: moving };
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.KillerPoolCore = API;
})(typeof window !== "undefined" ? window : this);
