// The front door and the desert journey (2026-12-20). The journey in journey/ is built and checked in a
// private project and copied here whole (DEV-NOTES.md, "The front door is the desert journey"); these
// tests hold what this repo promises about it: the front door keeps the section a link asked for, every
// file the journey names is here, it carries none of the retired claims, and its CV is the site's CV.
// Run: npm test   (Node's built-in runner, no dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const DOOR = read('index.html');
const JOURNEY = read('journey/index.html');

/** The sections the journey answers to: its papers and its in-page links. */
const routes = new Set([
  ...[...JOURNEY.matchAll(/\sdata-paper="([a-z0-9-]+)"/g)].map((m) => m[1]),
  ...[...JOURNEY.matchAll(/\shref="#([a-z0-9-]+)"/g)].map((m) => m[1]),
]);
const known = JSON.parse((DOOR.match(/var known = (\[[^\]]*\])/)?.[1] ?? '[]').replace(/'/g, '"'));
const aliases = Object.keys(JSON.parse((DOOR.match(/var alias = (\{[^}]*\})/)?.[1] ?? '{}').replace(/(\w+):/g, '"$1":').replace(/'/g, '"')));
const classicOnly = JSON.parse((DOOR.match(/var classicOnly = (\[[^\]]*\])/)?.[1] ?? '[]').replace(/'/g, '"'));

test('the front door sends a visitor to the journey, with or without script', () => {
  assert.match(DOOR, /location\.replace\('journey\/' \+ location\.search/);
  assert.match(DOOR, /<noscript><meta http-equiv="refresh" content="0; url=journey\/"><\/noscript>/);
  assert.match(DOOR, /<link rel="canonical" href="https:\/\/desertcache\.github\.io\/portfolio\/journey\/">/);
});

test('every section the front door passes on is one the journey answers to', () => {
  assert.ok(known.length > 10, 'the front door lists the journey\'s sections');
  for (const key of known) assert.ok(routes.has(key), `the journey has no #${key}`);
  const classic = read('classic.html');
  for (const key of classicOnly) assert.match(classic, new RegExp(`\\sid="${key}"`), `classic.html has no #${key}`);
});

test('every link into the homepage from another page lands on a section the journey has', () => {
  // The other pages' navs still link index.html#work, #lab, #about and #contact; the front door keeps them.
  const dir = (d) => readdirSync(new URL(`../${d}/`, import.meta.url)).filter((f) => f.endsWith('.html')).map((f) => `${d}/${f}`);
  const pages = ['classic.html', 'arcade.html', 'starship.html', 'skincare.html', '404.html', ...dir('work'), 'blog/index.html', ...dir('blog/posts'), ...dir('blog/research')];
  let links = 0;
  for (const path of pages) {
    for (const [, key] of read(path).matchAll(/href="(?:(?:\.\.\/)?index\.html|\/portfolio\/(?:index\.html)?)#([a-z0-9-]+)"/g)) {
      links += 1;
      assert.ok(known.includes(key) || aliases.includes(key) || classicOnly.includes(key), `${path} links index.html#${key}, which the front door would drop`);
    }
  }
  assert.ok(links > 10, 'the navs link into the homepage');
});

test('every file the journey names is in journey/, and nothing reaches outside it', () => {
  for (const page of ['index.html', 'arcade.html', 'ship.html', 'invention.html']) {
    const html = read(`journey/${page}`);
    for (const [, attr, url] of html.matchAll(/\s(src|href|poster)="([^"]+)"/g)) {
      if (/^(?:https:|mailto:|data:|#)/.test(url)) continue;
      const path = url.split(/[?#]/)[0];
      assert.ok(!path.startsWith('/') && !path.startsWith('..'), `journey/${page}: ${attr}="${url}" leaves the journey`);
      assert.ok(existsSync(new URL(`../journey/${path}`, import.meta.url)), `journey/${page}: ${attr}="${url}" is missing`);
    }
  }
});

test('the journey is the homepage now, and its rooms stay out of search', () => {
  assert.doesNotMatch(JOURNEY, /name="robots"/, 'the journey must be indexable');
  for (const page of ['arcade.html', 'ship.html', 'invention.html']) {
    // The site's own arcade.html, starship.html and last-invention/ are the pages to find; these are the journey's copies.
    assert.match(read(`journey/${page}`), /<meta name="robots" content="noindex">/, `journey/${page} should be noindex`);
  }
});

test('the journey says none of the retired claims, and never inflates the Claude Code card', () => {
  // answers.js is the ask box's own bank, so it is held to the same words. ship.js is the starship's build.
  const skip = new Set(['ship.js']);
  const files = readdirSync(new URL('../journey/', import.meta.url)).filter((f) => /\.(?:html|js|css)$/.test(f) && !skip.has(f));
  assert.ok(files.length > 20);
  const retired = /800\+\s*(?:people|trained)|people trained|every one (?:of them )?built with AI|\b324 (?:PRs|pull requests|reviewed)|36 authors|half a dozen internal|same accuracy|replacing a legacy SaaS|weekly release cadence/i;
  for (const f of files) {
    const text = read(`journey/${f}`).replace(/"asks": \[[^\]]*\]/g, '');      // the bank's sample questions are a visitor's words, not a claim
    const m = text.match(retired);
    assert.equal(m, null, `journey/${f}: "${m && text.slice(Math.max(0, m.index - 40), m.index + 60)}"`);
    assert.doesNotMatch(text, /top\s+(?:1|one)\s*(?:%|percent)/i, `journey/${f}: the card says "top users", nothing more`);
  }
});

test('the journey\'s pages show no em dash anywhere a reader looks', () => {
  for (const page of ['index.html', 'arcade.html', 'ship.html', 'invention.html']) {
    const text = read(`journey/${page}`)
      .replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ')
      .replace(/<[^>]+>/g, ' ').replace(/&mdash;|&#8212;|&#x2014;/gi, '\u2014');
    const i = text.indexOf('\u2014');
    assert.equal(i, -1, `journey/${page}: em dash in "${text.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, ' ')}"`);
  }
});

test('the journey links the same CV as the rest of the site', () => {
  const site = readFileSync(new URL('../Samuel_Bates_CV.pdf', import.meta.url));
  const journey = readFileSync(new URL('../journey/Samuel_Bates_CV.pdf', import.meta.url));
  assert.ok(site.equals(journey), 'copy Samuel_Bates_CV.pdf into journey/ whenever it changes');
});
