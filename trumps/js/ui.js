/**
 * UI — draws the game and collects the player's choices.
 * The ask*() methods return promises that resolve with what the player chose.
 */

const $ = id => document.getElementById(id);
const cap = s => s[0].toUpperCase() + s.slice(1);
const bidText = bid => `${bid.amount} ${cap(bid.direction)}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const teamName = team => (team === 'ns' ? 'You and North' : 'East and West');

const UI = {
    onPick: null,       // set while the player may choose a card from their hand
    handSlots: 12,      // the hand is spaced for this many cards

    setStatus(text) { $('status').textContent = text; },

    // ─── Sizing ───────────────────────────────────────────

    /** Fit the cards to the table. Runs on load and whenever the table changes size. */
    layout() {
        const table = $('table');
        const W = table.clientWidth;
        const H = window.innerHeight;
        const set = (name, px) => table.style.setProperty(name, `${px.toFixed(2)}px`);

        // Your cards: as large as the screen sensibly allows, using the full width.
        const cw = Math.min(W * 0.235, H * 0.2, 128);
        const step = n => Math.min(cw * 0.66, (W - 8 - cw) / Math.max(1, n - 1));
        set('--cw', cw);
        set('--step', step(this.handSlots));

        const bw = Math.max(22, Math.min(cw * 0.36, 42));
        set('--bw', bw);

        const room = $('center').getBoundingClientRect();
        set('--bstep', Math.max(3, Math.min(bw * 0.36, (room.height - bw - 50) / 11)));
        // Four played cards in a cross: just over two cards high, three wide.
        set('--tw', Math.max(34, Math.min(cw, room.height / 3.05, room.width / 3.3)));

        const south = $('seat-south');
        $('stage').style.height = `${south.offsetTop}px`;
    },

    // ─── Score, contract, seats ───────────────────────────

    renderScores(scores) {
        for (const [team, name] of [['ns', 'Us'], ['ew', 'Them']]) {
            const dots = [0, 1, 2].map(i => `<i class="pip-dot${i < scores[team] ? ' on' : ''}"></i>`).join('');
            $(`score-${team}`).innerHTML = `${name}<span>${dots}</span>`;
            $(`score-${team}`).setAttribute('aria-label', `${teamName(team)}: ${scores[team]} of ${WIN_TARGET}`);
        }
    },

    renderContract(game) {
        const el = $('contract');
        document.body.classList.toggle('playing', game.phase === 'playing');
        if (game.phase !== 'playing') { el.innerHTML = ''; return; }
        const meter = (team, goal, cls) => {
            const won = game.teamPacks[team];
            const boxes = Array.from({ length: goal }, (_, i) => `<i class="${i < won ? 'on' : ''}"></i>`).join('');
            return `<span>${team === 'ns' ? 'Us' : 'Them'} <b>${won}</b> of ${goal}<span class="meter ${cls}">${boxes}</span></span>`;
        };
        const goal = { [game.bidTeam]: game.needed, [game.defendTeam]: game.neededToSet };
        el.innerHTML = `
            <span><b>${bidText(game.currentBid)} ${suitIcon(game.trumpSuit)}</b> ${game.players[game.bidWinner].isHuman ? 'your bid' : `bid by ${game.players[game.bidWinner].name}`}</span>
            ${meter('ns', goal.ns, 'us')}${meter('ew', goal.ew, 'them')}`;
    },

    renderSeats(game) {
        for (const p of game.players) {
            const seat = $(`seat-${p.position}`);
            seat.classList.toggle('active', game.turn === p.index);
            const dealer = p.index === game.dealer ? '<span class="chip" title="Dealer">D</span>' : '';
            seat.querySelector('.nameplate').innerHTML = `${p.name}${dealer}`;
            if (p.isHuman) continue;
            const backs = seat.querySelector('.backs');
            while (backs.children.length > p.hand.length) backs.lastChild.remove();
            while (backs.children.length < p.hand.length) backs.append(Card.backElement());
        }
    },

    // ─── Your hand ────────────────────────────────────────

    /**
     * Draw the hand, reusing cards already on screen. Cards are kept in left-to-right
     * page order with no z-index, so each one always overlaps the card to its left.
     * They spread out as the hand shrinks; pass `slots` to hold the spacing still.
     */
    renderHand(cards, { slots = cards.length, legal = null, fresh = [], deal = false } = {}) {
        const hand = $('hand');
        const existing = new Map([...hand.children].map(el => [el.dataset.cardId, el]));
        const els = cards.map((card, i) => {
            const el = existing.get(card.id) || card.toElement();
            el.style.setProperty('--i', i);
            el.classList.remove('lift', 'no');
            el.classList.toggle('off', !!legal && !legal.includes(card));
            el.classList.toggle('new', fresh.includes(card));
            el.setAttribute('role', 'button');
            el.tabIndex = this.onPick ? 0 : -1;
            return el;
        });
        hand.classList.toggle('deal', deal);
        hand.replaceChildren(...els);
        if (this.handSlots !== slots) {
            this.handSlots = slots;
            this.layout();
        }
    },

    /** Slide along the hand to raise cards; let go to choose the raised one. */
    initHand() {
        const hand = $('hand');
        let pressed = false;
        const cardAt = e => {
            const el = document.elementFromPoint(e.clientX, e.clientY);
            return el && el.closest('#hand .card');
        };
        const lift = el => {
            for (const c of hand.children) c.classList.toggle('lift', c === el && !!this.onPick);
        };
        hand.addEventListener('pointerdown', e => {
            if (e.button) return;
            pressed = true;
            hand.setPointerCapture(e.pointerId);
            lift(cardAt(e));
        });
        hand.addEventListener('pointermove', e => {
            if (pressed || e.pointerType === 'mouse') lift(cardAt(e));
        });
        hand.addEventListener('pointerup', e => {
            if (!pressed) return;
            pressed = false;
            const el = cardAt(e);
            if (e.pointerType !== 'mouse') lift(null);
            if (el) this._pick(el);
        });
        hand.addEventListener('pointercancel', () => { pressed = false; lift(null); });
        hand.addEventListener('pointerleave', () => { if (!pressed) lift(null); });
        hand.addEventListener('keydown', e => {
            const el = e.target.closest('.card');
            if (!el) return;
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this._pick(el); }
            if (e.key === 'ArrowRight' && el.nextSibling) el.nextSibling.focus();
            if (e.key === 'ArrowLeft' && el.previousSibling) el.previousSibling.focus();
        });
        // Screen readers send a click with no pointer events.
        hand.addEventListener('click', e => {
            if (e.detail === 0 && e.target.closest('.card')) this._pick(e.target.closest('.card'));
        });
    },

    _pick(el) { if (this.onPick) this.onPick(el.dataset.cardId, el); },

    askCard(game) {
        const me = game.players[0];
        const legal = game.legalCards(0);
        const led = game.currentPack[0] && game.currentPack[0].card.suit;
        return new Promise(resolve => {
            this.onPick = (id, el) => {
                const card = legal.find(c => c.id === id);
                if (!card) {
                    this.setStatus(`You have to follow ${SUIT_NAMES[led].toLowerCase()}`);
                    el.classList.remove('no');
                    void el.offsetWidth; // restart the shake
                    el.classList.add('no');
                    return;
                }
                this.onPick = null;
                resolve(card);
            };
            this.renderHand(me.hand, { legal });
            if (!led) this.setStatus('Your lead. Play any card');
            else if (legal[0].suit === led) this.setStatus(`Your turn. Follow ${SUIT_NAMES[led].toLowerCase()}`);
            else this.setStatus(`Your turn. No ${SUIT_NAMES[led].toLowerCase()}, so play anything`);
        });
    },

    // ─── Middle of the table ──────────────────────────────

    clearCenter() {
        $('center').className = '';
        $('center').replaceChildren();
    },

    showPlayed(player, card) {
        const el = document.createElement('div');
        el.className = 'played';
        el.dataset.seat = player.position;
        el.append(card.toElement());
        $('center').append(el);
    },

    markBest(player) {
        for (const el of document.querySelectorAll('.played')) {
            el.classList.toggle('best', el.dataset.seat === player.position);
        }
    },

    /** Sweep the finished pack towards whoever won it. */
    sweepTo(player) {
        const [x, y] = { south: [0, 200], north: [0, -200], west: [-240, 0], east: [240, 0] }[player.position];
        const c = $('center');
        c.style.setProperty('--tx', `${x}px`);
        c.style.setProperty('--ty', `${y}px`);
        c.classList.add('taken');
    },

    announce(who, what, note) {
        this.clearCenter();
        $('center').innerHTML = `<div class="announce"><div class="who">${who}</div><div class="what">${what}</div><div class="note">${note}</div></div>`;
    },

    // ─── Stage panels ─────────────────────────────────────

    showStage(html) {
        $('stage').hidden = false;
        $('table').classList.add('staged');
        $('stage').innerHTML = `<div class="panel">${html}</div>`;
        return $('stage').firstChild;
    },

    hideStage() {
        $('stage').hidden = true;
        $('table').classList.remove('staged');
        $('stage').replaceChildren();
    },

    /** Everyone's bids, in order, with the one to beat in gold. */
    auctionHtml(game) {
        return `<div class="auction">${[1, 2, 3, 4].map(k => {
            const p = game.players[(game.dealer + k) % 4];
            const entry = game.bids.find(b => b.playerIndex === p.index);
            const text = !entry ? (game.turn === p.index ? '…' : '–') : entry.bid ? bidText(entry.bid) : 'Pass';
            const cls = [game.turn === p.index ? 'now' : '', entry && entry.bid && game.bidWinner === p.index ? 'high' : ''].join(' ');
            return `<div class="${cls}">${p.name}<b>${text}</b></div>`;
        }).join('')}</div>`;
    },

    showAuction(game) { this.showStage(this.auctionHtml(game)); },

    /** Pick a bid, then confirm it with the Bid button. Resolves to a bid or null (pass). */
    askBid(game) {
        const amounts = [];
        for (let n = MIN_BID; n <= MAX_BID; n++) amounts.push(n);
        const rows = ['low', 'high'].map(direction => `<span>${cap(direction)}</span>` + amounts.map(amount =>
            `<button class="btn" data-amount="${amount}" data-direction="${direction}" aria-pressed="false" aria-label="${amount} ${direction}" ${game.isLegalBid({ amount, direction }) ? '' : 'disabled'}>${amount}</button>`).join('')).join('');
        const panel = this.showStage(`
            ${this.auctionHtml(game)}
            <div class="bids">${rows}</div>
            <p class="hint">${game.mustBid ? 'You bid first, so you can’t pass' : 'Low beats High at the same number'}</p>
            <div class="actions">
                ${game.mustBid ? '' : '<button class="btn" id="pass-btn">Pass</button>'}
                <button class="btn primary" id="bid-btn" disabled>Bid</button>
            </div>`);
        this.setStatus('Your bid');

        return new Promise(resolve => {
            let choice = null;
            panel.onclick = e => {
                const btn = e.target.closest('button');
                if (!btn || btn.disabled) return;
                if (btn.id === 'pass-btn') return resolve(null);
                if (btn.id === 'bid-btn') return resolve(choice);
                choice = { amount: Number(btn.dataset.amount), direction: btn.dataset.direction };
                panel.querySelectorAll('.bids .btn').forEach(b => b.setAttribute('aria-pressed', b === btn));
                $('bid-btn').disabled = false;
                $('bid-btn').textContent = `Bid ${bidText(choice)}`;
                panel.querySelector('.hint').textContent = choice.amount + BOOK === PACKS_PER_HAND
                    ? 'You’ll need all 12 packs' : `You’ll need ${choice.amount + BOOK} of the 12 packs`;
            };
        });
    },

    /** Make a card in a panel behave like a button. */
    _cardButton(card, onClick) {
        const el = card.toElement();
        el.setAttribute('role', 'button');
        el.tabIndex = 0;
        el.onclick = onClick;
        el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } };
        return el;
    },

    /** Choose which kitty cards to take (0–4). */
    askKitty(game) {
        const taking = new Set(game.kitty);
        const panel = this.showStage(`
            <h2>The kitty</h2>
            <p>Tap a card to leave it behind</p>
            <div class="row"></div>
            <div class="actions"><button class="btn primary"></button></div>`);
        this.setStatus(`You bid ${bidText(game.currentBid)}, ${SUIT_NAMES[game.trumpSuit].toLowerCase()} trump`);
        const btn = panel.querySelector('.btn');
        const refresh = () => {
            btn.textContent = !taking.size ? 'Take none' : taking.size === 4 ? 'Take all 4'
                : `Take ${plural(taking.size, 'card')}`;
        };
        game.kitty.forEach(card => {
            const el = this._cardButton(card, () => {
                if (!taking.delete(card)) taking.add(card);
                el.setAttribute('aria-pressed', taking.has(card));
                refresh();
            });
            el.setAttribute('aria-pressed', 'true');
            panel.querySelector('.row').append(el);
        });
        refresh();
        return new Promise(resolve => { btn.onclick = () => resolve([...taking]); });
    },

    /** Choose cards to discard. They move to a tray above the hand; tap one there to take it back. */
    askDiscard(game, fresh) {
        const me = game.players[0];
        const total = me.hand.length;
        const need = total - PACKS_PER_HAND;
        const out = [];
        const panel = this.showStage(`
            <h2>Discard ${plural(need, 'card')}</h2>
            <p>Choose from your hand. Gold cards came from the kitty</p>
            <div class="row"></div>
            <div class="actions"><button class="btn primary">Discard</button></div>`);
        const btn = panel.querySelector('.btn');
        this.setStatus('');

        return new Promise(resolve => {
            const refresh = () => {
                const row = panel.querySelector('.row');
                row.replaceChildren();
                for (let i = 0; i < need; i++) {
                    const card = out[i];
                    if (card) {
                        row.append(this._cardButton(card, () => { out.splice(out.indexOf(card), 1); refresh(); }));
                    } else {
                        const slot = document.createElement('div');
                        slot.className = 'slot';
                        row.append(slot);
                    }
                }
                btn.disabled = out.length !== need;
                this.renderHand(me.hand.filter(c => !out.includes(c)), { slots: total, fresh });
            };
            this.onPick = id => {
                if (out.length === need) return;
                out.push(me.hand.find(c => c.id === id));
                refresh();
            };
            btn.onclick = () => { this.onPick = null; resolve(out); };
            refresh();
        });
    },

    askTrump(game) {
        const me = game.players[0];
        const panel = this.showStage(`
            <h2>Name trump</h2>
            <p>You bid ${bidText(game.currentBid)}. You’ll see the kitty next</p>
            <div class="suits">${SUITS.map(s => `<button class="btn" data-suit="${s}">${suitIcon(s)}<span>${SUIT_NAMES[s]}<small>You have ${me.cardsOfSuit(s).length}</small></span></button>`).join('')}</div>`);
        this.setStatus('');
        return new Promise(resolve => {
            panel.onclick = e => {
                const btn = e.target.closest('button');
                if (btn) resolve(btn.dataset.suit);
            };
        });
    },

    // ─── Dialogs ──────────────────────────────────────────

    /** Show a dialog and resolve with the data-act of the button pressed. */
    openDialog(html, dismissable = false) {
        const dialog = $('dialog');
        dialog.innerHTML = html;
        dialog.showModal();
        dialog.scrollTop = 0;
        return new Promise(resolve => {
            const done = act => { dialog.close(); resolve(act); };
            dialog.oncancel = e => { e.preventDefault(); if (dismissable) done('close'); };
            dialog.onclick = e => {
                const btn = e.target.closest('[data-act]');
                if (btn) done(btn.dataset.act);
                else if (dismissable && e.target === dialog) {
                    const r = dialog.getBoundingClientRect();
                    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) done('close');
                }
            };
        });
    },

    showResult(game, r) {
        const weWon = r.winningTeam === 'ns';
        const title = { bolos: 'BOLOS', side: 'SIDE BOLOS', reverse: 'REVERSE BOLOS' }[r.bolos];
        const bidders = teamName(r.bidTeam);
        const got = r.packs[r.bidTeam];
        const story = r.made
            ? `${bidders} bid ${bidText(r.bid)} and won ${got === 12 ? 'all 12' : got} packs, needing ${r.needed}.`
            : `${bidders} bid ${bidText(r.bid)} and needed ${r.needed} packs. ${r.early ? `They were set with ${got || 'none'}.` : `They got ${got}.`}`;
        const heading = r.gameWinner ? (weWon ? 'You win the game!' : 'East and West win the game')
            : weWon ? 'Your hand!' : 'Their hand';
        return this.openDialog(`
            ${title ? `<div class="bolos ${r.bolos}">${title}</div>` : ''}
            <h2 class="${weWon ? 'good' : 'bad'}">${heading}</h2>
            <p>${story}</p>
            <div class="tally"><div><b>${game.scores.ns}</b>You and North</div><div><b>${game.scores.ew}</b>East and West</div></div>
            <div class="actions"><button class="btn primary" data-act="next" autofocus>${r.gameWinner ? 'New game' : 'Next hand'}</button></div>`);
    },

    showRules() { return this.openDialog($('rules').innerHTML, true); },
};
