// Keyboard and mouse for Suku Kata, both driving the same game calls.
// Keys 1-8 pick rack tiles, Enter hands the word in, Backspace takes the
// last syllable back, R reshuffles, P pauses, M mutes, Space starts.
// A click does the same through the rectangles render() records in game.ui.
import {
  PHASE_MENU,
  PHASE_OVER,
  PHASE_PAUSE,
  PHASE_PLAY,
  clearCurrent,
  removeLast,
  reshuffleRack,
  selectTile,
  startRound,
  submitWord,
  togglePause,
} from './game.js';

function toLogical(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * 1280,
    y: ((clientY - rect.top) / rect.height) * 720,
  };
}

function inside(point, rect) {
  return !!rect && point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
}

export function attachInput(canvas, game) {
  canvas.addEventListener('click', (event) => {
    const point = toLogical(canvas, event.clientX, event.clientY);
    const ui = game.ui;
    if (game.phase === PHASE_MENU) {
      if (inside(point, ui.buttons.start)) startRound(game);
      return;
    }
    if (game.phase === PHASE_OVER) {
      if (inside(point, ui.buttons.again)) startRound(game);
      return;
    }
    if (game.phase !== PHASE_PLAY) return;
    for (let i = 0; i < ui.tiles.length; i += 1) {
      if (inside(point, ui.tiles[i])) {
        selectTile(game, i);
        return;
      }
    }
    if (inside(point, ui.buttons.submit)) submitWord(game);
    else if (inside(point, ui.buttons.clear)) clearCurrent(game);
    else if (inside(point, ui.buttons.shuffle)) reshuffleRack(game);
    else if (inside(point, ui.buttons.pause)) togglePause(game);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (game.phase === PHASE_MENU) {
      if (key === ' ' || key === 'Enter') {
        event.preventDefault();
        startRound(game);
      }
      return;
    }
    if (game.phase === PHASE_OVER) {
      if (key === ' ' || key === 'Enter' || key === 'r' || key === 'R') startRound(game);
      return;
    }
    if (key >= '1' && key <= '8') {
      selectTile(game, Number(key) - 1);
      return;
    }
    if (key === 'Enter') submitWord(game);
    else if (key === 'Backspace') {
      event.preventDefault();
      removeLast(game);
    } else if (key === 'r' || key === 'R') reshuffleRack(game);
    else if (key === 'p' || key === 'P' || key === 'Escape') togglePause(game);
    else if (key === 'm' || key === 'M') game.muted = !game.muted;
  });

  window.addEventListener('blur', () => {
    if (game.phase === PHASE_PLAY) togglePause(game);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.phase === PHASE_PLAY) togglePause(game);
  });
  // Keep PHASE_PAUSE imported for the reader: pause state is set by togglePause.
  void PHASE_PAUSE;
}
