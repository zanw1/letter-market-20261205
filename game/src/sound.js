// Letter Market — sound: tiny WebAudio bleeps, synthesised in the browser.
// No audio files are shipped, so the game makes no network request.

let audioContext = null;

function context() {
  if (audioContext === null) {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (AudioContextClass === undefined) return null;
    audioContext = new AudioContextClass();
  }
  if (audioContext.state === 'suspended') void audioContext.resume();
  return audioContext;
}

/** One short tone: frequency in Hz, length in seconds, quiet by default. */
export function beep(game, frequency, seconds = 0.08, volume = 0.05) {
  if (game.muted) return;
  const ctx = context();
  if (ctx === null) return;
  try {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + seconds);
  } catch {
    // Sound is garnish: a browser without audio must never break the game.
  }
}

/** A soft tick when a tile is picked. */
export function playPick(game) {
  beep(game, 660, 0.06, 0.04);
}

/** A two-note chime when a word sells. */
export function playSell(game) {
  beep(game, 523, 0.09, 0.05);
  window.setTimeout(() => beep(game, 784, 0.12, 0.05), 90);
}

/** A low buzz when a move is refused. */
export function playError(game) {
  beep(game, 180, 0.12, 0.05);
}

/** A rising three-note jingle when the round ends. */
export function playRoundEnd(game) {
  beep(game, 523, 0.1, 0.05);
  window.setTimeout(() => beep(game, 659, 0.1, 0.05), 110);
  window.setTimeout(() => beep(game, 784, 0.16, 0.05), 220);
}
