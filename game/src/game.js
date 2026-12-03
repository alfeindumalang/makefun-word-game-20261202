// Suku Kata's rules, as pure state: no canvas, no sound, no DOM here, so
// the logic test and the screenshot autopilot drive exactly the game a
// player plays. One round: 90 seconds, a rack of 8 syllable tiles, and a
// target score. Pick tiles to build a word from its syllables; a listed
// word scores the square of its letter count, plus a streak bonus and a
// long-word bonus. Reach the target and the round is won at once.
import { WORDS, SYLLABLE_POOL, findWord } from './words.js';
import { createRandom, shuffle } from './random.js';
import {
  BEST_KEY,
  LONG_WORD_BONUS,
  LONG_WORD_LETTERS,
  RACK_SIZE,
  ROUND_SECONDS,
  STREAK_BONUS,
  TARGET_SCORE,
} from './config.js';

export const PHASE_MENU = 'menu';
export const PHASE_PLAY = 'playing';
export const PHASE_PAUSE = 'paused';
export const PHASE_OVER = 'over';

/** Read the saved best score, or 0 when there is none to read. */
function loadBest() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 0;
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // A browser that refuses storage still plays the round.
  }
}

export function createGame(seed, opts = {}) {
  const game = {
    seed,
    random: createRandom(seed),
    phase: PHASE_MENU,
    result: null,
    rack: [],
    current: [],
    found: [],
    foundSet: new Set(),
    score: 0,
    streak: 0,
    timeLeft: ROUND_SECONDS,
    elapsed: 0,
    feedback: '',
    feedbackKind: '',
    feedbackAt: 0,
    best: loadBest(),
    muted: false,
    soundEnabled: opts.sound !== false,
    nextTileId: 1,
    onSound: null,
    ui: { tiles: [], buttons: {} },
  };
  dealRack(game, true);
  return game;
}

/** Say `text` in the feedback banner for a couple of seconds. */
function say(game, text, kind) {
  game.feedback = text;
  game.feedbackKind = kind;
  game.feedbackAt = game.elapsed;
}

/** Pick a word the rack can still spell, or null when the rack is dry. */
function pickGuaranteeWord(game) {
  const unused = WORDS.filter(([word]) => !game.foundSet.has(word));
  if (unused.length === 0) return null;
  return unused[Math.floor(game.random() * unused.length)];
}

/**
 * Fill the rack to RACK_SIZE. The rack always holds the syllables of at
 * least one word nobody has found yet, so a round can never stall for
 * want of a word: a fresh rack gets a whole word's syllables first, a
 * top-up adds one when it fits, and the rest is random filler.
 */
function dealRack(game, fresh) {
  if (fresh) game.rack = [];
  const free = RACK_SIZE - game.rack.length;
  if (free <= 0) return;
  const word = pickGuaranteeWord(game);
  let added = [];
  if (word && word[1].length <= free) {
    added = word[1].map((text) => ({ id: game.nextTileId++, text, selected: false }));
  }
  while (added.length < free) {
    added.push({ id: game.nextTileId++, text: SYLLABLE_POOL[Math.floor(game.random() * SYLLABLE_POOL.length)], selected: false });
  }
  game.rack = shuffle([...game.rack, ...added], game.random);
  // The rack must always hold a word: if the top-up left none (the free
  // slots were too few for a whole word), swap a word's syllables in over
  // the first tiles. Every word is at most 4 syllables, so one always fits.
  if (!findFormable(game)) {
    const forced = pickGuaranteeWord(game);
    if (forced) {
      const tiles = forced[1].map((text) => ({ id: game.nextTileId++, text, selected: false }));
      game.rack.splice(0, tiles.length, ...tiles);
    }
  }
}

/** Start (or restart) a round from a fresh rack and a full clock. */
export function startRound(game) {
  game.phase = PHASE_PLAY;
  game.result = null;
  game.score = 0;
  game.streak = 0;
  game.timeLeft = ROUND_SECONDS;
  game.elapsed = 0;
  game.found = [];
  game.foundSet = new Set();
  game.current = [];
  game.feedback = '';
  dealRack(game, true);
  playSound(game, 'start');
}

/** Pick the rack tile at `index` into the word being built. */
export function selectTile(game, index) {
  if (game.phase !== PHASE_PLAY) return;
  const tile = game.rack[index];
  if (!tile || tile.selected) return;
  tile.selected = true;
  game.current.push(tile.id);
  playSound(game, 'pick');
}

/** Take the last picked syllable back out of the word being built. */
export function removeLast(game) {
  if (game.phase !== PHASE_PLAY) return;
  const id = game.current.pop();
  if (id === undefined) return;
  const tile = game.rack.find((t) => t.id === id);
  if (tile) tile.selected = false;
  playSound(game, 'pick');
}

/** Clear the whole word being built, tiles back in the rack. */
export function clearCurrent(game) {
  if (game.phase !== PHASE_PLAY) return;
  for (const id of game.current) {
    const tile = game.rack.find((t) => t.id === id);
    if (tile) tile.selected = false;
  }
  game.current = [];
}

/** The word the picked tiles spell right now, or '' when nothing is picked. */
export function currentText(game) {
  return game.current
    .map((id) => game.rack.find((t) => t.id === id)?.text ?? '')
    .join('');
}

/** Score a listed word: letters squared, plus streak and long-word bonuses. */
export function wordPoints(word, streak) {
  let points = word.length * word.length + streak * STREAK_BONUS;
  if (word.length >= LONG_WORD_LETTERS) points += LONG_WORD_BONUS;
  return points;
}

/** Hand the built word in: score it, or say why it does not count. */
export function submitWord(game) {
  if (game.phase !== PHASE_PLAY) return;
  const text = currentText(game);
  if (text === '') {
    say(game, 'Pilih suku kata dulu!', 'bad');
    return;
  }
  if (game.foundSet.has(text)) {
    say(game, `"${text.toUpperCase()}" sudah dipakai!`, 'bad');
    game.streak = 0;
    clearCurrent(game);
    playSound(game, 'bad');
    return;
  }
  const word = findWord(text);
  if (word === null) {
    say(game, `"${text.toUpperCase()}" bukan kata!`, 'bad');
    game.streak = 0;
    clearCurrent(game);
    playSound(game, 'bad');
    return;
  }
  const points = wordPoints(word, game.streak);
  game.score += points;
  game.streak += 1;
  game.found.push({ word, points });
  game.foundSet.add(word);
  const used = new Set(game.current);
  game.rack = game.rack.filter((t) => !used.has(t.id));
  game.current = [];
  dealRack(game, false);
  const long = word.length >= LONG_WORD_LETTERS ? ' KATA PANJANG!' : '';
  say(game, `BENAR! "${word.toUpperCase()}" +${points}${long}`, 'good');
  playSound(game, 'good');
  if (game.score >= TARGET_SCORE) endRound(game, 'win');
}

/** Throw the rack away for a fresh guaranteed one; the streak does not survive. */
export function reshuffleRack(game) {
  if (game.phase !== PHASE_PLAY) return;
  game.current = [];
  game.streak = 0;
  dealRack(game, true);
  say(game, 'Rak diacak — cari kata baru!', 'info');
  playSound(game, 'shuffle');
}

/** Freeze the clock; resume with the same call. */
export function togglePause(game) {
  if (game.phase === PHASE_PLAY) {
    game.phase = PHASE_PAUSE;
  } else if (game.phase === PHASE_PAUSE) {
    game.phase = PHASE_PLAY;
  }
}

/** Advance the clock; the round ends the moment it runs out. */
export function tick(game, dt) {
  if (game.phase !== PHASE_PLAY) return;
  game.elapsed += dt;
  const before = Math.ceil(game.timeLeft);
  game.timeLeft = Math.max(0, ROUND_SECONDS - game.elapsed);
  if (game.timeLeft <= 10 && Math.ceil(game.timeLeft) < before) playSound(game, 'tick');
  // The epsilon is for float drift: 5400 steps of 1/60 do not sum to exactly 90.
  if (game.elapsed >= ROUND_SECONDS - 1e-6) endRound(game, 'lose');
}

/** Close the round, record the best score, and say how it ended. */
function endRound(game, result) {
  game.phase = PHASE_OVER;
  game.result = result;
  if (game.score > game.best) {
    game.best = game.score;
    saveBest(game.best);
  }
  say(game, result === 'win' ? 'TARGET TERCAPAI!' : 'WAKTU HABIS!', result === 'win' ? 'good' : 'bad');
  playSound(game, result === 'win' ? 'win' : 'lose');
}

/** A word the rack can spell right now, with the tile indexes that spell it. */
export function findFormable(game) {
  const counts = new Map();
  for (const tile of game.rack) {
    if (!tile.selected) counts.set(tile.text, (counts.get(tile.text) ?? 0) + 1);
  }
  const options = [];
  for (const [word, syllables] of WORDS) {
    if (game.foundSet.has(word)) continue;
    const need = new Map();
    for (const s of syllables) need.set(s, (need.get(s) ?? 0) + 1);
    let ok = true;
    for (const [s, n] of need) if ((counts.get(s) ?? 0) < n) { ok = false; break; }
    if (!ok) continue;
    const indexes = [];
    const used = new Set();
    for (const s of syllables) {
      const i = game.rack.findIndex((t, idx) => !t.selected && !used.has(idx) && t.text === s);
      if (i === -1) { ok = false; break; }
      used.add(i);
      indexes.push(i);
    }
    if (ok) options.push({ word, indexes });
  }
  if (options.length === 0) return null;
  return options[Math.floor(game.random() * options.length)];
}

function playSound(game, name) {
  if (game.soundEnabled && !game.muted && typeof game.onSound === 'function') game.onSound(name);
}
