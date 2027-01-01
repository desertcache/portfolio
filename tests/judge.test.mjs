// The Easy Judge (easy-judge.html): its arithmetic, and the numbers its text states.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bell, bestLine, pile, verdict } from '../js/judge-math.js';

test('the bell curve is the textbook one', () => {
  for (const [p, want] of [[0.5, 0], [0.8413447460685429, 1], [0.9772498680518208, 2], [0.0013498980316301, -3], [0.975, 1.959963984540054]]) {
    assert.ok(Math.abs(bell(p) - want) < 1e-6, `${p}: ${bell(p)}`);
  }
});

test('a judge that passes everything is right as often as answers are good, and catches nothing', () => {
  for (const bad of [5, 50, 300]) {
    const v = verdict(pile(1000, bad, 2), 99);
    assert.deepEqual([v.caught, v.missed, v.alarms], [0, bad, 0]);
    assert.equal(v.right, 1 - bad / 1000);
  }
});

test('every answer is counted once, and a stricter line never catches fewer', () => {
  const answers = pile(1000, 50, 2);
  let before = 0;
  for (let line = 6; line > -4; line -= 0.1) {
    const v = verdict(answers, line);
    assert.equal(v.caught + v.missed + v.alarms + v.passed, 1000);
    assert.ok(v.caught >= before);
    before = v.caught;
  }
});

test('the best line really is the cheapest one', () => {
  for (const [bad, skill, weight] of [[50, 2, 20], [50, 2, 1], [10, 1.2, 5], [200, 3, 50], [5, 0.7, 1]]) {
    const answers = pile(1000, bad, skill);
    const cost = (/** @type {number} */ line) => { const v = verdict(answers, line); return v.alarms + weight * v.missed; };
    const best = cost(bestLine(answers, weight));
    for (let line = -4; line < 8; line += 0.02) assert.ok(cost(line) >= best, `${bad} bad, skill ${skill}, weight ${weight}: ${line} is cheaper`);
  }
});

test('with rare bad answers and cheap misses, flagging nothing is cheapest; otherwise a line pays', () => {
  assert.equal(bestLine(pile(1000, 5, 2), 1), 99);
  assert.ok(bestLine(pile(1000, 50, 2), 20) < 2);
});

test('the page states what the arithmetic gives, and is linked and listed', () => {
  const read = (/** @type {string} */ path) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const text = read('../easy-judge.html').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const v = verdict(pile(1000, 50, 2), 99);
  assert.ok(text.includes(`right ${Math.round(v.right * 100)}% of the time`), 'the headline');
  assert.ok(text.includes(`It missed all ${v.missed} bad ones`), 'the first line');
  assert.ok(read('../sitemap.xml').includes('portfolio/easy-judge.html'), 'sitemap');
  assert.ok(read('../luck-machine.html').includes('href="easy-judge.html"'), 'the Luck Machine leads to it');
});
