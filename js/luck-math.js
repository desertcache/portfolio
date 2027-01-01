// @ts-check
/**
 * The arithmetic behind the Luck Machine (luck-machine.html). Pure functions, no
 * page: tests/luck.test.mjs checks them against known values and against plain
 * simulation.
 *
 * The model: every entrant answers every question right with the same chance, on
 * its own. So a score is a binomial draw, and the best of many scores is the
 * largest of many binomial draws.
 */

/** @typedef {{ n: number, p: number, pmf: Float64Array, cdf: Float64Array }} Binomial */
/** @typedef {{ scores: Uint16Array, winner: number, first: number, fresh: number, tied: number }} Round */

/**
 * Seeded random numbers in [0, 1) (mulberry32): the same seed gives the same round.
 * @param {number} seed
 * @returns {() => number}
 */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The chance of each score from 0 to n, and the running total. It starts at the
 * likeliest score and works outwards, so a thousand questions don't round to zero.
 * @param {number} n questions
 * @param {number} p chance of getting one right
 * @returns {Binomial}
 */
export function binomial(n, p) {
  const pmf = new Float64Array(n + 1);
  const cdf = new Float64Array(n + 1);
  const mode = Math.min(n, Math.floor((n + 1) * p));
  pmf[mode] = 1;
  for (let k = mode; k < n; k++) pmf[k + 1] = pmf[k] * ((n - k) / (k + 1)) * (p / (1 - p));
  for (let k = mode; k > 0; k--) pmf[k - 1] = pmf[k] * (k / (n - k + 1)) * ((1 - p) / p);
  let total = 0;
  for (const v of pmf) total += v;
  let run = 0;
  for (let k = 0; k <= n; k++) {
    pmf[k] /= total;
    run += pmf[k];
    cdf[k] = run;
  }
  cdf[n] = 1;
  return { n, p, pmf, cdf };
}

/**
 * One score: the smallest k whose running total passes u.
 * @param {Binomial} dist
 * @param {number} u a random number in [0, 1)
 */
export function draw(dist, u) {
  let lo = 0;
  let hi = dist.n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (dist.cdf[mid] > u) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/**
 * The average of the best score among `tries` equal entrants, in questions.
 * (The average of a whole number is the sum of its chances of passing each step.)
 * @param {Binomial} dist
 * @param {number} tries
 */
export function expectedBest(dist, tries) {
  let sum = 0;
  for (let k = 0; k < dist.n; k++) sum += 1 - dist.cdf[k] ** tries;
  return sum;
}

/**
 * How many points luck adds to the winner's score, on average (0 to 1).
 * @param {number} tries
 * @param {number} n questions
 * @param {number} p everyone's real skill
 */
export function luckGap(tries, n, p) {
  return expectedBest(binomial(n, p), tries) / n - p;
}

/**
 * The fewest questions that keep luck's share at or under `gap`.
 * @param {number} tries
 * @param {number} p
 * @param {number} gap 0 to 1
 */
export function questionsFor(tries, p, gap) {
  let hi = 8;
  while (luckGap(tries, hi, p) > gap && hi < 65536) hi *= 2;
  let lo = hi >> 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (luckGap(tries, mid, p) > gap) lo = mid;
    else hi = mid;
  }
  return hi;
}

/**
 * One entrant really is better. How often does it come out on top, ties for first
 * place settled at random?
 * @param {number} tries all entrants, the better one included
 * @param {number} n questions
 * @param {number} p the others' skill
 * @param {number} better the better one's skill
 */
export function chanceItWins(tries, n, p, better) {
  const rest = binomial(n, p);
  const one = binomial(n, better);
  let sum = 0;
  for (let k = 0; k <= n; k++) {
    const upTo = rest.cdf[k];
    const below = k ? rest.cdf[k - 1] : 0;
    // With m others, j of them level with it, it wins 1 time in j + 1. Summed over j, that is:
    const wins = rest.pmf[k] > 1e-9 ? (upTo ** tries - below ** tries) / (tries * rest.pmf[k]) : upTo ** (tries - 1);
    sum += one.pmf[k] * wins;
  }
  return Math.min(1, sum);
}

/**
 * Everyone takes the test, the best score wins (ties settled at random), and the
 * winner takes a fresh one.
 * @param {Binomial} dist
 * @param {number} tries
 * @param {() => number} random
 * @returns {Round}
 */
export function playRound(dist, tries, random) {
  const scores = new Uint16Array(tries);
  let first = -1;
  let winner = 0;
  let tied = 0;
  for (let i = 0; i < tries; i++) {
    const s = draw(dist, random());
    scores[i] = s;
    if (s > first) {
      first = s;
      winner = i;
      tied = 1;
    } else if (s === first) {
      tied += 1;
      if (random() * tied < 1) winner = i;
    }
  }
  return { scores, winner, first, fresh: draw(dist, random()), tied };
}
