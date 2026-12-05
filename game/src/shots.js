// Letter Market — screenshot presets and the headless self-test.
// `?shot=start|play|end&seed=N` puts the game into a fixed, deterministic
// state for screenshots. `?selftest=1` runs the rule checks below and writes
// PASS/FAIL lines into the page, so a headless browser can read them.
// Nothing here changes the game a player sees; it only drives it.

import { DAYS_PER_ROUND } from './config.js';
import { DICTIONARY, WORD_COUNT, isWord } from './words.js';
import {
  createGame,
  pickLetter,
  sellWord,
  startRound,
  swapTiles,
} from './game.js';
import { priceWord } from './market.js';

export function queryParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

/**
 * Find a word the current hand can spell: any dictionary word whose letters
 * are a sub-multiset of the hand's letters. Prefers longer, dearer words.
 */
export function findSellableWord(game) {
  const counts = {};
  for (const tile of game.hand) counts[tile.letter] = (counts[tile.letter] ?? 0) + 1;
  const prices = {};
  for (const tile of game.hand) prices[tile.letter] = tile.price;
  let best = null;
  let bestScore = -1;
  for (const word of DICTIONARY) {
    if (word.length > game.hand.length) continue;
    const need = {};
    let ok = true;
    for (const letter of word) {
      need[letter] = (need[letter] ?? 0) + 1;
      if (need[letter] > (counts[letter] ?? 0)) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const score = [...word].reduce((sum, letter) => sum + (prices[letter] ?? 1), 0) + word.length * 2;
    if (score > bestScore) {
      bestScore = score;
      best = word;
    }
  }
  return best;
}

/** Play one whole round by always selling the best word the hand allows. */
function simulateRound(seed) {
  const game = createGame(seed);
  startRound(game);
  for (let day = 1; day <= DAYS_PER_ROUND; day++) {
    let word = findSellableWord(game);
    if (word === null) {
      if (game.coins >= 2) swapTiles(game);
      word = findSellableWord(game);
    }
    if (word === null) return null; // this seed dealt an unplayable hand
    for (const letter of word) {
      const error = pickLetter(game, letter);
      if (error !== null) return null;
    }
    const result = sellWord(game);
    if (!result.ok) return null;
  }
  return game.screen === 'end' ? game : null;
}

/**
 * Put `game` into the named screenshot state. Returns a note for the log.
 * Tries seeds in order until the state is reachable, so the shot is stable.
 */
export function applyShot(game, shot, seed) {
  const base = seed ?? 1;
  if (shot === 'play') {
    for (let attempt = 0; attempt < 60; attempt++) {
      const trial = createGame(base + attempt);
      startRound(trial);
      const first = findSellableWord(trial);
      if (first === null) continue;
      for (const letter of first) pickLetter(trial, letter);
      const sold = sellWord(trial);
      if (!sold.ok) continue;
      const second = findSellableWord(trial);
      if (second === null) continue;
      for (const letter of second) pickLetter(trial, letter);
      Object.assign(game, trial);
      return `shot=play ready (seed ${base + attempt}): sold ${first}, building ${second}`;
    }
    return 'shot=play: no seed in 60 tries gave a playable second word';
  }
  if (shot === 'end') {
    for (let attempt = 0; attempt < 60; attempt++) {
      const finished = simulateRound(base + attempt);
      if (finished !== null) {
        Object.assign(game, finished);
        return `shot=end ready (seed ${base + attempt}): $${finished.coins}, ${finished.tier.name}`;
      }
    }
    return 'shot=end: no seed in 60 tries finished a round';
  }
  return 'shot=start: the how-to-play card';
}

// ---- self-test ----

function check(name, pass, detail) {
  return { name, pass: Boolean(pass), detail: detail ?? '' };
}

export function runSelfTest() {
  const results = [];
  results.push(check('dictionary loads', WORD_COUNT > 500, `${WORD_COUNT} words`));
  results.push(check('CAT is a word', isWord('CAT') === true));
  results.push(check('ZZZ is not a word', isWord('ZZZ') === false));
  results.push(check('two-letter words refused', isWord('AT') === false));

  const receipt = priceWord([
    { letter: 'C', price: 3 },
    { letter: 'A', price: 1 },
    { letter: 'T', price: 1 },
  ]);
  results.push(check('pricing sums letters', receipt.total === 5, `CAT = $${receipt.total}`));
  const plainQuit = priceWord([
    { letter: 'Q', price: 10 },
    { letter: 'U', price: 1 },
    { letter: 'I', price: 1 },
    { letter: 'T', price: 1 },
  ]);
  results.push(
    check('plain tiles earn no hot bonus', plainQuit.hotBonus === 0 && plainQuit.total === 15, `QUIT = $${plainQuit.total}`),
  );
  const hot = priceWord([
    { letter: 'Q', price: 10, hot: true },
    { letter: 'U', price: 1 },
    { letter: 'I', price: 1 },
    { letter: 'T', price: 1 },
  ]);
  results.push(
    check('spiked tile earns the hot bonus', hot.hotBonus === 5 && hot.total === 20, `QUIT hot = $${hot.total}`),
  );

  // A full round must always be winnable: 200 fresh deals each hold 2+ vowels.
  let vowelOk = true;
  for (let seed = 1; seed <= 200; seed++) {
    const probe = createGame(seed);
    const vowels = probe.hand.filter((tile) => 'AEIOU'.includes(tile.letter)).length;
    if (vowels < 2) vowelOk = false;
  }
  results.push(check('every deal holds 2+ vowels', vowelOk, '200 seeds'));

  // Selling rules: too short and invented words are refused, real words sell.
  const game = createGame(7);
  startRound(game);
  const word = findSellableWord(game);
  results.push(check('a sellable word exists', word !== null, word ?? 'none'));
  if (word !== null) {
    for (const letter of word) pickLetter(game, letter);
    const sold = sellWord(game);
    results.push(check('real word sells', sold.ok === true, sold.ok ? `$${sold.receipt.total}` : sold.error));
    results.push(check('coins banked', game.coins === sold.receipt.total, `$${game.coins}`));
    results.push(check('day advanced', game.day === 2, `day ${game.day}`));
    results.push(check('rumour set for tomorrow', game.rumorLetter !== null, game.rumorLetter ?? 'none'));
  }

  // Swap: costs $2, once a day, and replaces tiles.
  const swapGame = createGame(11);
  startRound(swapGame);
  swapGame.coins = 10;
  const before = swapGame.hand.map((tile) => tile.letter).join('');
  const swapped = swapTiles(swapGame);
  const after = swapGame.hand.map((tile) => tile.letter).join('');
  results.push(check('swap spends $2', swapped.ok && swapGame.coins === 8, `$${swapGame.coins}`));
  results.push(check('swap changes tiles', before !== after, `${before} -> ${after}`));
  results.push(check('swap is once a day', swapTiles(swapGame).ok === false));

  // A simulated round finishes with a grade.
  const finished = simulateRound(3);
  results.push(check('full round completes', finished !== null, finished === null ? 'no seed' : `$${finished.coins}`));
  if (finished !== null) {
    results.push(check('round ends on the end screen', finished.screen === 'end'));
    results.push(check('round grades a tier', typeof finished.tier?.name === 'string', finished.tier?.name ?? ''));
    results.push(check('ten sales recorded', finished.sales.length === 10, `${finished.sales.length} sales`));
  }

  const passed = results.filter((r) => r.pass).length;
  const div = document.createElement('div');
  div.id = 'selftest';
  div.style.cssText = 'position:fixed;left:0;top:0;background:#fff;color:#000;z-index:99;font:14px monospace;white-space:pre;';
  div.textContent = [`SELFTEST ${passed}/${results.length}`, ...results.map((r) => `${r.pass ? 'PASS' : 'FAIL'} ${r.name}${r.detail ? ` — ${r.detail}` : ''}`)].join('\n');
  document.body.appendChild(div);
  document.title = `SELFTEST ${passed}/${results.length}`;
  return results;
}
