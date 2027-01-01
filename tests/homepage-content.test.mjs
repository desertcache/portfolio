// Content checks for classic.html (the homepage until 2026-12-20, when the desert journey in
// journey/ became the front door) and the work samples: the copy rules and the wiring between
// work cards and their case-study dialogs. tests/journey.test.mjs covers the front door and the journey.
// Run: npm test   (Node's built-in runner, no dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const HOME = read('classic.html');
const WORK_SAMPLES = readdirSync(new URL('../work/', import.meta.url))
  .filter((f) => f.endsWith('.html'))
  .map((f) => `work/${f}`);

/** @param {string} s */
function decodeEntities(s) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/**
 * What a reader can see: page text (SVG labels included), the tab title, and
 * the descriptions that show up in search results and link previews.
 * @param {string} html
 */
function readerText(html) {
  const meta = [...html.matchAll(/<meta\s+(?:name|property)="(?:description|og:[a-z:_]+|twitter:[a-z:_]+)"\s+content="([^"]*)"/g)]
    .map((m) => m[1]);
  const body = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decodeEntities([...meta, body].join('\n'));
}

test('the homepage and the work samples show no em dash anywhere a reader looks', () => {
  for (const path of ['classic.html', 'index.html', ...WORK_SAMPLES]) {
    const text = readerText(read(path));
    const i = text.indexOf('—');
    assert.equal(i, -1, `${path}: em dash in "${text.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, ' ')}"`);
  }
});

test('the card from Anthropic\'s Claude Code team is quoted word for word, and never inflated', () => {
  const text = readerText(HOME).replace(/\s+/g, ' ');
  for (const line of [
    "We're making it official: you're a Claude Code power user.",
    "You're one of Claude Code's top users, and we wouldn't be here without you. Thank you for building with us.",
  ]) {
    assert.ok(text.includes(line), `the card's words, exactly: "${line}"`);
  }
  assert.doesNotMatch(text, /top\s+(?:1|one)\s*(?:%|percent)/i, 'the card says "top users", nothing more');
});

test('training is counted in people, never leaders', () => {
  for (const path of ['classic.html', ...WORK_SAMPLES]) {
    assert.doesNotMatch(readerText(read(path)), /800\+\s*leaders/i, `${path} says "800+ leaders"`);
  }
});

test('the work samples use the CV\'s wording for the approver dates and the outsourced team', () => {
  const adoption = readerText(read('work/ai-adoption-program.html')).replace(/\s+/g, ' ');
  assert.match(adoption, /consultative partner since September 2025/, 'the partner date');
  assert.match(adoption, /primary PR approver since February 2026/, 'the approver date');
  const copilot = readerText(read('work/ai-copilot-rollout.html')).replace(/\s+/g, ' ');
  assert.match(copilot, /I took that team live/, 'took live, as the CV says');
  assert.doesNotMatch(copilot, /built and lead/i);
});

test('the blog pages and the posts index show no em dash anywhere a reader looks', () => {
  const dir = (d) => readdirSync(new URL(`../${d}/`, import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => `${d}/${f}`);
  for (const path of ['blog/index.html', ...dir('blog/posts'), ...dir('blog/research')]) {
    const text = readerText(read(path));
    const i = text.indexOf('—');
    assert.equal(i, -1, `${path}: em dash in "${text.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, ' ')}"`);
  }
  // posts.json feeds the archive rows and each edition's newer/older links.
  for (const post of JSON.parse(read('blog/posts.json')).posts) {
    for (const field of ['title', 'summary']) {
      assert.ok(!String(post[field]).includes('—'), `posts.json ${post.slug}.${field}: ${post[field]}`);
    }
  }
});

test('the side pages and the 404 page show no em dash anywhere a reader looks', () => {
  for (const path of ['arcade.html', 'luck-machine.html', 'easy-judge.html', 'starship.html', 'skincare.html', '404.html', 'last-invention/index.html']) {
    const text = readerText(read(path));
    const i = text.indexOf('—');
    assert.equal(i, -1, `${path}: em dash in "${text.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, ' ')}"`);
  }
});

test('every page a link can be pasted from shows a link preview', () => {
  // People get sent straight to the work samples; a pasted link with no card looks
  // broken in Slack, LinkedIn and iMessage.
  const dir = (d) => readdirSync(new URL(`../${d}/`, import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => `${d}/${f}`);
  for (const path of ['index.html', 'classic.html', 'journey/index.html', 'arcade.html', 'luck-machine.html', 'easy-judge.html', 'starship.html', 'skincare.html', 'last-invention/index.html', ...WORK_SAMPLES, 'blog/index.html', ...dir('blog/posts'), ...dir('blog/research')]) {
    const html = read(path);
    for (const tag of ['og:title', 'og:description', 'og:image', 'og:url']) {
      assert.match(html, new RegExp(`<meta\\s+property="${tag}"\\s+content="[^"]+"`), `${path} has no ${tag}`);
    }
    assert.match(html, /<meta\s+property="og:image"\s+content="https:\/\//, `${path}: og:image must be an absolute URL`);
  }
});

test('the 404 page uses absolute paths, since it is served at whatever URL was missing', () => {
  const html = read('404.html');
  for (const [, attr] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    assert.ok(/^(?:\/portfolio\/|https?:|mailto:|#)/.test(attr), `404.html: relative path "${attr}"`);
  }
});

test('fonts are self-hosted: no page waits on Google Fonts, and every preload points at a real file', () => {
  // The Google stylesheet blocked first paint on every page (the 2026-10-07 audit measured
  // seconds on a cold phone). The faces live in css/site.css and assets/fonts/.
  const dir = (d) => readdirSync(new URL(`../${d}/`, import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => `${d}/${f}`);
  const pages = ['classic.html', 'arcade.html', 'luck-machine.html', 'easy-judge.html', 'starship.html', 'skincare.html', '404.html', 'last-invention/index.html', ...WORK_SAMPLES,
    'blog/index.html', 'blog/_post.template.html', ...dir('blog/posts'), ...dir('blog/research')];
  for (const path of pages) {
    const html = read(path);
    assert.doesNotMatch(html, /fonts\.(?:googleapis|gstatic)\.com/, `${path} still loads Google Fonts`);
    // One preload, at low priority: it starts the headline font early without beating the
    // stylesheet to the network (two high-priority preloads cost ~230 ms of first paint on slow 4G).
    const preloads = [...html.matchAll(/<link rel="preload" href="([^"]+\.woff2)" as="font" type="font\/woff2" crossorigin fetchpriority="low">/g)].map((m) => m[1]);
    assert.equal(preloads.length, 1, `${path} should preload the Archivo Latin file, at low priority`);
    assert.match(preloads[0], /archivo-latin\.woff2$/, `${path} preloads the wrong font`);
    // The post template's links are written for where its posts land: blog/posts/.
    const base = new URL(`../${path === 'blog/_post.template.html' ? 'blog/posts/_template.html' : path}`, import.meta.url);
    for (const href of preloads) {
      const target = href.startsWith('/portfolio/') ? new URL(`../${href.slice('/portfolio/'.length)}`, import.meta.url) : new URL(href, base);
      assert.ok(readFileSync(target).length > 1000, `${path}: ${href} is missing`);
    }
  }
  for (const [, url] of read('css/site.css').matchAll(/url\("(\.\.\/assets\/fonts\/[^"]+)"\)/g)) {
    assert.ok(readFileSync(new URL(`../css/${url}`, import.meta.url)).length > 1000, `site.css: ${url} is missing`);
  }
});

test('every in-page link on the homepage points at an element that exists', () => {
  const ids = new Set([...HOME.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const targets = [...HOME.matchAll(/\shref="#([^"]+)"/g)].map((m) => m[1]);
  assert.ok(targets.length > 0);
  for (const t of targets) assert.ok(ids.has(t), `href="#${t}" has no matching id`);
  for (const [, cs] of HOME.matchAll(/\sdata-cs="([^"]+)"/g)) {
    assert.ok(ids.has(`cs-${cs}`), `data-cs="${cs}" has no dialog#cs-${cs}`);
  }
});

test('each work card opens its own case study, and the case studies link in one loop in card order', () => {
  const cards = [...HOME.matchAll(/<article class="card[^"]*" id="card-([a-z0-9-]+)">/g)].map((m) => m[1]);
  const dialogs = [...HOME.matchAll(/<dialog class="cs" id="cs-([a-z0-9-]+)"[\s\S]*?<\/dialog>/g)]
    .map((m) => ({ id: m[1], html: m[0] }));
  assert.ok(cards.length >= 2, 'expected a grid of work cards');
  assert.deepEqual(dialogs.map((d) => d.id), cards, 'one dialog per card, in card order');
  for (const id of cards) {
    assert.match(HOME, new RegExp(`<a class="card-link" href="#cs-${id}" data-cs="${id}">`), `card-${id} link`);
  }
  dialogs.forEach(({ id, html }, i) => {
    const prev = cards[(i - 1 + cards.length) % cards.length];
    const next = cards[(i + 1) % cards.length];
    assert.match(html, new RegExp(`class="cs-close" href="#card-${id}"`), `cs-${id} close link`);
    assert.match(html, new RegExp(`class="cs-prev" href="#cs-${prev}" data-cs="${prev}"`), `cs-${id} previous`);
    assert.match(html, new RegExp(`class="cs-next" href="#cs-${next}" data-cs="${next}"`), `cs-${id} next`);
    assert.match(html, new RegExp(`<h3 class="cs-title" id="cs-${id}-title">`), `cs-${id} title id`);
  });
});

test('the homepage and the Answer Finder write-up quote the same answer and phrasing counts', () => {
  // These go stale whenever desertcache/ask's bank grows; the live box reports its own count, so
  // update both pages together (data/bank.json there has the numbers).
  const texts = [readerText(HOME), readerText(read('work/answer-finder.html'))].map((t) => t.replace(/\s+/g, ' '));
  const answers = new Set(texts.flatMap((t) => [...t.matchAll(/\b(\d+) answers\b/g)].map((m) => m[1])));
  const phrasings = new Set(texts.flatMap((t) => [...t.matchAll(/\b(\d+) (?:sample )?phrasings\b|phrasings, (\d+) in all/g)].map((m) => m[1] ?? m[2])));
  assert.equal(answers.size, 1, `answer counts disagree: ${[...answers].join(', ')}`);
  assert.equal(phrasings.size, 1, `phrasing counts disagree: ${[...phrasings].join(', ')}`);
});

test('the painting is in the hero and the contour map is at the foot, with its readouts', () => {
  const hero = HOME.match(/<section class="hero[\s\S]*?<\/section>/)?.[0] ?? '';
  const band = HOME.match(/<figure class="plate map-band"[\s\S]*?<\/figure>/)?.[0] ?? '';
  // The hero: the painting, described for someone who can't see it, and a label that links to how it was made.
  assert.match(hero, /<div class="hero-art" id="painted-skyline" role="img" aria-label="A pastel drawing of Camelback Mountain[^"]+"><\/div>/);
  assert.match(hero, /<p class="hero-cap">[\s\S]*?<a href="work\/painted-skyline\.html">How it was painted/);
  assert.doesNotMatch(hero, /<canvas|data-lat|data-elev|data-scale/, 'the map and its readouts left the hero');
  // The painting is a CSS background picked before first paint, so no <img> up here can fetch the wrong hour.
  assert.doesNotMatch(hero, /<img[^>]*assets\/painted\//);
  // The foot: one map, with the fields js/topo.js writes to, after the last section and before the footer.
  assert.equal([...HOME.matchAll(/<canvas class="topo" id="topo"/g)].length, 1);
  for (const field of ['data-lat', 'data-lon', 'data-elev', 'data-place', 'data-scale', 'data-scale-label']) {
    assert.ok(band.includes(field), `the map's legend has ${field}`);
  }
  assert.ok(HOME.indexOf('id="contact"') < HOME.indexOf('class="plate map-band"'), 'the map follows the contact section');
  assert.ok(HOME.indexOf('class="plate map-band"') < HOME.indexOf('<footer'), 'and comes before the footer');
  // It is a figure, not a section: the phone menu lists one link per <section>.
  assert.doesNotMatch(HOME, /<section[^>]*id="(?:terrain|painted-skyline)"/);
  // Every painted file a page or the stylesheet names exists.
  const named = new Set([...(HOME + read('work/painted-skyline.html') + read('css/site.css')).matchAll(/assets\/painted\/[a-z0-9-]+\.(?:webp|jpg)/g)].map((m) => m[0]));
  assert.ok(named.size >= 16, 'the pages and the stylesheet name their images');
  for (const file of named) assert.ok(readFileSync(new URL(`../${file}`, import.meta.url)).length > 10_000, `${file} is missing`);
});

test('the hero\'s main button opens the copilot write-up, and the nav\'s Work link starts at the featured program', () => {
  assert.match(HOME, /<a class="btn btn-solid" href="work\/ai-copilot-rollout\.html">See the AI copilot/, 'the hero button');
  assert.doesNotMatch(readerText(HOME), /flagship/i, 'the copilot program is the lead, never the game');
  assert.match(HOME, /<nav class="nav-links"[^>]*>\s*<a href="#featured">Work<\/a>/, 'the nav link');
  assert.ok(HOME.indexOf('id="top"') < HOME.indexOf('id="featured"'), 'the featured program follows the hero');
  assert.ok(HOME.indexOf('id="featured"') < HOME.indexOf('id="lab"'), 'the featured program comes before the Lab');
  assert.ok(HOME.indexOf('id="lab"') < HOME.indexOf('id="work"'), 'the Lab comes before the work cards');
});

test('the phone section menu links every section in page order, numbered like the page', () => {
  const menu = HOME.match(/<nav class="nav-menu"[\s\S]*?<\/nav>/)?.[0] ?? '';
  const items = [...menu.matchAll(/<a href="#([a-z-]+)"><span class="nav-menu-num"[^>]*>(\d*)<\/span>([^<]+)<\/a>/g)]
    .map(([, id, num, label]) => ({ id, num, label }));
  const sections = [...HOME.matchAll(/<section class="[^"]*" id="([a-z-]+)"/g)].map((m) => m[1]).filter((id) => id !== 'top');
  assert.deepEqual(items.map((i) => i.id), sections, 'one link per section after the hero, in page order');
  for (const { id, num, label } of items) {
    const html = HOME.match(new RegExp(`<section[^>]*id="${id}"[\\s\\S]*?</section>`))?.[0] ?? '';
    const eyebrow = html.match(/<p class="eyebrow"><span class="eyebrow-num">(\d+)<\/span> ([^<]+)<\/p>/);
    if (eyebrow) assert.deepEqual([num, label], [eyebrow[1], eyebrow[2]], `#${id} reads like its section's eyebrow`);
    else assert.equal(num, '', `#${id} has no section number, so its menu item shows none`);
  }
});
