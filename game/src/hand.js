// Letter Market — the tile rack: the letter bag, the player's hand, and the
// draw rules that keep a hand playable (always at least two vowels).

import { BAG_WEIGHTS, HAND_SIZE } from './config.js';
import { freshTile } from './market.js';

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

/** A small deterministic RNG (mulberry32) so screenshot presets are stable. */
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick an integer in [0, n) from a rng function. */
export function pickIndex(rng, n) {
  return Math.floor(rng() * n);
}

/** The full tile bag as a flat list of letters, weighted by frequency. */
export function buildBag() {
  const bag = [];
  for (const [letter, weight] of Object.entries(BAG_WEIGHTS)) {
    for (let i = 0; i < weight; i++) bag.push(letter);
  }
  return bag;
}

/** Draw one random letter from the bag. */
export function drawLetter(bag, rng) {
  return bag[pickIndex(rng, bag.length)];
}

/** Count the vowels in a hand of tiles. */
export function countVowels(tiles) {
  return tiles.filter((tile) => VOWELS.has(tile.letter)).length;
}

/**
 * Deal a fresh hand of HAND_SIZE tiles, re-rolling consonants until the hand
 * holds at least two vowels, so the player can always build a word. The
 * guard caps the re-rolls; with 12 E's and 9 A's in the bag it never binds.
 */
export function dealHand(bag, rng) {
  const tiles = [];
  for (let i = 0; i < HAND_SIZE; i++) tiles.push(freshTile(drawLetter(bag, rng)));
  let guard = 0;
  while (countVowels(tiles) < 2 && guard < 50) {
    guard++;
    const slot = pickIndex(rng, tiles.length);
    if (!VOWELS.has(tiles[slot].letter)) {
      tiles[slot] = freshTile(drawLetter(bag, rng));
    }
  }
  return tiles;
}

/**
 * Replace the tiles at the given slots with fresh draws, keeping the vowel
 * guarantee: if the swap would leave fewer than two vowels, re-roll.
 */
export function refillSlots(tiles, slots, bag, rng) {
  const next = tiles.slice();
  for (const slot of slots) next[slot] = freshTile(drawLetter(bag, rng));
  let guard = 0;
  while (countVowels(next) < 2 && guard < 50) {
    guard++;
    const slot = pickIndex(rng, next.length);
    if (!VOWELS.has(next[slot].letter)) next[slot] = freshTile(drawLetter(bag, rng));
  }
  return next;
}
