/**
 * Main — runs the game from deal to result as one straight sequence, so each
 * step can only happen once and in order.
 */

(() => {
    const SAVE_KEY = 'trumps-game';
    const game = new Game();
    window.trumpsGame = game; // handy in the console, and used by the browser test

    // Add ?speed=10 to the address to play everything ten times faster.
    const speed = Number(new URLSearchParams(location.search).get('speed')) || 1;
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms / speed));

    /** Run an AI decision, and make it take at least `ms` so people can follow along. */
    async function think(ms, decide) {
        await wait(30); // let the screen update first
        const start = performance.now();
        const choice = decide();
        await wait(ms - (performance.now() - start));
        return choice;
    }

    /** Starting a new game abandons the current one: its next step sees a new run number and stops. */
    let run = 0;
    const ABANDONED = Symbol('abandoned');
    const still = myRun => async promise => {
        const value = await promise;
        if (myRun !== run) throw ABANDONED;
        return value;
    };

    async function playGame(resume) {
        const live = still(++run);
        UI.onPick = null;
        try {
            if (!resume) { game.newGame(); save(); }
            for (;;) {
                await playHand(live);
                if (game.gameWinner) { game.newGame(); save(); }
            }
        } catch (e) {
            if (e !== ABANDONED) throw e;
        }
    }

    async function playHand(live) {
        const me = game.players[0];
        game.startHand();
        UI.clearCenter();
        UI.hideStage();
        UI.renderScores(game.scores);
        UI.renderContract(game);
        UI.renderSeats(game);
        UI.renderHand([]);
        UI.renderHand(me.hand, { deal: true });
        UI.setStatus(`${game.dealer === 0 ? 'You deal' : `${game.players[game.dealer].name} deals`}`);
        UI.layout();
        await live(wait(900));

        // ── Bidding ──
        while (game.phase === 'bidding') {
            const p = game.players[game.turn];
            UI.renderSeats(game);
            let bid;
            if (p.isHuman) {
                // If nothing can beat the standing bid there is nothing to ask.
                bid = game.canOutbid ? await live(UI.askBid(game)) : null;
            } else {
                UI.showAuction(game);
                UI.setStatus(`${p.name} is bidding`);
                bid = await live(think(900, () => AI.decideBid(game, p.index)));
            }
            game.placeBid(p.index, bid);
            UI.showAuction(game);
        }
        UI.renderSeats(game);
        UI.setStatus('');
        await live(wait(900));

        // ── Trump, then kitty ──
        const winner = game.players[game.bidWinner];
        UI.hideStage();
        UI.announce(winner.isHuman ? 'You won the bid' : `${winner.name} won the bid`,
            bidText(game.currentBid), `${winner.isHuman || winner.index === 2 ? 'Your team needs' : 'They need'} ${game.needed} packs`);
        await live(wait(2000));

        if (winner.isHuman) {
            UI.clearCenter();
            game.declareTrump(await live(UI.askTrump(game)));
            UI.renderHand(me.hand);
            const taken = await live(UI.askKitty(game));
            game.takeKitty(taken);
            if (game.phase === 'discard') game.discard(await live(UI.askDiscard(game, taken)));
            UI.hideStage();
        } else {
            UI.setStatus(`${winner.name} is choosing trump`);
            game.declareTrump(await live(think(900, () => AI.chooseTrump(game, winner.index))));
            UI.renderHand(me.hand);
            UI.announce(`${winner.name} names trump`, suitIcon(game.trumpSuit), `${SUIT_NAMES[game.trumpSuit]}, ${game.direction}`);
            UI.setStatus('');
            await live(wait(1500));
            UI.setStatus(`${winner.name} picks up the kitty`);
            game.takeKitty(game.kitty.slice());
            UI.renderSeats(game);
            game.discard(await live(think(1000, () => AI.chooseDiscards(game, winner.index))));
            UI.setStatus('');
        }

        // ── Play ──
        UI.clearCenter();
        UI.renderContract(game);
        UI.renderHand(me.hand);
        UI.layout();
        let result = null;
        while (!result) {
            const p = game.players[game.turn];
            UI.renderSeats(game);
            let card;
            if (p.isHuman) {
                card = await live(UI.askCard(game));
            } else {
                UI.setStatus(`${p.name}’s turn`);
                card = await live(think(650, () => AI.chooseCard(game, p.index)));
            }
            const complete = game.playCard(p.index, card);
            if (p.isHuman) UI.renderHand(me.hand);
            UI.showPlayed(p, card);
            UI.markBest(game.players[game.packLeader]);
            UI.renderSeats(game);
            if (!complete) continue;

            await live(wait(550));
            const { winner: w, result: r } = game.resolvePack();
            result = r;
            UI.setStatus(w === 0 ? 'You win the pack' : `${game.players[w].name} wins the pack`);
            if (!r) UI.renderContract(game);
            await live(wait(900));
            UI.sweepTo(game.players[w]);
            await live(wait(380));
            UI.clearCenter();
        }

        // ── Result ──
        UI.renderScores(game.scores);
        UI.renderSeats(game);
        UI.setStatus('');
        const finished = result.gameWinner;
        game.advanceDealer();
        save(finished);
        await live(UI.showResult(game, result));
        UI.renderContract(game);
    }

    // ─── Saving between visits (score and dealer only) ────

    function save(finished) {
        try {
            if (finished) localStorage.removeItem(SAVE_KEY);
            else localStorage.setItem(SAVE_KEY, JSON.stringify({ scores: game.scores, dealer: game.dealer, handsPlayed: game.handsPlayed }));
        } catch { /* private browsing: play on without saving */ }
    }

    function load() {
        try {
            const s = JSON.parse(localStorage.getItem(SAVE_KEY));
            const ok = s && ['ns', 'ew'].every(t => Number.isInteger(s.scores[t]) && s.scores[t] >= 0 && s.scores[t] < WIN_TARGET)
                && [0, 1, 2, 3].includes(s.dealer);
            if (!ok) return false;
            game.scores = { ns: s.scores.ns, ew: s.scores.ew };
            game.dealer = s.dealer;
            game.handsPlayed = Number(s.handsPlayed) || 0;
            return true;
        } catch { return false; }
    }

    // ─── Rules button ─────────────────────────────────────

    $('help-btn').onclick = async () => {
        if (await UI.showRules() === 'new') playGame(false);
    };

    // ─── Green bottles ────────────────────────────────────

    let drinks = 0;
    function setDrinks(n) {
        drinks = n;
        document.documentElement.style.setProperty('--drunk', n);
        document.body.classList.toggle('drunk', n > 0);
        $('drink-count').textContent = n || '';
        $('sober-btn').hidden = n === 0;
    }
    $('drink-btn').onclick = () => setDrinks(Math.min(10, drinks + 1));
    $('sober-btn').onclick = () => setDrinks(0);

    // ─── Start ────────────────────────────────────────────

    UI.initHand();
    new ResizeObserver(() => UI.layout()).observe($('table'));
    playGame(load());
})();
