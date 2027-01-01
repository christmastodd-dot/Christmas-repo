// The whole simulation. No DOM access, so it runs in Node for tests.
let S = null;                                   // plain JSON game state
const byId = (list, id) => list.find(x => x.id === id);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
const money = n => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');

const G = {
  rnd: Math.random,
  pick(list) { return list[Math.floor(G.rnd() * list.length)]; },

  // ── Setup ─────────────────────────────────────────
  create() {
    S = {
      v: 3, cash: D.START_CASH, dirty: 0, loan: 0, day: 0, hour: 0, nid: 1,
      shops: [], recipes: [], rivals: [], crew: [], share: {}, heat: 0, respect: 0, contracts: {},
      news: [], week: G.ledger(), weeks: [], cashLog: [D.START_CASH], event: null, eventCool: 4, festival: null,
      food: 1, mission: 0, sold: 0, jobs: 0, badWeeks: 0, over: null, won: false, guardUntil: -1,
    };
    for (const own in D.RIVALS) for (const hood of D.RIVALS[own].start) G.openRival(own, hood);
    D.HOUSE.forEach(h => {
      const pieces = [], left = { ...h.tops }, total = sum(Object.values(left), n => n), spots = G.scatter(total, 0);
      while (pieces.length < total) for (const t in left) if (left[t] > 0) { left[t]--; pieces.push([t, ...spots[pieces.length]]); }
      S.recipes.push({ id: S.nid++, name: h.name, dough: h.dough, sauce: h.sauce, price: h.price, pieces, house: true });
    });
    G.refreshCrew(); G.shares();
    G.news('You inherit a secret dough recipe and ' + money(D.START_CASH) + '. Time to open a shop.', 'good');
  },
  ledger: () => ({ sales: 0, food: 0, wages: 0, rent: 0, ads: 0, fitout: 0, crime: 0, other: 0 }),
  news(text, tone = '') { S.news.unshift({ text, tone, day: S.day }); S.news.length = Math.min(S.news.length, 40); G.onNews?.(text, tone); },
  pay(n, cat) { S.cash -= n; S.week[cat] -= n; },
  payDirty(n) { const d = Math.min(S.dirty, n); S.dirty -= d; if (n > d) G.pay(n - d, 'crime'); },
  funds: () => S.cash + S.dirty,
  shop: id => S.shops.find(b => b.id === id),
  shopIn: hood => S.shops.find(b => b.hood === hood),
  week: () => Math.floor(S.day / 7) + 1,
  weekday: () => D.DAYS[S.day % 7],

  // ── Recipes ───────────────────────────────────────
  scatter(n, phase) {
    return Array.from({ length: n }, (_, i) => {
      const r = Math.sqrt((i + .5) / n) * .78, a = i * 2.39996 + phase;
      return [+(r * Math.cos(a)).toFixed(3), +(r * Math.sin(a)).toFixed(3)];
    });
  },
  recipeCost(r) { return byId(D.DOUGH, r.dough).cost + byId(D.SAUCE, r.sauce).cost + sum(r.pieces, p => byId(D.TOPS, p[0]).cost); },
  // Kitchen craft, 5 to 100, with the reasons
  craft(r) {
    const n = r.pieces.length, kinds = [...new Set(r.pieces.map(p => p[0]))], notes = [];
    if (!n) return { score: 5, notes: [[0, 'Bare dough. Put something on it.']] };
    let s = 38;
    const say = (good, text) => notes.push([good, text]);
    if (n < 14) { s -= (14 - n) * 2; say(0, 'Too sparse. Aim for 16 to 30 pieces.'); }
    else if (n <= 30) { s += 14; say(1, 'Generous but not overloaded'); }
    else { s += 14 - (n - 30) * 2.5; say(0, 'Overloaded. The middle goes soggy.'); }
    const zones = Array(7).fill(0);
    r.pieces.forEach(([, x, y]) => zones[Math.hypot(x, y) < .3 ? 6 : Math.floor(((Math.atan2(y, x) + Math.PI) / (2 * Math.PI)) * 5.999)]++);
    const mean = n / 7, dev = Math.sqrt(sum(zones, z => (z - mean) ** 2) / 7) / mean, even = clamp(1.25 - dev, 0, 1);
    s += even * 16;
    if (n >= 8) even > .6 ? say(1, 'Evenly spread') : say(0, 'Lopsided. Some slices are empty.');
    s += [0, 0, 7, 13, 13, 6, -4][Math.min(6, kinds.length)];
    if (kinds.length > 4) say(0, 'Too many flavours fighting');
    if (kinds.length < 2) say(0, 'Needs a second topping');
    if (kinds.some(k => byId(D.TOPS, k).cheese)) s += 6; else { s -= 10; say(0, 'Where is the cheese?'); }
    const nm = k => byId(D.TOPS, k).name.toLowerCase(), has = p => kinds.includes(p[0]) && kinds.includes(p[1]);
    const good = D.PAIRS.filter(has), bad = D.CLASHES.filter(has);
    s += Math.min(18, good.length * 7) - bad.length * 12;
    good.slice(0, 2).forEach(p => say(1, `${nm(p[0])} loves ${nm(p[1])}`));
    bad.slice(0, 2).forEach(p => say(0, `${nm(p[0])} clashes with ${nm(p[1])}`));
    return { score: Math.round(clamp(s, 5, 100)), notes: notes.map(([g, t]) => [g, t[0].toUpperCase() + t.slice(1)]) };
  },
  taste(r, h) {
    const count = {}; r.pieces.forEach(p => count[p[0]] = (count[p[0]] || 0) + 1);
    const on = k => (count[k] || 0) >= 3;
    return clamp(25 + 15 * Math.min(3, h.likes.filter(on).length) - 17 * h.hates.filter(k => count[k]).length + (h.dough.includes(r.dough) ? 12 : 0) + (h.sauce.includes(r.sauce) ? 9 : 0), 0, 100);
  },
  rate(r, h) { return Math.round(G.craft(r).score * .5 + G.taste(r, h) * .5); },

  // ── One shop's numbers ────────────────────────────
  cells(b, f) { b.grid.forEach((id, i) => id && f(byId(D.ITEMS, id), i)); },
  ambience(b) {
    const tables = [], near = i => [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => {
      const x = i % D.COLS + dx, y = Math.floor(i / D.COLS) + dy;
      return (dx || dy) && x >= 0 && y >= 0 && x < D.COLS && y < D.ROWS ? b.grid[y * D.COLS + x] : null;
    })).filter(Boolean);
    G.cells(b, (it, i) => {
      if (!it.seats) return;
      let v = it.comfort;
      new Set(near(i)).forEach(id => { const n = byId(D.ITEMS, id); v += n.amb || 0; if (n.rate) v -= 3; });
      for (let s = 0; s < it.seats; s++) tables.push(v);
    });
    return tables.length ? clamp(18 + sum(tables, x => x) / tables.length * 2.6, 0, 100) : 0;
  },
  cap(b) {
    const c = { ovens: 0, cooks: 0, waiters: 0, seats: 0 }, by = r => b.staff.filter(s => s.role === r);
    const m = by('manager')[0], sp = 1 + (m ? .06 + .03 * m.skill : 0);
    let prep = 0;
    G.cells(b, it => { c.ovens += it.rate || 0; c.seats += (it.seats || 0) * .9; if (it.id === 'prep') prep++; });
    c.cooks = sum(by('cook'), s => 4.5 + 1.5 * s.skill) * sp * (1 + .15 * Math.min(2, prep));
    c.waiters = sum(by('waiter'), s => 7 + 2.3 * s.skill) * sp;
    c.all = Math.min(c.ovens, c.cooks, c.waiters, c.seats);
    c.worst = ['ovens', 'cooks', 'waiters', 'seats'].reduce((a, k) => c[k] < c[a] ? k : a, 'ovens');
    return c;
  },
  menu: b => b.menu.map(id => byId(S.recipes, id)).filter(Boolean),
  missing(b) {
    const c = G.cap(b), m = [];
    if (!c.ovens) m.push('an oven'); if (!c.seats) m.push('tables'); if (!c.cooks) m.push('a cook'); if (!c.waiters) m.push('a waiter'); if (!G.menu(b).length) m.push('a menu');
    return m;
  },
  open: b => !b.closed && !G.missing(b).length,
  quality(b) {
    const h = byId(D.HOODS, b.hood), r = G.menu(b).map(x => G.rate(x, h)).sort((a, z) => z - a);
    if (!r.length) return 0;
    const at = i => r[i] ?? r[0] * .6, cooks = b.staff.filter(s => s.role === 'cook');
    let q = at(0) * .6 + at(1) * .25 + at(2) * .15, bake = 0, n = 0;
    G.cells(b, it => { if (it.rate) { bake += (it.q || 0) * it.rate; n += it.rate; } });
    if (n) q += bake / n;
    if (cooks.length) q += (sum(cooks, s => s.skill) / cooks.length - 2.5) * 4;
    return clamp(q, 0, 100);
  },
  // How a recipe's sales are split across the menu, by appeal
  mix(b) {
    const h = byId(D.HOODS, b.hood), m = G.menu(b), w = m.map(r => Math.pow(Math.max(5, G.rate(r, h)) / 50, 3) * G.priceF(r.price * b.price, h)), t = sum(w, x => x) || 1;
    return m.map((r, i) => ({ r, w: w[i] / t }));
  },
  priceF: (p, h) => clamp(Math.exp(-h.sens * (p / h.price - 1)), .02, 1.5),
  avgPrice(b) { return sum(G.mix(b), x => x.w * x.r.price) * b.price; },
  foodCost(b) { return sum(G.mix(b), x => x.w * G.recipeCost(x.r)) * S.food * (b.grid.includes('fridge') ? .9 : 1); },
  appeal(b) {
    if (!G.open(b)) return 0;
    const h = byId(D.HOODS, b.hood), aw = .25 * h.amb, tot = .5 + aw + .25;
    const base = (G.quality(b) * .5 + G.ambience(b) * aw + b.rep * .25) / tot / 100;
    const ads = sum(Object.keys(b.ads), id => byId(D.ADS, id).boost);
    return base ** 2.2 * G.priceF(G.avgPrice(b), h) * (1 + ads) * (.55 + .45 * b.clean / 100);
  },
  rivalAppeal(r) {
    if (r.closed > 0) return 0;
    const h = byId(D.HOODS, r.hood), R = D.RIVALS[r.own];
    return (r.q * r.rep / 100 / 100) ** 2.2 * G.priceF(R.price * h.price, h);
  },
  shares() {
    for (const h of D.HOODS) {
      const b = G.shopIn(h.id), mine = b ? G.appeal(b) : 0, rs = S.rivals.filter(r => r.hood === h.id);
      const a = rs.map(G.rivalAppeal), t = mine + sum(a, x => x) + .14, s = { you: mine / t };
      rs.forEach((r, i) => s[r.own] = a[i] / t);
      S.share[h.id] = s;
    }
  },
  leads(hood) { const s = S.share[hood]; return s.you > .05 && Object.keys(s).every(k => k === 'you' || s[k] < s.you); },
  ledHoods: () => D.HOODS.filter(h => G.leads(h.id)).length,
  demand(h) { return h.demand * D.DAY_F[S.day % 7] * (S.festival?.hood === h.id ? 1.8 : 1); },

  // ── Time ──────────────────────────────────────────
  tick() {                                       // one game hour
    if (S.event || S.over) return;
    G.shares();
    for (const b of S.shops) {
      const h = byId(D.HOODS, b.hood), c = G.cap(b);
      b.now = 0;
      if (!G.open(b)) continue;
      const want = G.demand(h) / D.HOURS * D.RUSH[S.hour] * S.share[h.id].you * (.85 + G.rnd() * .3) + b.carry;
      const came = Math.floor(want); b.carry = want - came;
      const fit = c.all + b.slack, served = Math.min(came, Math.floor(fit));
      b.slack = clamp(fit - served, 0, .99);
      const rev = served * G.avgPrice(b), food = served * G.foodCost(b);
      S.cash += rev; S.week.sales += rev; G.pay(food, 'food');
      b.now = served; b.busy = c.seats ? clamp(served / c.seats, 0, 1) : 0;
      b.today.came += came; b.today.sold += served; b.today.rev += rev; b.today.food += food; S.sold += served;
      G.mix(b).forEach(x => x.r.sold = (x.r.sold || 0) + served * x.w);
      b.clean = clamp(b.clean - served * .07 - .15 + sum(b.staff.filter(s => s.role === 'cleaner'), s => .9 + .45 * s.skill), 0, 100);
    }
    S.hour++;
    if (S.hour >= D.HOURS) { S.hour = 0; G.endDay(); }
    G.checkMission();
  },
  happy(b) {
    const t = b.today, lost = t.came ? 1 - t.sold / t.came : 0, h = byId(D.HOODS, b.hood);
    return clamp(G.quality(b) * .5 + G.ambience(b) * .2 + b.clean * .2 + (1 - lost * 2) * 14 - Math.max(0, G.avgPrice(b) / h.price - 1.1) * 30, 0, 100);
  },
  endDay() {
    for (const b of S.shops) {
      if (b.today.came) { b.rep = clamp(b.rep + (G.happy(b) - b.rep) * .16, 0, 100); if (b.today.came - b.today.sold > b.today.came * .2) b.tip = 'You turned away ' + (b.today.came - b.today.sold) + ' customers'; else b.tip = null; }
      b.log.push(Math.round(b.today.rev - b.today.food)); b.log = b.log.slice(-14);
      b.last = b.today; b.today = { came: 0, sold: 0, rev: 0, food: 0 };
      for (const id in b.ads) if (--b.ads[id] <= 0) delete b.ads[id];
      if (b.closed && --b.closed === 0) G.news(`${G.hoodName(b.hood)} is open again.`, 'good');
      if (b.racket) { S.dirty += Math.round(D.RACKET.take * (.7 + G.rnd() * .6)); S.heat += D.RACKET.heat; }
    }
    for (const r of S.rivals) { if (r.closed) r.closed--; r.rep = Math.min(100, r.rep + 1.2); }
    const C = S.contracts;
    for (const id in C) S.heat += D.CONTACTS[id].heat;
    S.heat = clamp(S.heat - (C.reed ? 4 : 2.6), 0, 100);
    if (C.connie && S.dirty > 0) { const n = Math.min(700, S.dirty); S.dirty -= n; S.cash += n * .8; S.week.crime += n * .8; }
    if (S.festival && --S.festival.days <= 0) S.festival = null;
    S.day++;
    S.cashLog.push(Math.round(S.cash)); S.cashLog = S.cashLog.slice(-84);
    if (S.heat > 55 && G.rnd() < (S.heat - 55) / 260 * (C.don ? .3 : 1)) G.raid();
    for (const b of S.shops) if (G.rnd() < .022) G.inspect(b);
    if (!C.don && S.day > 10) for (const own in D.RIVALS) if (S.rivals.some(r => r.own === own) && !(own === 'mike' && S.day < S.guardUntil)) {
      const pain = S.shops.filter(b => S.rivals.some(r => r.own === own && r.hood === b.hood) && S.share[b.hood].you > .35);
      if (pain.length && G.rnd() < D.RIVALS[own].mean * .035 * pain.length) G.attack(own, G.pick(pain));
    }
    if (S.day % 7 === 0) G.endWeek();
    if (!S.event && !S.over && --S.eventCool <= 0 && S.shops.length && G.rnd() < .28) G.startEvent();
  },
  hoodName: id => byId(D.HOODS, id).name,
  raid() {
    const fine = Math.round(1500 + S.heat * 45 + S.cash * .04), rk = S.shops.filter(b => b.racket);
    G.pay(fine, 'crime'); const took = Math.round(S.dirty); S.dirty = 0; rk.forEach(b => b.racket = false); S.heat = Math.max(0, S.heat - 45);
    G.news(`Police raid! ${money(fine)} fine${took ? `, ${money(took)} of dirty money seized` : ''}${rk.length ? ', and the card room is shut' : ''}.`, 'bad');
  },
  inspect(b) {
    if (S.contracts.joe) return G.news(`Inspector Joe gave ${G.hoodName(b.hood)} full marks. He did not get out of the car.`, 'good');
    if (b.clean >= 65) { b.rep = Math.min(100, b.rep + 3); return G.news(`${G.hoodName(b.hood)} passed its health inspection.`, 'good'); }
    const shut = b.clean < 35 ? 2 : 0, fine = b.clean < 35 ? 2200 : 800;
    G.pay(fine, 'other'); b.rep = Math.max(0, b.rep - 8); if (shut) b.closed = Math.max(b.closed, shut); b.clean = Math.max(b.clean, 60);
    G.news(`${G.hoodName(b.hood)} failed a health inspection: ${money(fine)} fine${shut ? ', closed 2 days' : ''}. Hire a cleaner.`, 'bad');
  },
  attack(own, b) {
    const R = D.RIVALS[own], g = b.staff.filter(s => s.role === 'guard'), stop = 1 - g.reduce((p, s) => p * (.65 - .09 * s.skill), 1), where = G.hoodName(b.hood);
    if (G.rnd() < stop) { S.respect += 1; G.news(`${g[0].name} threw ${R.boss}’s goons out of ${where}.`, 'good'); return; }
    const k = Math.floor(G.rnd() * 3);
    if (k === 0) { G.pay(700, 'other'); b.closed = Math.max(b.closed, 1); G.news(`${R.boss}’s people smashed your windows in ${where}. Closed for a day.`, 'bad'); }
    else if (k === 1) { b.clean = Math.max(0, b.clean - 55); b.rep = Math.max(0, b.rep - 6); G.news(`Somebody let rats loose in ${where}. Smells like ${R.boss}.`, 'bad'); }
    else { b.rep = Math.max(0, b.rep - 10); G.news(`${R.boss} is spreading ugly rumours about ${where}.`, 'bad'); }
  },
  wage: s => D.ROLES[s.role].wage + D.ROLES[s.role].per * s.skill,
  bills() {
    return { wages: sum(S.shops, b => sum(b.staff, G.wage)), rent: sum(S.shops, b => byId(D.HOODS, b.hood).rent), crime: sum(Object.keys(S.contracts), id => D.CONTACTS[id].fee), other: Math.round(S.loan * .03) };
  },
  endWeek() {
    const w = G.bills(); for (const k in w) if (w[k]) k === 'crime' ? G.payDirty(w[k]) : G.pay(w[k], k);
    const rec = { n: G.week() - 1, ...S.week, profit: sum(Object.values(S.week), x => x), cash: S.cash };
    S.weeks.push(rec); S.weeks = S.weeks.slice(-12); S.week = G.ledger(); S.report = rec;
    S.food = clamp(S.food + (G.rnd() - .5) * .16, .85, 1.25);
    G.rivalWeek(); G.refreshCrew(); G.shares();
    if (S.cash < 0) {
      S.badWeeks++;
      if (S.badWeeks >= 3) { S.over = 'bankrupt'; return; }
      G.news(`You are overdrawn. ${3 - S.badWeeks} more week${S.badWeeks === 2 ? '' : 's'} like this and the bank takes everything.`, 'bad');
    } else S.badWeeks = 0;
  },

  // ── Rivals ────────────────────────────────────────
  openRival(own, hood) { S.rivals.push({ own, hood, q: D.RIVALS[own].q + G.rnd() * 8 - 4, rep: 82, closed: 0, weak: 0 }); },
  rivalWeek() {
    for (const own in D.RIVALS) {
      const R = D.RIVALS[own], mine = S.rivals.filter(r => r.own === own);
      for (const r of mine) {
        const sh = S.share[r.hood][own] || 0;
        r.weak = sh < .05 ? r.weak + 1 : 0;
        if (r.weak >= 4) { S.rivals = S.rivals.filter(x => x !== r); G.news(`${R.name} gave up on ${G.hoodName(r.hood)}.`, 'good'); continue; }
        r.q = Math.min(R.q + 24, r.q + G.rnd() * (S.share[r.hood].you > sh ? 2.6 : .7));
      }
      const left = S.rivals.filter(r => r.own === own), free = D.HOODS.filter(h => !left.some(r => r.hood === h.id) && S.rivals.filter(r => r.hood === h.id).length < 2);
      if (left.length && left.length < 4 && free.length && S.day > 14 && !S.contracts.reed && G.rnd() < .13) {
        const h = G.pick(free); G.openRival(own, h.id); G.news(`${R.name} opened a shop in ${h.name}.`, 'bad');
      }
    }
  },
  buyoutCost: r => Math.round((16000 + r.q * 260 + (S.share[r.hood][r.own] || 0) * 30000) / 500) * 500,
  buyout(own, hood) {
    const r = S.rivals.find(x => x.own === own && x.hood === hood), c = r && G.buyoutCost(r);
    if (!r || S.cash < c) return 'You cannot afford that.';
    G.pay(c, 'other'); S.rivals = S.rivals.filter(x => x !== r); G.shares(); G.news(`You bought out ${D.RIVALS[own].name} in ${G.hoodName(hood)}.`, 'good'); G.checkMission();
  },

  // ── Running shops ─────────────────────────────────
  KIT: 9500,
  openShop(hood, kit) {
    const h = byId(D.HOODS, hood), c = h.cost + (kit ? G.KIT : 0);
    if (G.shopIn(hood)) return 'You already have a shop here.';
    if (S.cash < c) return 'You cannot afford that yet.';
    G.pay(h.cost, 'fitout');
    const b = { id: S.nid++, hood, grid: Array(D.COLS * D.ROWS).fill(null), staff: [], menu: [], price: 1, rep: 35, clean: 100, ads: {}, closed: 0, racket: false, now: 0, busy: 0, carry: 0, slack: 0, tip: null, log: [], today: { came: 0, sold: 0, rev: 0, food: 0 }, last: null };
    S.shops.push(b);
    if (kit) {
      G.pay(G.KIT, 'fitout');
      const put = (x, y, id) => b.grid[y * D.COLS + x] = id;
      put(1, 0, 'oven'); put(2, 0, 'oven'); put(4, 0, 'prep');
      [[1, 2], [5, 2], [1, 4], [5, 4], [3, 3]].forEach(([x, y]) => put(x, y, 'family'));
      put(0, 3, 'plant'); put(6, 3, 'plant'); put(2, 3, 'plant'); put(4, 3, 'plant');
      ['cook', 'cook', 'waiter', 'cleaner'].forEach(role => b.staff.push(G.person(role, 2)));
      b.menu = [...S.recipes].sort((a, z) => G.rate(z, h) - G.rate(a, h)).slice(0, 3).map(r => r.id);
    }
    G.news(`You opened in ${h.name}.`, 'good'); G.shares(); G.checkMission();
  },
  place(b, i, id) {
    const it = byId(D.ITEMS, id), kitchen = i < D.COLS;
    if (b.grid[i]) return 'Something is already there.';
    if ((it.zone === 'kitchen') !== kitchen) return kitchen ? 'The top row is the kitchen. Only kitchen gear fits.' : 'Kitchen gear goes in the top row.';
    if (S.cash < it.cost) return 'You cannot afford that.';
    b.grid[i] = id; G.pay(it.cost, 'fitout'); G.shares(); G.checkMission();
  },
  sell(b, i) { const it = byId(D.ITEMS, b.grid[i]); if (!it) return; b.grid[i] = null; G.pay(-it.cost / 2, 'fitout'); G.shares(); return Math.round(it.cost / 2); },
  move(b, from, to) { const it = byId(D.ITEMS, b.grid[from]); if (b.grid[to]) return 'Something is already there.'; if ((it.zone === 'kitchen') !== (to < D.COLS)) return 'That does not fit there.'; b.grid[to] = it.id; b.grid[from] = null; G.shares(); },
  person(role, skill) { return { id: S.nid++, name: G.pick(D.NAMES) + ' ' + G.pick(D.SURNAMES), role, skill: skill || clamp(Math.round(1 + G.rnd() * 3.2 + Math.min(1, S.day / 60)), 1, 5) }; },
  refreshCrew() { S.crew = ['cook', 'cook', 'cook', 'waiter', 'waiter', 'cleaner', 'manager', 'guard'].map(r => G.person(r)); },
  hire(b, id) {
    const p = byId(S.crew, id); if (!p) return;
    if (p.role === 'manager' && b.staff.some(s => s.role === 'manager')) return 'One manager per shop is plenty.';
    if (b.staff.length >= 12) return 'The break room is full. 12 people at most.';
    const fee = Math.round(G.wage(p) / 2); if (S.cash < fee) return 'You cannot afford the signing fee.';
    G.pay(fee, 'wages'); S.crew = S.crew.filter(x => x !== p); S.crew.push(G.person(p.role)); b.staff.push(p); G.shares();
  },
  fire(b, id) { b.staff = b.staff.filter(s => s.id !== id); G.shares(); },
  trainCost: s => 300 * s.skill,
  train(b, id) { const s = byId(b.staff, id); if (s.skill >= 5) return 'Already at the top of their game.'; const c = G.trainCost(s); if (S.cash < c) return 'You cannot afford that.'; G.pay(c, 'wages'); s.skill++; G.shares(); },
  toggleMenu(b, id) { if (b.menu.includes(id)) b.menu = b.menu.filter(x => x !== id); else if (b.menu.length >= 5) return 'Five pizzas fit on a menu. Take one off first.'; else b.menu.push(id); G.shares(); G.checkMission(); },
  advertise(b, id) { const a = byId(D.ADS, id); if (b.ads[id]) return 'Already running.'; if (S.cash < a.cost) return 'You cannot afford that.'; G.pay(a.cost, 'ads'); b.ads[id] = 7; G.shares(); },
  saveRecipe(r) {
    const old = r.id && byId(S.recipes, r.id);
    if (old) Object.assign(old, r, { house: false }); else S.recipes.push({ ...r, id: r.id = S.nid++ });
    G.shares(); G.checkMission(); return r.id;
  },
  dropRecipe(id) { S.recipes = S.recipes.filter(r => r.id !== id); S.shops.forEach(b => b.menu = b.menu.filter(x => x !== id)); G.shares(); },
  creditLimit: () => 15000 + S.shops.length * 10000,
  borrow(n) { if (S.loan + n > G.creditLimit()) return 'The bank says no. Your limit is ' + money(G.creditLimit()) + '.'; S.loan += n; S.cash += n; },
  repay(n) { n = Math.min(n, S.loan); if (S.cash < n) return 'You do not have that much.'; S.loan -= n; S.cash -= n; },

  // ── Back room ─────────────────────────────────────
  odds(job, own) { return clamp(job.odds + Math.min(.2, S.respect * .005) - (own === 'mike' ? .12 : 0), .1, .95); },
  doJob(id, own, hood) {
    const j = byId(D.JOBS, id), r = S.rivals.find(x => x.own === own && x.hood === hood);
    if (!r || S.respect < j.need) return { err: 'Not possible right now.' };
    if (G.funds() < j.cost) return { err: 'You cannot afford that.' };
    G.payDirty(j.cost); S.jobs++;
    const ok = G.rnd() < G.odds(j, own), where = `${D.RIVALS[own].name} in ${G.hoodName(hood)}`; let text;
    S.heat = clamp(S.heat + j.heat * (ok ? 1 : 1.3), 0, 100);
    if (ok) {
      S.respect += j.respect;
      if (id === 'stink') { r.closed += 2; text = `${where} had to evacuate. Closed for 2 days.`; }
      if (id === 'rats') { r.rep = Math.max(25, r.rep - 32); text = `Rats in the dining room at ${where}. The photos are everywhere.`; }
      if (id === 'poach') { r.q = Math.max(20, r.q - 13); text = `The chef from ${where} suddenly retired to Sicily.`; }
      if (id === 'smash') { r.closed += 6; r.q = Math.max(20, r.q - 6); text = `Every oven at ${where} is scrap metal.`; }
      if (id === 'burn') { S.rivals = S.rivals.filter(x => x !== r); text = `${where} burned down overnight. Faulty wiring, they say.`; }
    } else {
      S.respect = Math.max(0, S.respect - 1); text = `The job on ${where} went wrong. They know it was you.`;
      const near = G.shopIn(hood) || S.shops[0]; if (near && !S.contracts.don && G.rnd() < .5) G.attack(own, near);
    }
    G.news(text, ok ? 'crime' : 'bad'); G.shares(); G.checkMission(); return { ok, text };
  },
  sign(id) { const c = D.CONTACTS[id]; if (S.respect < c.need) return 'You need more respect first.'; if (G.funds() < c.fee) return 'You cannot afford the first week.'; G.payDirty(c.fee); S.contracts[id] = S.day; G.checkMission(); },
  cut(id) { delete S.contracts[id]; },
  racket(b) { if (b.racket) { b.racket = false; return; } if (S.respect < 3) return 'You need 3 respect before anyone trusts you with this.'; if (G.funds() < D.RACKET.cost) return 'You cannot afford that.'; G.payDirty(D.RACKET.cost); b.racket = true; },

  // ── Events ────────────────────────────────────────
  startEvent(id) {
    const ok = id ? [id] : Object.keys(EVENTS).filter(k => k !== S.lastEvent && (!EVENTS[k].when || EVENTS[k].when()));
    if (!ok.length) return;
    const k = G.pick(ok), b = G.pick(S.shops);
    S.event = { id: k, shop: b.id, result: null }; S.lastEvent = k; S.eventCool = 4;
  },
  answer(i) {
    const e = S.event, c = EVENTS[e.id].choices(G.shop(e.shop))[i];
    if (c.cost && S.cash < c.cost) return 'You cannot afford that.';
    if (c.cost) G.pay(c.cost, 'other');
    e.result = c.go(G.shop(e.shop)); G.shares();
  },

  checkMission() {
    while (S.mission < MISSIONS.length && MISSIONS[S.mission].done()) {
      const m = MISSIONS[S.mission++]; if (m.prize) { S.cash += m.prize; S.week.other += m.prize; } G.news(`Done: ${m.text}${m.prize ? ` ${money(m.prize)} bonus.` : ''}`, 'good');
    }
    if (!S.won && (G.ledHoods() >= D.WIN_HOODS || !S.rivals.length)) { S.won = true; S.over = 'won'; }
  },
};

const MISSIONS = [
  { text: 'Open your first shop.', how: 'Tap a district on the map. The cheap ones are on the left.', go: 'city', done: () => S.shops.length > 0 },
  { text: 'Get it ready to serve.', how: 'It needs an oven, tables, a cook, a waiter and a menu.', go: 'shops', done: () => S.shops.some(b => !G.missing(b).length), prize: 500 },
  { text: 'Sell 100 pizzas.', how: 'Keep an eye on the bottleneck in your shop.', go: 'shops', done: () => S.sold >= 100, prize: 1000 },
  { text: 'Create a pizza with 80 or more craft.', how: 'Spread 16 to 30 pieces evenly, and use toppings that love each other.', go: 'lab', done: () => S.recipes.some(r => !r.house && G.craft(r).score >= 80), prize: 1500 },
  { text: 'Lead a district.', how: 'Take a bigger share than any rival there.', go: 'city', done: () => G.ledHoods() >= 1, prize: 2500 },
  { text: 'Pull a job in the back room.', how: 'Or do not. But the rivals will.', go: 'crime', done: () => S.jobs > 0 || Object.keys(S.contracts).length > 0 || S.shops.length >= 3, prize: 1000 },
  { text: 'Run three shops.', how: 'Each district has its own taste. Check it before you open.', go: 'city', done: () => S.shops.length >= 3, prize: 4000 },
  { text: 'Make $8,000 profit in a week.', how: 'The Books tab shows where the money goes.', go: 'books', done: () => S.weeks.some(w => w.profit >= 8000), prize: 5000 },
  { text: `Lead ${D.WIN_HOODS} of the 7 districts.`, how: 'Or leave no rival standing. Either way the city is yours.', go: 'city', done: () => S.won },
];

const EVENTS = {
  shakedown: {
    when: () => S.rivals.some(r => r.own === 'mike') && !S.contracts.don && S.day > 8, face: 'mike', title: 'Mafia Mike drops by',
    text: b => `“Lovely place you have in ${G.hoodName(b.hood)}. Lots of glass. Glass breaks.”`,
    choices: b => [
      { label: 'Pay him $1,200', cost: 1200, go: () => { S.guardUntil = S.day + 28; return 'Mike pats your cheek. His crew stays away for four weeks.'; } },
      { label: 'Throw him out', go: b => { S.respect += 3; G.attack('mike', b); return 'The street saw it. You gain respect, and Mike does not forget.'; } },
    ],
  },
  critic: {
    face: 'critic', title: 'A critic takes a table', text: b => `The food critic from the Gazette is sitting in ${G.hoodName(b.hood)}, pen out.`,
    choices: b => [
      { label: 'Let the food speak', go: b => { const q = G.quality(b); const d = q > 62 ? 14 : q > 48 ? 3 : -12; b.rep = clamp(b.rep + d, 0, 100); return q > 62 ? '“A revelation.” Your reputation jumps.' : q > 48 ? '“Perfectly adequate.” It could have been worse.' : '“I have eaten better boxes.” Ouch.'; } },
      { label: 'Slip an envelope: $900', cost: 900, go: b => { S.heat = Math.min(100, S.heat + 5); b.rep = Math.min(100, b.rep + 9); return 'Four stars. The prose is suspiciously warm.'; } },
    ],
  },
  festival: {
    face: 'mayor', title: 'Street festival', text: b => `The city wants a main sponsor for the festival in ${G.hoodName(b.hood)}. Crowds will almost double for five days.`,
    choices: b => [
      { label: 'Sponsor it: $1,000', cost: 1000, go: b => { S.festival = { hood: b.hood, days: 5 }; b.rep = Math.min(100, b.rep + 6); return 'Your banner hangs over the main stage. Get ready for a rush.'; } },
      { label: 'Not this year', go: () => 'They put up a sausage stand instead.' },
    ],
  },
  raise: {
    when: () => S.shops.some(b => b.staff.length), face: 'cook', title: 'The kitchen wants more',
    text: b => `The crew in ${G.hoodName(b.hood)} says the ovens are hot, the nights are long and the pay is not great.`,
    choices: b => [
      { label: `Hand out bonuses: ${money(120 * b.staff.length)}`, cost: 120 * b.staff.length, go: b => { const s = G.pick(b.staff.filter(x => x.skill < 5)); if (s) s.skill++; return s ? `Cheers all round. ${s.name} works twice as hard now: skill goes up.` : 'Cheers all round.'; } },
      { label: 'Give a speech', go: b => { if (G.rnd() < .5) { b.rep = Math.min(100, b.rep + 3); return 'Somehow it works. There is singing.'; } const s = G.pick(b.staff); if (s) G.fire(b, s.id); return s ? `${s.name} quits in the middle of it.` : 'Nobody listens.'; } },
    ],
  },
  truck: {
    face: 'tommy', title: 'Fell off a truck', text: () => 'Tommy Two-Fingers has a van full of mozzarella. He would rather not discuss whose.',
    choices: () => [
      { label: 'Buy it: $800', cost: 800, go: () => { S.food = Math.max(.8, S.food - .2); S.heat = Math.min(100, S.heat + 7); S.respect += 1; return 'Ingredient prices drop sharply. So does your standing with the police.'; } },
      { label: 'Wrong address', go: () => 'The van rolls on to Pizza King.' },
    ],
  },
  cousin: {
    face: 'connie', title: 'A favour for the Family', when: () => S.respect >= 3, text: () => 'Connie needs a package kept in your freezer for one night. She says not to open it.',
    choices: () => [
      { label: 'Keep it', go: () => { S.respect += 3; S.heat = Math.min(100, S.heat + 10); S.dirty += 1500; return 'By morning it is gone. In its place: $1,500 in small bills.'; } },
      { label: 'The freezer is full', go: () => { S.respect = Math.max(0, S.respect - 1); return 'Connie says she understands. She writes something down.'; } },
    ],
  },
  tip: {
    when: () => S.heat > 30, face: 'joe', title: 'A word in your ear', text: () => 'A man from the precinct mentions your name keeps coming up in meetings.',
    choices: () => [
      { label: 'Donate $1,500 to the police ball', cost: 1500, go: () => { S.heat = Math.max(0, S.heat - 28); return 'A file goes missing. Heat drops.'; } },
      { label: 'Nothing to hide', go: () => { S.heat = Math.min(100, S.heat + 4); return 'He nods slowly and looks at your shoes.'; } },
    ],
  },
  rush: {
    face: 'king', title: 'Price war', when: () => S.rivals.some(r => r.own === 'king'), text: b => `Pizza King is handing out two-for-one coupons all over ${G.hoodName(b.hood)}.`,
    choices: b => [
      { label: 'Honour their coupons: $700', cost: 700, go: b => { b.rep = Math.min(100, b.rep + 8); return 'The King’s own customers are eating at your tables. Delicious.'; } },
      { label: 'Ignore it', go: b => { b.rep = Math.max(0, b.rep - 4); return 'A few regulars wander off.'; } },
    ],
  },
};
