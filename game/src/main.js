// Letter Market — bootstrap: build the game, wire the screen actions, draw
// the first frame, and honour the screenshot / self-test query params.
// A plain browser game: no build step, no network, no libraries.

import { createGame, startRound } from './game.js';
import { renderAll } from './render.js';
import { bindInput } from './input.js';
import { applyShot, queryParam, runSelfTest } from './shots.js';

const seedParam = queryParam('seed');
const seed = seedParam === null ? null : Number(seedParam) || 1;
const game = createGame(seed);

// The how-to card remembers which screen it came from, so closing it returns.
let returnScreen = 'playing';
const hooks = {
  startRound() {
    startRound(game);
    renderAll(game);
  },
  playAgain() {
    startRound(game);
    renderAll(game);
  },
  showHowto() {
    returnScreen = game.screen === 'howto' ? returnScreen : game.screen;
    game.screen = 'howto';
    renderAll(game);
  },
  closeOverlay() {
    game.screen = returnScreen === 'howto' ? 'playing' : returnScreen;
    renderAll(game);
  },
};

bindInput(game, hooks);

const shot = queryParam('shot');
if (shot !== null) {
  if (shot !== 'start' && shot !== 'play' && shot !== 'end') {
    console.log(`[Letter Market] unknown shot=${shot}; showing the start card`);
  }
  const note = applyShot(game, shot, seed ?? 1);
  console.log(`[Letter Market] ${note}`);
}
renderAll(game);

if (queryParam('selftest') !== null) {
  const results = runSelfTest();
  console.log(`[Letter Market] SELFTEST ${results.filter((r) => r.pass).length}/${results.length}`);
}
