// Everything the player sees, drawn on one canvas. The layout is a fixed
// 1280x720 field scaled to the window: score, target bar and timer stay
// visible at the top, the word being built sits in the middle, the rack of
// syllable tiles below it, and the found words at the bottom — so every
// screenshot reads at a glance. Each draw also records the clickable
// rectangles in game.ui for the mouse handler.
import { FONT, PALETTE, RACK_SIZE, TARGET_SCORE } from './config.js';
import { PHASE_MENU, PHASE_OVER, PHASE_PAUSE, PHASE_PLAY } from './game.js';

const W = 1280;
const H = 720;

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = 700, align = 'center') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function button(ctx, rect, label, sub, fill, fg) {
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 9 : 0), 24, fg);
  if (sub) text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 15, 13, fg, 600);
}

function tile(ctx, x, y, size, label, opts = {}) {
  const { selected = false, dim = false, keyHint = null } = opts;
  rr(ctx, x, y, size, size, 14);
  ctx.fillStyle = dim ? PALETTE.tileUsed : selected ? PALETTE.current : PALETTE.tile;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = dim ? PALETTE.panelEdge : selected ? '#ffffff' : PALETTE.tileEdge;
  ctx.stroke();
  const fontSize = Math.min(label.length <= 2 ? 44 : label.length === 3 ? 36 : 30, Math.floor(size * 0.42));
  text(ctx, label.toUpperCase(), x + size / 2, y + size / 2 + 2, fontSize, dim ? PALETTE.muted : PALETTE.tileText);
  if (keyHint !== null) text(ctx, keyHint, x + 14, y + 16, 15, dim ? PALETTE.muted : '#7a5b00', 700, 'left');
}

function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawHeader(ctx, game) {
  text(ctx, 'SUKU KATA', 40, 46, 34, PALETTE.text, 800, 'left');
  text(ctx, `SKOR ${game.score}`, W / 2, 40, 34, PALETTE.gold, 800);
  text(ctx, `target ${TARGET_SCORE}`, W / 2, 68, 15, PALETTE.muted, 600);
  const danger = game.timeLeft <= 10 && game.phase === PHASE_PLAY;
  text(ctx, clock(game.timeLeft), W - 40, 46, 40, danger ? PALETTE.danger : PALETTE.text, 800, 'right');
  // Target progress bar.
  rr(ctx, 40, 84, W - 80, 12, 6);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  const frac = Math.min(1, game.score / TARGET_SCORE);
  if (frac > 0) {
    rr(ctx, 40, 84, (W - 80) * frac, 12, 6);
    ctx.fillStyle = PALETTE.accent;
    ctx.fill();
  }
  if (game.streak >= 2) text(ctx, `beruntun x${game.streak}`, W - 40, 110, 16, PALETTE.accent, 700, 'right');
}

function drawCurrentWord(ctx, game) {
  text(ctx, 'KATA YANG DIRANGKAI', W / 2, 128, 16, PALETTE.muted, 700);
  const picked = game.current.map((id) => game.rack.find((t) => t.id === id)?.text ?? '');
  if (picked.length === 0) {
    rr(ctx, W / 2 - 300, 150, 600, 76, 12);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, 'pilih suku kata di bawah…', W / 2, 188, 22, PALETTE.muted, 600);
    return;
  }
  const size = 76;
  const gap = 10;
  const total = picked.length * size + (picked.length - 1) * gap;
  let x = (W - total) / 2;
  for (const syl of picked) {
    tile(ctx, x, 150, size, syl, { selected: true });
    x += size + gap;
  }
}

function drawFeedback(ctx, game) {
  if (!game.feedback || game.elapsed - game.feedbackAt > 2.5) return;
  const color = game.feedbackKind === 'good' ? PALETTE.accent : game.feedbackKind === 'bad' ? PALETTE.danger : PALETTE.current;
  text(ctx, game.feedback, W / 2, 258, 30, color, 800);
}

function drawRack(ctx, game) {
  const size = 116;
  const gap = 16;
  const total = RACK_SIZE * size + (RACK_SIZE - 1) * gap;
  let x = (W - total) / 2;
  const y = 310;
  game.ui.tiles = [];
  for (let i = 0; i < RACK_SIZE; i += 1) {
    const t = game.rack[i];
    game.ui.tiles.push({ x, y, w: size, h: size });
    if (t) tile(ctx, x, y, size, t.text, { selected: t.selected, keyHint: String(i + 1) });
    x += size + gap;
  }
}

function drawButtons(ctx, game) {
  const y = 462;
  const h = 56;
  const defs = [
    { key: 'submit', label: 'KIRIM', sub: 'Enter', w: 210, fill: PALETTE.accent, fg: '#0d2b10' },
    { key: 'clear', label: 'HAPUS', sub: 'Bksp', w: 170, fill: PALETTE.panel, fg: PALETTE.text },
    { key: 'shuffle', label: 'ACAK', sub: 'R', w: 170, fill: PALETTE.panel, fg: PALETTE.text },
    { key: 'pause', label: 'JEDA', sub: 'P', w: 140, fill: PALETTE.panel, fg: PALETTE.text },
  ];
  const total = defs.reduce((s, d) => s + d.w, 0) + (defs.length - 1) * 16;
  let x = (W - total) / 2;
  for (const d of defs) {
    const rect = { x, y, w: d.w, h };
    game.ui.buttons[d.key] = rect;
    button(ctx, rect, d.label, d.sub, d.fill, d.fg);
    x += d.w + 16;
  }
}

function drawFound(ctx, game) {
  text(ctx, `KATA DITEMUKAN (${game.found.length})`, 40, 566, 16, PALETTE.muted, 700, 'left');
  const shown = game.found.slice(-6);
  let x = 40;
  const y = 586;
  for (const { word, points } of shown) {
    const label = `${word.toUpperCase()} +${points}`;
    ctx.font = `700 20px ${FONT}`;
    const w = ctx.measureText(label).width + 28;
    rr(ctx, x, y, w, 40, 10);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    text(ctx, label, x + w / 2, y + 21, 20, PALETTE.accent, 700);
    x += w + 10;
  }
  text(ctx, '1-8 pilih ubin · Enter kirim · Bksp hapus · R acak · P jeda · M suara', W / 2, 686, 16, PALETTE.muted, 600);
}

function drawMenu(ctx, game) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'SUKU KATA', W / 2, 108, 92, PALETTE.gold, 800);
  text(ctx, 'Rangkai kata Indonesia dari suku kata — bukan huruf!', W / 2, 178, 26, PALETTE.text, 600);
  rr(ctx, 220, 220, 840, 300, 16);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'CARA MAIN', W / 2, 252, 24, PALETTE.current, 800);
  const lines = [
    'Klik ubin suku kata (atau tekan 1-8) untuk merangkai sebuah kata.',
    'Tekan Enter untuk mengirim. Kata yang ada di daftar = poin.',
    'Poin = jumlah huruf² + bonus beruntun. Kata 7 huruf ke atas +20.',
    'Capai 150 poin dalam 90 detik untuk MENANG.',
    'Twist-nya: yang dirangkai suku kata (MA-KAN), bukan huruf —',
    'satu ubin bisa jadi awal banyak kata, jadi susun dengan cermat.',
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 292 + i * 32, 21, PALETTE.text, 600));
  const rect = { x: W / 2 - 130, y: 556, w: 260, h: 64 };
  game.ui.buttons.start = rect;
  button(ctx, rect, 'MULAI', 'Spasi / klik', PALETTE.accent, '#0d2b10');
  text(ctx, `Skor terbaik: ${game.best}`, W / 2, 656, 18, PALETTE.muted, 600);
}

function drawOver(ctx, game) {
  drawHeader(ctx, game);
  const win = game.result === 'win';
  text(ctx, win ? 'MENANG!' : 'WAKTU HABIS!', W / 2, 190, 84, win ? PALETTE.accent : PALETTE.danger, 800);
  text(
    ctx,
    win ? 'Target 150 poin tercapai — kamu perangkai kata ulung!' : `Skor ${game.score} dari target ${TARGET_SCORE} — coba lagi!`,
    W / 2,
    258,
    24,
    PALETTE.text,
    600,
  );
  text(ctx, `SKOR ${game.score}`, W / 2, 330, 52, PALETTE.gold, 800);
  text(ctx, `Kata ditemukan: ${game.found.length} · Skor terbaik: ${game.best}`, W / 2, 388, 20, PALETTE.muted, 600);
  const shown = game.found.slice(-8);
  if (shown.length > 0) {
    let x = 40;
    const y = 430;
    ctx.font = `700 20px ${FONT}`;
    const widths = shown.map(({ word, points }) => ctx.measureText(`${word.toUpperCase()} +${points}`).width + 28);
    const total = widths.reduce((a, b) => a + b, 0) + (shown.length - 1) * 10;
    x = (W - total) / 2;
    shown.forEach(({ word, points }, i) => {
      const label = `${word.toUpperCase()} +${points}`;
      rr(ctx, x, y, widths[i], 40, 10);
      ctx.fillStyle = PALETTE.panel;
      ctx.fill();
      text(ctx, label, x + widths[i] / 2, y + 21, 20, PALETTE.accent, 700);
      x += widths[i] + 10;
    });
  }
  const rect = { x: W / 2 - 130, y: 520, w: 260, h: 64 };
  game.ui.buttons.again = rect;
  button(ctx, rect, 'MAIN LAGI', 'Spasi / klik', PALETTE.accent, '#0d2b10');
}

/** Draw the whole game for the current phase, and record the click targets. */
export function draw(ctx, game) {
  game.ui = { tiles: [], buttons: {} };
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, W, H);
  if (game.phase === PHASE_MENU) {
    drawMenu(ctx, game);
    return;
  }
  if (game.phase === PHASE_OVER) {
    drawOver(ctx, game);
    return;
  }
  drawHeader(ctx, game);
  drawCurrentWord(ctx, game);
  drawFeedback(ctx, game);
  drawRack(ctx, game);
  drawButtons(ctx, game);
  drawFound(ctx, game);
  if (game.phase === PHASE_PAUSE) {
    ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'JEDA', W / 2, 320, 84, PALETTE.text, 800);
    text(ctx, 'Tekan P untuk lanjut', W / 2, 400, 24, PALETTE.muted, 600);
  }
}
