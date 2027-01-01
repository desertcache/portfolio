// The Luck Machine (luck-machine.html): its arithmetic against known values and plain
// simulation, and the numbers its text states against that arithmetic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { binomial, chanceItWins, draw, expectedBest, luckGap, playRound, questionsFor, seeded } from '../js/luck-math.js';

const near = (got, want, slack, what) => assert.ok(Math.abs(got - want) <= slack, `${what}: ${got}, expected ${want} ± ${slack}`);

test('the chance of each score matches the textbook', () => {
  const ten = binomial(10, 0.5);
  near(ten.pmf[5], 252 / 1024, 1e-12, 'five heads in ten');
  near(ten.cdf[2], 56 / 1024, 1e-12, 'two heads or fewer in ten');
  for (const n of [1, 2, 20, 50, 1000]) {
    const d = binomial(n, 0.6);
    const mean = d.pmf.reduce((sum, v, k) => sum + k * v, 0);
    const spread = d.pmf.reduce((sum, v, k) => sum + (k - mean) ** 2 * v, 0);
    near(d.pmf.reduce((a, b) => a + b, 0), 1, 1e-12, `n=${n} adds up`);
    near(mean, n * 0.6, 1e-9 * n, `n=${n} average`);
    near(spread, n * 0.24, 1e-6 * n, `n=${n} spread`);
  }
});

test('the best of two coins, by hand', () => {
  // One question, two entrants: the best is right unless both are wrong.
  near(expectedBest(binomial(1, 0.6), 2), 1 - 0.4 * 0.4, 1e-12, 'best of two');
  near(expectedBest(binomial(50, 0.6), 1), 30, 1e-9, 'the best of one is just the average');
});

test('the exact answers agree with playing it out', () => {
  const random = seeded(2027);
  for (const [tries, n] of [[200, 50], [2, 20], [500, 1000], [25, 100]]) {
    const dist = binomial(n, 0.6);
    let first = 0;
    let fresh = 0;
    const rounds = 4000;
    for (let i = 0; i < rounds; i++) {
      const r = playRound(dist, tries, random);
      assert.equal(r.first, Math.max(...r.scores));
      assert.equal(r.scores[r.winner], r.first);
      first += r.first / n;
      fresh += r.fresh / n;
    }
    near(first / rounds, 0.6 + luckGap(tries, n, 0.6), 0.004, `${tries} entrants, ${n} questions: first test`);
    near(fresh / rounds, 0.6, 0.006, `${tries} entrants, ${n} questions: fresh test`);
  }
});

test('how often the better one wins agrees with playing it out', () => {
  const random = seeded(7);
  for (const [tries, n, better] of [[200, 50, 0.65], [200, 50, 0.8], [2, 20, 0.7], [20, 400, 0.65]]) {
    const rest = binomial(n, 0.6);
    const one = binomial(n, better);
    let wins = 0;
    const rounds = 20000;
    for (let i = 0; i < rounds; i++) {
      const mine = draw(one, random());
      let above = 0;
      let level = 0;
      for (let j = 1; j < tries; j++) {
        const s = draw(rest, random());
        if (s > mine) { above = 1; break; }
        if (s === mine) level += 1;
      }
      if (!above && random() * (level + 1) < 1) wins += 1;
    }
    near(wins / rounds, chanceItWins(tries, n, 0.6, better), 0.012, `${tries} entrants, ${n} questions, ${better}`);
  }
  near(chanceItWins(200, 50, 0.6, 0.6), 1 / 200, 1e-9, 'no better than the rest: one chance in 200');
  near(chanceItWins(200, 1000, 0.6, 0.8), 1, 1e-6, 'far better, with a long test: always');
});

test('more questions shrink luck, more tries feed it', () => {
  assert.ok(luckGap(200, 200, 0.6) < luckGap(200, 50, 0.6));
  assert.ok(luckGap(500, 50, 0.6) > luckGap(20, 50, 0.6));
  near(luckGap(200, 50, 0.6) / luckGap(200, 200, 0.6), 2, 0.1, 'four times the questions, half the luck');
  for (const tries of [2, 20, 200, 500]) {
    const n = questionsFor(tries, 0.6, 0.05);
    assert.ok(luckGap(tries, n, 0.6) <= 0.05, `${tries}: ${n} questions are enough`);
    assert.ok(luckGap(tries, n - 1, 0.6) > 0.05, `${tries}: one fewer is not`);
  }
});

test('the same seed plays the same round', () => {
  const a = playRound(binomial(50, 0.6), 200, seeded(3));
  const b = playRound(binomial(50, 0.6), 200, seeded(3));
  assert.deepEqual([...a.scores, a.winner, a.fresh], [...b.scores, b.winner, b.fresh]);
});

test('the numbers written into the page are the ones the arithmetic gives', () => {
  const html = readFileSync(new URL('../luck-machine.html', import.meta.url), 'utf8');
  const text = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const points = Math.round(luckGap(200, 50, 0.6) * 100);
  const wins = Math.round(chanceItWins(200, 50, 0.6, 0.65) * 100);
  const need = Math.ceil(questionsFor(200, 0.6, 0.05) / 10) * 10;
  assert.ok(text.includes(`On average, luck adds about ${points} points to the winner’s score`), `${points} points`);
  assert.ok(text.includes(`takes about ${need} questions`), `${need} questions`);
  assert.ok(text.includes(`it wins about ${wins} times in 100. The other ${100 - wins} times`), `${wins} wins`);
  assert.ok(text.includes(`the winner scores about ${60 + points}% on average, and 60% on a fresh test`), 'the words without JavaScript');
});

test('the journey and the sitemap both lead to the page', () => {
  const at = 'https://desertcache.github.io/portfolio/luck-machine.html';
  for (const path of ['../journey/index.html', '../sitemap.xml']) {
    assert.ok(readFileSync(new URL(path, import.meta.url), 'utf8').includes(at), `${path} has no link to it`);
  }
});
