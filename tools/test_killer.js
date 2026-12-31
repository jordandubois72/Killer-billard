const K = require("../killer-core.js");
const { Killer, W, L, R } = K;
let passed = 0; const ok = (c, m) => { if (!c) { console.error("ÉCHEC : " + m); process.exit(1); } passed++; console.log("  ✓ " + m); };
const run = (g) => { let k = 0; while (g.phase === "moving" && k++ < 6000) g.update(1 / 60); return g.last; };
const mk = (n) => { const g = new Killer({ players: ["Jordan", "Hugo", "Loulou", "Léa"].slice(0, n || 3).map((x) => ({ name: x })) }); return g; };
const afterBreak = (g) => { g.isBreak = false; g.kitchenOnly = false; g.ballInHand = false; };
const only = (g, keep) => g.balls.forEach((b) => { if (b.n && keep.indexOf(b.n) < 0) b.potted = true; });
const put = (g, n, x, y) => { const b = g.ball(n); b.x = x; b.y = y; b.potted = false; b.vx = b.vy = 0; };
const potShot = (g, n) => { only(g, [n, 5].filter((v, i, a) => a.indexOf(v) === i)); put(g, n, 120, 500); put(g, 0, 380, 500); if (n !== 5) put(g, 5, 250, 850); g.shoot(Math.PI, 0.6, 0); return run(g); };

console.log("1. Départ");
let g = mk(3);
ok(g.players.every((p) => p.lives === 3) && g.balls.length === 16 && g.ballInHand && g.kitchenOnly, "3 joueurs à 3 vies, triangle complet, blanche à placer derrière la ligne");
ok(g.order.length === 2 && g.cur, "un ordre de passage tiré au hasard pour le tour");

console.log("2. Casse");
let first = g.cur; g.shoot(Math.PI / 2, 0.2, 0); let r = run(g);
ok(r.rebreak && g.cur === first && g.current().lives === 3, "casse sans rien rentrer : le même joueur recasse, sans perdre de vie");

console.log("3. Règles du Killer");
g = mk(3); afterBreak(g); let p = g.current(); r = potShot(g, 3);
ok(r.delta === 0 && p.lives === 3 && g.cur !== p.id, "rentrer une boule : on garde ses vies, au suivant");
g = mk(3); afterBreak(g); p = g.current(); only(g, [3]); put(g, 3, 400, 150); put(g, 0, 60, 900); g.shoot(-Math.PI / 2, 0.3, 0); r = run(g);
ok(r.delta === -1 && p.lives === 2, "ne rien rentrer : −1 vie");
g = mk(3); afterBreak(g); p = g.current(); r = potShot(g, 8);
ok(r.eight && p.lives === 4, "rentrer la 8 : +1 vie (4 vies)");
g = mk(3); afterBreak(g); p = g.current(); only(g, [3, 5]); put(g, 3, 120, 500); put(g, 0, 380, 500); put(g, 5, 250, 850); g.shoot(Math.PI, 1, 1); r = run(g);
ok(r.scratch && p.lives === 2 && g.ballInHand, "blanche dans un trou : −1 vie, bille en main pour le suivant");

console.log("4. Tours et élimination");
g = mk(3); afterBreak(g); const seen = [];
for (let i = 0; i < 3; i++) { seen.push(g.cur); only(g, [3, 4]); put(g, 3, 400, 150); put(g, 4, 100, 150); put(g, 0, 60, 900); g.shoot(-Math.PI / 2, 0.3, 0); run(g); }
ok(new Set(seen).size === 3 && g.tour === 2, "chacun joue une fois par tour, puis nouveau tour");
g = mk(2); afterBreak(g); const a = g.current(); a.lives = 1; only(g, [3, 4]); put(g, 3, 400, 150); put(g, 4, 100, 150); put(g, 0, 60, 900); g.shoot(-Math.PI / 2, 0.3, 0); r = run(g);
ok(r.out && a.out && g.phase === "roundEnd" && g.byId(g.winner).wins === 1, "dernière vie perdue : éliminé, le dernier en vie gagne la manche");
g.startRound(); ok(g.players.every((x) => x.lives === 3 && !x.out) && g.round === 2 && g.isBreak, "manche suivante : tout le monde repart à 3 vies");
g = mk(3); afterBreak(g); r = potShot(g, 5);
ok(r.rerack && g.onTable().length === 15 && g.ball(8) && !g.ball(8).potted, "plus aucune boule : on remet le triangle avec une nouvelle 8");

for (const n of [2, 3, 4]) {
  g = mk(n); afterBreak(g); let prev = null, twice = 0;
  for (let i = 0; i < 60; i++) { if (g.cur === prev) twice++; prev = g.cur; only(g, [3, 4]); put(g, 3, 400, 150); put(g, 4, 100, 150); put(g, 0, 60, 900); g.players.forEach((p) => { p.lives = 9; }); g.shoot(-Math.PI / 2, 0.3, 0); run(g); }
  ok(twice === 0, `${n} joueurs, 60 coups : personne ne joue deux fois de suite`);
}
console.log("5. Ordi contre ordi");
for (const lv of ["hard", "normal", "easy"]) {
  g = new Killer({ players: ["A", "B", "C", "D"].map((n) => ({ name: n, bot: lv })) });
  let shots = 0, worst = 0, t0 = Date.now(), pots = 0;
  while (g.phase !== "roundEnd" && shots < 400) {
    const t1 = Date.now(), pl = K.planBotShot(g, lv); worst = Math.max(worst, Date.now() - t1);
    if (pl.cue && !g.placeCue(pl.cue.x, pl.cue.y)) g.freeCueSpot();
    g.shoot(pl.angle, pl.power, pl.spin); const rr = run(g); if (rr.potted.length && !rr.scratch) pots++; shots++;
  }
  ok(g.phase === "roundEnd", `manche à 4 en niveau ${lv} : ${shots} coups, ${Math.round(pots / shots * 100)} % de coups réussis, réflexion max ${worst} ms, ${(Date.now() - t0) / 1000}s`);
}
console.log("\n" + passed + " vérifications réussies");
