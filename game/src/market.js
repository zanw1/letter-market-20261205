// Letter Market — the pricing engine: what each letter costs, and how the
// market moves after every sale. Pure functions over plain data, no DOM here,
// so the same rules can be tested headlessly.

import {
  BASE_PRICES,
  CRASH_FRACTION,
  DRIFT_STEPS,
  HOT_LETTER_BONUS,
  LENGTH_BONUS_PER_EXTRA_LETTER,
  MAX_PRICE,
  MIN_PRICE,
  MIN_WORD_LENGTH,
  SPIKE_MULTIPLIER,
} from './config.js';

/** The base price of a letter, before any market movement. */
export function basePrice(letter) {
  return BASE_PRICES[letter.toUpperCase()] ?? 1;
}

/** A fresh tile: a letter priced at its base value, with no trend yet. */
export function freshTile(letter) {
  return { letter: letter.toUpperCase(), price: basePrice(letter), trend: 0, hot: false };
}

/**
 * Price a word from the tiles that spell it. A tile earns the hot-letter
 * bonus only when that tile itself spiked — a plain tile of a spiking
 * letter does not. Returns the receipt lines, the length bonus, the
 * hot-letter bonus and the total, so the receipt panel can itemise every coin.
 */
export function priceWord(tiles) {
  const lines = tiles.map((tile) => ({
    letter: tile.letter,
    price: tile.price,
    hot: tile.hot === true,
  }));
  const lettersSum = lines.reduce((sum, line) => sum + line.price, 0);
  const extra = Math.max(0, tiles.length - MIN_WORD_LENGTH);
  const lengthBonus = Math.round(lettersSum * LENGTH_BONUS_PER_EXTRA_LETTER * extra);
  const usesHot = lines.some((line) => line.hot);
  const hotBonus = usesHot ? HOT_LETTER_BONUS : 0;
  return { lines, lettersSum, lengthBonus, hotBonus, total: lettersSum + lengthBonus + hotBonus };
}

/** Keep a price inside the market's floor and ceiling. */
export function clampPrice(price) {
  return Math.max(MIN_PRICE, Math.min(MAX_PRICE, Math.round(price)));
}

/**
 * Move the market after a sale.
 * - Letters just sold crash: their price loses CRASH_FRACTION (they flooded
 *   the market with supply), bottoming out at the floor.
 * - Every other tile drifts one step: -1, 0 or +1.
 * - The letter the ticker rumoured yesterday spikes: its price doubles.
 * `pick` is a function that returns a random integer in [0, n).
 * Returns the new tiles (fresh objects) and the per-tile trends for display.
 */
export function moveMarket(tiles, soldLetters, hotLetter, pick) {
  const sold = new Set(soldLetters.map((letter) => letter.toUpperCase()));
  return tiles.map((tile) => {
    let price = tile.price;
    let trend = 0;
    if (sold.has(tile.letter)) {
      const next = clampPrice(price * (1 - CRASH_FRACTION));
      trend = next - price;
      price = next;
    } else {
      const drift = DRIFT_STEPS[pick(DRIFT_STEPS.length)];
      const next = clampPrice(price + drift);
      trend = next - price;
      price = next;
    }
    if (hotLetter !== null && tile.letter === hotLetter) {
      const next = clampPrice(price * SPIKE_MULTIPLIER);
      trend = next - tile.price;
      price = next;
    }
    return { letter: tile.letter, price, trend, hot: hotLetter !== null && tile.letter === hotLetter };
  });
}

/**
 * Choose tomorrow's rumoured letter: one of the letters currently in the
 * hand, picked at random, so the rumour is always actionable.
 */
export function pickRumorLetter(tiles, pick) {
  if (tiles.length === 0) return null;
  return tiles[pick(tiles.length)].letter;
}
