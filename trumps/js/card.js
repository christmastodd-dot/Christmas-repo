/**
 * Card — one playing card, and how it is drawn.
 *
 * Each face is a single SVG on a 250 x 350 grid, so everything on it scales
 * together. In a fanned hand only the left ~25% of a card shows, so the rank and
 * suit live inside x < 58 and nothing else is allowed in that strip.
 */

// Alternating colours, so neighbouring suits in a hand are easy to tell apart.
const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
const SUIT_NAMES = { spades: 'Spades', hearts: 'Hearts', clubs: 'Clubs', diamonds: 'Diamonds' };
const SUIT_COLORS = { spades: 'black', hearts: 'red', clubs: 'black', diamonds: 'red' };

const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]; // 11=J 12=Q 13=K 14=A
const RANK_LABELS = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const RANK_NAMES = { 11: 'Jack', 12: 'Queen', 13: 'King', 14: 'Ace' };

const SUIT_PATHS = {
    hearts: '<path d="M50 92C22 67 5 50 5 31C5 16 16 7 28 7C39 7 46 13 50 22C54 13 61 7 72 7C84 7 95 16 95 31C95 50 78 67 50 92Z"/>',
    spades: '<path d="M50 5C61 25 94 41 94 64C94 77 84 84 74 84C66 84 58 80 54 73C55 84 60 91 68 96H32C40 91 45 84 46 73C42 80 34 84 26 84C16 84 6 77 6 64C6 41 39 25 50 5Z"/>',
    diamonds: '<path d="M50 3Q67 30 87 50Q67 70 50 97Q33 70 13 50Q33 30 50 3Z"/>',
    clubs: '<path d="M46 56C46 76 42 89 32 96H68C58 89 54 76 54 56Z"/><circle cx="50" cy="27" r="21.5"/><circle cx="26" cy="59" r="21.5"/><circle cx="74" cy="59" r="21.5"/><circle cx="50" cy="50" r="11"/>',
};

/** Inline suit symbol, sized by font-size and coloured by text colour. */
function suitIcon(suit) {
    return `<svg class="suit ${SUIT_COLORS[suit]}" viewBox="0 0 100 100" role="img" aria-label="${SUIT_NAMES[suit]}">${SUIT_PATHS[suit]}</svg>`;
}

// Pip centres for 2–10: three columns.
const [L, C, R] = [90, 125, 160];
const PIPS = {
    2: [[C, 62], [C, 288]],
    3: [[C, 62], [C, 175], [C, 288]],
    4: [[L, 62], [R, 62], [L, 288], [R, 288]],
    5: [[L, 62], [R, 62], [C, 175], [L, 288], [R, 288]],
    6: [[L, 62], [R, 62], [L, 175], [R, 175], [L, 288], [R, 288]],
    7: [[L, 62], [R, 62], [C, 118], [L, 175], [R, 175], [L, 288], [R, 288]],
    8: [[L, 62], [R, 62], [C, 118], [L, 175], [R, 175], [C, 232], [L, 288], [R, 288]],
    9: [[L, 62], [R, 62], [L, 137], [R, 137], [C, 175], [L, 213], [R, 213], [L, 288], [R, 288]],
    10: [[L, 62], [R, 62], [C, 100], [L, 137], [R, 137], [L, 213], [R, 213], [C, 250], [L, 288], [R, 288]],
};

class Card {
    constructor(suit, rank) {
        this.suit = suit;
        this.rank = rank;
        this.id = `${this.label}_${suit}`;
    }

    get label() { return RANK_LABELS[this.rank] || String(this.rank); }
    get name() { return `${RANK_NAMES[this.rank] || this.rank} of ${SUIT_NAMES[this.suit]}`; }
    get color() { return SUIT_COLORS[this.suit]; }

    /**
     * 0 (worst) to 12 (best) within a suit.
     * High: A K Q ... 2.  Low: A 2 3 ... K.  The ace is best either way.
     */
    strength(direction) {
        if (direction === 'low') return this.rank === 14 ? 12 : 13 - this.rank;
        return this.rank - 2;
    }

    toElement() {
        const el = document.createElement('div');
        el.className = `card card-face ${this.color}`;
        el.dataset.cardId = this.id;
        el.setAttribute('aria-label', this.name);
        el.innerHTML = this.svg();
        return el;
    }

    svg() {
        const corner = `
            <text x="31" y="66" text-anchor="middle" class="rank"${this.rank === 10 ? ' textLength="50" lengthAdjust="spacingAndGlyphs"' : ''}>${this.label}</text>
            ${this._suitAt(31, 98, 40)}`;
        return `<svg viewBox="0 0 250 350" aria-hidden="true">
            ${corner}<g transform="rotate(180 125 175)">${corner}</g>
            ${this._center()}
        </svg>`;
    }

    _suitAt(x, y, size, flip = false) {
        const t = `translate(${x} ${y})${flip ? ' rotate(180)' : ''} scale(${size / 100}) translate(-50 -50)`;
        return `<g transform="${t}">${SUIT_PATHS[this.suit]}</g>`;
    }

    _center() {
        if (this.rank === 14) return this._suitAt(125, 175, this.suit === 'spades' ? 124 : 96);
        if (this.rank > 10) return this._court();
        return PIPS[this.rank].map(([x, y]) => this._suitAt(x, y, 40, y > 175)).join('');
    }

    /** Jack, Queen or King: one half-figure, repeated upside down. */
    _court() {
        const red = this.color === 'red';
        const line = '#1d1a26';
        const main = red ? '#b3262e' : '#23386b';
        const alt = red ? '#23386b' : '#b3262e';
        const gold = '#e0ab3a';
        const skin = '#f6dcc0';
        const hair = { spades: '#3a2a20', clubs: '#6b4423', hearts: '#c98a2e', diamonds: '#a9541f' }[this.suit];
        const s = `stroke="${line}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;

        const face = `
            <path d="M-9 -72V-54H9V-72Z" fill="${skin}" ${s}/>
            <path d="M-19 -104C-19 -78 -11 -66 0 -66C11 -66 19 -78 19 -104Z" fill="${skin}" ${s}/>
            <path d="M-13 -95Q-8 -98 -4 -95M4 -95Q8 -98 13 -95M0 -93L-3 -82H2" fill="none" ${s}/>
            <circle cx="-8" cy="-90" r="2" fill="${line}"/><circle cx="8" cy="-90" r="2" fill="${line}"/>`;
        const mouth = `<path d="M-5 -75Q0 -72 5 -75" fill="none" stroke="#a32b2b" stroke-width="2.6" stroke-linecap="round"/>`;
        const robe = `
            <path d="M-57 2V-28C-55 -48 -38 -56 -16 -60L0 -44L16 -60C38 -56 55 -48 57 -28V2Z" fill="${main}" ${s}/>
            <path d="M-16 -60L0 -44L16 -60L22 -52L9 2H-9L-22 -52Z" fill="${gold}" ${s}/>
            <path d="M-5 -36L0 -43L5 -36L0 -29ZM-5 -16L0 -23L5 -16L0 -9Z" fill="${alt}" ${s} stroke-width="1.2"/>`;
        const cuffs = `<path d="M-48 2L-44 -24M-37 2L-34 -30M48 2L44 -24M37 2L34 -30" fill="none" stroke="${gold}" stroke-width="3.5"/>`;

        const figures = {
            11: `
                <path d="M40 2L46 -138" stroke="${line}" stroke-width="5"/><path d="M40 2L46 -138" stroke="${gold}" stroke-width="2.4"/>
                <path d="M46 -142L36 -122L46 -112L55 -122Z" fill="#cfd6df" ${s}/>
                <path d="M-23 -106C-27 -84 -27 -72 -20 -66H20C27 -72 27 -84 23 -106Z" fill="${hair}" ${s}/>
                ${robe}${cuffs}${face}${mouth}
                <path d="M-26 -103C-30 -122 -14 -131 4 -129C20 -128 29 -117 26 -103Q0 -111 -26 -103Z" fill="${main}" ${s}/>
                <path d="M-27 -101Q0 -111 27 -101L26 -107Q0 -117 -26 -107Z" fill="${gold}" ${s}/>
                <path d="M-18 -116C-38 -124 -46 -136 -43 -143C-31 -141 -18 -132 -12 -120Z" fill="${alt}" ${s}/>`,
            12: `
                <path d="M-22 -112C-36 -92 -34 -62 -27 -48L27 -48C34 -62 36 -92 22 -112Z" fill="${hair}" ${s}/>
                ${robe}${cuffs}${face}
                <path d="M-5 -75Q0 -78 5 -75Q0 -70 -5 -75Z" fill="#b3262e"/>
                <path d="M-20 -100C-18 -112 -8 -113 0 -113C8 -113 18 -112 20 -100C10 -108 -10 -108 -20 -100Z" fill="${hair}" ${s}/>
                <path d="M-22 -112L-27 -134L-12 -123L0 -141L12 -123L27 -134L22 -112Q0 -119 -22 -112Z" fill="${gold}" ${s}/>
                <circle cx="0" cy="-123" r="4" fill="${alt}" ${s} stroke-width="1.2"/>
                <path d="M-14 -52Q0 -42 14 -52" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="0.1 5.5" stroke-linecap="round"/>
                <path d="M-42 -20V-52" stroke="#3f7a45" stroke-width="3.5"/>
                <g fill="${alt}" ${s} stroke-width="1.2"><circle cx="-42" cy="-66" r="5.5"/><circle cx="-49" cy="-58" r="5.5"/><circle cx="-35" cy="-58" r="5.5"/><circle cx="-42" cy="-51" r="5.5"/></g>
                <circle cx="-42" cy="-58" r="4" fill="${gold}"/>`,
            13: `
                <path d="M43 2V-104" stroke="${line}" stroke-width="10"/><path d="M43 2V-104" stroke="#cfd6df" stroke-width="6"/>
                <path d="M31 -50H55" stroke="${line}" stroke-width="9" stroke-linecap="round"/><path d="M31 -50H55" stroke="${gold}" stroke-width="5" stroke-linecap="round"/>
                <path d="M38 -104L43 -118L48 -104Z" fill="#cfd6df" ${s}/>
                <path d="M-23 -108C-29 -88 -28 -72 -22 -64H22C28 -72 29 -88 23 -108Z" fill="${hair}" ${s}/>
                ${robe}${cuffs}${face}
                <path d="M-19 -92C-19 -62 -9 -46 0 -43C9 -46 19 -62 19 -92C14 -80 8 -79 0 -81C-8 -79 -14 -80 -19 -92Z" fill="${hair}" ${s}/>
                <path d="M-5 -73Q0 -70 5 -73" fill="none" stroke="${skin}" stroke-width="2.6" stroke-linecap="round"/>
                <path d="M-24 -104V-136L-12 -124L0 -143L12 -124L24 -136V-104Q0 -112 -24 -104Z" fill="${gold}" ${s}/>
                <path d="M-24 -104V-111Q0 -119 24 -111V-104Q0 -112 -24 -104Z" fill="${alt}" ${s}/>
                <path d="M0 -136V-122M-5 -130H5" ${s}/>`,
        };

        // A nested <svg> clips to its own viewBox, which keeps the two halves apart.
        const half = `<svg x="-59" y="-146" width="118" height="146" viewBox="-59 -146 118 146">${figures[this.rank]}</svg>`;
        const pips = this.rank === 11 ? '' : this._suitAt(82, 47, 24) + this._suitAt(168, 303, 24, true);
        return `
            <rect x="66" y="28" width="118" height="294" rx="5" fill="#fff8e6"/>
            <g transform="translate(125 175)">${half}</g>
            <g transform="translate(125 175) rotate(180)">${half}</g>
            <path d="M66 175H184" stroke="${line}" stroke-width="2"/>
            <rect x="66" y="28" width="118" height="294" rx="5" fill="none" stroke="${red ? '#b3262e' : '#23386b'}" stroke-width="2.5"/>
            ${pips}`;
    }

    static backElement() {
        const el = document.createElement('div');
        el.className = 'card-back';
        return el;
    }
}
