/** Deck — builds, shuffles and deals a 52-card deck (no jokers). */

class Deck {
    static build() {
        return SUITS.flatMap(suit => RANKS.map(rank => new Card(suit, rank)));
    }

    /** Fisher-Yates, in place. */
    static shuffle(cards) {
        for (let i = cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [cards[i], cards[j]] = [cards[j], cards[i]];
        }
        return cards;
    }

    /** 12 cards to each of four players, 4 to the kitty. */
    static deal() {
        const cards = Deck.shuffle(Deck.build());
        return {
            hands: [0, 1, 2, 3].map(p => cards.slice(p * 12, p * 12 + 12)),
            kitty: cards.slice(48),
        };
    }
}
