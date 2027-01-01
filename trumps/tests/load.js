/** Load the browser scripts into a sandbox so the rules and AI can run under Node. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

module.exports = function load() {
    const context = vm.createContext({ console });
    for (const file of ['card', 'deck', 'player', 'game', 'ai']) {
        const full = path.join(__dirname, '..', 'js', `${file}.js`);
        vm.runInContext(fs.readFileSync(full, 'utf8'), context, { filename: full });
    }
    return vm.runInContext('({ SUITS, RANKS, Card, Deck, Player, Game, AI, MAX_BID })', context);
};
