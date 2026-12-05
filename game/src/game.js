// Letter Market — the game itself: screens, days, building and selling words,
// swapping tiles, and the end-of-round grade. No DOM here; render.js draws
// whatever this state says, and input.js feeds it player moves.

import {
  DAYS_PER_ROUND,
  HAND_SIZE,
  MIN_WORD_LENGTH,
  SWAP_COST,
  SWAP_TILE_COUNT,
  TARGET_COINS,
  TIERS,
} from './config.js';
import { isWord } from './words.js';
import { moveMarket, pickRumorLetter, priceWord } from './market.js';
import { buildBag, dealHand, makeRng, pickIndex, refillSlots } from './hand.js';

export const SCREENS = ['start', 'playing', 'howto', 'end'];

/**
 * A fresh game. `seed` makes the shuffle deterministic (screenshot presets
 * and tests pass one); a live game seeds from the clock.
 */
export function createGame(seed) {
  const rng = makeRng(seed ?? ((Date.now() % 2147483647) + 1));
  const bag = buildBag();
  return {
    rng,
    bag,
    screen: 'start',
    day: 1,
    coins: 0,
    hand: dealHand(bag, rng),
    built: [], // { slot, letter, price } in the order the player picked them
    hotLetter: null, // the letter spiking today (already priced into the hand)
    rumorLetter: null, // the letter the ticker says will spike tomorrow
    swappedToday: false,
    lastReceipt: null,
    log: [],
    sales: [],
    bestWord: null,
    bestSale: 0,
    muted: false,
  };
}

/** The word currently on the counter, as a string. */
export function builtWord(game) {
  return game.built.map((tile) => tile.letter).join('');
}

/** The tiles spelling the word on the counter (for pricing and receipts). */
export function builtTiles(game) {
  return game.built.map((picked) => ({ letter: picked.letter, price: picked.price, hot: picked.hot }));
}

/** What the word on the counter would sell for right now, or null if too short. */
export function previewSale(game) {
  if (game.built.length < MIN_WORD_LENGTH) return null;
  return priceWord(builtTiles(game));
}

/** Pick a tile from the hand onto the counter. Returns an error string or null. */
export function pickTile(game, slot) {
  if (game.screen !== 'playing') return 'The round has not started yet.';
  if (slot < 0 || slot >= game.hand.length) return 'No such tile.';
  if (game.built.some((picked) => picked.slot === slot)) return 'That tile is already on the counter.';
  if (game.built.length >= HAND_SIZE) return 'The counter is full.';
  const tile = game.hand[slot];
  // The spiked state travels with the tile: only a tile that itself spiked
  // earns the hot-letter bonus when it is sold.
  game.built.push({ slot, letter: tile.letter, price: tile.price, hot: tile.hot });
  return null;
}

/**
 * Pick the first unused tile spelling this letter (keyboard play). A spiked
 * tile is preferred over a plain one of the same letter, then the dearest.
 */
export function pickLetter(game, letter) {
  const wanted = letter.toUpperCase();
  const candidates = game.hand
    .map((tile, index) => ({ tile, index }))
    .filter(
      ({ tile, index }) =>
        tile.letter === wanted && !game.built.some((picked) => picked.slot === index),
    )
    .sort((a, b) => Number(b.tile.hot) - Number(a.tile.hot) || b.tile.price - a.tile.price);
  if (candidates.length === 0) return `No ${wanted} tile left in your hand.`;
  return pickTile(game, candidates[0].index);
}

/** Take the last tile off the counter. */
export function unpickLast(game) {
  game.built.pop();
}

/** Clear the counter. */
export function clearBuilt(game) {
  game.built = [];
}

/**
 * Sell the word on the counter. On success the market moves, the day
 * advances (or the round ends), and the receipt is stored for the panel.
 * Returns { ok: true, receipt } or { ok: false, error }.
 */
export function sellWord(game) {
  if (game.screen !== 'playing') return { ok: false, error: 'The round has not started yet.' };
  const word = builtWord(game);
  if (game.built.length < MIN_WORD_LENGTH) {
    return { ok: false, error: `Too short — the market only buys words of ${MIN_WORD_LENGTH}+ letters.` };
  }
  if (!isWord(word)) {
    return { ok: false, error: `“${word}” is not in the market dictionary — no sale.` };
  }
  const receipt = priceWord(builtTiles(game));
  receipt.word = word;
  game.coins += receipt.total;
  game.sales.push({ word, total: receipt.total, day: game.day });
  if (receipt.total > game.bestSale) {
    game.bestSale = receipt.total;
    game.bestWord = word;
  }
  game.lastReceipt = receipt;
  game.log.unshift(`Day ${game.day}: sold ${word} for $${receipt.total}.`);
  game.log = game.log.slice(0, 8);

  const soldSlots = game.built.map((picked) => picked.slot);
  const soldLetters = game.built.map((picked) => picked.letter);
  clearBuilt(game);
  advanceDay(game, soldSlots, soldLetters);
  return { ok: true, receipt };
}

/**
 * The market's end-of-day update: refill the sold slots, crash the sold
 * letters still in hand, drift the rest, apply the rumoured spike, then
 * rumour the next spike. Called after every sale.
 */
export function advanceDay(game, soldSlots, soldLetters) {
  const pick = (n) => pickIndex(game.rng, n);
  // Fresh stock for the sold slots, at base prices.
  game.hand = refillSlots(game.hand, soldSlots, game.bag, game.rng);
  // Sold letters crash, the rest drift one step. The old spike is spent.
  game.hand = moveMarket(game.hand, soldLetters, null, pick);
  game.hotLetter = null;
  // The round ends after the last day's sale — no tomorrow to rumour.
  if (game.day >= DAYS_PER_ROUND) {
    game.day = DAYS_PER_ROUND;
    endRound(game);
    return;
  }
  // Yesterday's rumour spikes today, if the player held the letter.
  if (game.rumorLetter !== null) {
    const spiked = game.hand.some((tile) => tile.letter === game.rumorLetter);
    if (spiked) {
      game.hotLetter = game.rumorLetter;
      game.hand = game.hand.map((tile) =>
        tile.letter === game.hotLetter
          ? { ...tile, price: Math.min(12, tile.price * 2), trend: tile.price, hot: true }
          : tile,
      );
      game.log.unshift(`🔥 ${game.hotLetter} SPIKED ×2 — sell it while it is hot!`);
    } else {
      game.log.unshift(`The rumoured ${game.rumorLetter} never showed — you sold it yesterday.`);
    }
    game.log = game.log.slice(0, 8);
  }
  // Rumour the next spike, from a letter actually in the new hand.
  const candidates = game.hand.filter((tile) => tile.letter !== game.hotLetter);
  game.rumorLetter = pickRumorLetter(candidates.length > 0 ? candidates : game.hand, pick);
  game.day += 1;
  game.swappedToday = false;
}

/**
 * Swap three unused tiles for fresh ones. Costs SWAP_COST coins, once a day.
 * Returns { ok: true } or { ok: false, error }.
 */
export function swapTiles(game) {
  if (game.screen !== 'playing') return { ok: false, error: 'The round has not started yet.' };
  if (game.swappedToday) return { ok: false, error: 'One swap a day — the stall needs its stock.' };
  if (game.coins < SWAP_COST) return { ok: false, error: `Swapping costs $${SWAP_COST} — you have $${game.coins}.` };
  const freeSlots = game.hand
    .map((tile, index) => index)
    .filter((index) => !game.built.some((picked) => picked.slot === index));
  if (freeSlots.length < SWAP_TILE_COUNT) {
    return { ok: false, error: 'Not enough free tiles to swap — clear the counter first.' };
  }
  game.coins -= SWAP_COST;
  const chosen = freeSlots.slice();
  for (let i = chosen.length - 1; i > 0; i--) {
    const j = pickIndex(game.rng, i + 1);
    [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
  }
  game.hand = refillSlots(game.hand, chosen.slice(0, SWAP_TILE_COUNT), game.bag, game.rng);
  game.swappedToday = true;
  game.log.unshift(`Swapped 3 tiles for $${SWAP_COST}.`);
  game.log = game.log.slice(0, 8);
  return { ok: true };
}

/** Start a round: fresh hand, first rumour, screen to playing. */
export function startRound(game) {
  game.screen = 'playing';
  game.day = 1;
  game.coins = 0;
  game.hand = dealHand(game.bag, game.rng);
  game.built = [];
  game.hotLetter = null;
  game.rumorLetter = pickRumorLetter(game.hand, (n) => pickIndex(game.rng, n));
  game.swappedToday = false;
  game.lastReceipt = null;
  game.log = [`Day 1: the market opens. Rumour says ${game.rumorLetter} spikes tomorrow.`];
  game.sales = [];
  game.bestWord = null;
  game.bestSale = 0;
}

/** Close the round and grade the player. */
export function endRound(game) {
  game.screen = 'end';
  game.tier = tierFor(game.coins);
  game.beatTarget = game.coins >= TARGET_COINS;
}

/** The grade for a final coin total, best first. */
export function tierFor(coins) {
  for (const tier of TIERS) {
    if (coins >= tier.min) return tier;
  }
  return TIERS[TIERS.length - 1];
}
