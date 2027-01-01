// Every picture in the game, drawn as SVG strings.
const shade = (hex, k) => '#' + [1, 3, 5].map(i => clamp(Math.round(parseInt(hex.slice(i, i + 2), 16) * k), 0, 255).toString(16).padStart(2, '0')).join('');
const hash = s => [...String(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

const Art = {
  // ── Toppings, drawn around 0,0 at about 24 units wide ──
  tops: {
    mozzarella: '<path d="M-12-3Q-9-12 1-10T12-2Q13 8 3 10T-11 6Z" fill="#fffaf0"/><path d="M-6-4Q0-8 6-3" stroke="#eadfc8" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
    cheddar: '<path d="M-11 5L-7-8 10-6 11 6Z" fill="#f5a524"/><path d="M-11 5L11 6 9 10-9 9Z" fill="#d17f0c"/>',
    gorgonzola: '<path d="M-11 4Q-10-10 2-10T11 2Q8 11-2 10T-11 4Z" fill="#f3ecd2"/><circle cx="-3" cy="-3" r="2.4" fill="#4f7f86"/><circle cx="5" cy="1" r="2" fill="#4f7f86"/><circle cx="-2" cy="5" r="1.6" fill="#4f7f86"/>',
    pepperoni: '<circle r="12" fill="#a51f16"/><circle r="10" fill="#cb3325"/><g fill="#ef7a5c"><circle cx="-4" cy="-3" r="1.8"/><circle cx="4" cy="-4" r="1.3"/><circle cx="3" cy="4" r="2"/><circle cx="-4" cy="5" r="1.2"/></g>',
    sausage: '<ellipse rx="11" ry="8" fill="#5f2d15" transform="rotate(-20)"/><ellipse cx="-1" cy="-2" rx="8" ry="5" fill="#8a4a27" transform="rotate(-20)"/>',
    ham: '<rect x="-10" y="-8" width="20" height="16" rx="3" fill="#f08d92" transform="rotate(12)"/><path d="M-7-5L6-2" stroke="#fbc8c6" stroke-width="3" transform="rotate(12)"/>',
    chicken: '<path d="M-12 2Q-8-10 4-8T12 2Q6 9-3 8T-12 2Z" fill="#e9b873"/><path d="M-6-4L-3 5M0-6L3 5M6-5L8 2" stroke="#9c6327" stroke-width="2"/>',
    anchovies: '<path d="M-14 0Q-4-8 9 0Q-4 7-14 0Z" fill="#5b7f95"/><path d="M8 0L15-5 15 5Z" fill="#48687c"/><circle cx="-9" cy="-1" r="1.2" fill="#12222b"/><path d="M-5-2Q1-4 6-1" stroke="#a9c6d4" stroke-width="1.5" fill="none"/>',
    shrimp: '<path d="M-9 7A10 10 0 1 1 9 5" fill="none" stroke="#f58a6c" stroke-width="7" stroke-linecap="round"/><path d="M-9-2l4 2M-3-9l2 5M6-7l-2 4" stroke="#fcd0bd" stroke-width="2"/><path d="M9 5l5 5-7 1Z" fill="#d9583c"/>',
    lobster: '<path d="M-3 12L-4-2Q-13-3-10-12-6-9-5-6-4-13 1-11 4-7 2-2L4 12Z" fill="#d92e1c"/><path d="M-2 3h5M-2 7h5" stroke="#ff8a70" stroke-width="1.6"/>',
    mushroom: '<path d="M-11 0Q-10-11 0-11T11 0Q6 3 3 1L4 10H-4L-3 1Q-6 3-11 0Z" fill="#d9bf9c"/><path d="M-8-1Q0-5 8-1" stroke="#8d6a45" stroke-width="2" fill="none"/>',
    pepper: '<path d="M-10 2Q-12-8-3-7 0-11 4-7 12-7 10 2 8 11 0 9-9 11-10 2Z" fill="none" stroke="#3f9a3a" stroke-width="4"/>',
    olive: '<circle r="6.5" fill="none" stroke="#2c2436" stroke-width="5"/><path d="M-5-5A7 7 0 0 1 3-7" stroke="#6b5f7d" stroke-width="1.6" fill="none"/>',
    onion: '<path d="M-11 4A11 11 0 0 1 11 4" fill="none" stroke="#a8437f" stroke-width="3.4" stroke-linecap="round"/><path d="M-6 5A6 6 0 0 1 6 5" fill="none" stroke="#e6a6cd" stroke-width="2.6" stroke-linecap="round"/>',
    chili: '<path d="M-11-4Q-2 9 12 4 2 1-5-7Z" fill="#e3261a"/><path d="M-9-5L-13-10" stroke="#3b7d2c" stroke-width="3" stroke-linecap="round"/>',
    basil: '<path d="M-12 3Q-6-10 12-5 8 9-12 3Z" fill="#2f8f3c"/><path d="M-10 2Q0-3 10-4" stroke="#8fd07c" stroke-width="1.5" fill="none"/>',
    truffle: '<path d="M-9 3Q-9-9 1-9T9 1 1 9-9 3Z" fill="#32241f"/><path d="M-5-2Q-1-6 2-2T6 2M-4 4Q0 1 2 5" stroke="#9b8270" stroke-width="1.6" fill="none"/>',
  },
  top: (id, x, y, s, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${Art.tops[id]}</g>`,
  topIcon: id => `<svg viewBox="-17 -17 34 34" aria-hidden="true">${Art.tops[id]}</svg>`,
  pizza(r) {          // inner SVG for viewBox -110 -110 220 220
    const d = r.dough && byId(D.DOUGH, r.dough).color, s = r.sauce && byId(D.SAUCE, r.sauce).color;
    if (!d) return '';
    const crust = Array.from({ length: 9 }, (_, i) => { const a = i * 2.39996; return `<circle cx="${Math.cos(a) * 95}" cy="${Math.sin(a) * 95}" r="${3 + i % 3 * 1.6}" fill="${shade(d, .72)}" opacity=".55"/>`; }).join('');
    return `<circle r="102" fill="${shade(d, .7)}"/><circle r="100" cy="-2" fill="${d}"/><path d="M-82-44A93 93 0 0 1 30-88" stroke="${shade(d, 1.16)}" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/>${crust}
      ${s ? `<circle r="86" fill="${shade(s, .85)}"/><circle r="83" fill="${s}"/><circle r="78" fill="#ffd98a" opacity=".3"/>` : `<circle r="84" fill="${shade(d, 1.1)}"/>`}
      ${r.pieces.map(([t, x, y], i) => Art.top(t, x * 92, y * 92, .92, (i * 77) % 360)).join('')}`;
  },
  pizzaIcon: r => `<svg class="pie" viewBox="-106 -106 212 212" aria-hidden="true">${Art.pizza(r)}</svg>`,

  // ── People ──
  cast: {
    mike: { skin: '#e6b48c', hair: '#1c1620', cut: 'slick', hat: 'fedora', hatC: '#3a2660', brow: 1, stache: 0, shirt: '#3a2660', scar: 1, cigar: 1 },
    bella: { skin: '#f0c9a4', hair: '#8f8a92', cut: 'bun', shirt: '#1f7a4d', lips: 1, pearls: 1 },
    king: { skin: '#f3c6a5', hair: '#c9721c', cut: 'short', hat: 'crown', shirt: '#e08a00', grin: 1 },
    joe: { skin: '#d9a27a', hair: '#5a4632', cut: 'short', stache: 1, glasses: 1, shirt: '#4d7186' },
    connie: { skin: '#c98d63', hair: '#2b1a1c', cut: 'bob', glasses: 1, shirt: '#8e2f55', lips: 1 },
    reed: { skin: '#f0c5a0', hair: '#cfcac2', cut: 'slick', shirt: '#25456e', tie: '#c8281e', grin: 1 },
    don: { skin: '#dcae88', hair: '#d8d4cf', cut: 'slick', stache: 1, brow: 1, shirt: '#18131a', tie: '#7d0f1a', rose: 1 },
    tommy: { skin: '#edbd96', hair: '#70401e', cut: 'short', hat: 'cap', hatC: '#4d5b3c', shirt: '#6a5a3c', scar: 1, grin: 1 },
    critic: { skin: '#8a5a3c', hair: '#1f1a1a', cut: 'short', glasses: 1, shirt: '#563e6b', hat: 'beret', hatC: '#8e1e2b' },
    mayor: { skin: '#b87b52', hair: '#3a3030', cut: 'bun', shirt: '#2f6c8f', pearls: 1, grin: 1, lips: 1 },
    cook: { skin: '#edbd96', hair: '#3b2416', cut: 'short', hat: 'chef', stache: 1, shirt: '#ffffff' },
  },
  staffSpec(p) {
    const h = hash(p.name), at = (l, n) => l[(h >>> n) % l.length];
    return { skin: at(['#f3cba8', '#e3ad82', '#c68a5e', '#9a6442', '#6f4630'], 2), hair: at(['#2a1c18', '#5b3419', '#a5602a', '#d8b36a', '#8d2f1c', '#777'], 5), cut: at(['short', 'bob', 'bun', 'slick', 'curly'], 9), stache: h % 5 === 0, glasses: h % 4 === 1, grin: h % 3 === 0, hat: { cook: 'chef', cleaner: 'scarf', guard: null }[p.role], hatC: '#2f7fa8', shirt: { cook: '#fff', waiter: '#c8281e', cleaner: '#3a8fb3', manager: '#2a3550', guard: '#17141a' }[p.role], tie: p.role === 'manager' ? '#c8281e' : null, dark: p.role === 'guard' };
  },
  face(s, bg = '#f6d9a8') {
    const dk = shade(s.skin, .82), hairs = {
      short: `<path d="M17 30Q14 11 32 11T47 30Q44 21 38 20 28 24 20 20Z" fill="${s.hair}"/>`, slick: `<path d="M17 29Q13 10 33 10 49 11 47 29 43 17 31 18 21 18 17 29Z" fill="${s.hair}"/>`,
      bob: `<path d="M15 40Q11 10 32 10T49 40L44 40Q46 24 39 20 27 25 20 21 18 28 20 40Z" fill="${s.hair}"/>`, bun: `<circle cx="32" cy="9" r="6.5" fill="${s.hair}"/><path d="M17 30Q14 12 32 12T47 30Q44 21 32 20 20 21 17 30Z" fill="${s.hair}"/>`,
      curly: `<g fill="${s.hair}">${[[18, 24], [20, 16], [27, 12], [35, 11], [42, 15], [46, 23]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6"/>`).join('')}</g>`,
    };
    const hats = {
      fedora: `<path d="M10 21Q32 14 54 21 46 26 32 25 18 26 10 21Z" fill="${s.hatC}"/><path d="M19 20Q19 5 27 6 32 9 37 6 45 5 45 20 32 16 19 20Z" fill="${s.hatC}"/><path d="M19 20Q32 15 45 20L45 16Q32 11 19 16Z" fill="#120d16"/>`,
      cap: `<path d="M16 21Q16 7 32 7T48 21Q32 16 16 21Z" fill="${s.hatC}"/><path d="M14 23Q32 14 54 24 38 20 14 23Z" fill="${shade(s.hatC || '#555555', .7)}"/>`, beret: `<path d="M13 19Q14 6 34 7 53 8 50 19 32 14 13 19Z" fill="${s.hatC}"/><path d="M33 7l1-4" stroke="${s.hatC}" stroke-width="2"/>`,
      crown: '<path d="M17 20L14 5 24 12 32 3 40 12 50 5 47 20Q32 15 17 20Z" fill="#ffcf33"/><path d="M17 20Q32 15 47 20L46 16Q32 11 18 16Z" fill="#d99a06"/><circle cx="32" cy="12" r="2" fill="#c8281e"/>',
      chef: '<path d="M18 21L17 13Q9 10 14 4 20 0 25 3 32-3 39 3 46 0 50 5 54 11 47 13L46 21Q32 16 18 21Z" fill="#fff"/><path d="M18 21Q32 16 46 21L46 17Q32 12 18 17Z" fill="#dcd6cc"/>', scarf: `<path d="M16 25Q15 9 32 9T48 25Q32 15 16 25Z" fill="${s.hatC}"/><g fill="#fff" opacity=".8"><circle cx="24" cy="16" r="1.5"/><circle cx="32" cy="13" r="1.5"/><circle cx="40" cy="16" r="1.5"/></g>`,
    };
    return `<svg class="face" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${bg}"/><path d="M6 64Q8 48 24 46H40Q56 48 58 64Z" fill="${s.shirt}"/><path d="M58 64Q56 48 40 46L36 64Z" fill="#000" opacity=".12"/>
      <path d="M26 40H38V47Q32 53 26 47Z" fill="${dk}"/>${s.tie ? `<path d="M30 50h4l2 14h-8Z" fill="${s.tie}"/>` : ''}${s.pearls ? '<path d="M23 48Q32 56 41 48" fill="none" stroke="#fff8ee" stroke-width="3" stroke-dasharray=".1 4" stroke-linecap="round"/>' : ''}${s.rose ? '<circle cx="18" cy="55" r="3.4" fill="#d21f2e"/>' : ''}
      <circle cx="17" cy="31" r="3.4" fill="${dk}"/><circle cx="47" cy="31" r="3.4" fill="${dk}"/><path d="M17 27Q17 14 32 14T47 27Q48 45 32 46 16 45 17 27Z" fill="${s.skin}"/><path d="M47 27Q48 45 32 46 42 40 41 18 47 20 47 27Z" fill="${dk}" opacity=".5"/>
      ${hairs[s.cut] || ''}${s.hat ? hats[s.hat] : ''}
      <path d="M22 ${s.brow ? 24 : 25}L29 ${s.brow ? 27 : 25}M42 ${s.brow ? 24 : 25}L35 ${s.brow ? 27 : 25}" stroke="${s.cut === 'slick' && s.brow ? '#39302f' : s.hair}" stroke-width="2.2" stroke-linecap="round"/>
      ${s.dark ? '<path d="M19 27H45V31Q39 36 34 29H30Q25 36 19 31Z" fill="#17141a"/>' : `<ellipse cx="26" cy="30" rx="2" ry="2.5" fill="#231815"/><ellipse cx="38" cy="30" rx="2" ry="2.5" fill="#231815"/>`}${s.glasses ? '<g fill="none" stroke="#2a2024" stroke-width="1.7"><circle cx="26" cy="30" r="5"/><circle cx="38" cy="30" r="5"/><path d="M31 30h2"/></g>' : ''}
      <path d="M32 30Q36 36 31 36" fill="none" stroke="${shade(s.skin, .65)}" stroke-width="1.7" stroke-linecap="round"/>
      ${s.grin ? '<path d="M26 39Q32 45 39 38 32 40 26 39Z" fill="#fff" stroke="#6a2a22" stroke-width="1.2"/>' : `<path d="M28 41Q32 ${s.brow ? 39 : 43} 37 40" fill="none" stroke="${s.lips ? '#c0273a' : '#7a3a2c'}" stroke-width="${s.lips ? 2.8 : 2}" stroke-linecap="round"/>`}
      ${s.stache ? `<path d="M22 39Q26 35 32 37 38 35 42 39 37 41 32 39 27 41 22 39Z" fill="${s.hair}"/>` : ''}${s.scar ? '<path d="M41 33l3 7" stroke="#b5604c" stroke-width="1.5"/>' : ''}${s.cigar ? '<path d="M36 41l11 3" stroke="#6b3d1f" stroke-width="3"/><circle cx="48" cy="44.300" r="1.800" fill="#ff7b2e"/>' : ''}</svg>`;
  },
  who: id => Art.face(Art.cast[id], { mike: '#b9a3dc', bella: '#a9dcb9', king: '#ffe08f', don: '#b5484a', critic: '#f2c5cb', joe: '#bfdfe6' }[id] || '#f6d9a8'),

  // ── Furniture, 50 x 50 cells ──
  item(id) {
    const chair = (x, y) => `<rect x="${x}" y="${y}" width="10" height="10" rx="3" fill="#8b4a23"/><rect x="${x + 1.5}" y="${y + 1}" width="7" height="6" rx="2" fill="#b4672f"/>`;
    const four = chair(3, 9) + chair(3, 30) + chair(37, 9) + chair(37, 30);
    const check = '<rect x="12" y="8" width="26" height="33" rx="3" fill="#a5180f"/><rect x="12" y="7" width="26" height="31" rx="3" fill="#fff"/><path d="M12 7h6.500v7.750H12zM25 7h6.500v7.750H25zM18.500 14.750H25v7.750h-6.500zM31.500 14.750H38v7.750h-6.500zM12 22.500h6.500v7.750H12zM25 22.500h6.500v7.750H25zM18.500 30.250H25V38h-6.500zM31.500 30.250H38V38h-6.500z" fill="#d8392b"/>';
    return {
      oven: '<rect x="4" y="6" width="42" height="40" rx="3" fill="#5d646b"/><rect x="4" y="6" width="42" height="34" rx="3" fill="#8e979f"/><rect x="9" y="18" width="32" height="17" rx="2" fill="#2b2320"/><path d="M12 33Q18 24 22 32 26 21 30 32 34 25 38 33Z" fill="#ff8a24"/><g fill="#2b2f33"><circle cx="13" cy="12" r="2"/><circle cx="20" cy="12" r="2"/><circle cx="27" cy="12" r="2"/></g>',
      deck: '<rect x="2" y="3" width="46" height="44" rx="3" fill="#3f474e"/><rect x="2" y="3" width="46" height="39" rx="3" fill="#aab4bb"/><g fill="#2b2320"><rect x="7" y="8" width="36" height="13" rx="2"/><rect x="7" y="25" width="36" height="13" rx="2"/></g><path d="M10 20h30M10 37h30" stroke="#ff8a24" stroke-width="3"/>',
      wood: '<path d="M2 47V24Q4 3 25 3T48 24V47Z" fill="#8f3a20"/><path d="M4 42V24Q6 5 25 5T46 24V42Z" fill="#c75f38"/><path d="M5 20h13M30 14h11M8 32h6M37 30h8" stroke="#a04a2a" stroke-width="2"/><path d="M12 42V30Q13 18 25 18T38 30V42Z" fill="#25130d"/><path d="M15 42Q16 29 21 36 25 23 29 35 34 29 35 42Z" fill="#ff9a2e"/><path d="M20 42Q22 34 25 38 28 33 30 42Z" fill="#ffe27a"/>',
      prep: '<rect x="3" y="12" width="44" height="33" rx="3" fill="#8b5a2e"/><rect x="3" y="10" width="44" height="26" rx="3" fill="#e2b679"/><circle cx="17" cy="23" r="8" fill="#fff4dc"/><path d="M28 17l12 12" stroke="#9b6a3a" stroke-width="5" stroke-linecap="round"/>',
      fridge: '<rect x="8" y="3" width="34" height="44" rx="4" fill="#7fa9b8"/><rect x="8" y="3" width="31" height="42" rx="4" fill="#d9eef3"/><path d="M8 19h31" stroke="#7fa9b8" stroke-width="2"/><path d="M34 8v7M34 23v10" stroke="#5c8290" stroke-width="3" stroke-linecap="round"/>',
      table: `${chair(3, 20)}${chair(37, 20)}<ellipse cx="25" cy="27" rx="13" ry="13" fill="#7d4822"/><circle cx="25" cy="25" r="13" fill="#c98345"/><circle cx="25" cy="25" r="5" fill="#fff6e4"/>`,
      family: four + check,
      booth: '<rect x="2" y="4" width="11" height="42" rx="5" fill="#8d1c2c"/><rect x="37" y="4" width="11" height="42" rx="5" fill="#8d1c2c"/><rect x="4" y="6" width="6" height="38" rx="3" fill="#c33a4a"/><rect x="40" y="6" width="6" height="38" rx="3" fill="#c33a4a"/><rect x="15" y="9" width="20" height="34" rx="3" fill="#6d3d1c"/><rect x="15" y="8" width="20" height="31" rx="3" fill="#d39a5b"/><circle cx="25" cy="23" r="3" fill="#ffd35a"/>',
      linen: `${four}<path d="M10 9Q25 4 40 9V40Q25 46 10 40Z" fill="#d9d2c8"/><path d="M11 8Q25 4 39 8V36Q25 41 11 36Z" fill="#fffdf8"/><path d="M25 27V16" stroke="#c49a3a" stroke-width="3"/><circle cx="25" cy="14" r="3" fill="#ffb52e"/><circle cx="17" cy="27" r="3" fill="#eee5d6"/><circle cx="33" cy="27" r="3" fill="#eee5d6"/>`,
      plant: '<path d="M16 32h18l-3 14H19Z" fill="#b6552c"/><path d="M16 32h18l-1 4H17Z" fill="#dd7a45"/><circle cx="25" cy="18" r="14" fill="#2e7d3a"/><circle cx="21" cy="14" r="8" fill="#4da54d"/><g fill="#ffd633"><circle cx="18" cy="21" r="3"/><circle cx="31" cy="16" r="3"/><circle cx="26" cy="25" r="3"/></g>',
      art: '<rect x="13" y="36" width="24" height="10" rx="1" fill="#9d9488"/><path d="M18 36Q17 24 21 21 18 9 25 6 33 9 29 20 34 24 32 36Z" fill="#f1ece2"/><path d="M25 6Q33 9 29 20 34 24 32 36H27Q30 20 25 6Z" fill="#cfc6b8"/><path d="M29 23L39 14" stroke="#f1ece2" stroke-width="4" stroke-linecap="round"/>',
      juke: '<path d="M8 46V20Q9 4 25 4T42 20V46Z" fill="#7a1735"/><path d="M12 42V21Q13 8 25 8T38 21V42Z" fill="#ffcf4a"/><path d="M16 42V23Q17 13 25 13T34 23V42Z" fill="#c8284e"/><circle cx="25" cy="23" r="6" fill="#221821"/><circle cx="25" cy="23" r="2" fill="#ffcf4a"/><path d="M19 34h12M19 38h12" stroke="#ffe7a4" stroke-width="2"/>',
      fountain: '<ellipse cx="25" cy="38" rx="22" ry="9" fill="#9d9488"/><ellipse cx="25" cy="35" rx="22" ry="9" fill="#e3dccf"/><ellipse cx="25" cy="35" rx="17" ry="6" fill="#57b5d6"/><path d="M22 35V18h6V35Z" fill="#cfc6b8"/><ellipse cx="25" cy="18" rx="10" ry="4" fill="#e3dccf"/><path d="M25 17Q15 2 11 30M25 17Q35 2 39 30M25 17V5" stroke="#a8e0f2" stroke-width="2.500" fill="none" stroke-linecap="round"/>',
    }[id];
  },
  itemIcon: id => `<svg viewBox="0 0 50 50" aria-hidden="true">${Art.item(id)}</svg>`,
  floor(b, sel) {
    const W = D.COLS * 50, H = D.ROWS * 50; let s = `<rect y="0" width="${W}" height="50" fill="#c9d6d3"/><path d="${Array.from({ length: 15 }, (_, i) => `M${i * 25} 0V50`).join('')}M0 25H${W}" stroke="#b3c4c0"/><rect y="50" width="${W}" height="${H - 50}" fill="#e9c48c"/>`;
    for (let y = 1; y < D.ROWS; y++) for (let x = 0; x < D.COLS; x++) if ((x + y) % 2) s += `<rect x="${x * 50}" y="${y * 50}" width="50" height="50" fill="#dfb478"/>`;
    s += `<rect y="48" width="${W}" height="5" fill="#8d4a26"/>`;
    b.grid.forEach((id, i) => {
      const x = i % D.COLS * 50, y = Math.floor(i / D.COLS) * 50;
      s += `<g data-a="cell|${i}" class="cell${sel === i ? ' on' : ''}" transform="translate(${x} ${y})" role="button" tabindex="0" aria-label="${id ? byId(D.ITEMS, id).name : 'Empty spot'}"><rect width="50" height="50" fill="transparent"/>${id ? `<ellipse cx="25" cy="44" rx="20" ry="5" opacity=".16"/>${Art.item(id)}` : ''}</g>`;
    });
    return s + '<g data-l="guests" pointer-events="none"></g>' + (b.closed ? `<g pointer-events="none"><rect width="${W}" height="${H}" fill="#2a1010" opacity=".55"/><rect x="85" y="120" width="180" height="60" rx="6" fill="#c8281e" stroke="#fff" stroke-width="4"/><text x="175" y="158" text-anchor="middle" fill="#fff" font-size="24" font-weight="800">Closed: ${b.closed}d</text></g>` : '');
  },
  guests(b) {
    const spots = [], at = { table: [[8, 25], [42, 25]], x: [[8, 14], [42, 35], [8, 35], [42, 14]] };
    b.grid.forEach((id, i) => { if (id && byId(D.ITEMS, id).seats) (at[id] || at.x).forEach(p => spots.push([i % D.COLS * 50 + p[0], Math.floor(i / D.COLS) * 50 + p[1], i * 7 + p[1]])); });
    const n = Math.round(spots.length * (b.busy || 0)), skins = ['#f3cba8', '#c68a5e', '#8a5a3c', '#e3ad82'], tops = ['#2f7fa8', '#c8281e', '#4a8f4f', '#7b4a9c', '#e08a00', '#33415e'];
    return spots.sort((a, z) => a[2] * 37 % 101 - z[2] * 37 % 101).slice(0, n).map(([x, y, k], i) => `<g transform="translate(${x} ${y})"><ellipse cy="6" rx="8" ry="6" fill="${tops[(k + S.hour) % 6]}"/><circle r="6.5" fill="${skins[k % 4]}"/><path d="M-6.500-1A6.500 6.500 0 0 1 6.500-1Q0-4-6.500-1Z" fill="${['#2a1c18', '#a5602a', '#d8b36a'][(k + i) % 3]}"/></g>`).join('');
  },

  // ── City ──
  pos: h => [200 + (h.col - h.row) * 66, 92 + (h.col + h.row) * 46],
  box(x, y, w, h, c, o = {}) {   // isometric block, x y = centre of its footprint
    const d = w / 2, L = shade(c, .82), R = shade(c, .64), T = o.top || shade(c, 1.12);
    let s = `<path d="M${x - w} ${y}L${x} ${y + d}V${y + d - h}L${x - w} ${y - h}Z" fill="${L}"/><path d="M${x + w} ${y}L${x} ${y + d}V${y + d - h}L${x + w} ${y - h}Z" fill="${R}"/><path d="M${x} ${y - d - h}L${x + w} ${y - h} ${x} ${y + d - h} ${x - w} ${y - h}Z" fill="${T}"/>`;
    if (o.win) for (let f = 5; f < h - 4; f += 8) s += `<path class="win" d="M${x - w + 3} ${y - f + 1.500}l${w - 6} ${d - 3}v-3.500l-${w - 6}-${d - 3}zM${x + 3} ${y + d - f - 1.500}l${w - 6}-${d - 3}v-3.500l-${w - 6} ${d - 3}z"/>`;
    if (o.roof) { const p = y - h - o.roof; s += `<path d="M${x - w - 1} ${y - h}L${x} ${y + d - h + 1} ${x} ${p}Z" fill="${shade(o.rc, 1)}"/><path d="M${x + w + 1} ${y - h}L${x} ${y + d - h + 1} ${x} ${p}Z" fill="${shade(o.rc, .76)}"/>`; }
    return s;
  },
  tree: (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cy="1" rx="6" ry="2.500" opacity=".18"/><path d="M-1 0V-6H1V0" stroke="#6d4323" stroke-width="2"/><circle cy="-10" r="6.500" fill="#2f7d3f"/><circle cx="-2" cy="-12" r="3.800" fill="#55a552"/></g>`,
  parlor(x, y, c, mine, closed) {
    const w = 15, d = 7.5, stripes = (sx, sy) => Array.from({ length: 5 }, (_, i) => `<path d="M${x + sx * (w - i * 3)} ${y + i * 1.5 - 12}l${-sx * 3} 1.500v6l${sx * 3}-1.500z" fill="${i % 2 ? '#fff' : c}"/>`).join('');
    return `<g opacity="${closed ? .55 : 1}">${Art.box(x, y, w, 20, mine ? '#fff3dc' : '#e8ddd0', { top: c })}<path class="win" d="M${x - 11} ${y + 1}l8 4v-6l-8-4zM${x + 3} ${y + 5}l8-4v-6l-8 4z"/>${stripes(-1)}${stripes(1)}
      <path d="M${x} ${y - 20}V${y - 30}" stroke="#4a3328" stroke-width="2"/><g transform="translate(${x} ${y - 37})"><path d="M-11-8Q0-13 11-8L0 12Z" fill="${mine ? '#ffc93c' : c}" stroke="#fff" stroke-width="2"/><path d="M-11-8Q0-13 11-8L10-5Q0-9.500-10-5Z" fill="${shade(mine ? '#c9782e' : c, .8)}"/>${mine ? '<circle cx="-3" cy="-3" r="2" fill="#c8281e"/><circle cx="4" cy="-2.500" r="2" fill="#c8281e"/><circle cy="4" r="2" fill="#c8281e"/>' : ''}</g></g>`;
  },
  scenery(h, x, y, n) {       // n rivals already use the left and right lots
    const B = Art.box, back = {
      industrial: B(x - 12, y - 22, 17, 20, '#a86a4a', { win: 1 }) + B(x + 20, y - 18, 11, 13, '#8c9498') + `<path d="M${x - 20} ${y - 40}v-22h6v24zM${x - 8} ${y - 36}v-20h6v22z" fill="#7a4632"/><g class="smoke" fill="#fff"><circle cx="${x - 16}" cy="${y - 68}" r="5"/><circle cx="${x - 9}" cy="${y - 75}" r="6"/></g>`,
      suburbs: B(x - 16, y - 16, 10, 10, '#fff1d6', { roof: 9, rc: '#c65437' }) + B(x + 12, y - 20, 10, 10, '#e4eef2', { roof: 9, rc: '#4a7ea0' }) + Art.tree(x - 1, y - 24) + Art.tree(x + 30, y - 7),
      university: B(x, y - 20, 22, 18, '#c9744f', { win: 1 }) + B(x, y - 22, 8, 36, '#d98a62', { roof: 12, rc: '#3e8a72' }) + `<circle class="win" cx="${x - 4}" cy="${y - 42}" r="3"/>`,
      old_quarter: B(x - 14, y - 18, 10, 24, '#edb36b', { win: 1, top: '#c9633c' }) + B(x + 4, y - 24, 10, 32, '#d97c5b', { win: 1, top: '#a84e33' }) + B(x + 21, y - 14, 9, 18, '#f0cf96', { win: 1, top: '#c9633c' }),
      harbor: B(x - 10, y - 22, 12, 14, '#e8553c') + B(x + 12, y - 20, 12, 9, '#3f93b5') + B(x + 12, y - 29, 12, 9, '#f2b233') + `<path d="M${x + 30} ${y - 10}V${y - 58}L${x - 8} ${y - 50}M${x + 30} ${y - 50}L${x + 12} ${y - 54}" stroke="#d7452f" stroke-width="3" fill="none"/>`,
      downtown: B(x - 16, y - 16, 11, 44, '#7c95b5', { win: 1 }) + B(x + 3, y - 25, 12, 66, '#5d7aa3', { win: 1 }) + B(x + 21, y - 14, 10, 36, '#9db2c9', { win: 1 }) + `<path d="M${x + 3} ${y - 91}v-14" stroke="#d7452f" stroke-width="2"/>`,
      uptown: B(x, y - 21, 20, 18, '#fbf3e4', { win: 1, top: '#d8cdb8' }) + `<path d="M${x - 8} ${y - 39}Q${x} ${y - 58} ${x + 8} ${y - 39}Z" fill="#3f9b86"/><path d="M${x} ${y - 48}v-9" stroke="#e5b93a" stroke-width="2"/>` + Art.tree(x - 24, y - 11) + Art.tree(x + 25, y - 11),
    }[h.id];
    return back;
  },
  city() {
    const tile = (x, y, c, a = '') => `<path d="M${x - 62} ${y}V${y + 7}L${x} ${y + 50}V${y + 43}Z" fill="${shade(c, .62)}"/><path d="M${x + 62} ${y}V${y + 7}L${x} ${y + 50}V${y + 43}Z" fill="${shade(c, .5)}"/><path class="tile" ${a} d="M${x} ${y - 43}L${x + 62} ${y} ${x} ${y + 43} ${x - 62} ${y}Z" fill="${c}"/>`;
    let s = `<path d="M200 37L412 184 200 331-12 184Z" fill="#59626b"/><path d="M200 331L412 184V200L200 347-12 200V184Z" fill="#3e464e"/>`;
    const cells = [...D.HOODS.map(h => ({ h, k: h.col + h.row })), { park: 1, col: 1, row: 1, k: 2 }, { sea: 1, col: 2, row: 2, k: 4 }].sort((a, z) => a.k - z.k || (a.h || a).col - (z.h || z).col);
    for (const c of cells) {
      const [x, y] = Art.pos(c.h || c);
      if (c.park) { s += tile(x, y, '#7dbb63') + `<path d="M${x - 31} ${y - 17}L${x + 31} ${y + 17}M${x + 31} ${y - 17}L${x - 31} ${y + 17}" stroke="#ead9a9" stroke-width="5"/><ellipse cx="${x}" cy="${y}" rx="17" ry="9" fill="#ead9a9"/>` + Art.box(x, y, 7, 9, '#e9e2d4') + `<path d="M${x - 3} ${y - 9}q-1-14 3-15t3 15z" fill="#5fa08b"/>` + [[-32, 3], [-22, -8], [30, 2], [21, 11], [-20, 12], [23, -9], [0, 27], [1, -18]].map(p => Art.tree(x + p[0], y + p[1], .9)).join(''); continue; }
      if (c.sea) { s += tile(x, y, '#3fa3c4') + `<path d="M${x - 30} ${y + 3}q6-4 12 0t12 0M${x + 4} ${y + 17}q6-4 12 0M${x + 8} ${y - 13}q6-4 12 0t12 0" stroke="#c5ecf5" stroke-width="2" fill="none" stroke-linecap="round"/><g class="boat"><path d="M${x - 16} ${y - 2}h32l-6 9h-20z" fill="#c8281e"/><path d="M${x - 1} ${y - 4}v-25l15 21zM${x - 4} ${y - 5}v-18l-9 15z" fill="#fff"/></g>`; continue; }
      const h = c.h, rs = S.rivals.filter(r => r.hood === h.id), b = G.shopIn(h.id), sh = S.share[h.id];
      s += `<g class="hood" data-a="hood|${h.id}" role="button" tabindex="0" aria-label="${h.name}${b ? ', your share ' + Math.round(sh.you * 100) + ' percent' : ', no shop yet'}">${tile(x, y, h.color, G.leads(h.id) ? 'data-lead="1"' : '')}${Art.scenery(h, x, y)}
        ${rs.slice(0, 2).map((r, i) => Art.parlor(x + [-34, 34][i], y + 2, D.RIVALS[r.own].color, 0, r.closed)).join('')}${rs[2] ? Art.parlor(x + 8, y - 8, D.RIVALS[rs[2].own].color, 0, rs[2].closed) : ''}
        ${b ? Art.parlor(x, y + 17, '#c8281e', 1, !G.open(b)) : `<path d="M${x} ${y + 8}l15 8-15 8-15-8z" fill="#fff" opacity=".35" stroke="#fff" stroke-width="1.500" stroke-dasharray="3 3"/>`}</g>`;
    }
    s += `<rect class="night" x="-20" y="-40" width="440" height="460" pointer-events="none"/>`;
    for (const h of D.HOODS) {
      const [x, y] = Art.pos(h), b = G.shopIn(h.id), lead = G.leads(h.id), you = Math.round(S.share[h.id].you * 100), t = h.name + (b ? ` ${you}%` : ''), w = t.length * 6.6 + 14;
      s += `<g pointer-events="none" transform="translate(${x} ${y + 39})"><rect x="${-w / 2}" y="-9" width="${w}" height="18" rx="4" fill="${lead ? '#ffc93c' : b ? '#c8281e' : '#fff'}"/><text text-anchor="middle" y="4.500" font-size="12" font-weight="700" fill="${b && !lead ? '#fff' : '#2b1512'}">${t}</text></g>`;
    }
    return s;
  },
  spark(v, w = 320, h = 90) {
    if (v.length < 2) return '';
    const lo = Math.min(0, ...v), hi = Math.max(...v, 1), X = i => i / (v.length - 1) * w, Y = n => h - 6 - (n - lo) / (hi - lo) * (h - 14), p = v.map((n, i) => `${X(i).toFixed(1)} ${Y(n).toFixed(1)}`).join('L');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Cash over the last ${v.length} days"><path d="M${p}L${w} ${Y(lo)}L0 ${Y(lo)}Z" fill="#ffc93c" opacity=".55"/><path d="M${p}" fill="none" stroke="#c8281e" stroke-width="3" vector-effect="non-scaling-stroke"/>${lo < 0 ? `<path d="M0 ${Y(0)}H${w}" stroke="#2b1512" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>` : ''}</svg>`;
  },
  ico: {
    city: '<path d="M3 21V10l6-3v14M9 21V3l7 3v15M16 21V11l5 2v8M2 21h20"/>', shops: '<path d="M4 10v11h16V10M2 10l2-6h16l2 6a3.300 3.300 0 0 1-6.700 0 3.300 3.300 0 0 1-6.600 0A3.300 3.300 0 0 1 2 10zM10 21v-6h4v6"/>',
    lab: '<path d="M2.500 7Q12 1 21.500 7L12 22zM3.500 9Q12 4 20.500 9"/><circle cx="10" cy="11.500" r="1.300"/><circle cx="14" cy="12.500" r="1.300"/><circle cx="12" cy="16" r="1"/>', crime: '<path d="M2 13Q12 9 22 13 12 17 2 13zM6 12Q6 4 9.500 4 12 6 14.500 4 18 4 18 12M8 18q2 2 4 0 2 2 4 0"/>', books: '<path d="M4 20V11M10 20V5M16 20v-7M21 20H2M21 8V4h-4"/>',
  },
};
