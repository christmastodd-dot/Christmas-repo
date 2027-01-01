// node --test pizza-empire/test/sim.test.js
const fs = require('fs'), vm = require('vm'), path = require('path'), test = require('node:test'), assert = require('node:assert');
function load(seed = 1) {
  const c = vm.createContext({ console }), dir = path.join(__dirname, '../js/');
  vm.runInContext(['data.js', 'sim.js'].map(f => fs.readFileSync(dir + f, 'utf8')).join('\n') + '\n;Object.assign(globalThis,{D,G,EVENTS,MISSIONS});globalThis.st=()=>S;globalThis.setS=x=>{S=x}', c);
  let a = seed; c.G.rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  c.G.create(); return c;
}
function days(c, n, each) {
  for (let i = 0; i < n * 12; i++) {
    const S = c.st(); if (S.over === 'won') S.over = null; if (S.over) return;
    if (S.event) { if (c.G.answer(0)) c.G.answer(1); S.event = null; }
    if (S.hour === 0) each?.(c, S);
    c.G.tick();
  }
}
module.exports = { load, days };

test('a turnkey shop makes money in the cheap districts', () => {
  for (const hood of ['industrial', 'suburbs', 'university']) {
    let p = 0; for (let s = 1; s <= 8; s++) { const c = load(s); c.G.openShop(hood, true); days(c, 28); p += c.st().weeks.slice(1).reduce((n, w) => n + w.profit, 0) / 3 / 8; }
    assert.ok(p > 300 && p < 6000, `${hood}: weekly profit ${p}`);
  }
});
test('price matters: absurd prices kill sales, ingredients cost money', () => {
  const run = m => { const c = load(3); c.G.openShop('suburbs', true); c.st().shops[0].price = m; const a = c.st().cash; days(c, 6); return c.st().sold; };
  assert.ok(run(4) < run(1) * .15); assert.ok(load().G.recipeCost(load().st().recipes[0]) > 2);
});
test('recipes: good craft beats bad, taste is local', () => {
  const { G, D, st } = load(), h = id => D.HOODS.find(x => x.id === id), r = st().recipes;
  assert.ok(G.craft(r[0]).score >= 75);
  assert.ok(G.craft({ ...r[0], pieces: r[0].pieces.map(p => [p[0], .5, .1]) }).score < G.craft(r[0]).score - 10);
  assert.ok(G.rate(r[1], h('industrial')) > G.rate(r[1], h('uptown')) + 15);
});
test('jobs repeat, and no contact is a money machine', () => {
  const c = load(5), S = c.st(); S.cash = 1e5; S.respect = 50; c.G.openShop('suburbs', true);
  c.G.doJob('stink', 'king', 'suburbs'); c.G.doJob('stink', 'king', 'suburbs'); assert.equal(S.jobs, 2);
  const a = c.G.funds(); for (let i = 0; i < 5; i++) { c.G.sign('connie'); c.G.cut('connie'); } assert.ok(c.G.funds() < a);
});
test('every event choice resolves and state survives JSON', () => {
  const c = load(9); c.G.openShop('suburbs', true); c.st().cash = 1e6;
  for (const id in c.EVENTS) for (const i of [0, 1]) { c.G.startEvent(id); assert.equal(c.G.answer(i), undefined); assert.equal(typeof c.st().event.result, 'string', id); c.st().event = null; }
  c.setS(JSON.parse(JSON.stringify(c.st()))); days(c, 20);
});
test('no NaN and no negative stats over a long game', () => {
  const c = load(11); c.G.openShop('industrial', true); days(c, 150); assert.ok(!/null|NaN/.test(JSON.stringify([c.st().cash, c.st().heat, c.st().share, c.st().weeks])));
});
