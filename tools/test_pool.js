const P = require("../pool-core.js");
const { Game, W, L, R } = P;
let passed = 0; const ok = (c, m) => { if (!c) { console.error("ÉCHEC : " + m); process.exit(1); } passed++; console.log("  ✓ " + m); };
const run = (g) => { let k = 0; while (g.phase === "moving" && k++ < 5000) g.update(1 / 60); return k; };
const clear = (g, keep) => g.balls.forEach((b) => { if (b.n !== 0 && keep.indexOf(b.n) < 0) { b.potted = true; } });
const put = (g, n, x, y) => { const b = g.ball(n); b.x = x; b.y = y; b.potted = false; b.vx = b.vy = 0; };
const ang = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
const fresh = () => { const g = new Game({ players: [{ name: "Jordan" }, { name: "Hugo" }] }); g.isBreak = false; g.kitchenOnly = false; g.ballInHand = false; return g; };

console.log("1. Triangle");
let g = new Game({ players: [{ name: "A" }, { name: "B" }] });
ok(g.balls.length === 16, "16 billes");
let overlap = false; for (let i = 0; i < 16; i++) for (let j = i + 1; j < 16; j++) { const a = g.balls[i], b = g.balls[j]; if (Math.hypot(a.x - b.x, a.y - b.y) < 2 * R - 0.05) overlap = true; }
ok(!overlap, "aucune bille ne se chevauche");
const eight = g.ball(8), apex = g.balls.reduce((m, b) => (b.n && b.y > m.y ? b : m), { y: -1 });
ok(Math.abs(eight.x - W / 2) < 0.1 && eight.y < apex.y, "la 8 au centre du triangle");

console.log("2. Casse");
let pots = 0, nan = false;
for (let t = 0; t < 20; t++) {
  g = new Game({ players: [{ name: "A" }, { name: "B" }] });
  g.shoot(ang(g.cue().x, g.cue().y, W / 2, P.FOOT.y) + (Math.random() - 0.5) * 0.01, 1, 0);
  const steps = run(g);
  if (steps >= 5000) ok(false, "la casse s'arrête");
  g.balls.forEach((b) => { if (isNaN(b.x) || (!b.potted && (b.x < 0 || b.x > W || b.y < 0 || b.y > L))) nan = true; });
  pots += g.balls.filter((b) => b.potted && b.n).length;
}
ok(!nan, "20 casses : toutes les billes restent sur la table ou tombent dans une poche");
ok(pots > 5, "des billes tombent à la casse (" + pots + " sur 20 casses)");

console.log("3. Règles");
g = fresh(); clear(g, [3, 12, 8]); put(g, 3, 120, 500); put(g, 0, 380, 500); put(g, 12, 400, 800); put(g, 8, 300, 200);
g.shoot(Math.PI, 0.6, 0); run(g);
ok(g.ball(3).potted && g.players[0].group === "solid" && g.players[1].group === "stripe" && g.cur === 0, "table ouverte : Jordan rentre la 3, prend les pleines et rejoue");

g = fresh(); clear(g, [3, 12, 8]); put(g, 3, 120, 500); put(g, 0, 380, 500); put(g, 12, 400, 800); put(g, 8, 300, 200);
g.shoot(Math.PI, 0.8, 1); run(g);
ok(g.cur === 1 && g.ballInHand && g.message.kind === "foul", "blanche dans la poche → faute, bille en main pour Hugo (" + g.message.text + ")");

g = fresh(); clear(g, [3, 12, 8]); put(g, 3, 400, 300); put(g, 0, 60, 900); put(g, 12, 400, 700); put(g, 8, 250, 500);
g.shoot(ang(60, 900, 60, 0), 0.3, 0); run(g);
ok(g.cur === 1 && g.ballInHand, "aucune bille touchée → faute");

g = fresh(); g.players[0].group = "solid"; g.players[1].group = "stripe"; clear(g, [3, 12, 8]); put(g, 8, 120, 500); put(g, 0, 380, 500); put(g, 3, 400, 800); put(g, 12, 300, 900);
g.shoot(Math.PI, 0.6, 0); run(g);
ok(g.winner === 1, "rentrer la 8 trop tôt → l'adversaire gagne");

g = fresh(); g.players[0].group = "solid"; g.players[1].group = "stripe"; clear(g, [12, 8]); put(g, 8, 120, 500); put(g, 0, 380, 500); put(g, 12, 300, 900);
ok(g.shoot(Math.PI, 0.6, 0) === "call", "sur la 8 : il faut annoncer la poche avant de tirer");
g.calledPocket = 2; g.shoot(Math.PI, 0.6, 0); run(g);
ok(g.winner === 0 && /annoncée/.test(g.endReason), "8 dans la poche annoncée → victoire");

g = fresh(); g.players[0].group = "solid"; g.players[1].group = "stripe"; clear(g, [12, 8]); put(g, 8, 120, 500); put(g, 0, 380, 500); put(g, 12, 300, 900);
g.calledPocket = 0; g.shoot(Math.PI, 0.6, 0); run(g);
ok(g.winner === 1, "8 dans une autre poche que celle annoncée → défaite");

g = fresh(); g.players[0].group = "solid"; g.players[1].group = "stripe"; clear(g, [3, 12, 8]); put(g, 12, 250, 400); put(g, 0, 250, 600); put(g, 3, 60, 900); put(g, 8, 450, 100);
g.shoot(ang(250, 600, 250, 400), 0.4, 0); run(g);
ok(g.cur === 1 && g.ballInHand && /pas la tienne/.test(g.message.text), "toucher d'abord une bille adverse → faute");

g = fresh(); clear(g, [3, 12, 8]); put(g, 3, 250, 300); put(g, 0, 250, 323); put(g, 12, 400, 700); put(g, 8, 100, 800);
g.isBreak = false; g.shoot(ang(250, 323, 250, 300), 0.05, 0); run(g);
ok(g.cur === 1 && /bande/.test(g.message.text), "toucher sans bande ni bille rentrée → faute");

console.log("4. Ordi contre ordi");
for (const lv of ["hard", "normal", "easy"]) {
  g = new Game({ players: [{ name: "A", bot: lv }, { name: "B", bot: lv }] });
  let shots = 0, t0 = Date.now(), worst = 0;
  while (g.winner === null && shots < 250) {
    const t1 = Date.now(); const pl = P.planBotShot(g, lv); worst = Math.max(worst, Date.now() - t1);
    if (pl.cue) { if (!g.placeCue(pl.cue.x, pl.cue.y)) g.freeCueSpot(); }
    if (g.needsCall()) g.calledPocket = pl.pocket === null ? 0 : pl.pocket;
    g.shoot(pl.angle, pl.power, pl.spin); run(g); shots++;
  }
  ok(g.winner !== null, `partie complète en niveau ${lv} : ${shots} coups, ${(Date.now() - t0) / 1000}s, réflexion max ${worst} ms — ${g.endReason}`);
}
console.log("\n" + passed + " vérifications réussies");
