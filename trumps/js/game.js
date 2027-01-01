/**
 * Game — the rules of Hawaii Trumps. No DOM and no timers, so it can be tested
 * on its own (see tests/). The controller in main.js decides when things happen;
 * this class decides whether they are allowed and what they lead to.
 *
 * Phases: idle -> bidding -> trump -> kitty -> discard -> playing -> scored
 */

const PACKS_PER_HAND = 12;
const BOOK = 6;        // a bid of N means BOOK + N packs
const MIN_BID = 3;
const MAX_BID = PACKS_PER_HAND - BOOK; // 6 = all twelve packs; 7 would need 13
const WIN_TARGET = 3;  // hands needed to win the game

class Game {
    constructor() {
        this.players = [0, 1, 2, 3].map(i => new Player(i));
        this.newGame();
    }

    newGame() {
        this.scores = { ns: 0, ew: 0 };
        this.handsPlayed = 0;
        this.dealer = 0;
        this._clearHand();
    }

    _clearHand() {
        this.players.forEach(p => p.reset());
        this.phase = 'idle';
        this.kitty = [];
        this.discards = [];
        this.bids = [];            // [{ playerIndex, bid }] in order; bid is null for a pass
        this.currentBid = null;    // { playerIndex, amount, direction }
        this.trumpSuit = null;
        this.currentPack = [];     // [{ playerIndex, card }]
        this.history = [];         // completed packs: { plays, winner }
        this.leader = null;
    }

    // ─── Derived state ────────────────────────────────────

    nextPlayer(i) { return (i + 1) % 4; }

    get direction() { return this.currentBid && this.currentBid.direction; }
    get bidWinner() { return this.currentBid && this.currentBid.playerIndex; }
    get bidTeam() { return this.currentBid && this.players[this.bidWinner].team; }
    get defendTeam() { return this.bidTeam === 'ns' ? 'ew' : 'ns'; }
    get packNumber() { return Math.min(this.history.length + 1, PACKS_PER_HAND); }

    /** Packs the bidding team needs to make the bid. */
    get needed() { return BOOK + this.currentBid.amount; }

    /** Packs the defenders need to set the bid. */
    get neededToSet() { return PACKS_PER_HAND - this.needed + 1; }

    get teamPacks() {
        const [s, w, n, e] = this.players.map(p => p.packsWon);
        return { ns: s + n, ew: w + e };
    }

    get gameWinner() {
        return ['ns', 'ew'].find(t => this.scores[t] >= WIN_TARGET) || null;
    }

    /** Whose turn it is to bid or play, or null. */
    get turn() {
        if (this.phase === 'bidding') return (this.dealer + 1 + this.bids.length) % 4;
        if (this.phase === 'playing' && this.currentPack.length < 4) {
            return (this.leader + this.currentPack.length) % 4;
        }
        return null;
    }

    // ─── Deal and bidding ─────────────────────────────────

    startHand() {
        this._clearHand();
        const { hands, kitty } = Deck.deal();
        this.kitty = kitty;
        this.players.forEach((p, i) => { p.hand = hands[i]; p.sortHand(); });
        this.phase = 'bidding';
    }

    /** The player left of the dealer opens, and may not pass. */
    get mustBid() { return this.phase === 'bidding' && this.bids.length === 0; }

    /** A bid must be a higher number, or Low over High at the same number. */
    isLegalBid({ amount, direction }) {
        if (!Number.isInteger(amount) || amount < MIN_BID || amount > MAX_BID) return false;
        if (direction !== 'high' && direction !== 'low') return false;
        const cur = this.currentBid;
        if (!cur || amount > cur.amount) return true;
        return amount === cur.amount && direction === 'low' && cur.direction === 'high';
    }

    get canOutbid() { return this.isLegalBid({ amount: MAX_BID, direction: 'low' }); }

    /** bid: { amount, direction }, or null to pass. Each player acts exactly once. */
    placeBid(playerIndex, bid) {
        this._expect('bidding');
        if (playerIndex !== this.turn) throw new Error('Not your turn to bid.');
        if (bid === null) {
            if (this.mustBid) throw new Error('First bidder must bid.');
        } else {
            if (!this.isLegalBid(bid)) throw new Error('That bid is not high enough.');
            this.currentBid = { playerIndex, amount: bid.amount, direction: bid.direction };
        }
        this.bids.push({ playerIndex, bid });
        if (this.bids.length === 4) this.phase = 'trump';
    }

    // ─── Trump, then kitty ────────────────────────────────

    /** The bid winner names trump before seeing the kitty. */
    declareTrump(suit) {
        this._expect('trump');
        if (!SUITS.includes(suit)) throw new Error('Unknown suit.');
        this.trumpSuit = suit;
        this.players.forEach(p => p.sortHand(this.direction, suit));
        this.phase = 'kitty';
    }

    /** The bid winner takes any 0–4 of the kitty cards. */
    takeKitty(cards) {
        this._expect('kitty');
        const ids = new Set(cards.map(c => c.id));
        const taken = this.kitty.filter(c => ids.has(c.id));
        if (taken.length !== cards.length) throw new Error('Card is not in the kitty.');
        this.kitty = this.kitty.filter(c => !ids.has(c.id));
        const winner = this.players[this.bidWinner];
        winner.hand.push(...taken);
        winner.sortHand(this.direction, this.trumpSuit);
        if (taken.length) this.phase = 'discard';
        else this._startPlay();
    }

    /** ...and discards back down to twelve. */
    discard(cards) {
        this._expect('discard');
        const winner = this.players[this.bidWinner];
        const ids = new Set(cards.map(c => c.id));
        const kept = winner.hand.filter(c => !ids.has(c.id));
        if (kept.length !== PACKS_PER_HAND || winner.hand.length - ids.size !== kept.length) {
            throw new Error('Discard down to exactly 12 cards.');
        }
        winner.hand = kept;
        this.discards = cards.slice();
        this._startPlay();
    }

    _startPlay() {
        this.leader = this.bidWinner;
        this.phase = 'playing';
    }

    // ─── Play ─────────────────────────────────────────────

    /** Cards this player may play right now (must follow suit if able). */
    legalCards(playerIndex) {
        const player = this.players[playerIndex];
        if (!this.currentPack.length) return player.hand.slice();
        const follow = player.cardsOfSuit(this.currentPack[0].card.suit);
        return follow.length ? follow : player.hand.slice();
    }

    /** Play a card. Returns true when the pack is now complete. */
    playCard(playerIndex, card) {
        this._expect('playing');
        if (playerIndex !== this.turn) throw new Error('Not your turn.');
        if (!this.legalCards(playerIndex).some(c => c.id === card.id)) {
            throw new Error(`Illegal card: ${card.id}`);
        }
        const player = this.players[playerIndex];
        player.hand = player.hand.filter(c => c.id !== card.id);
        this.currentPack.push({ playerIndex, card });
        return this.currentPack.length === 4;
    }

    /** Does card a beat card b, where b is currently winning the pack? */
    beats(a, b) {
        if (a.suit === b.suit) return a.strength(this.direction) > b.strength(this.direction);
        return a.suit === this.trumpSuit;
    }

    /** Index of the player currently winning the pack on the table. */
    get packLeader() {
        if (!this.currentPack.length) return null;
        return this.currentPack.reduce((best, p) => (this.beats(p.card, best.card) ? p : best)).playerIndex;
    }

    /**
     * Award the completed pack. Returns { winner, result }: result is null until
     * the hand is over, which is after twelve packs or as soon as the bid is set.
     */
    resolvePack() {
        this._expect('playing');
        if (this.currentPack.length !== 4) throw new Error('Pack is not complete.');
        const winner = this.packLeader;
        this.players[winner].packsWon++;
        this.history.push({ plays: this.currentPack, winner });
        this.currentPack = [];
        this.leader = winner;

        const isSet = this.teamPacks[this.defendTeam] >= this.neededToSet;
        const over = isSet || this.history.length === PACKS_PER_HAND;
        return { winner, result: over ? this._score() : null };
    }

    _score() {
        const packs = this.teamPacks;
        const bidPacks = packs[this.bidTeam];
        const made = bidPacks >= this.needed;
        const winningTeam = made ? this.bidTeam : this.defendTeam;
        this.scores[winningTeam]++;
        this.handsPlayed++;
        this.phase = 'scored';

        let bolos = null;
        if (bidPacks === 12) bolos = 'bolos';
        else if (made && bidPacks === 11) bolos = 'side';
        else if (bidPacks === 0) bolos = 'reverse';

        return {
            made,
            bolos,
            winningTeam,
            bidTeam: this.bidTeam,
            bid: this.currentBid,
            needed: this.needed,
            packs,
            early: this.history.length < PACKS_PER_HAND,
            gameWinner: this.gameWinner,
        };
    }

    advanceDealer() { this.dealer = this.nextPlayer(this.dealer); }

    _expect(phase) {
        if (this.phase !== phase) throw new Error(`Expected phase ${phase}, but it is ${this.phase}.`);
    }
}
