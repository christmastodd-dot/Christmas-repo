/**
 * AI — computer players.
 *
 * Every decision uses the same idea: deal the cards this player cannot see at
 * random many times over, play each deal out with quick sensible play, and pick
 * the choice that wins the hand most often. The AI never looks at hidden cards;
 * it uses its own hand, the cards already played, and who has failed to follow suit.
 *
 * For speed, simulations store a hand as four 13-bit masks (one per suit) where
 * bit 12 is the strongest card for the current direction and bit 0 the weakest.
 */

const AI = (() => {
    const ALL = 0x1fff;
    const ACE = 12; // strongest card in a suit, in either direction

    const settings = { playSamples: 200, bidSamples: 200, kittySamples: 150 };

    const top = m => 31 - Math.clz32(m);
    const low = m => 31 - Math.clz32(m & -m);
    const above = s => ~((2 << s) - 1);
    const count = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
    const suitIx = card => SUITS.indexOf(card.suit);

    // A simulated card is suit * 16 + strength.
    const encode = (card, dir) => suitIx(card) * 16 + card.strength(dir);

    function toMasks(cards, dir) {
        const m = [0, 0, 0, 0];
        for (const c of cards) m[suitIx(c)] |= 1 << c.strength(dir);
        return m;
    }

    // ─── Quick play used inside simulations ───────────────

    /**
     * sim: { h: 16 masks (player * 4 + suit), gone: 4 masks, trump, bidTeam (0|1),
     *        leader, pack: [cards], won: [ns, ew] }
     */
    function quickCard(sim, p) {
        const { h, gone, trump, pack } = sim;
        const o = p * 4;

        // Is this card certain to be the best left in its suit, as far as p can tell?
        const isBoss = (suit, s) => ((ALL & ~gone[suit] & ~h[o + suit]) >> (s + 1)) === 0;

        if (!pack.length) {
            const mine = h[o + trump];
            const outstanding = ALL & ~gone[trump] & ~mine;
            if (mine && outstanding && (p & 1) === sim.bidTeam) {
                const t = top(mine);
                if (isBoss(trump, t)) return trump * 16 + t;
                if (count(mine) > count(outstanding)) return trump * 16 + low(mine);
            }
            let long = -1, longLen = 0;
            for (let s = 0; s < 4; s++) {
                const m = h[o + s];
                if (s === trump || !m) continue;
                if (isBoss(s, top(m))) return s * 16 + top(m);
                const len = count(m);
                if (len > longLen) { longLen = len; long = s; }
            }
            if (long >= 0) return long * 16 + low(h[o + long]);
            return trump * 16 + top(mine);
        }

        const led = pack[0] >> 4;
        let best = 0;
        for (let i = 1; i < pack.length; i++) if (simBeats(pack[i], pack[best], trump)) best = i;
        const bSuit = pack[best] >> 4, bStr = pack[best] & 15;
        const partnerWinning = pack.length >= 2 && best === pack.length - 2;
        const last = pack.length === 3;
        const partnerSafe = partnerWinning && (last || (isBoss(bSuit, bStr) && (bSuit === trump || bSuit === led)));

        const follow = h[o + led];
        if (follow) {
            const weakest = led * 16 + low(follow);
            if (partnerSafe || (bSuit === trump && led !== trump)) return weakest;
            const winners = follow & above(bStr);
            if (!winners) return weakest;
            if (last) return led * 16 + low(winners);
            const t = top(winners);
            if (isBoss(led, t)) return led * 16 + t;
            if (pack.length === 2 && !partnerWinning) return led * 16 + t; // third hand high
            return weakest;
        }

        const trumps = h[o + trump];
        if (trumps && !partnerSafe && !(partnerWinning && bStr >= 10)) {
            const winners = bSuit === trump ? trumps & above(bStr) : trumps;
            if (winners) return trump * 16 + low(winners);
        }

        // Throw away the least useful card, leaning towards emptying short suits.
        let pick = -1, pickScore = Infinity;
        for (let s = 0; s < 4; s++) {
            const m = h[o + s];
            if (s === trump || !m) continue;
            const score = low(m) + count(m) * 0.5;
            if (score < pickScore) { pickScore = score; pick = s * 16 + low(m); }
        }
        return pick >= 0 ? pick : trump * 16 + low(trumps);
    }

    function simBeats(a, b, trump) {
        if (a >> 4 === b >> 4) return a > b;
        return a >> 4 === trump;
    }

    function simPlay(sim, p, card) {
        sim.h[p * 4 + (card >> 4)] &= ~(1 << (card & 15));
        sim.pack.push(card);
        if (sim.pack.length < 4) return;
        let best = 0;
        for (let i = 1; i < 4; i++) if (simBeats(sim.pack[i], sim.pack[best], sim.trump)) best = i;
        for (const c of sim.pack) sim.gone[c >> 4] |= 1 << (c & 15);
        sim.leader = (sim.leader + best) % 4;
        sim.won[sim.leader & 1]++;
        sim.pack = [];
    }

    function playOut(sim) {
        while (sim.won[0] + sim.won[1] < PACKS_PER_HAND) {
            const p = (sim.leader + sim.pack.length) % 4;
            simPlay(sim, p, quickCard(sim, p));
        }
        return sim.won;
    }

    // ─── Hand valuation helpers ───────────────────────────

    /** Rough worth of a hand (4 masks) with a given trump suit. */
    function power(m, trump) {
        let v = 0;
        for (let s = 0; s < 4; s++) {
            const n = count(m[s]);
            if (s === trump) {
                v += n * 1.1;
                for (let k = 9; k <= ACE; k++) if (m[s] >> k & 1) v += (k - 8) * 0.25;
            } else {
                if (m[s] >> ACE & 1) v += 1.2;
                if ((m[s] >> 11 & 1) && n > 1) v += 0.6;
                if (n < 2) v += 0.6 * (2 - n);
            }
        }
        return v;
    }

    function bestTrump(m) {
        let best = 0;
        for (let s = 1; s < 4; s++) if (power(m, s) > power(m, best)) best = s;
        return best;
    }

    /** Remove n cards from masks m, keeping trump, winners and short suits. Returns removed cards. */
    function shed(m, trump, n) {
        const out = [];
        while (out.length < n) {
            let pick = -1, pickScore = Infinity;
            for (let s = 0; s < 4; s++) {
                if (!m[s]) continue;
                const k = low(m[s]), len = count(m[s]);
                let score = k + len * 1.5;
                if (s === trump) score += 200;
                else if (k === ACE) score += 100;
                else if (k === 11 && len > 1) score += 40;
                if (score < pickScore) { pickScore = score; pick = s * 16 + k; }
            }
            m[pick >> 4] &= ~(1 << (pick & 15));
            out.push(pick);
        }
        return out;
    }

    /** Play out a contract from the first lead. hands: 4 x 4 masks. Returns bid team's packs. */
    function simContract(hands, declarer, trump) {
        const won = playOut({
            h: hands.flat(), gone: [0, 0, 0, 0], trump, bidTeam: declarer & 1,
            leader: declarer, pack: [], won: [0, 0],
        });
        return won[declarer & 1];
    }

    /** Deal everything this player can't see: three other hands plus the kitty. */
    function randomDeal(me, mine, unseen) {
        Deck.shuffle(unseen);
        const hands = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
        hands[me] = mine.slice();
        let i = 0;
        for (let p = 0; p < 4; p++) {
            if (p === me) continue;
            for (const end = i + 12; i < end; i++) hands[p][unseen[i] >> 4] |= 1 << (unseen[i] & 15);
        }
        return { hands, kitty: unseen.slice(i) };
    }

    function unseenFrom(cards, dir) {
        const held = new Set(cards.map(c => c.id));
        return Deck.build().filter(c => !held.has(c.id)).map(c => encode(c, dir));
    }

    // ─── Bidding ──────────────────────────────────────────

    /** Chance of making each bid if this player declares: { trump, chance: {3: p, ...} }. */
    function rateOwnHand(player, dir) {
        const mine = toMasks(player.hand, dir);
        const unseen = unseenFrom(player.hand, dir);
        const suits = [0, 1, 2, 3].sort((a, b) => power(mine, b) - power(mine, a)).slice(0, 2);
        let best = null;
        for (const trump of suits) {
            const chance = {};
            for (let n = MIN_BID; n <= MAX_BID; n++) chance[n] = 0;
            for (let i = 0; i < settings.bidSamples; i++) {
                const { hands, kitty } = randomDeal(player.index, mine, unseen);
                for (const c of kitty) hands[player.index][c >> 4] |= 1 << (c & 15);
                shed(hands[player.index], trump, 4);
                const packs = simContract(hands, player.index, trump);
                for (let n = MIN_BID; n <= MAX_BID; n++) {
                    if (packs >= BOOK + n) chance[n] += 1 / settings.bidSamples;
                }
            }
            if (!best || chance[MIN_BID] > best.chance[MIN_BID]) best = { trump, chance };
        }
        return best;
    }

    /** Chance that the bid now on the table is made, as far as this player can tell. */
    function rateStandingBid(player, bid) {
        const dir = bid.direction;
        const mine = toMasks(player.hand, dir);
        const unseen = unseenFrom(player.hand, dir);
        const d = bid.playerIndex;
        let made = 0;
        for (let i = 0; i < settings.bidSamples; i++) {
            // They chose this bid, so assume a better hand than average for them.
            let pick = null, pickPower = -1;
            for (let k = 0; k < 3; k++) {
                const deal = randomDeal(player.index, mine, unseen);
                const v = power(deal.hands[d], bestTrump(deal.hands[d]));
                if (v > pickPower) { pickPower = v; pick = deal; }
            }
            const hand = pick.hands[d];
            for (const c of pick.kitty) hand[c >> 4] |= 1 << (c & 15);
            const trump = bestTrump(hand);
            shed(hand, trump, 4);
            if (simContract(pick.hands, d, trump) >= BOOK + bid.amount) made++;
        }
        return made / settings.bidSamples;
    }

    /** Returns { amount, direction }, or null to pass. */
    function decideBid(game, playerIndex) {
        const player = game.players[playerIndex];
        let best = null;
        for (const direction of ['low', 'high']) {
            let amount = MIN_BID;
            while (amount <= MAX_BID && !game.isLegalBid({ amount, direction })) amount++;
            if (amount > MAX_BID) continue;
            const chance = rateOwnHand(player, direction).chance[amount];
            if (!best || chance > best.chance) best = { amount, direction, chance };
        }
        if (!best) return null;
        const bid = { amount: best.amount, direction: best.direction };
        if (game.mustBid) return bid;

        const standing = rateStandingBid(player, game.currentBid);
        const partnerHolds = game.players[game.bidWinner].team === player.team;
        const ifPass = partnerHolds ? standing : 1 - standing;
        return best.chance > ifPass + 0.03 ? bid : null;
    }

    // ─── Kitty and trump ──────────────────────────────────

    /** Called with all 16 cards in hand. Returns { suit, discards }. */
    function planKitty(game, playerIndex) {
        const player = game.players[playerIndex];
        const dir = game.direction;
        const all = toMasks(player.hand, dir);
        const unseen = unseenFrom(player.hand, dir);
        const suits = [0, 1, 2, 3].sort((a, b) => power(all, b) - power(all, a)).slice(0, 3);
        let best = null;
        for (const trump of suits) {
            const mine = all.slice();
            const dropped = shed(mine, trump, player.hand.length - PACKS_PER_HAND);
            let score = 0;
            for (let i = 0; i < settings.kittySamples; i++) {
                const packs = simContract(randomDeal(playerIndex, mine, unseen).hands, playerIndex, trump);
                score += (packs >= game.needed ? 1 : 0) + packs * 0.02;
            }
            if (!best || score > best.score) best = { score, trump, dropped };
        }
        const drop = new Set(best.dropped);
        return {
            suit: SUITS[best.trump],
            discards: player.hand.filter(c => drop.has(encode(c, dir))),
        };
    }

    // ─── Card play ────────────────────────────────────────

    /** Who is known to be out of which suit, from packs where they didn't follow. */
    function knownVoids(game) {
        const voids = [0, 1, 2, 3].map(() => [false, false, false, false]);
        for (const plays of [...game.history.map(h => h.plays), game.currentPack]) {
            for (const { playerIndex, card } of plays) {
                if (card.suit !== plays[0].card.suit) voids[playerIndex][suitIx(plays[0].card)] = true;
            }
        }
        return voids;
    }

    /** Deal unseen cards to the other hands (slot 4 = the face-down discards). */
    function dealConsistent(unseen, need, voids, trump, declarer) {
        for (let attempt = 0; attempt < 12; attempt++) {
            const left = need.slice();
            const hands = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
            Deck.shuffle(unseen);
            // Place the most constrained cards first.
            const order = attempt < 11
                ? unseen.slice().sort((a, b) => restrictions(b) - restrictions(a))
                : unseen;
            const ok = order.every(card => {
                const s = card >> 4;
                let total = 0;
                const w = left.map((n, p) => {
                    if (!n || (p < 4 && voids[p][s] && attempt < 11)) return 0;
                    let x = n;
                    if (s === trump && p === 4) x *= 0.05;            // nobody throws away trump
                    if (s === trump && p === declarer) x *= 1.8;      // they picked it for a reason
                    total += x;
                    return x;
                });
                if (!total) return false;
                let r = Math.random() * total, p = 0;
                while (p < 4 && (r -= w[p]) >= 0) p++;
                while (!w[p]) p--;
                left[p]--;
                if (p < 4) hands[p][s] |= 1 << (card & 15);
                return true;
            });
            if (ok) return hands;
        }
        return null;

        function restrictions(card) {
            let n = 0;
            for (let p = 0; p < 4; p++) if (need[p] && voids[p][card >> 4]) n++;
            return n;
        }
    }

    function chooseCard(game, playerIndex) {
        const player = game.players[playerIndex];
        const dir = game.direction;
        const legal = game.legalCards(playerIndex);
        if (legal.length === 1) return legal[0];

        const trump = SUITS.indexOf(game.trumpSuit);
        const mine = toMasks(player.hand, dir);
        const gone = toMasks(game.history.flatMap(h => h.plays.map(x => x.card)), dir);
        const onTable = game.currentPack.map(x => encode(x.card, dir));

        // Touching cards (e.g. 8 and 7 with nothing between them) are the same play.
        const byStrength = legal.slice().sort((a, b) => encode(a, dir) - encode(b, dir));
        const choices = byStrength.filter((card, i) => {
            const prev = byStrength[i - 1];
            if (!prev || prev.suit !== card.suit) return true;
            for (let k = prev.strength(dir) + 1; k < card.strength(dir); k++) {
                if (!(gone[suitIx(card)] >> k & 1)) return true;
            }
            return false;
        });
        if (choices.length === 1) return choices[0];

        const isDeclarer = playerIndex === game.bidWinner;
        const seen = [
            ...player.hand,
            ...game.history.flatMap(h => h.plays.map(x => x.card)),
            ...game.currentPack.map(x => x.card),
            ...(isDeclarer ? [...game.discards, ...game.kitty] : []),
        ];
        const unseen = unseenFrom(seen, dir);
        const need = game.players.map(p => (p.index === playerIndex ? 0 : p.hand.length));
        need.push(unseen.length - need.reduce((a, b) => a + b, 0));
        const voids = knownVoids(game);

        const packs = game.teamPacks;
        const team = playerIndex & 1;
        const bidTeam = game.bidWinner & 1;
        const scores = new Array(choices.length).fill(0);

        for (let i = 0; i < settings.playSamples; i++) {
            const hands = dealConsistent(unseen, need, voids, trump, game.bidWinner);
            if (!hands) break;
            hands[playerIndex] = mine;
            choices.forEach((card, c) => {
                const sim = {
                    h: hands.flat(), gone: gone.slice(), trump, bidTeam,
                    leader: game.leader, pack: onTable.slice(), won: [packs.ns, packs.ew],
                };
                simPlay(sim, playerIndex, encode(card, dir));
                const won = playOut(sim);
                const made = won[bidTeam] >= game.needed;
                scores[c] += (made === (team === bidTeam) ? 1 : 0) + won[team] * 0.02;
            });
        }
        // Ties go to the weaker card, so strength isn't wasted.
        let best = 0;
        for (let c = 1; c < choices.length; c++) {
            const better = scores[c] - scores[best];
            if (better > 1e-9 || (Math.abs(better) <= 1e-9 && choices[c].strength(dir) < choices[best].strength(dir)
                && choices[c].suit !== game.trumpSuit)) best = c;
        }
        return choices[best];
    }

    return { settings, decideBid, planKitty, chooseCard };
})();
