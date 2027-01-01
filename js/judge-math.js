// @ts-check
/**
 * The arithmetic behind the Easy Judge (easy-judge.html). Pure functions, no page;
 * tests/judge.test.mjs checks them.
 *
 * The model: the judge gives every answer a suspicion score. Good answers score around
 * 0, bad ones around `skill`, both spread like a bell curve. It flags what scores above
 * a line. The scores are laid out evenly along their curves instead of drawn at random,
 * so the counts are the expected ones and never jump around.
 */

/** @typedef {{ good: number[], bad: number[] }} Pile sorted suspicion scores */
/** @typedef {{ caught: number, missed: number, alarms: number, passed: number, right: number }} Verdict */

/**
 * The point on a bell curve below which a share p lies (Acklam's formula, good to nine digits).
 * @param {number} p between 0 and 1
 * @returns {number}
 */
export function bell(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p > 0.97575) return -bell(1 - p);
  if (p < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/**
 * All answers with their suspicion scores.
 * @param {number} total
 * @param {number} bad how many of them are bad
 * @param {number} skill how far apart the judge can tell them
 * @returns {Pile}
 */
export function pile(total, bad, skill) {
  const spread = (/** @type {number} */ n, /** @type {number} */ middle) => Array.from({ length: n }, (_, i) => middle + bell((i + 0.5) / n));
  return { good: spread(total - bad, 0), bad: spread(bad, skill) };
}

/**
 * What happens when everything above the line is flagged.
 * @param {Pile} answers
 * @param {number} line
 * @returns {Verdict}
 */
export function verdict(answers, line) {
  const above = (/** @type {number[]} */ list) => list.reduce((n, score) => n + (score > line ? 1 : 0), 0);
  const caught = above(answers.bad);
  const alarms = above(answers.good);
  const missed = answers.bad.length - caught;
  const passed = answers.good.length - alarms;
  return { caught, missed, alarms, passed, right: (caught + passed) / (answers.good.length + answers.bad.length) };
}

/**
 * The line that costs least when one miss hurts as much as `weight` false alarms.
 * @param {Pile} answers
 * @param {number} weight
 * @returns {number}
 */
export function bestLine(answers, weight) {
  let best = Infinity;
  let at = 99;
  for (const line of [99, ...answers.good, ...answers.bad].sort((a, b) => b - a)) {
    const v = verdict(answers, line - 1e-9);
    const cost = v.alarms + weight * v.missed;
    if (cost < best) {
      best = cost;
      at = line - 1e-9;
    }
  }
  const nothing = verdict(answers, 99);
  return weight * nothing.missed + nothing.alarms <= best ? 99 : at;
}
