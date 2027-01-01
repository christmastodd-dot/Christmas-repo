/**
 * Plays the real page in Chromium at several screen sizes and checks the layout
 * after every step. Needs Playwright. Run with: node --test trumps/tests/browser.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { chromium } = require('playwright');

const PAGE = `file://${path.join(__dirname, '..', 'index.html')}?speed=40`;
const SCREENS = {
    'small phone': [360, 640, true],
    'phone': [390, 844, true],
    'phone on its side': [844, 390, true],
    'small phone on its side': [667, 375, true],
    'tablet': [768, 1024, true],
    'laptop': [1280, 720, false],
};

/** Everything must be on screen, and each hand card must cover the one to its left. */
function inspect() {
    const problems = [];
    for (const el of document.querySelectorAll('.card, .card-back, .nameplate, .btn, .tool, #status')) {
        const r = el.getBoundingClientRect();
        if (!r.width || el.closest('.played') || el.closest('dialog')) continue;
        if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
            problems.push(`off screen: ${el.className || el.id} ${el.textContent.trim().slice(0, 12)}`);
        }
    }
    const stage = document.getElementById('stage');
    if (!stage.hidden && stage.scrollHeight > stage.clientHeight + 1) problems.push('panel does not fit above the hand');

    const cards = [...document.querySelectorAll('#hand .card')];
    for (let i = 1; i < cards.length && !document.querySelector('dialog[open]'); i++) {
        const r = cards[i].getBoundingClientRect();
        const prev = cards[i - 1].getBoundingClientRect();
        if (r.left >= prev.right) continue;
        const hit = document.elementFromPoint(r.left + 4, r.top + r.height / 2);
        if (!hit || hit.closest('.card') !== cards[i]) problems.push(`card ${i} is not on top of card ${i - 1}`);
    }
    return problems;
}

test.describe('full games in the browser', { concurrency: 3 }, () => {
for (const [name, [width, height, touch]] of Object.entries(SCREENS)) {
    test(`plays three hands on a ${name}`, { timeout: 60000 }, async () => {
        const browser = await chromium.launch();
        try {
            const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
            const page = await context.newPage();
            const errors = [];
            page.on('pageerror', e => errors.push(e.message));
            await page.goto(PAGE);
            await page.evaluate(() => Object.assign(AI.settings, { playSamples: 10, bidSamples: 10 }));
            const press = async (selector, opts) => (touch
                ? page.locator(selector).first().tap(opts) : page.locator(selector).first().click(opts));

            const seen = new Set();
            for (let hands = 0; hands < 3;) {
                const step = await (await page.waitForFunction(() => {
                    if (document.querySelector('dialog[open]')) return 'result';
                    if (document.getElementById('bid-btn')) return 'bid';
                    if (document.querySelector('#stage .row .card[aria-pressed]')) return 'kitty';
                    if (document.querySelector('.suits')) return 'trump';
                    if (UI.onPick) return document.querySelector('#stage:not([hidden])') ? 'discard' : 'play';
                    return null;
                })).jsonValue();
                if (step === 'kitty' || step === 'discard') {
                    assert.ok(await page.evaluate(() => trumpsGame.trumpSuit), 'trump is named before the kitty is shown');
                }
                seen.add(step);
                await page.waitForTimeout(step === 'play' ? 0 : 350); // let the deal animation finish
                assert.deepEqual(await page.evaluate(inspect), [], `during ${step}`);

                const corner = { position: { x: 6, y: 40 } };
                if (step === 'bid') {
                    await press('.bids .btn:not([disabled])');
                    await press('#bid-btn');
                } else if (step === 'kitty') {
                    await press('#stage .row .card');       // leave one card behind
                    await press('#stage .btn.primary');
                } else if (step === 'discard') {
                    const full = await page.evaluate(() => document.querySelectorAll('.slot').length === 0);
                    await press(full ? '#stage .btn.primary' : '#hand .card:nth-child(5)', full ? {} : corner);
                } else if (step === 'trump') {
                    await press('.suits .btn');
                } else if (step === 'play') {
                    const before = await page.evaluate(() => trumpsGame.players[0].hand.length);
                    await press('#hand .card:not(.off)', corner);
                    assert.equal(await page.evaluate(() => trumpsGame.players[0].hand.length), before - 1);
                } else {
                    hands++;
                    await press('dialog [data-act]');
                }
            }
            assert.deepEqual(errors, []);
            assert.ok(['bid', 'play', 'result'].every(s => seen.has(s)), [...seen].join());
        } finally {
            await browser.close();
        }
    });
}
});
