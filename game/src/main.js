// Suku Kata's bootstrap: read ?seed= and ?shot=, wire the game to the
// canvas, and either stage one deterministic screenshot scene or run the
// live game. The live loop clamps its step so a slow frame cannot jump the
// clock, and pauses when the window loses focus so the timer never runs
// while the player looks away.
import { createGame, findFormable, startRound, tick } from './game.js';
import { FIELD } from './config.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam !== 0 ? seedParam : (Date.now() % 2147483647) || 1;
const shot = params.get('shot');

const game = createGame(seed, { sound: !shot });
game.onSound = createSound();
const canvas = document.getElementById('game');
// The canvas is the 1280x720 logical field, one device pixel per logical
// pixel at the screenshot size; CSS stretches it to fill the window.
canvas.width = FIELD.width;
canvas.height = FIELD.height;
const ctx = canvas.getContext('2d');
attachInput(canvas, game);
window.__game = game;
// Test hook for the live play-test: a word the rack can spell right now.
window.__formable = () => findFormable(game);

if (shot) {
  stageShot(shot, game);
  draw(ctx, game);
  window.__shotReady = true;
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    tick(game, dt);
    draw(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
