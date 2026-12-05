// Letter Market — input: mouse clicks on tiles and buttons, plus keyboard
// play (type letters, Enter to sell, Backspace to undo, ? for help).
// Every move is validated by game.js; this file only translates gestures.

import { clearBuilt, pickLetter, pickTile, sellWord, swapTiles, unpickLast } from './game.js';
import { renderAll, setFeedback } from './render.js';
import { playError, playPick, playRoundEnd, playSell } from './sound.js';

/** Wire all input handlers. `hooks` carries the screen actions main.js owns. */
export function bindInput(game, hooks) {
  const handEl = document.getElementById('hand');

  handEl.addEventListener('click', (event) => {
    const tileEl = event.target.closest('.tile');
    if (tileEl === null) return;
    const error = pickTile(game, Number(tileEl.dataset.slot));
    if (error !== null) {
      setFeedback(error, 'err');
      playError(game);
      return;
    }
    setFeedback('', '');
    playPick(game);
    renderAll(game);
  });

  document.getElementById('btn-sell').addEventListener('click', () => trySell(game));
  document.getElementById('btn-clear').addEventListener('click', () => {
    clearBuilt(game);
    setFeedback('', '');
    renderAll(game);
  });
  document.getElementById('btn-swap').addEventListener('click', () => {
    const result = swapTiles(game);
    if (!result.ok) {
      setFeedback(result.error, 'err');
      playError(game);
      return;
    }
    setFeedback('Swapped 3 tiles for fresh stock.', 'ok');
    playPick(game);
    renderAll(game);
  });
  document.getElementById('btn-how').addEventListener('click', () => hooks.showHowto());
  document.getElementById('btn-mute').addEventListener('click', () => {
    game.muted = !game.muted;
    renderAll(game);
  });

  document.getElementById('overlay').addEventListener('click', (event) => {
    const id = event.target.id;
    if (id === 'overlay-start') hooks.startRound();
    else if (id === 'overlay-close') hooks.closeOverlay();
    else if (id === 'overlay-again') hooks.playAgain();
  });

  document.addEventListener('keydown', (event) => {
    if (game.screen === 'playing') {
      if (event.key === 'Enter') {
        event.preventDefault();
        trySell(game);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        unpickLast(game);
        setFeedback('', '');
        renderAll(game);
      } else if (/^[a-zA-Z]$/.test(event.key)) {
        const error = pickLetter(game, event.key);
        if (error !== null) {
          setFeedback(error, 'err');
          playError(game);
        } else {
          setFeedback('', '');
          playPick(game);
        }
        renderAll(game);
      } else if (event.key === '?') {
        hooks.showHowto();
      }
    } else if (event.key === 'Enter' && (game.screen === 'start' || game.screen === 'end')) {
      event.preventDefault();
      if (game.screen === 'start') hooks.startRound();
      else hooks.playAgain();
    } else if (event.key === 'Escape' && game.screen === 'howto') {
      hooks.closeOverlay();
    }
  });
}

/** Sell the word on the counter, with sound and feedback. */
export function trySell(game) {
  const result = sellWord(game);
  if (!result.ok) {
    setFeedback(result.error, 'err');
    playError(game);
    renderAll(game);
    return;
  }
  const receipt = result.receipt;
  const hotNote = receipt.hotBonus > 0 ? ` (includes $${receipt.hotBonus} hot-letter bonus!)` : '';
  setFeedback(`Sold ${receipt.word} for $${receipt.total}!${hotNote}`, 'ok');
  if (game.screen === 'end') playRoundEnd(game);
  else playSell(game);
  renderAll(game);
}
