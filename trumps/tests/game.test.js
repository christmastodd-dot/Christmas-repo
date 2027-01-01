/** Rules and AI tests. Run with: node --test trumps/tests/game.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const { Card, Game, AI, MAX_BID } = require('./load.js')();

Object.assign(AI.settings, { playSamples: 8, bidSamples: 10 });

const bid = (amount, direction) => ({ amount, direction });

/** A game in play: player `declarer` holds the bid, with these hands. */
function inPlay({ amount = 3, direction = 'high', trump = 'spades', declarer = 0, hands }) {
    const g = new Game();
    g.startHand();
    g.currentBid = { playerIndex: declarer, amount, direction };
    g.trumpSuit = trump;
    g.leader = declarer;
    g.phase = 'playing';
    if (hands) hands.forEach((h, i) => { g.players[i].hand = h; });
    return g;
}

/** Finish one pack won by `winner`, whatever anyone holds. */
function givePack(g, winner) {
    g.leader = winner;
    g.currentPack = [0, 1, 2, 3].map(k => ({
        playerIndex: (winner + k) % 4, card: new Card('hearts', 14 - k),
    }));
    return g.resolvePack().result;
}

test('everyone bids once, ending with the dealer', () => {
    const g = new Game();
    g.startHand();
    assert.equal(g.turn, 1);
    g.placeBid(1, bid(3, 'high'));
    g.placeBid(2, null);
    g.placeBid(3, null);
    assert.equal(g.turn, g.dealer);
    g.placeBid(0, null);
    assert.equal(g.phase, 'trump');
    assert.equal(g.bidWinner, 1);
});

test('trump is named after winning the bid and before the kitty', () => {
    const g = new Game();
    g.startHand();
    g.placeBid(1, bid(3, 'high'));
    [2, 3, 0].forEach(p => g.placeBid(p, null));
    assert.throws(() => g.takeKitty(g.kitty.slice()));
    g.declareTrump('hearts');
    assert.equal(g.phase, 'kitty');
    assert.throws(() => g.declareTrump('spades'));
    g.takeKitty([]);
    assert.equal(g.phase, 'playing');
    assert.equal(g.turn, 1);
});

test('the first bidder cannot pass', () => {
    const g = new Game();
    g.startHand();
    assert.throws(() => g.placeBid(1, null));
});

test('Low beats High at the same number, and not the other way round', () => {
    const g = new Game();
    g.startHand();
    g.placeBid(1, bid(4, 'high'));
    assert.equal(g.isLegalBid(bid(4, 'high')), false);
    assert.equal(g.isLegalBid(bid(4, 'low')), true);
    g.placeBid(2, bid(4, 'low'));
    assert.equal(g.isLegalBid(bid(4, 'high')), false);
    assert.equal(g.isLegalBid(bid(4, 'low')), false);
    assert.equal(g.isLegalBid(bid(5, 'high')), true);
});

test('the highest bid is exactly all twelve packs', () => {
    const g = new Game();
    g.startHand();
    assert.equal(g.isLegalBid(bid(MAX_BID, 'high')), true);
    assert.equal(g.isLegalBid(bid(MAX_BID + 1, 'high')), false);
    assert.equal(inPlay({ amount: MAX_BID }).needed, 12);
});

test('the ace is best in both directions', () => {
    const s = (rank, dir) => new Card('clubs', rank).strength(dir);
    assert.ok(s(14, 'high') > s(13, 'high') && s(13, 'high') > s(2, 'high'));
    assert.ok(s(14, 'low') > s(2, 'low') && s(2, 'low') > s(13, 'low'));
});

test('any number of kitty cards can be taken, and the hand returns to 12', () => {
    for (let n = 0; n <= 4; n++) {
        const g = new Game();
        g.startHand();
        g.placeBid(1, bid(3, 'low'));
        [2, 3, 0].forEach(p => g.placeBid(p, null));
        g.declareTrump('clubs');
        g.takeKitty(g.kitty.slice(0, n));
        const hand = g.players[1].hand;
        assert.equal(hand.length, 12 + n);
        if (n) {
            assert.throws(() => g.discard(hand.slice(0, n - 1)));
            g.discard(hand.slice(0, n));
        }
        assert.equal(g.phase, 'playing');
        assert.equal(g.players[1].hand.length, 12);
    }
});

test('must follow suit when able; trump wins when not', () => {
    const c = (s, r) => new Card(s, r);
    const g = inPlay({
        hands: [[c('hearts', 14)], [c('hearts', 2), c('spades', 2)], [c('spades', 3)], [c('clubs', 14)]],
    });
    g.playCard(0, g.players[0].hand[0]);
    assert.deepEqual(g.legalCards(1).map(x => x.id), ['2_hearts']);
    assert.throws(() => g.playCard(1, c('spades', 2)));
    g.playCard(1, c('hearts', 2));
    g.playCard(2, c('spades', 3));
    g.playCard(3, c('clubs', 14));
    assert.equal(g.resolvePack().winner, 2);
});

test('the hand stops as soon as the bid is set', () => {
    const g = inPlay({ amount: 3 }); // needs 9, so 4 packs set it
    assert.equal(g.neededToSet, 4);
    givePack(g, 0);
    for (let i = 0; i < 3; i++) assert.equal(givePack(g, 1), null);
    const r = givePack(g, 3);
    assert.equal(r.made, false);
    assert.equal(r.early, true);
    assert.equal(r.bolos, null);
    assert.equal(g.scores.ew, 1);
});

test('bolos, side bolos and reverse bolos', () => {
    const playOut = (amount, winners) => {
        const g = inPlay({ amount });
        let r = null;
        for (const w of winners) r = r || givePack(g, w);
        return r.bolos;
    };
    assert.equal(playOut(3, Array(12).fill(0)), 'bolos');
    assert.equal(playOut(5, [1, ...Array(11).fill(2)]), 'side');
    assert.equal(playOut(3, [1, 1, ...Array(10).fill(2)]), null);
    assert.equal(playOut(3, [1, 1, 3, 3]), 'reverse');
    assert.equal(playOut(6, [0, 1]), null);
});

test('400 full AI hands: every play legal, every pack counted', () => {
    const g = new Game();
    for (let n = 0; n < 400; n++) {
        if (g.gameWinner) g.newGame();
        g.startHand();
        while (g.phase === 'bidding') g.placeBid(g.turn, AI.decideBid(g, g.turn));
        g.declareTrump(AI.chooseTrump(g, g.bidWinner));
        g.takeKitty(g.kitty.slice());
        g.discard(AI.chooseDiscards(g, g.bidWinner));
        let result = null;
        while (!result) {
            if (g.playCard(g.turn, AI.chooseCard(g, g.turn))) result = g.resolvePack().result;
        }
        assert.equal(g.teamPacks.ns + g.teamPacks.ew, g.history.length);
        const held = g.players.reduce((sum, p) => sum + p.hand.length, 0);
        assert.equal(held + g.history.length * 4, 48);
        assert.equal(result.made, result.packs[result.bidTeam] >= result.needed);
        g.advanceDealer();
    }
});

test('a Low bidder keeps its low cards', () => {
    const g = new Game();
    g.startHand();
    g.placeBid(1, bid(3, 'low'));
    [2, 3, 0].forEach(p => g.placeBid(p, null));
    const c = (s, ranks) => ranks.map(r => new Card(s, r));
    g.declareTrump('spades');
    g.takeKitty(g.kitty.slice());
    g.players[1].hand = [...c('spades', [14, 2, 3, 4, 5, 6]), ...c('hearts', [14, 2, 13, 12]), ...c('clubs', [14, 13, 12]), ...c('diamonds', [14, 13, 12])];
    const discards = AI.chooseDiscards(g, 1);
    assert.equal(discards.length, 4);
    assert.ok(discards.every(x => x.rank === 13 || x.rank === 12), discards.map(x => x.id).join());
});
