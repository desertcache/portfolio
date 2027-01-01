// @ts-check
/**
 * The Luck Machine (luck-machine.html): a dot for every AI falls onto its test
 * score, the winner takes a fresh test, and 1,000 rounds pour out as sand.
 * The arithmetic is in luck-math.js. This file draws it and finds the words.
 *
 * `?seed=7` in the address plays the same rounds every time (tests, pictures).
 */
import { binomial, chanceItWins, luckGap, playRound, questionsFor, seeded } from './luck-math.js';

// On a slow connection the <head> script stops waiting for JavaScript after four seconds, and the page then
// hides the machine. This script is here now, so the machine can run after all.
document.documentElement.classList.add('js');

const SKILL = 0.6;
const TRIES = [2, 5, 10, 20, 50, 100, 200, 500];
const QUESTIONS = [20, 50, 100, 200, 500, 1000];
const ROUNDS = 1000;

/* The axis runs from 20% to 100%. Gold is the first test, pink the fresh one. */
const AXIS_FROM = 0.2;
const AXIS_TO = 1;
const GROUND = 30;
const HEADROOM = 46;
const CROWD = 'rgba(245, 238, 242, 0.74)';
const GOLD = '#ffc75a';
const PINK = '#ff6f9f';
const INK = '#f5eef2';
const INK_SOFT = '#b9adc2';

/** @typedef {import('./luck-math.js').Round} Round */
/** @typedef {{ x: number, y: number, fromX: number, fromY: number, start: number, time: number, color: string }} Dot */
/** @typedef {'ready' | 'first' | 'fresh' | 'many'} Phase */

/** @template {HTMLElement} T @param {string} id @returns {T} */
const el = (id) => /** @type {T} */ (document.getElementById(id));

const canvas = /** @type {HTMLCanvasElement} */ (el('luck-stage'));
const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
const line = el('luck-line');
const more = el('luck-more');
const next = /** @type {HTMLButtonElement} */ (el('luck-next'));
const again = /** @type {HTMLButtonElement} */ (el('luck-again'));
const triesDial = /** @type {HTMLInputElement} */ (el('luck-tries'));
const questionsDial = /** @type {HTMLInputElement} */ (el('luck-questions'));
const hundred = el('luck-hundred');

const still = window.matchMedia('(prefers-reduced-motion: reduce)');
const seed = Number(new URLSearchParams(window.location.search).get('seed'));
const random = seed ? seeded(seed) : seeded(Math.floor(Math.random() * 4294967296));

let tries = 200;
let questions = 50;
/** @type {Phase} */
let phase = 'ready';
/** @type {Round | null} */
let round = null;
/** @type {{ first: number[], fresh: number[] } | null} */
let many = null;

let width = 0;
let height = 0;
let size = 6;
/** @type {Dot[]} */
let dots = [];
/** The winner's dot, drawn on top: where it landed first, and where the fresh test put it.
 *  @type {{ x: number, y: number, toX: number, toY: number, lands: number } | null} */
let star = null;
let began = 0;
let ends = 0;
let timer = 0;
let frame = 0;

const percent = (/** @type {number} */ share) => `${Math.round(share * 100)}%`;
const count = (/** @type {number} */ n) => n.toLocaleString('en-US');

/* ---------- where things stand ---------- */

const plotLeft = () => 16;
const plotWidth = () => width - 32;
const xOf = (/** @type {number} */ share) => plotLeft() + ((share - AXIS_FROM) / (AXIS_TO - AXIS_FROM)) * plotWidth();

/** Scores a column apart: one question on a short test, a few on a long one. */
const perColumn = () => Math.max(1, Math.round(questions * 0.016));
const columnOf = (/** @type {number} */ score) => Math.floor(score / perColumn());
const columnX = (/** @type {number} */ column) => xOf((column * perColumn() + (perColumn() - 1) / 2) / questions);

/** The biggest dot that lets the tallest pile fit, how many fit side by side in a column, and how far
 *  each row rises. A pile too tall even for the smallest dot is pressed together instead of cut off.
 *  @param {number} tallest @returns {{ dot: number, across: number, rise: number }} */
function fit(tallest) {
  const room = height - GROUND - HEADROOM;
  const wide = (perColumn() / questions / (AXIS_TO - AXIS_FROM)) * plotWidth();
  for (let dot = 15; dot > 1.5; dot -= 0.25) {
    const across = Math.max(1, Math.floor(wide / dot));
    if (Math.ceil(tallest / across) * dot <= room) return { dot, across, rise: dot };
  }
  const across = Math.max(1, Math.floor(wide / 1.5));
  return { dot: 1.5, across, rise: Math.min(1.5, room / Math.ceil(tallest / across)) };
}

/** @param {number} column @param {number} nth @param {{ dot: number, across: number, rise: number }} f */
const place = (column, nth, f) => ({
  // The rarest scores on the shortest test fall past the axis: they rest at its edge.
  x: Math.min(width - 9, Math.max(9, columnX(column) + ((nth % f.across) - (f.across - 1) / 2) * f.dot)),
  y: height - GROUND - f.dot / 2 - Math.floor(nth / f.across) * f.rise,
});

/** @param {ArrayLike<number>} scores */
function tallestOf(scores) {
  /** @type {Map<number, number>} */
  const piles = new Map();
  for (let i = 0; i < scores.length; i++) piles.set(columnOf(scores[i]), (piles.get(columnOf(scores[i])) ?? 0) + 1);
  return Math.max(...piles.values());
}

/** The crowd waits in rows along the top. @param {number} i */
function waiting(i) {
  const gap = Math.min(15, Math.sqrt((plotWidth() * height * 0.3) / tries));
  const across = Math.min(tries, Math.max(1, Math.floor(plotWidth() / gap)));
  const rows = Math.ceil(tries / across);
  const inRow = Math.floor(i / across) === rows - 1 ? tries - across * (rows - 1) : across;
  return { x: width / 2 + ((i % across) - (inRow - 1) / 2) * gap, y: 24 + Math.floor(i / across) * gap };
}

/* ---------- setting a scene ---------- */

/** Lay out the current phase. @param {boolean} moving whether dots travel there or are there already */
function arrange(moving) {
  const calm = !moving || still.matches;
  dots = [];
  star = null;
  ends = 0;
  if (phase === 'many' && many) {
    /** @type {Map<number, number>} */
    const piles = new Map();
    const f = fit(tallestOf([...many.fresh, ...many.first]));
    size = f.dot;
    // Pink goes down first and gold on top, so where the hills meet no grain hides another.
    for (const [scores, color] of /** @type {Array<[number[], string]>} */ ([[many.fresh, PINK], [many.first, GOLD]])) {
      scores.forEach((score, i) => {
        const column = columnOf(score);
        const nth = piles.get(column) ?? 0;
        piles.set(column, nth + 1);
        const at = place(column, nth, f);
        const start = color === PINK ? (i / ROUNDS) * 1100 : 500 + (i / ROUNDS) * 1300;
        dots.push({ ...at, fromX: at.x, fromY: -8, start: calm ? 0 : start, time: calm ? 0 : 420, color });
      });
    }
  } else if (round) {
    const f = fit(tallestOf(round.scores) + 1);
    size = f.dot;
    /** @type {Map<number, number>} */
    const piles = new Map();
    round.scores.forEach((score, i) => {
      const column = columnOf(score);
      const nth = piles.get(column) ?? 0;
      piles.set(column, nth + 1);
      const at = place(column, nth, f);
      const from = waiting(i);
      const here = calm || phase === 'fresh';
      const time = 320 + 260 * Math.sqrt(Math.max(0, at.y - from.y) / height);
      dots.push({ ...at, fromX: from.x, fromY: from.y, start: here ? 0 : (i / tries) * 900, time: here ? 0 : time, color: CROWD });
    });
    const { x, y } = dots[round.winner];
    star = { x, y, toX: x, toY: y, lands: 0 };
    if (phase === 'fresh') {
      const column = columnOf(round.fresh);
      const at = place(column, piles.get(column) ?? 0, f);
      star = { x, y, toX: at.x, toY: at.y, lands: calm ? 0 : 950 };
      ends = star.lands;
    }
  } else {
    size = fit(Math.ceil(Math.max(...binomial(questions, SKILL).pmf) * tries * perColumn() * 1.15) + 1).dot;
    for (let i = 0; i < tries; i++) {
      const at = waiting(i);
      dots.push({ ...at, fromX: at.x, fromY: at.y, start: 0, time: 0, color: CROWD });
    }
  }
  for (const d of dots) ends = Math.max(ends, d.start + d.time);
  began = performance.now();
  if (!frame) frame = requestAnimationFrame(tick);
}

/* ---------- drawing ---------- */

/** @param {number} x @param {number} y @param {number} d */
function grain(x, y, d) {
  if (d < 3.4) ctx.fillRect(x - d / 2, y - d / 2, d * 0.92, d * 0.92);
  else {
    ctx.beginPath();
    ctx.arc(x, y, d * 0.46, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A label above a dot, leaning to one side when asked, so it writes on sky. It never leaves the stage.
 *  @param {string} text @param {number} dotX @param {number} dotY @param {string} color @param {'left' | 'right' | 'above'} [side] */
function label(text, dotX, dotY, color, side = 'above') {
  ctx.font = `700 ${width < 520 ? 13 : 15}px Archivo, sans-serif`;
  const half = ctx.measureText(text).width / 2;
  const off = Math.max(size, 7) / 2 + 12;
  const x = side === 'left' ? dotX - off - half : side === 'right' ? dotX + off + half : dotX;
  const y = dotY - (side === 'above' ? off + 2 : off - 2);
  write(text, Math.min(width - half - 8, Math.max(half + 8, x)), Math.max(18, y), color);
}

/** Words with a dark edge, so they read on dots too. @param {string} text @param {number} x @param {number} y @param {string} color */
function write(text, x, y, color) {
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(18, 12, 32, 0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** The two hills' names along the top: over their hills when there is room, side by side when the hills meet.
 *  @param {number} fresh @param {number} first average scores, 0 to 1 */
function hills(fresh, first) {
  ctx.font = `700 ${width < 520 ? 13 : 15}px Archivo, sans-serif`;
  const names = [`Fresh test: ${percent(fresh)}`, `First test: ${percent(first)}`];
  const [a, b] = names.map((name) => ctx.measureText(name).width / 2);
  let left = xOf(fresh);
  let right = xOf(first);
  const short = a + b + 16 - (right - left);
  if (short > 0) {
    left -= short / 2;
    right += short / 2;
  }
  const shift = Math.max(0, a + 8 - left) - Math.max(0, right + b + 8 - width);
  write(names[0], left + shift, 28, PINK);
  write(names[1], right + shift, 28, GOLD);
}

/** The winner is ringed, so gold isn't the only sign. @param {number} x @param {number} y @param {string} color */
function ringed(x, y, color) {
  const d = Math.max(size, 7);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(x, y, d * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, d * 0.5 + 4, 0, Math.PI * 2);
  ctx.stroke();
}

/** @param {number} now milliseconds since the scene began */
function paint(now) {
  ctx.clearRect(0, 0, width, height);

  const revealed = (phase === 'fresh' && star && now >= star.lands) || (phase === 'many' && now >= ends);
  ctx.font = '500 11px "Martian Mono", monospace';
  ctx.textAlign = 'center';
  for (const share of [0.2, 0.4, 0.6, 0.8, 1]) {
    const mark = revealed && share === SKILL;
    ctx.fillStyle = mark ? INK : INK_SOFT;
    ctx.textAlign = share === 0.2 ? 'left' : share === 1 ? 'right' : 'center';
    ctx.fillText(percent(share), share === 0.2 ? 8 : share === 1 ? width - 8 : xOf(share), height - 10);
  }

  if (revealed) {
    ctx.strokeStyle = 'rgba(245, 238, 242, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(xOf(SKILL), height - GROUND);
    ctx.lineTo(xOf(SKILL), phase === 'many' ? HEADROOM : 8);
    ctx.stroke();
    ctx.setLineDash([]);
    if (phase === 'fresh') {
      const narrow = width < 520;
      const at = xOf(SKILL) + (narrow ? -8 : 10);
      let name = `Everyone’s real skill: ${percent(SKILL)}`;
      ctx.font = `600 ${narrow ? 12 : 14}px Archivo, sans-serif`;
      if (narrow && ctx.measureText(name).width > at - 8) name = `Real skill: ${percent(SKILL)}`;
      ctx.textAlign = narrow ? 'right' : 'left';
      ctx.fillStyle = INK;
      ctx.fillText(name, at, 20);
    }
  }

  for (const d of dots) {
    const t = d.time ? Math.min(1, Math.max(0, (now - d.start) / d.time)) : 1;
    if (phase === 'many' && t === 0 && d.start > 0) continue;
    ctx.fillStyle = d.color;
    // Sideways first, then down ever faster, the way a dropped thing falls.
    const across = 1 - (1 - t) ** 3;
    grain(d.fromX + (d.x - d.fromX) * across, d.fromY + (d.y - d.fromY) * t * t, size);
  }

  if (phase === 'first' && star && round && now >= ends) {
    ringed(star.x, star.y, GOLD);
    label(`No. ${round.winner + 1}: ${percent(round.first / questions)}`, star.x, star.y, GOLD, 'right');
  }
  if (phase === 'fresh' && star && round) {
    const t = star.lands ? Math.min(1, now / star.lands) : 1;
    const ease = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    const lift = Math.sin(Math.PI * ease) * height * 0.22;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(star.x, star.y, Math.max(size, 7) * 0.5 + 4, 0, Math.PI * 2);
    ctx.stroke();
    const y = star.y + (star.toY - star.y) * ease - lift;
    ringed(star.x + (star.toX - star.x) * ease, Math.max(14, y), t < 1 ? GOLD : PINK);
    if (t === 1) {
      // Away from the middle of the pile, where there is sky to write on.
      const off = round.fresh / questions - SKILL;
      label(`Fresh test: ${percent(round.fresh / questions)}`, star.toX, star.toY, PINK, off < -0.03 ? 'left' : off > 0.03 ? 'right' : 'above');
      if (Math.abs(star.toX - star.x) > 130) label(`First: ${percent(round.first / questions)}`, star.x, star.y, GOLD, 'right');
    }
  }
  if (phase === 'many' && many && now >= ends) {
    const mean = (/** @type {number[]} */ list) => list.reduce((a, b) => a + b, 0) / list.length / questions;
    hills(mean(many.fresh), mean(many.first));
  }
}

/** @param {number} time */
function tick(time) {
  const now = Math.max(0, time - began);
  paint(now);
  frame = now < ends + 40 ? requestAnimationFrame(tick) : 0;
}

/* ---------- words ---------- */

/** @param {string} first @param {string} then @param {string} button @param {boolean} more_ */
function say(first, then, button, more_) {
  line.textContent = first;
  more.textContent = then;
  next.textContent = button;
  again.hidden = !more_;
}

function tell() {
  const total = count(questions);
  if (phase === 'first' && round) {
    const average = round.scores.reduce((a, b) => a + b, 0) / tries / questions;
    const ahead = round.first / questions - average >= 0.05;
    const tie = round.tied === 1 ? '' : round.tied === 2 ? ' One other tied with it and lost the coin toss.' : ` ${round.tied} tied for first, and it won the draw.`;
    const look = !ahead ? '' : tie ? ' Looks brilliant either way, doesn’t it?' : ' Looks like a clear winner, doesn’t it?';
    say(
      `No. ${round.winner + 1} got ${count(round.first)} of ${total} right: ${percent(round.first / questions)}.`,
      `The average was ${percent(average)}.${tie}${look}`,
      'Give it a fresh test', false,
    );
  } else if (phase === 'fresh' && round) {
    const lucky = round.fresh / questions > round.first / questions - 0.03;
    say(
      `On a fresh test it got ${count(round.fresh)} of ${total}: ${percent(round.fresh / questions)}.`,
      lucky
        ? `It held up this time. It’s still the same AI as the rest, with a 60% chance on every question.`
        : `It was never better. ${tries === 2 ? 'Both' : `All ${count(tries)}`} are the same AI, and the test just picked a lucky one.`,
      'Do it 1,000 times', true,
    );
  } else if (phase === 'many' && many) {
    const first = Math.round((many.first.reduce((a, b) => a + b, 0) / ROUNDS / questions) * 100);
    const fresh = Math.round((many.fresh.reduce((a, b) => a + b, 0) / ROUNDS / questions) * 100);
    say(
      `Over 1,000 rounds, the winner averaged ${first}% on the first test and ${fresh}% on the fresh one.`,
      'The difference is luck.',
      'Start over', false,
    );
  } else {
    say('Each one has a 60% chance on every question.',
      `Same AI, same odds, ${count(tries)} times. They’re simulated, right here in your browser.`, 'Run the test', false);
  }
}

/** The dials, the sentence under them and the hundred squares. */
function odds() {
  el('luck-tries-out').textContent = count(tries);
  el('luck-questions-out').textContent = count(questions);
  triesDial.setAttribute('aria-valuetext', `${count(tries)} AIs`);
  questionsDial.setAttribute('aria-valuetext', `${count(questions)} questions`);
  const gap = Math.round(luckGap(tries, questions, SKILL) * 100);
  el('luck-gap').textContent = gap < 1 ? 'less than 1 point' : gap === 1 ? '1 point' : `${gap} points`;
  el('luck-need').textContent = `${count(Math.ceil(questionsFor(tries, SKILL, 0.05) / 10) * 10)} questions`;

  const picked = /** @type {HTMLInputElement} */ (document.querySelector('input[name="better"]:checked'));
  const chance = chanceItWins(tries, questions, SKILL, SKILL + Number(picked.value) / 100) * 100;
  const wins = Math.round(chance);
  [...hundred.children].forEach((square, i) => square.classList.toggle('on', chance >= 1 && i < wins));
  const often = chance < 1 ? 'less than once in 100' : chance > 99 ? 'almost every time' : wins === 1 ? 'about once in 100' : `about ${wins} times in 100`;
  const other = 100 - wins;
  const rest = chance > 99 ? '' : chance < 1 ? ' Nearly always, a luckier one beats it.'
    : ` The other ${other === 1 ? 'time' : `${other} times`}, a luckier one beats it.`;
  el('luck-wins').textContent = `With ${count(tries)} AIs and ${count(questions)} questions, it wins ${often}.${rest}`;
}

/* ---------- buttons and dials ---------- */

/** @param {Phase} to */
function go(to) {
  phase = to;
  const dist = binomial(questions, SKILL);
  if (to === 'ready') { round = null; many = null; }
  if (to === 'first') round = playRound(dist, tries, random);
  if (to === 'many') {
    many = { first: [], fresh: [] };
    for (let i = 0; i < ROUNDS; i++) {
      const r = playRound(dist, tries, random);
      many.first.push(r.first);
      many.fresh.push(r.fresh);
    }
  }
  arrange(true);
  // The words wait for the dots: the picture gets to say it first.
  window.clearTimeout(timer);
  timer = window.setTimeout(settle, ends);
  next.setAttribute('aria-disabled', String(ends > 0));
  again.setAttribute('aria-disabled', String(ends > 0));
}

/** The dots have landed, or someone pressed a button and would rather not wait. */
function settle() {
  window.clearTimeout(timer);
  timer = 0;
  began = performance.now() - ends - 50;
  if (!frame) frame = requestAnimationFrame(tick);
  tell();
  next.setAttribute('aria-disabled', 'false');
  again.setAttribute('aria-disabled', 'false');
}

/** Buttons speak to a screen reader, dials don't: the slider already says its value. @param {boolean} on */
function aloud(on) {
  for (const id of ['luck-say', 'luck-wins']) el(id).setAttribute('aria-live', on ? 'polite' : 'off');
}

next.addEventListener('click', () => (aloud(true), timer ? settle() : go(phase === 'ready' ? 'first' : phase === 'first' ? 'fresh' : phase === 'fresh' ? 'many' : 'ready')));
again.addEventListener('click', () => {
  aloud(true);
  next.focus({ preventScroll: true }); // this button goes away, the keyboard shouldn't go with it
  if (timer) settle();
  else go('first');
});

function dialled() {
  aloud(false);
  tries = TRIES[Number(triesDial.value)];
  questions = QUESTIONS[Number(questionsDial.value)];
  odds();
  go('ready');
}
triesDial.addEventListener('input', dialled);
questionsDial.addEventListener('input', dialled);
document.querySelectorAll('input[name="better"]').forEach((input) => input.addEventListener('change', () => {
  aloud(true);
  odds();
}));

function measure() {
  const box = canvas.getBoundingClientRect();
  if (!box.width || (box.width === width && box.height === height)) return;
  width = box.width;
  height = box.height;
  const sharp = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * sharp);
  canvas.height = Math.round(height * sharp);
  ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  arrange(false);
  if (timer) settle();
}

for (let i = 0; i < 100; i++) hundred.append(document.createElement('i'));
// A browser that remembers the dials after a reload gets a machine that matches them.
tries = TRIES[Number(triesDial.value)];
questions = QUESTIONS[Number(questionsDial.value)];
odds();
tell();
measure();
new ResizeObserver(measure).observe(canvas);
// Canvas text doesn't wait for a web font, so draw once more when it's here.
document.fonts?.load('700 15px Archivo').then(() => { if (!frame) frame = requestAnimationFrame(tick); });
