// Letter Market — tuning constants: prices, round length, scoring, tiers.
// One place for every number the market and the game rules use.

export const GAME_TITLE = 'Letter Market';
export const TAGLINE = 'Buy low. Spell high.';

// A round lasts this many selling days.
export const DAYS_PER_ROUND = 10;
// Tiles in the player's hand.
export const HAND_SIZE = 7;
// Shortest word the market will buy.
export const MIN_WORD_LENGTH = 3;
// Coins needed to beat the market. A greedy price-first player banks just
// under this in ten days; a player who holds rumoured letters beats it.
export const TARGET_COINS = 100;
// Cost of swapping three tiles for fresh ones (once per day at most).
export const SWAP_COST = 2;
export const SWAP_TILE_COUNT = 3;

// Base price of each letter, in coins. Common letters are cheap, rare ones dear.
export const BASE_PRICES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

// How often each letter appears in the tile bag (rough English frequency).
export const BAG_WEIGHTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4,
  M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1,
  Y: 2, Z: 1,
};

// Length bonus: each letter past the third adds 15% to the word's value.
export const LENGTH_BONUS_PER_EXTRA_LETTER = 0.15;
// A word that uses the spiked (hot) letter earns this flat bonus.
export const HOT_LETTER_BONUS = 5;
// The spike multiplier applied to a letter's price on its hot day.
export const SPIKE_MULTIPLIER = 2;
// How much of a sold letter's price is wiped out by the crash (40% off).
export const CRASH_FRACTION = 0.4;
// Random drift applied to unsold letters after each sale: -1, 0 or +1.
export const DRIFT_STEPS = [-1, 0, 1];
// Prices never leave this range.
export const MIN_PRICE = 1;
export const MAX_PRICE = 12;

// End-of-round grades, best first.
export const TIERS = [
  { min: 130, name: 'MARKET MOGUL', blurb: 'You own the market. The stallholders whisper your name.' },
  { min: 100, name: 'MASTER TRADER', blurb: 'Target beaten — you sold high and bought low all week.' },
  { min: 70, name: 'SHOPKEEPER', blurb: 'A tidy profit. The stall stays open another season.' },
  { min: 40, name: 'STREET VENDOR', blurb: 'You made rent. Barely. Sharper timing next round!' },
  { min: 0, name: 'WINDOW SHOPPER', blurb: 'The market ate your lunch. Watch the ticker and try again!' },
];
