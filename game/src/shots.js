// The screenshot scenes behind ?shot=start|play|found|end. Each one plays
// the real rules forward from a fresh round for a fixed amount of game
// time, steered by a simple autopilot (find a word the rack can spell,
// pick its tiles in order, hand it in), so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { findFormable, selectTile, startRound, submitWord, tick } from './game.js';

/** One autopilot move: hand in a word the rack can spell, or reshuffle. */
function autoMove(game) {
  const found = findFormable(game);
  if (!found) return;
  for (const index of found.indexes) selectTile(game, index);
  submitWord(game);
}

/** Step the clock forward `seconds`, autopiloting a move every `every` seconds. */
function simulate(game, seconds, every) {
  let sinceMove = 99;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (game.phase !== 'playing') break;
    tick(game, STEP);
    sinceMove += STEP;
    if (sinceMove >= every) {
      sinceMove = 0;
      autoMove(game);
    }
  }
}

/**
 * Set `game` to the named scene (start, play, found or end; any other name
 * is start) and return the screen it shows.
 */
export function stageShot(name, game) {
  if (name === 'play') {
    startRound(game);
    // A round in progress, not the end: the autopilot wins too fast to
    // show one, so stop while the score is still well under the target,
    // then pick two syllables of the next word, so the frame shows the
    // word being built as well as the words already found.
    let sinceMove = 99;
    const steps = Math.round(30 / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (game.phase !== 'playing' || game.elapsed >= 12 || game.score >= 80) break;
      tick(game, STEP);
      sinceMove += STEP;
      if (sinceMove >= 2) {
        sinceMove = 0;
        autoMove(game);
      }
    }
    if (game.phase === 'playing') {
      const next = findFormable(game);
      if (next) for (const index of next.indexes.slice(0, 2)) selectTile(game, index);
    }
    return 'playing';
  }
  if (name === 'found') {
    startRound(game);
    autoMove(game);
    return 'playing';
  }
  if (name === 'end') {
    startRound(game);
    simulate(game, 90, 1.2);
    return 'over';
  }
  return 'menu';
}
