// @ts-check
/**
 * The Easy Judge (easy-judge.html): 1,000 answers as dots, a line that decides which
 * ones get flagged, and what one score says about it. The arithmetic is in
 * judge-math.js. This file draws it and finds the words.
 */
import { bestLine, pile, verdict } from './judge-math.js';

// On a slow connection the <head> script may have given up on JavaScript (see js/luck.js).
document.documentElement.classList.add('js');

const TOTAL = 1000;
const BAD = [5, 10, 20, 50, 100, 200, 300];
const SKILL = [0.9, 1.5, 2, 2.6, 3.2];
const SKILL_NAMES = ['barely', 'a little', 'well', 'very well', 'almost perfectly'];
const WEIGHT = [1, 2, 5, 10, 20, 50, 100];
const OFF = 99; // a line no answer reaches

/* The axis runs from a suspicion of -3.5 to 6.3. */
const FROM = -3.5;
const TO = 6.3;
const COLUMN = 0.2;
const GROUND = 30;
const HEADROOM = 40;
const COLORS = { caught: '#ffc75a', missed: '#ff6f9f', alarm: '#ffffff', passed: 'rgba(185, 173, 194, 0.55)' };

/** @template {HTMLElement} T @param {string} id @returns {T} */
const el = (id) => /** @type {T} */ (document.getElementById(id));
const canvas = /** @type {HTMLCanvasElement} */ (el('judge-stage'));
const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
const next = /** @type {HTMLButtonElement} */ (el('judge-next'));
const dial = (/** @type {string} */ name) => /** @type {HTMLInputElement} */ (el(`judge-${name}`));
const still = window.matchMedia('(prefers-reduced-motion: reduce)');

let bad = 50;
let skill = 2;
let weight = 20;
let line = OFF;
let answers = pile(TOTAL, bad, skill);
/** @type {'ready' | 'strict' | 'best' | 'free'} */
let phase = 'ready';
let width = 0;
let height = 0;
let frame = 0;
let shown = OFF;
/** @type {Array<{ x: number, y: number, score: number, bad: boolean }>} */
let dots = [];
let size = 4;

/** 995 of 1,000 is 99.5%, never "100%" with mistakes in it. @param {number} share */
const percent = (share) => `${share > 0.985 && share < 1 ? (share * 100).toFixed(1).replace('.0', '') : Math.round(share * 100)}%`;
const xOf = (/** @type {number} */ score) => 14 + ((Math.min(TO, score) - FROM) / (TO - FROM)) * (width - 28);

/* ---------- the two hills ---------- */

function arrange() {
  /** @type {Map<number, Array<{ score: number, bad: boolean }>>} */
  const columns = new Map();
  for (const [list, isBad] of /** @type {Array<[number[], boolean]>} */ ([[answers.bad, true], [answers.good, false]])) {
    for (const score of list) {
      const c = Math.floor((score - FROM) / COLUMN);
      if (!columns.has(c)) columns.set(c, []);
      columns.get(c)?.push({ score, bad: isBad });
    }
  }
  const tallest = Math.max(...[...columns.values()].map((c) => c.length));
  const wide = (COLUMN / (TO - FROM)) * (width - 28);
  const room = height - GROUND - HEADROOM;
  let across = 1;
  size = 1.5;
  for (let d = 12; d > 1.5; d -= 0.25) {
    across = Math.max(1, Math.floor(wide / d));
    if (Math.ceil(tallest / across) * d <= room) { size = d; break; }
  }
  const rise = Math.min(size, room / Math.ceil(tallest / across));
  dots = [];
  for (const [c, list] of columns) {
    const middle = xOf(FROM + (c + 0.5) * COLUMN);
    // Within a column the least suspicious stand left, so the line never cuts a pile in the wrong order.
    list.forEach((a, i) => dots.push({
      x: Math.min(width - 6, Math.max(6, middle + ((i % across) - (across - 1) / 2) * size)),
      y: height - GROUND - size / 2 - Math.floor(i / across) * rise,
      score: a.score,
      bad: a.bad,
    }));
  }
}

function paint() {
  ctx.clearRect(0, 0, width, height);
  const at = shown >= OFF - 1 ? width - 7 : xOf(shown);
  ctx.fillStyle = 'rgba(255, 199, 90, 0.10)';
  ctx.fillRect(at, 0, width - at, height - GROUND);
  for (const d of dots) {
    const flagged = d.score > shown;
    ctx.fillStyle = d.bad ? (flagged ? COLORS.caught : COLORS.missed) : flagged ? COLORS.alarm : COLORS.passed;
    const r = (d.bad ? Math.max(size, 4.6) : size) * 0.46;
    ctx.beginPath();
    ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
    ctx.fill();
    if (d.bad && flagged) { // gold isn't the only sign: a caught one also wears a ring
      ctx.strokeStyle = COLORS.caught;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(d.x, d.y, r + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = '#f5eef2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(at, 0);
  ctx.lineTo(at, height - GROUND);
  ctx.stroke();
  ctx.fillStyle = '#f5eef2';
  ctx.beginPath();
  ctx.roundRect?.(at - 7, height * 0.42, 14, 34, 7);
  ctx.fill();
  ctx.font = `700 ${width < 520 ? 13 : 15}px Archivo, sans-serif`;
  const name = shown >= OFF - 1 ? 'Nothing gets flagged' : 'Flagged';
  const room = width - at > ctx.measureText(name).width + 20;
  ctx.textAlign = room ? 'left' : 'right';
  ctx.fillText(name, room ? at + 10 : at - 10, 22);
  // The one score everybody quotes, on the picture, so it can be watched while the line moves.
  const score = `Right ${percent(verdict(answers, shown).right)} of the time`;
  const long = ctx.measureText(score).width;
  const free = at > long + (room ? 24 : ctx.measureText(name).width + 34);
  ctx.textAlign = 'left';
  ctx.fillText(score, free ? 12 : Math.min(room ? at + 10 : 12, width - long - 6), free ? 22 : 42);
  ctx.font = '500 11px "Martian Mono", monospace';
  ctx.fillStyle = '#b9adc2';
  ctx.fillText('looks fine', 10, height - 10);
  ctx.textAlign = 'right';
  ctx.fillText('looks bad', width - 10, height - 10);
}

/** The line glides to where it belongs. */
function glide() {
  cancelAnimationFrame(frame);
  const from = Math.min(shown, TO);
  const to = Math.min(line, TO);
  const began = performance.now();
  const time = still.matches || phase === 'free' ? 0 : 750;
  const step = (/** @type {number} */ now) => {
    const t = time ? Math.min(1, (now - began) / time) : 1;
    shown = t < 1 ? from + (to - from) * (1 - (1 - t) ** 3) : line;
    paint();
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

/* ---------- words and numbers ---------- */

/** The dial's first step is the first line that flags anything. */
const highest = () => Math.max(answers.bad[answers.bad.length - 1], answers.good[answers.good.length - 1]) - 0.01;
const strictness = (/** @type {number} */ at) => (at > highest() ? 0 : Math.min(100, Math.max(1, Math.round(1 + ((highest() - at) / (highest() + 2)) * 99))));
const lineAt = (/** @type {number} */ strict) => (strict <= 0 ? OFF : highest() - ((strict - 1) / 99) * (highest() + 2));

function tell() {
  const v = verdict(answers, line);
  const base = percent(1 - bad / TOTAL);
  el('n-caught').textContent = String(v.caught);
  el('n-missed').textContent = String(v.missed);
  el('n-alarms').textContent = String(v.alarms);
  el('n-passed').textContent = String(v.passed);
  el('judge-strict-out').textContent = v.caught + v.alarms === 0 ? 'flags nothing' : `flags ${v.caught + v.alarms}`;
  const good = `${v.alarms || 'no'} good ${v.alarms === 1 ? 'answer' : 'answers'}`;
  const pays = v.alarms + weight * v.missed < weight * bad; // cheaper than flagging nothing
  const miss = `one miss costs as much as ${weight} false ${weight === 1 ? 'alarm' : 'alarms'}`;
  let first = `It catches ${v.caught} of ${bad} and flags ${good}.`;
  let then = `It’s right ${percent(v.right)} of the time. A judge that flags nothing would be right ${base}.`;
  if (v.caught + v.alarms === 0) {
    first = 'It passes all 1,000 answers.';
    then = `${TOTAL - bad} of them are fine, so it’s right ${base} of the time. It missed all ${bad} bad ones.`;
    if (phase === 'best') {
      first = 'Here, the cheapest judge flags nothing.';
      then = `With ${bad} bad answers, and when ${miss}, the false alarms would cost more than the catches save.`;
    }
  } else if (phase === 'strict') {
    const fell = v.right < 1 - bad / TOTAL;
    first = `Now it catches ${v.caught} of ${bad}. ${fell ? `Its score fell to ${percent(v.right)}.` : `It’s right ${percent(v.right)} of the time.`}`;
    then = `It also flags ${good}. ${!fell ? 'Drag the line and see what else it could do.' : pays ? 'By its score it got worse. By anything you care about, it got better.' : 'By its score it got worse. Whether it got better depends on what a miss costs you.'}`;
  } else if (phase === 'best') {
    first = `At its most useful, it’s right ${percent(v.right)} of the time.`;
    then = `It catches ${v.caught} of ${bad} and flags ${good}. That’s the cheapest line when ${miss}. Flagging nothing, it would be right ${base}.`;
  }
  el('judge-line').textContent = first;
  el('judge-more').textContent = then;
  next.textContent = phase === 'ready' ? 'Make it stricter' : phase === 'best' ? 'Start over' : 'Find the best line';
  dial('strict').value = String(strictness(line));
  dial('strict').setAttribute('aria-valuetext', String(el('judge-strict-out').textContent));
}

/** Buttons speak to a screen reader, dials say their own value. @param {boolean} on */
const aloud = (on) => el('judge-say').setAttribute('aria-live', on ? 'polite' : 'off');

next.addEventListener('click', () => {
  aloud(true);
  phase = phase === 'ready' ? 'strict' : phase === 'best' ? 'ready' : 'best';
  line = phase === 'ready' ? OFF : phase === 'strict' ? 1.5 : bestLine(answers, weight);
  tell();
  glide();
});

function dialled() {
  aloud(false);
  bad = BAD[Number(dial('bad').value)];
  skill = SKILL[Number(dial('skill').value)];
  weight = WEIGHT[Number(dial('weight').value)];
  el('judge-bad-out').textContent = String(bad);
  el('judge-skill-out').textContent = SKILL_NAMES[Number(dial('skill').value)];
  el('judge-weight-out').textContent = weight === 1 ? 'one false alarm' : `${weight} false alarms`;
  dial('skill').setAttribute('aria-valuetext', SKILL_NAMES[Number(dial('skill').value)]);
  dial('weight').setAttribute('aria-valuetext', String(el('judge-weight-out').textContent));
  answers = pile(TOTAL, bad, skill);
  if (phase === 'best') line = bestLine(answers, weight);
  arrange();
  tell();
  shown = line;
  paint();
}
for (const name of ['bad', 'skill', 'weight']) dial(name).addEventListener('input', dialled);

/** @param {number} to */
function setLine(to) {
  aloud(false);
  phase = 'free';
  line = to;
  shown = to;
  cancelAnimationFrame(frame);
  tell();
  paint();
}
dial('strict').addEventListener('input', () => setLine(lineAt(Number(dial('strict').value))));

const drag = (/** @type {PointerEvent} */ e) => {
  const x = e.clientX - canvas.getBoundingClientRect().left;
  const score = FROM + ((x - 14) / (width - 28)) * (TO - FROM);
  setLine(score > 5 ? OFF : Math.max(-2, score));
};
// A finger that moves up or down is scrolling the page. Only a sideways one, or a tap, moves the line.
/** @type {{ x: number, y: number, on: boolean } | null} */
let hold = null;
canvas.addEventListener('pointerdown', (e) => {
  hold = { x: e.clientX, y: e.clientY, on: e.pointerType !== 'touch' };
  if (!hold.on) return;
  canvas.setPointerCapture(e.pointerId);
  drag(e);
});
canvas.addEventListener('pointermove', (e) => {
  if (!hold) return;
  const dx = Math.abs(e.clientX - hold.x);
  if (!hold.on && dx > 6 && dx > Math.abs(e.clientY - hold.y)) hold.on = true;
  if (hold.on) drag(e);
});
canvas.addEventListener('pointerup', (e) => {
  if (hold && !hold.on && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 7) drag(e);
  hold = null;
});
canvas.addEventListener('pointercancel', () => { hold = null; });

function measure() {
  const box = canvas.getBoundingClientRect();
  if (!box.width || (box.width === width && box.height === height)) return;
  width = box.width;
  height = box.height;
  const sharp = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * sharp);
  canvas.height = Math.round(height * sharp);
  ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  arrange();
  shown = line;
  paint();
}

// A browser that remembers the dials after a reload gets a judge that matches them.
dial('strict').value = '0';
measure();
dialled();
new ResizeObserver(measure).observe(canvas);
document.fonts?.load('700 15px Archivo').then(paint);
