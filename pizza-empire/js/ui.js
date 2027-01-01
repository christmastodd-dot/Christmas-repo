// Screens, input and the clock. render() redraws a screen after an action;
// live() only touches [data-l] elements, so the clock never disturbs typing or scrolling.
const $ = (q, el = document) => el.querySelector(q);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pct = n => Math.round(n * 100) + '%';
const KEY = 'pizza-empire-3';
const blank = () => ({ name: '', dough: 'thin', sauce: 'tomato', price: 13, pieces: [] });
const U = { scr: 'city', shop: null, tab: 'floor', tool: null, cell: null, moving: null, role: 'cook', rival: null, speed: 1, sheet: false, lock: false, draft: blank(), brush: 'mozzarella', mute: false, playing: false };

// ── Saving ──────────────────────────────────────────
const Save = {
  read() { try { const d = JSON.parse(localStorage.getItem(KEY)); return d?.S?.v === 3 ? d : null; } catch { return null; } },
  write() { if (U.playing) try { localStorage.setItem(KEY, JSON.stringify({ S, draft: U.draft, mute: U.mute })); } catch {} },
  clear() { try { localStorage.removeItem(KEY); } catch {} },
};

// ── Sound: tiny synth, no files ─────────────────────
let ac;
function beep(kind) {
  if (U.mute) return;
  const notes = { tap: [[520, .04]], drop: [[190, .07]], cash: [[880, .06], [1320, .1]], bad: [[200, .12], [140, .18]], good: [[523, .08], [659, .08], [784, .14]], crime: [[110, .16], [104, .22]] }[kind];
  try {
    ac ??= new AudioContext(); let t = ac.currentTime;
    for (const [f, d] of notes) { const o = ac.createOscillator(), g = ac.createGain(); o.type = kind === 'drop' || kind === 'crime' ? 'sine' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.11, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); t += d * .8; }
  } catch {}
}
function toast(text, tone = '') {
  const box = $('#toasts'), t = document.createElement('div'); t.className = 'toast ' + tone; t.textContent = text; box.append(t);
  while (box.children.length > 2) box.firstChild.remove(); setTimeout(() => t.remove(), 3600);
}
G.onNews = (text, tone) => { if (!U.playing) return; toast(text, tone); beep({ good: 'good', bad: 'bad', crime: 'crime' }[tone] || 'tap'); };

// ── Live values ─────────────────────────────────────
const cur = () => G.shop(U.shop) || S.shops[0];
const L = {
  cash: () => `<span class="${S.cash < 0 ? 'neg' : ''}">${money(S.cash)}</span>`,
  clock: () => `${G.weekday()}, week ${G.week()}, ${D.OPEN + S.hour}:00`,
  guests: () => cur() ? Art.guests(cur()) : '',
  sold: () => cur().today.sold, rev: () => money(cur().today.rev - cur().today.food), rep: () => Math.round(cur().rep), clean: () => Math.round(cur().clean) + '%',
  heat: () => `<i class="${S.heat > 55 ? 'r' : 'y'}" style="width:${S.heat}%"></i>`, heatn: () => Math.round(S.heat), dirty: () => money(S.dirty),
  news: () => S.news.slice(0, 7).map(n => `<p class="${n.tone}"><time>${D.DAYS[n.day % 7].slice(0, 3)} w${Math.floor(n.day / 7) + 1}</time><span>${esc(n.text)}</span></p>`).join(''),
  mission: () => { const m = MISSIONS[S.mission]; return m ? `<svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15" fill="#c8281e"/><circle cx="17" cy="17" r="10" fill="#fff"/><circle cx="17" cy="17" r="5" fill="#c8281e"/></svg><span><b>${m.text}</b>${m.prize ? ` Pays ${money(m.prize)}.` : ''}<br>${m.how}</span>` : ''; },
  warn: () => { const b = cur(), m = G.missing(b); return b.closed ? `<div class="card badt"><b>Closed for ${b.closed} more day${b.closed > 1 ? 's' : ''}.</b></div>` : m.length ? `<div class="card badt"><b>Cannot open yet.</b> Needs ${m.join(', ')}.</div>` : ''; },
  meters: () => meters(cur()),
};
const sky = () => 'map' + (S.hour >= 9 ? ' dark' : S.hour >= 7 ? ' eve' : '');
function live() {
  document.querySelectorAll('[data-l]').forEach(el => { const f = L[el.dataset.l]; if (!f) return; const h = String(f()); if (el._h !== h) { el._h = h; el.innerHTML = h; } });
  const m = $('.map'); if (m) m.setAttribute('class', sky());
  const dot = { shops: S.shops.some(b => G.missing(b).length || b.closed), crime: S.heat > 55 };
  document.querySelectorAll('nav i').forEach(i => i.hidden = !dot[i.dataset.dot]);
}

// ── Pieces shared between screens ───────────────────
const stars = n => `<span class="stars" aria-label="Skill ${n} of 5">${'★'.repeat(n)}<s>${'★'.repeat(5 - n)}</s></span>`;
const btn = (a, label, cls = '', off = false) => `<button class="btn ${cls}" data-a="${a}" ${off ? 'disabled' : ''}>${label}</button>`;
const likes = h => h.likes.map(t => `<span class="tag g">${byId(D.TOPS, t).name}</span>`).join('') + h.hates.map(t => `<span class="tag r">No ${byId(D.TOPS, t).name.toLowerCase()}</span>`).join('');
const scoreCol = n => n >= 65 ? '' : n >= 45 ? 'y' : 'r';
const who = (b, h) => {
  const s = S.share[h.id], parts = [['you', 'You', '#c8281e'], ...Object.entries(D.RIVALS).map(([k, r]) => [k, r.name, r.color])].filter(p => s[p[0]] > .005), rest = 1 - sum(parts, p => s[p[0]]);
  return `<div class="shares">${parts.map(p => `<i style="width:${s[p[0]] * 100}%;background:${p[2]}">${s[p[0]] > .13 ? pct(s[p[0]]) : ''}</i>`).join('')}</div><div class="key">${parts.map(p => `<span><i style="background:${p[2]}"></i>${p[1]}</span>`).join('')}<span><i style="background:#d9cfc7"></i>Eat at home</span></div>`;
};
function meters(b) {
  const c = G.cap(b), h = byId(D.HOODS, b.hood), need = G.demand(h) / D.HOURS * 1.7 * S.share[h.id].you, max = Math.max(need, c.ovens, c.cooks, c.waiters, c.seats, 1) * 1.05;
  const names = { ovens: 'Ovens', cooks: 'Cooks', waiters: 'Waiters', seats: 'Seats' };
  return `<h3>Customers you can handle per hour</h3>${Object.keys(names).map(k => `<div class="meter"><span>${names[k]}</span><div class="bar"><i class="${c[k] < need ? 'r' : ''}" style="width:${c[k] / max * 100}%"></i>${need ? `<u style="left:${need / max * 100}%"></u>` : ''}</div><b>${Math.floor(c[k])}</b></div>`).join('')}
    <p class="soft">${!need ? 'Nobody is coming yet.' : c.all < need ? `Dinner rush brings about ${Math.ceil(need)}. <b class="badt">${names[c.worst]} hold you back.</b>` : `The line marks the dinner rush, about ${Math.ceil(need)}. You can cope.`}</p>`;
}

// ── Screens ─────────────────────────────────────────
const Screens = {
  city() {
    return `<svg class="${sky()}" viewBox="-16 -20 432 376">${Art.city()}</svg>
      <button class="mission" data-a="mission" data-l="mission"></button>
      <h2 class="sec">Word on the street</h2><div class="news" data-l="news"></div>`;
  },

  shops() {
    if (!S.shops.length) return `<div class="card" style="text-align:center">${Art.pizzaIcon(S.recipes[0]).replace('class="pie"', 'class="pie" style="width:150px;height:150px;margin:8px auto 14px;display:block"')}<h2>No shops yet</h2><p class="soft" style="margin:8px 0 16px">Pick a district on the city map. Industrial is cheap and hungry.</p>${btn('go|city', 'Open the map')}</div>`;
    const b = cur(); U.shop = b.id;
    const tabs = { floor: 'Floor', crew: 'Crew', menu: 'Menu', promo: 'Promote' };
    return `${S.shops.length > 1 ? `<div class="scroll">${S.shops.map(x => `<button class="chip ${x === b ? 'on' : ''}" data-a="shop|${x.id}">${G.hoodName(x.hood)}</button>`).join('')}</div>` : `<h2 style="margin-bottom:12px">${G.hoodName(b.hood)}</h2>`}
      <div class="stats"><div><b data-l="sold"></b>sold today</div><div><b data-l="rev"></b>margin</div><div><b data-l="rep"></b>reputation</div><div><b data-l="clean"></b>clean</div></div>
      <div data-l="warn"></div>
      <div class="seg">${Object.entries(tabs).map(([k, v]) => `<button class="${U.tab === k ? 'on' : ''}" data-a="tab|${k}">${v}</button>`).join('')}</div>${Tabs[U.tab](b, byId(D.HOODS, b.hood))}`;
  },

  lab() {
    const r = U.draft, c = G.craft(r), cost = r.pieces.length ? G.recipeCost(r) : 0;
    return `<div class="peel"><svg class="board" id="board" viewBox="-110 -110 220 220" role="img" aria-label="Your pizza. Tap to place ${byId(D.TOPS, U.brush)?.name || 'the eraser'}.">${Art.pizza(r)}</svg>
        <div class="tools">${btn('scatter', 'Scatter 6', 'y', U.brush === 'erase')}${btn('brush|erase', 'Eraser', U.brush === 'erase' ? 'y' : 'w', !r.pieces.length)}${btn('undo', 'Undo', 'w', !r.pieces.length)}${btn('clear', 'Clear', 'w', !r.pieces.length)}</div></div>
      <div class="card craft"><div class="big ${c.score >= 75 ? 'good' : c.score < 50 ? 'badt' : ''}">${c.score}<div class="soft" style="font:500 14px Figtree,sans-serif">craft</div></div><ul>${c.notes.slice(0, 5).map(([g, t]) => `<li class="${g ? '' : 'no'}">${t}</li>`).join('')}</ul></div>
      <p class="soft sec">Pick a topping, then tap the pizza. Prices are per piece.</p>
      <div class="tops">${D.TOPS.map(t => `<button class="topb ${U.brush === t.id ? 'on' : ''}" data-a="brush|${t.id}">${Art.topIcon(t.id)}${t.name}<small>${Math.round(t.cost * 100)}¢${r.pieces.some(p => p[0] === t.id) ? ` · ${r.pieces.filter(p => p[0] === t.id).length} on` : ''}</small></button>`).join('')}</div>
      <h3 class="sec">Dough and sauce</h3>
      <div class="opt">${D.DOUGH.map(d => `<button class="${r.dough === d.id ? 'on' : ''}" data-a="dough|${d.id}"><i style="background:${d.color}"></i>${d.name}</button>`).join('')}</div>
      <div class="opt">${D.SAUCE.map(d => `<button class="${r.sauce === d.id ? 'on' : ''}" data-a="sauce|${d.id}"><i style="background:${d.color}"></i>${d.name}</button>`).join('')}</div>
      <div class="card"><h3>Who would love it</h3>${[...D.HOODS].map(h => [h, G.rate(r, h)]).sort((a, z) => z[1] - a[1]).map(([h, n]) => `<div class="meter" style="grid-template-columns:100px 1fr 34px"><span>${h.name}</span><div class="bar"><i class="${scoreCol(n)}" style="width:${n}%"></i></div><b>${n}</b></div>`).join('')}</div>
      <div class="card"><label for="rname"><h3 style="margin-bottom:6px">Name it</h3></label><input id="rname" maxlength="24" placeholder="The Godfather" value="${esc(r.name)}" autocomplete="off">
        <div class="row between" style="margin-top:12px"><div><b>Price</b><div class="soft">Ingredients ${'$' + cost.toFixed(2)}</div></div><div class="step"><button data-a="price|-1" aria-label="Lower price">−</button><b>$${r.price}</b><button data-a="price|1" aria-label="Raise price">+</button></div></div>
        <div class="btns">${btn('save', r.id ? 'Save changes' : 'Add to recipe book')}${r.id || r.pieces.length ? btn('fresh', 'Start fresh', 'w') : ''}</div></div>
      <h2 class="sec">Recipe book</h2>${S.recipes.map(x => `<div class="card"><div class="row">${Art.pizzaIcon(x)}<div class="grow"><h3>${esc(x.name)}</h3><p class="soft">$${x.price}, costs $${G.recipeCost(x).toFixed(2)}. Craft ${G.craft(x).score}. ${Math.round(x.sold || 0).toLocaleString('en-US')} sold.</p></div></div>
        ${S.shops.length ? `<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:10px">${S.shops.map(b => `<button class="chip" style="${b.menu.includes(x.id) ? 'background:#1d7a45;color:#fff' : 'background:#f1e7df'}" aria-pressed="${b.menu.includes(x.id)}" data-a="menu|${x.id}|${b.id}">${b.menu.includes(x.id) ? 'On in ' : 'Add to '}${G.hoodName(b.hood)}</button>`).join('')}</div>` : ''}
        <div class="btns">${btn('edit|' + x.id, 'Edit', 'w')}${btn('copy|' + x.id, 'Copy', 'w')}${btn('drop|' + x.id, 'Delete', 'w')}</div></div>`).join('')}`;
  },

  crime() {
    const rs = S.rivals, t = rs.find(r => r.own + '|' + r.hood === U.rival) || rs[0]; if (t) U.rival = t.own + '|' + t.hood;
    return `<div class="table"><div class="row">${Art.who('don').replace('"face"', '"face l"')}<div class="grow"><h2>The back room</h2><p>${S.respect < 5 ? '“I do not know you. Do something, then we talk.”' : S.respect < 35 ? '“I hear your name now. Good things. Bad things. Good bad things.”' : '“Sit. Eat. You are family.”'}</p></div></div>
        <div class="three"><div><b>${S.respect}</b>Respect</div><div><b data-l="dirty"></b>Dirty money</div><div><b data-l="heatn"></b>Police heat<div class="bar" data-l="heat"></div></div></div></div>
      <p class="lead" style="margin-bottom:12px">Dirty money only pays for things in this room. Above 55 heat, the police may raid you.</p>
      <h2 class="sec">Jobs</h2>${t ? `<p class="lead" style="margin-bottom:8px">Who has it coming?</p><div class="scroll">${rs.map(r => `<button class="chip ${r === t ? 'on' : ''}" data-a="target|${r.own}|${r.hood}">${D.RIVALS[r.own].name}, ${G.hoodName(r.hood)}</button>`).join('')}</div>
      ${D.JOBS.map(j => { const lock = S.respect < j.need; return `<div class="card"><div class="row between"><h3>${j.name}</h3><b>${money(j.cost)}</b></div><p class="soft">${j.desc}</p><div class="row between" style="margin-top:8px"><span class="soft">${lock ? `Needs ${j.need} respect` : `${pct(G.odds(j, t.own))} chance, +${j.heat} heat`}</span>${btn('job|' + j.id, 'Do it', '', lock || G.funds() < j.cost)}</div></div>`; }).join('')}` : '<p class="lead">No rivals left. The city is quiet.</p>'}
      <h2 class="sec">On the payroll</h2>${Object.entries(D.CONTACTS).map(([id, c]) => { const on = id in S.contracts, lock = S.respect < c.need; return `<div class="card"><div class="row">${Art.who(id)}<div class="grow"><h3>${c.name}</h3><p class="soft">${c.desc}</p></div></div><div class="row between" style="margin-top:10px"><b>${money(c.fee)} a week</b>${on ? btn('cut|' + id, 'Cut ties', 'w') : btn('sign|' + id, lock ? `Needs ${c.need} respect` : 'Put on payroll', '', lock || G.funds() < c.fee)}</div></div>`; }).join('')}
      <h2 class="sec">Card rooms</h2><div class="card"><p>A poker table behind the kitchen brings in about ${money(D.RACKET.take)} of dirty money a day, and steady heat.</p>${S.shops.map(b => `<div class="row between" style="margin-top:10px"><b>${G.hoodName(b.hood)}</b>${b.racket ? btn('racket|' + b.id, 'Shut it down', 'w') : btn('racket|' + b.id, S.respect < 3 ? 'Needs 3 respect' : `Set up: ${money(D.RACKET.cost)}`, '', S.respect < 3 || G.funds() < D.RACKET.cost)}</div>`).join('') || '<p class="soft" style="margin-top:8px">You need a shop first.</p>'}</div>`;
  },

  books() {
    const w = S.weeks.at(-1), now = S.week, bills = G.bills(), due = sum(Object.values(bills), x => x);
    const rows = { sales: 'Sales', food: 'Ingredients', wages: 'Wages', rent: 'Rent', ads: 'Advertising', fitout: 'Shops and furniture', crime: 'Back room', other: 'Everything else' };
    return `<div class="card"><h2>${w ? (w.profit >= 0 ? `Last week made ${money(w.profit)}` : `Last week lost ${money(-w.profit)}`) : 'Your first week'}</h2><p class="soft" style="margin:4px 0 10px">Cash in hand, last ${S.cashLog.length} days</p>${Art.spark(S.cashLog) || '<p class="soft">The chart starts tomorrow.</p>'}</div>
      <div class="card"><table><tr><th></th><th>This week</th><th>Last week</th></tr>${Object.entries(rows).map(([k, v]) => `<tr><td>${v}</td><td>${money(now[k])}</td><td>${w ? money(w[k]) : ''}</td></tr>`).join('')}<tr><td>Total</td><td>${money(sum(Object.values(now), x => x))}</td><td>${w ? money(w.profit) : ''}</td></tr></table><p class="soft" style="margin-top:8px">Due Sunday night: ${money(due)} for wages, rent${bills.other ? ', interest' : ''}${bills.crime ? ' and friends' : ''}.</p></div>
      <h2 class="sec">Districts</h2><div class="card">${D.HOODS.map(h => `<div style="padding:8px 0"><div class="row between"><b>${h.name}</b>${G.leads(h.id) ? '<span class="tag y">You lead</span>' : ''}</div>${who(0, h).split('<div class="key">')[0]}</div>`).join('')}<div class="key"><span><i style="background:#c8281e"></i>You</span>${Object.values(D.RIVALS).map(r => `<span><i style="background:${r.color}"></i>${r.name}</span>`).join('')}</div><p style="margin-top:10px">You lead ${G.ledHoods()} of 7. Lead ${D.WIN_HOODS} to own the city.</p></div>
      <h2 class="sec">The bank</h2><div class="card"><p>You owe <b>${money(S.loan)}</b>. Your limit is ${money(G.creditLimit())}, at 3% a week.</p><div class="btns">${btn('borrow|5000', 'Borrow $5,000', '', S.loan + 5000 > G.creditLimit())}${btn('repay|5000', 'Repay', 'w', !S.loan || S.cash < Math.min(5000, S.loan))}</div></div>
      <h2 class="sec">Game</h2><div class="card"><p class="soft">Your game saves itself in this browser.</p><div class="btns">${btn('mute', U.mute ? 'Sound is off' : 'Sound is on', 'w')}${btn('quit', 'Title screen', 'w')}</div></div>`;
  },
};

const Tabs = {
  floor(b) {
    const it = U.cell != null && b.grid[U.cell] && byId(D.ITEMS, b.grid[U.cell]), zone = U.tool ? byId(D.ITEMS, U.tool).zone : null;
    return `<svg class="floor ${U.tool || U.moving != null ? 'placing' : ''}" viewBox="0 0 ${D.COLS * 50} ${D.ROWS * 50}">${Art.floor(b, U.cell)}</svg>
      ${it ? `<div class="card" style="margin-top:12px"><div class="row between"><div><h3>${it.name}</h3><p class="soft">${U.moving != null ? 'Tap an empty spot to move it there.' : it.desc}</p></div><div class="row" style="gap:8px">${btn('move', 'Move', U.moving != null ? 'y' : 'w')}${btn('sell', `Sell ${money(it.cost / 2)}`, 'w')}</div></div></div>`
        : `<p class="soft" style="margin:12px 2px 8px">${U.tool ? `Tap ${zone === 'kitchen' ? 'the tiled top row' : 'the dining floor'} to place it. Tap the item again to stop.` : 'Pick something to buy, or tap furniture to move or sell it.'}</p>`}
      <div class="scroll">${D.ITEMS.map(x => `<button class="item ${U.tool === x.id ? 'on' : ''}" data-a="tool|${x.id}" ${S.cash < x.cost ? 'disabled' : ''}>${Art.itemIcon(x.id)}<b>${x.name}</b>${x.desc}<b>${money(x.cost)}</b></button>`).join('')}</div>
      <div class="card" data-l="meters"></div>
      <div class="card"><div class="row between"><h3>Atmosphere</h3><b>${Math.round(G.ambience(b))}</b></div><div class="bar" style="margin:8px 0"><i class="${scoreCol(G.ambience(b) + 10)}" style="width:${G.ambience(b)}%"></i></div><p class="soft">Decor counts for every table it touches. Different pieces add up, and tables beside an oven are too hot.</p></div>`;
  },
  crew(b) {
    const hire = S.crew.filter(p => p.role === U.role).sort((a, z) => z.skill - a.skill);
    return `<div class="card" data-l="meters"></div>${b.staff.length ? b.staff.map(s => `<div class="card"><div class="row">${Art.face(Art.staffSpec(s))}<div class="grow"><h3>${s.name}</h3><p class="soft">${D.ROLES[s.role].name}, ${money(G.wage(s))} a week</p>${stars(s.skill)}</div></div><div class="btns">${btn('train|' + s.id, s.skill < 5 ? `Train ${money(G.trainCost(s))}` : 'Master', 'w', s.skill >= 5 || S.cash < G.trainCost(s))}${btn('fire|' + s.id, 'Let go', 'w')}</div></div>`).join('') : '<p class="soft sec">Nobody works here yet.</p>'}
      <h2 class="sec">Looking for work</h2><div class="scroll">${Object.entries(D.ROLES).map(([k, r]) => `<button class="chip ${U.role === k ? 'on' : ''}" data-a="role|${k}">${r.name}</button>`).join('')}</div><p class="soft" style="margin:0 2px 10px">${D.ROLES[U.role].desc} New faces every Monday.</p>
      ${hire.map(p => `<div class="card row">${Art.face(Art.staffSpec(p))}<div class="grow"><h3>${p.name}</h3><p class="soft">${money(G.wage(p))} a week</p>${stars(p.skill)}</div>${btn('hire|' + p.id, `Hire<br>${money(G.wage(p) / 2)}`, '', S.cash < G.wage(p) / 2)}</div>`).join('')}`;
  },
  menu(b, h) {
    const mix = G.mix(b), lv = [[.85, 'Bargain'], [1, 'Standard'], [1.15, 'Premium'], [1.3, 'Luxury']], avg = G.avgPrice(b), ratio = avg / h.price;
    return `<div class="card"><h3>${h.who}</h3><div>${likes(h)}</div><p class="soft" style="margin-top:8px">They like ${h.dough.map(d => byId(D.DOUGH, d).name.toLowerCase()).join(' or ')} dough with ${h.sauce.map(d => byId(D.SAUCE, d).name.toLowerCase()).join(' or ')} sauce. A pizza feels fair at about $${h.price}.</p></div>
      <div class="card"><h3 style="margin-bottom:8px">Price level here</h3><div class="opt" style="margin:0 0 8px">${lv.map(([v, n]) => `<button class="${b.price === v ? 'on' : ''}" style="${b.price === v ? '' : 'background:#f1e7df'}" data-a="level|${v}">${n}<br>${v === 1 ? 'as listed' : (v > 1 ? '+' : '−') + Math.round(Math.abs(v - 1) * 100) + '%'}</button>`).join('')}</div><p class="soft">${mix.length ? `Average $${avg.toFixed(2)}, ingredients $${G.foodCost(b).toFixed(2)}. ${ratio > 1.12 ? 'Locals find that steep.' : ratio < .85 ? 'Locals think it is a steal.' : 'Locals find that fair.'}` : 'Put a pizza on the menu first.'}</p></div>
      <p class="soft" style="margin:0 2px 10px">Three pizzas they love make a full menu. Five at most.</p>
      ${[...S.recipes].map(r => [r, G.rate(r, h), mix.find(x => x.r === r)]).sort((a, z) => !!z[2] - !!a[2] || z[1] - a[1]).map(([r, n, m]) => `<div class="card"><div class="row">${Art.pizzaIcon(r)}<div class="grow"><h3>${esc(r.name)}</h3><p class="soft">$${(r.price * b.price).toFixed(2)}${m ? `, ${pct(m.w)} of orders` : ''}</p><div class="row" style="gap:8px;margin-top:4px"><div class="bar grow"><i class="${scoreCol(n)}" style="width:${n}%"></i></div><b class="num">${n}</b></div></div></div><div class="btns">${btn(`menu|${r.id}|${b.id}`, m ? 'Take off menu' : 'Add to menu', m ? 'w' : '')}</div></div>`).join('')}
      ${btn('go|lab', 'Create a new pizza', 'y wide')}`;
  },
  promo(b) {
    const t = b.last;
    return `${D.ADS.map(a => `<div class="card row between"><div class="grow"><h3>${a.name}</h3><p class="soft">${b.ads[a.id] ? `Running, ${b.ads[a.id]} days left` : a.desc}</p></div>${btn('ad|' + a.id, b.ads[a.id] ? 'Running' : money(a.cost), '', !!b.ads[a.id] || S.cash < a.cost)}</div>`).join('')}
      <div class="card"><h3>Yesterday</h3><p>${t ? `${t.came} customers came, ${t.sold} were served. ${money(t.rev)} in sales, ${money(t.food)} on ingredients.` : 'No full day yet.'}</p>${b.tip ? `<p class="badt" style="margin-top:6px"><b>${b.tip}.</b> Fix the bottleneck before you advertise.</p>` : ''}</div>
      <div class="card"><h3>District share</h3>${who(b, byId(D.HOODS, b.hood))}</div>`;
  },
};

function render(top) {
  const m = $('#main'), y = m.scrollTop, side = [...m.querySelectorAll('.scroll')].map(e => e.scrollLeft), f = document.activeElement?.closest?.('[data-a]')?.dataset.a;
  $('#app').classList.toggle('back', U.scr === 'crime');
  m.innerHTML = Screens[U.scr]();
  $('#nav').innerHTML = [['city', 'City'], ['shops', 'Shops'], ['lab', 'Pizzas'], ['crime', 'Back room'], ['books', 'Books']].map(([k, n]) => `<button class="${U.scr === k ? 'on' : ''}" ${U.scr === k ? 'aria-current="page"' : ''} data-a="go|${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${Art.ico[k]}</svg>${n}<i data-dot="${k}" hidden></i></button>`).join('');
  document.querySelectorAll('.speed button').forEach((b, i) => b.classList.toggle('on', [0, 1, 3][i] === U.speed));
  m.scrollTop = top ? 0 : y; if (!top) m.querySelectorAll('.scroll').forEach((e, i) => e.scrollLeft = side[i] || 0);
  if (f && !U.sheet) document.querySelector(`[data-a="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
  live();
}

// ── Sheets ──────────────────────────────────────────
function sheet(html, { lock = false, cls = '' } = {}) {
  U.sheet = true; U.lock = lock; const el = $('#sheet'); el.hidden = false; $('#app').inert = true;
  el.innerHTML = `<div class="${cls}" role="dialog" aria-modal="true" tabindex="-1">${lock ? '' : '<button class="x" data-a="close" aria-label="Close">×</button>'}${html}</div>`; el.firstChild.focus();
}
function close() { U.sheet = false; $('#sheet').hidden = true; $('#app').inert = false; }
function title() {
  const s = Save.read(); U.playing = false;
  const star = { dough: 'thin', sauce: 'tomato', pieces: G.scatter(25, .4).map((p, i) => [['mozzarella', 'pepperoni', 'basil', 'olive', 'mushroom'][i % 5], ...p]) };
  sheet(`<h1>Pizza<br>Empire</h1><p>Seven districts. Three rivals. One secret dough. Take the city by the slice, or by the kneecap.</p>
    <svg class="hero" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M-200 190H600V320H-200Z" fill="#8f1510"/><g fill="#ffffff14">${Array.from({ length: 14 }, (_, i) => `<path d="M200 60L${-300 + i * 76} -60h30z"/>`).join('')}</g><ellipse cx="200" cy="262" rx="182" ry="26" fill="#5d0b08"/><path d="M12 250h376l-10 16H22z" fill="#8a4f1f"/><path d="M12 244h376v8H12z" fill="#c98345"/><g transform="translate(200 142)"><g transform="scale(1.06)">${Art.pizza(star)}</g></g></svg>
    <div class="foot">${s ? btn('continue', `Continue: week ${Math.floor(s.S.day / 7) + 1}, ${money(s.S.cash)}`, 'y wide') : ''}${btn(s ? 'askNew' : 'new', 'New game', s ? 'w wide' : 'y wide')}</div>`, { lock: true, cls: 'title' });
}
function showEvent() {
  const e = S.event, E = EVENTS[e.id], b = G.shop(e.shop);
  sheet(`<div class="row" style="margin-bottom:12px">${Art.who(E.face).replace('"face"', '"face l"')}<h2 class="grow">${E.title}</h2></div><p>${e.result ?? E.text(b)}</p><div class="btns" style="flex-direction:column">${e.result ? btn('done', 'Back to work') : E.choices(b).map((c, i) => btn('answer|' + i, c.label, i ? 'w' : '', c.cost > S.cash)).join('')}</div>`, { lock: true });
  beep(e.result ? 'tap' : 'good');
}
function showReport() {
  const r = S.report; S.report = null;
  const out = -(r.food), pay = -(r.wages + r.rent), other = -(r.ads + r.crime + r.other), max = Math.max(r.sales, out + pay + Math.max(0, other), 1);
  const line = (n, v, c) => `<div class="meter" style="grid-template-columns:118px 1fr 74px"><span>${n}</span><div class="bar"><i class="${c}" style="width:${clamp(Math.abs(v) / max * 100, 0, 100)}%"></i></div><b>${money(v)}</b></div>`;
  sheet(`<h2>Week ${r.n}: ${r.profit >= 0 ? `up ${money(r.profit)}` : `down ${money(-r.profit)}`}</h2><div style="margin:14px 0">${line('Sales', r.sales, '')}${line('Ingredients', -out, 'r')}${line('Wages and rent', -pay, 'r')}${line('Ads and other', -other, other > 0 ? 'y' : '')}${r.fitout ? line('New equipment', r.fitout, 'y') : ''}</div><p>${money(S.cash)} in the till. You lead ${G.ledHoods()} of 7 districts.</p><div class="btns">${btn('close', 'Open for Monday')}</div>`);
}
function showEnd() {
  const won = S.over === 'won';
  sheet(`<div style="text-align:center">${Art.who(won ? 'don' : 'king').replace('"face"', '"face l" style="margin:0 auto 12px"')}<h2>${won ? 'The city is yours' : 'The bank takes the keys'}</h2><p style="margin:10px 0">${won ? `Week ${G.week()}. ${Math.round(S.sold).toLocaleString('en-US')} pizzas sold, ${S.shops.length} shops and ${S.jobs ? `${S.jobs} unexplained incidents` : 'a spotless record'}. Even Don Caruso asks for a table.` : `Three overdrawn weeks in a row. ${Math.round(S.sold).toLocaleString('en-US')} pizzas, and the King gets your ovens.`}</p></div><div class="btns">${won ? btn('keep', 'Keep playing') : ''}${btn('new', 'New game', won ? 'w' : '')}</div>`, { lock: true });
}
function showHood(id) {
  const h = byId(D.HOODS, id), b = G.shopIn(id), rs = S.rivals.filter(r => r.hood === id), best = [...S.recipes].map(r => [G.rate(r, h), r]).sort((a, z) => z[0] - a[0])[0];
  sheet(`<h2>${h.name}</h2><p>${h.who}</p>${who(b, h)}
    <div style="margin:12px 0">${likes(h)}<p class="soft" style="margin-top:8px">About ${h.demand} pizzas a day, fair price $${h.price}.${best ? ` Your best match is ${esc(best[1].name)}, rated ${best[0]}.` : ''}</p></div>
    ${rs.map(r => { const c = G.buyoutCost(r), R = D.RIVALS[r.own]; return `<div class="card"><div class="row">${Art.who(r.own)}<div class="grow"><h3>${R.name}</h3><p class="soft">${r.closed ? `Closed for ${r.closed} days` : `Quality ${Math.round(r.q)}, reputation ${Math.round(r.rep)}`}</p></div></div><p class="soft" style="margin-top:8px">“${R.line}”</p><div class="btns">${btn(`buyout|${r.own}|${id}`, `Buy out: ${money(c)}`, 'w', S.cash < c)}${btn(`visit|${r.own}|${id}`, 'Other methods', 'w')}</div></div>`; }).join('')}
    ${b ? `<div class="btns">${btn('manage|' + b.id, 'Manage your shop', 'wide')}</div>` : `<div class="card"><h3>Ready to run: ${money(h.cost + G.KIT)}</h3><p class="soft">Ovens, 20 seats, a crew of four and your three best pizzas for this crowd. Opens at once.</p><div class="btns">${btn('open|' + id + '|1', 'Open it ready to run', '', S.cash < h.cost + G.KIT)}</div></div><div class="card"><h3>Empty room: ${money(h.cost)}</h3><p class="soft">Furnish and staff it yourself.</p><div class="btns">${btn('open|' + id + '|', 'Take the empty room', 'w', S.cash < h.cost)}</div></div><p class="soft">Rent is ${money(h.rent)} a week.</p>`}`);
}

// ── Actions ─────────────────────────────────────────
// Each returns an error string, or nothing on success.
const go = (scr, top = true) => { U.scr = scr; U.tool = U.cell = U.moving = null; close(); render(top); };
const A = {
  go: s => go(s), close, continue: () => { const d = Save.read(); S = d.S; U.draft = d.draft || blank(); U.mute = !!d.mute; begin(); },
  askNew: () => sheet(`<h2>Start over?</h2><p style="margin:8px 0">This replaces your saved game.</p><div class="btns">${btn('new', 'Start a new game')}${btn('title', 'Go back', 'w')}</div>`, { lock: true }),
  title, new: () => { Save.clear(); U.playing = false; U.draft = blank(); G.create(); begin(); }, quit: () => { Save.write(); title(); },
  speed: n => { U.speed = +n; render(); }, mute: () => { U.mute = !U.mute; render(); },
  mission: () => { const m = MISSIONS[S.mission]; if (m) m.go === 'city' ? toast(m.how) : go(m.go); },
  hood: id => showHood(id),
  open: (id, kit) => { const e = G.openShop(id, !!kit); if (e) return e; U.shop = G.shopIn(id).id; U.tab = 'floor'; beep('cash'); go('shops'); },
  manage: id => { U.shop = +id; go('shops'); }, shop: id => { U.shop = +id; U.cell = U.moving = null; render(); }, tab: t => { U.tab = t; U.tool = U.cell = U.moving = null; render(); },
  buyout: (o, h) => { const e = G.buyout(o, h); if (e) return e; close(); render(); }, visit: (o, h) => { U.rival = o + '|' + h; go('crime'); },
  tool: id => { U.tool = U.tool === id ? null : id; U.cell = U.moving = null; render(); },
  cell: i => {
    const b = cur(); i = +i;
    if (U.moving != null) { const e = G.move(b, U.moving, i); if (e) return e; U.moving = U.cell = null; beep('drop'); }
    else if (b.grid[i]) { U.cell = U.cell === i ? null : i; U.tool = null; }
    else if (U.tool) { const e = G.place(b, i, U.tool); if (e) return e; beep('drop'); if (S.cash < byId(D.ITEMS, U.tool).cost) U.tool = null; }
    else U.cell = null;
    render();
  },
  move: () => { U.moving = U.moving != null ? null : U.cell; render(); }, sell: () => { G.sell(cur(), U.cell); U.cell = U.moving = null; beep('cash'); render(); },
  role: r => { U.role = r; render(); }, hire: id => { const e = G.hire(cur(), +id); if (e) return e; beep('cash'); G.checkMission(); render(); }, fire: id => { G.fire(cur(), +id); render(); }, train: id => { const e = G.train(cur(), +id); if (e) return e; beep('good'); render(); },
  menu: (r, b) => { const e = G.toggleMenu(G.shop(+b), +r); if (e) return e; render(); }, level: v => { cur().price = +v; G.shares(); render(); },
  ad: id => { const e = G.advertise(cur(), id); if (e) return e; beep('cash'); render(); },
  brush: t => { U.brush = t; render(); }, dough: d => { U.draft.dough = d; render(); }, sauce: d => { U.draft.sauce = d; render(); },
  scatter: () => { const p = U.draft.pieces; if (p.length + 6 > 48) return 'No room left on that pizza.'; // fill the emptiest spots
    for (let n = 0; n < 6; n++) { let best, far = -1; for (const c of G.scatter(60, p.length * .7)) { const d = Math.min(1 - Math.hypot(...c) * .6, ...p.map(q => Math.hypot(q[1] - c[0], q[2] - c[1]))); if (d > far) { far = d; best = c; } } p.push([U.brush, ...best]); } beep('drop'); render(); },
  undo: () => { U.draft.pieces.pop(); if (!U.draft.pieces.length && U.brush === 'erase') U.brush = 'mozzarella'; render(); }, clear: () => { U.draft.pieces = []; if (U.brush === 'erase') U.brush = 'mozzarella'; render(); },
  price: n => { U.draft.price = clamp(U.draft.price + +n, 5, 45); render(); }, fresh: () => { U.draft = blank(); render(true); },
  save: () => { const r = U.draft; r.name = r.name.trim(); if (r.pieces.length < 4) return 'Put some toppings on it first.'; if (!r.name) { $('#rname').focus(); return 'Every pizza needs a name.'; } const isNew = !r.id; G.saveRecipe(JSON.parse(JSON.stringify(r))); U.draft = blank(); toast(isNew ? `${r.name} is in the book. Now add it to a menu.` : `${r.name} updated.`, 'good'); beep('good'); render(); $('#main').scrollTop = [...document.querySelectorAll('h2')].find(h => h.textContent === 'Recipe book').offsetTop - 30; },
  edit: id => { U.draft = JSON.parse(JSON.stringify(byId(S.recipes, +id))); render(true); }, copy: id => { const r = JSON.parse(JSON.stringify(byId(S.recipes, +id))); delete r.id; delete r.sold; delete r.house; r.name = (r.name + ' II').slice(0, 24); U.draft = r; render(true); },
  drop: id => { const r = byId(S.recipes, +id); sheet(`<h2>Delete ${esc(r.name)}?</h2><p style="margin:8px 0">It comes off every menu too.</p><div class="btns">${btn('dropYes|' + id, 'Delete it')}${btn('close', 'Keep it', 'w')}</div>`); }, dropYes: id => { G.dropRecipe(+id); if (U.draft.id === +id) delete U.draft.id; close(); render(); },
  target: (o, h) => { U.rival = o + '|' + h; render(); }, job: id => { const [o, h] = U.rival.split('|'), r = G.doJob(id, o, h); if (r.err) return r.err; render(); },
  sign: id => { const e = G.sign(id); if (e) return e; beep('crime'); render(); }, cut: id => { G.cut(id); render(); }, racket: id => { const e = G.racket(G.shop(+id)); if (e) return e; beep('crime'); render(); },
  borrow: n => { const e = G.borrow(+n); if (e) return e; beep('cash'); render(); }, repay: n => { const e = G.repay(+n); if (e) return e; render(); },
  answer: i => { const e = G.answer(+i); if (e) return e; showEvent(); }, done: () => { S.event = null; G.checkMission(); close(); render(); }, keep: () => { S.over = null; close(); render(); },
};
function act(el) {
  const [name, ...args] = el.dataset.a.split('|'), err = A[name](...args);
  if (typeof err === 'string') { toast(err, 'bad'); beep('bad'); } else if (!['cell', 'scatter'].includes(name)) beep('tap');
  modals(); Save.write();
}
function modals() { if (!U.playing || U.sheet) return; if (S.over) showEnd(); else if (S.event) showEvent(); else if (S.report) showReport(); }
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (el) return el.disabled || act(el);
  if (e.target.id === 'sheet' && !U.lock) return close();
  const bd = e.target.closest('#board'); if (!bd) return;
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(bd.getScreenCTM().inverse()), x = p.x / 92, y = p.y / 92, d = U.draft;
  if (Math.hypot(x, y) > .9) return;
  if (U.brush === 'erase') { const near = d.pieces.map((q, i) => [Math.hypot(q[1] - x, q[2] - y), i]).sort((a, z) => a[0] - z[0])[0]; if (near && near[0] < .2) d.pieces.splice(near[1], 1); if (!d.pieces.length) U.brush = 'mozzarella'; }
  else if (d.pieces.length >= 48) return toast('No room left on that pizza.', 'bad');
  else d.pieces.push([U.brush, +x.toFixed(3), +y.toFixed(3)]);
  beep('drop'); render(); Save.write();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && U.sheet && !U.lock) close();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[data-a]')) { e.preventDefault(); act(e.target); }
});
document.addEventListener('input', e => { if (e.target.id === 'rname') { U.draft.name = e.target.value; Save.write(); } });
addEventListener('pagehide', Save.write);

// ── Clock ───────────────────────────────────────────
function begin() { U.playing = true; U.speed = 1; U.shop = null; U.tab = 'floor'; U.scr = 'city'; go('city'); modals(); Save.write(); }
function step() {
  if (!U.playing || U.sheet || held || !U.speed || document.hidden) return;
  const day = S.day; G.tick();
  // Once a day, redraw screens whose numbers moved. Never the lab, where you may be typing.
  if (S.day !== day) { if (U.scr !== 'lab') render(); Save.write(); }
  live(); modals();
}
let held = false;                               // never redraw under a finger
addEventListener('pointerdown', () => held = true, true); for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => setTimeout(() => held = false, 30), true);
let acc = 0, was = performance.now();
setInterval(() => { const n = performance.now(); acc += Math.min(n - was, 1000) * (U.speed || 0); was = n; if (acc >= D.HOUR_MS) { acc %= D.HOUR_MS; step(); } }, 50);
G.create(); render(); title();
