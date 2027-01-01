/**
 * Player — one seat at the table.
 * 0 = South (human), 1 = West, 2 = North (partner), 3 = East.
 * Teams: 'ns' = players 0 and 2, 'ew' = players 1 and 3.
 */

const POSITIONS = ['south', 'west', 'north', 'east'];
const PLAYER_NAMES = ['You', 'West', 'North', 'East'];

class Player {
    constructor(index) {
        this.index = index;
        this.position = POSITIONS[index];
        this.name = PLAYER_NAMES[index];
        this.isHuman = index === 0;
        this.team = index % 2 === 0 ? 'ns' : 'ew';
        this.reset();
    }

    reset() {
        this.hand = [];
        this.packsWon = 0;
    }

    cardsOfSuit(suit) {
        return this.hand.filter(c => c.suit === suit);
    }

    hasSuit(suit) {
        return this.hand.some(c => c.suit === suit);
    }

    /** Group by suit, best card on the left. Trump goes first once it is known. */
    sortHand(direction = 'high', trumpSuit = null) {
        const suitKey = s => (s === trumpSuit ? -1 : SUITS.indexOf(s));
        this.hand.sort((a, b) =>
            suitKey(a.suit) - suitKey(b.suit) || b.strength(direction) - a.strength(direction));
    }
}
