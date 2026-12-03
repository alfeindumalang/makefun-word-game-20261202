// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds in one round, and the score that wins it at once. */
export const ROUND_SECONDS = 90;
export const TARGET_SCORE = 150;

/** Tiles in the rack. Every word in the list is 1-4 syllables, so 8 tiles
 *  always leave room for a whole word plus filler. */
export const RACK_SIZE = 8;

/** A word of this many letters or more earns the long-word bonus. */
export const LONG_WORD_LETTERS = 7;
export const LONG_WORD_BONUS = 20;

/** Bonus points per step of the streak: each valid word in a row adds 5 more. */
export const STREAK_BONUS = 5;

export const PALETTE = {
  backdrop: '#141a26',
  panel: '#1e2635',
  panelEdge: '#33405a',
  tile: '#f2c94c',
  tileEdge: '#b98a1d',
  tileUsed: '#3a4358',
  tileText: '#221a05',
  current: '#4fc3f7',
  accent: '#7ee081',
  danger: '#e5534b',
  text: '#eef1f5',
  muted: '#9aa3b5',
  gold: '#ffd94d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'suku-kata.best';
