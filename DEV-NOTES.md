# Dev notes: desertcache/portfolio

## The front door is the desert journey (2026-12-20)

The homepage is now a scroll journey through one day in the Arizona desert, from sunrise on Camelback to
the next morning at Snowbowl, above Flagstaff: ten chapters, a 1:52 film cut of them, painted scenes, particles of
sand, dust and snow, and its own music (fetched only when a visitor turns sound on). It lives in `journey/`.

| File | Job |
|---|---|
| `index.html` | The front door. It only sends a visitor to `journey/`, keeping the section a link asked for (the other pages' navs link `index.html#work`, `#lab`, `#about` and `#contact`; `known` in the file lists every section it passes on, `alias` maps `#featured`, and `classicOnly` sends `#build` and `#stack` to the classic page, the only one that has them). With JavaScript off, a meta refresh does the same. |
| `journey/` | The journey, copied whole from the project that builds and checks it (a separate, private one: frame times, scroll pacing, the film, the sound, phones and WebKit are all checked there before a bundle comes here). **Never edit a file in `journey/` by hand.** |
| `classic.html` | The homepage before the journey, unchanged apart from its address tags. Every section below that says "the homepage" or `index.html` means this page now; its tests read it under that name. |
| `scripts/journey.py` | Installs a new bundle: `python scripts/journey.py <bundle.zip>`. It replaces `journey/` whole, removes the journey's noindex, adds the canonical address and link-preview tags, marks the journey's three rooms (its own copies of the arcade, the starship and the talk) noindex so a search finds the site's own pages, and copies in the site's CV. |
| `tests/journey.test.mjs` | Holds the front door to the journey's sections and to every nav link, every file the journey names to `journey/`, the journey's words to the copy rules (no retired claims, the Claude Code card never inflated, no em dash a reader sees), and its CV to the site's. |

- **The CV has two copies.** `journey/Samuel_Bates_CV.pdf` must be the same file as `Samuel_Bates_CV.pdf`
  (a test checks); `scripts/journey.py` copies it, so after a new CV, run it or copy the file.
- **What the copy tests skip in `journey/`, and why:** `ship.js` is the starship's own build (its HUD text is
  the game's), `answers.js` and `facts.js` are no longer among them: since 2026-12-23 `answers.js` is
  desertcache/ask's bank as it stands, so a visitor reads the same answers as in the ask box, and the tests read it too.
- **Size:** about 58 MB in the repo, mostly paintings and music. The music loads only when sound is turned on.
- **The last mountain is the real one.** Snowbowl's runs, lifts and lodges come from OpenStreetMap (ODbL), so the credit under
  "This desert" on the Open projects page has to stay. The terrain and the woods are from USGS data.
- **Going back:** the journey replaced nothing but `index.html`. To make the classic page the homepage again,
  move `classic.html` back to `index.html` and point the tests at it (the 2026-12-20 commit shows every place).

## The homepage has no build step (v5, 2026-09)

`index.html` (now `classic.html`, see above) is the content. It's plain, static HTML: every word, number, and
case study is in the file, so it paints before any script runs, works with
JavaScript off, and link previews and crawlers see the real page. React, the
Babel precompile, `app-v4.*`, `data-v4.js`, and `alive.js` are gone. The old
footgun ("edit the .jsx, forget to rebuild, your change silently doesn't
ship") no longer exists: edit, reload, commit.

The mental model is progressive enhancement, in three layers:

| Layer | Files | Job |
|---|---|---|
| Content | `index.html` | Everything a reader needs. Readable top to bottom with no CSS or JS. |
| Look | `css/site.css` | Tokens, layout, components, motion. One file, sectioned in page order. |
| Behaviour | `js/*.js` (ES modules) | Extras layered on top: the topo shader, reveals, count-ups, modal case studies, copy-email, the orb. |

`js/main.js` imports each feature and runs it inside its own try/catch, so
one failure (say, a GPU driver rejecting the shader) can't break the rest.

### Editing content

- **Text, numbers, links:** edit `index.html` directly.
- **A work card:** each project is an `<article class="card">` in `#work`
  plus a `<dialog class="cs" id="cs-ID">` right after the grid. The card's
  link (`href="#cs-ID" data-cs="ID"`) opens the dialog; the dialog's
  prev/next links point at its neighbours. Keep the ids in sync.
- **Count-up numbers:** add `data-count` to any element whose text is a
  single number (`42%`, `4,321`, `800+`). The HTML keeps the real value;
  the animation is decoration.
- **Reveal on scroll:** add `class="reveal"`. CSS only hides it when JS is
  running (`html.js`), and a 4-second safety net in `<head>` un-hides
  everything if `js/main.js` never arrives.

### Theme

The inline script in `<head>` picks light/dark before first paint (saved
`sb-theme`, else the OS setting). Colours are tokens in `:root` and
`:root[data-theme="dark"]` at the top of `css/site.css`; no component has its
own dark-mode rule. The Lab section is always dark: it re-points the same
tokens to the `--lab-*` values.

### The look: v5.3 "Sedona" (2026-09-26)

The palette is the desert itself: red rock, cactus greens and flowers by
day, an Arizona sunset after dark. v5.0's cream paper, terracotta and
serif read as Anthropic's brand; v5.1 fixed that with chalk and palo-verde
green; v5.3 brings the red back as Sedona rock, on purpose, with guardrails.

- **Colour by role.** By day: Sedona-dust paper (`#f3ebe6`), dusk ink
  (`#1c1624`, a saguaro's purple-black against the sunset), and
  **red rock** as the signal (`--accent` `#a8401d`: buttons, marks, big
  numbers, map slopes). Juniper green is the support colour (`--support`)
  and prickly-pear fruit magenta (`--bloom`) is kept for rare pops; gold
  lives in the drawings and the map's summits, not in the interface. After
  dark it is Sonoran dusk: deep violet (`#150f24`), the rock in its last
  light (`#ff7a45`), and headline words lit amber into pink.
- **Guardrails, so it never drifts back to the Anthropic look.** The red
  has the same hue as Anthropic's clay but is far deeper and more saturated
  (lightness .39 against .60); keep it iron oxide, never lighten it toward
  clay. Keep the ink cool (never a warm charcoal), the type sans (never a
  serif), and let juniper, gold and magenta carry the supporting roles.
- **The hero map is hypsometric:** juniper flats, red-rock slopes, a gold
  summit by day; violet flats, sunlit slopes and gold peaks at dusk
  (`--topo-low/mid/high`), because peaks hold the light longest.
- **Type.** Archivo for everything you read: expanded (`semi-expanded`,
  weight 750–800) for display, normal width for text. Martian Mono
  (`semi-condensed`) for labels and data. Both come from one Google Fonts
  `<link>` that every page repeats; change one, change them all
  (`grep -rl "Archivo:ital" --include=*.html`).
- **Emphasis.** An `<em>` in a headline catches the sunset: the word is
  filled with `--em-sunset` through `background-clip: text` (red rock into
  prickly-pear berry by day, amber into orange into pink at dusk and in the
  Lab), and as the heading arrives the light crosses it in reading order.
  The gradient is 250% as wide as the word: its first 40% is the word at
  rest and the ink after it is where the light starts, so the motion is one
  `background-position` transition. Without `background-clip: text` the word
  is plain red rock; with reduced motion it arrives lit. There is one
  emphasis rule in `site.css`. (v5.4 retired the gold highlighter band,
  `--hi`: it read as a yellow marker.) Selected text is a red-rock wash
  (`--select`) with ink on top.
- **Semantic colours are separate from the brand.** Gains use `--ok`,
  losses use `--neg` (a crimson, kept apart from the rock red). With a red
  brand, a *selection* drawn in the accent would read as "down", so a chart
  draws its selected item in ink.
- `--serif` is now an alias of `--display`, kept so older digests and pages
  that still name it keep resolving.

### The desert drawings and the Lab's sunset (v5.3)

- **The drawings** (saguaros, prickly pear in fruit and flower, barrel
  cactus, ocotillo, a palo verde in bloom, the Sedona buttes) are one SVG
  sprite, `assets/desert.svg`, generated by `scripts/draw_desert.py` (tests:
  `scripts/test_draw_desert.py`). Change the drawing in the script and
  re-run; don't hand-edit the sprite.
- **Styling crosses into the sprite through custom properties**, which
  inherit into a `<use>`: `--illo-line`, `--illo-paper` (the fill behind an
  outline, set to the section background so a pad in front hides the pad
  behind it), `--illo-fruit`, `--illo-flower`, `--illo-ember`, and
  `--illo-w` (stroke width in the drawing's own units, so small drawings
  need a bigger number). Set every colour to one dark value and a drawing
  becomes a silhouette; that is all the Lab does.
- **They draw themselves on.** `--draw` is a registered custom property
  (`@property`), 0 to 1; every stroked path has `pathLength="1"`, so one
  transition animates them all, and fruit and flowers bloom in last. No JS,
  no `@property`, or reduced motion: they are simply there, fully drawn.
- **Placement.** At 1280px and wider they stand beside each section heading
  and bleed into the page margin (`.head-illo`); narrower, they shrink and
  stand on the eyebrow line, top right. If you change a heading's length,
  check 1280 and 1440 for collisions.
- **The Lab is always the sunset room**: a banded sky (`--sun-1…6`), the
  sun going down behind the real Camelback range (the footer's
  `skyline.svg`, reused as a mask), and the drawings in silhouette on the
  ground line.
- **The footer at dusk** gets an afterglow behind the skyline
  (`--afterglow`), so the sun has just gone down behind Camelback.

### Wildflowers (v5.4, 2026-09-26)

- **The spring bloom:** Mexican gold poppies, lupine, globemallow,
  brittlebush, Parry's penstemon, a flowering hedgehog cactus, an agave in
  bloom and grass tufts, all from the same generator and sprite.
- **Beds** (`.bed`, plants inside, sized by an inline `--h` in px): along the
  hero's floor (`.hero-bed`, grouped in `.clump`s), in the bottom padding of
  sections (`.bed-left` / `.bed-right`, alternating), and standing on the
  footer's top edge in front of the skyline (`.footer-bed-l/-r`). Beds live
  in padding on purpose, so they can never sit on content; if you shrink a
  section's padding, shrink `--k` with it.
- **The breeze:** every `.flora` sways on its own timing (`--sway-t`,
  `--sway-d`, `--sway-a`), and each plant is its own `<svg>` so the sway is a
  compositor-only transform. Cacti and agaves are `.plant` and stand still.
  Reduced motion stops all of it.
- **Colour:** each flower has a token (`--illo-poppy`, `--illo-lupine`,
  `--illo-mallow`, `--illo-pink`, `--illo-blue`, `--illo-violet`,
  `--illo-cream`, plus `--illo-flower` and `--illo-ember`), day and dusk. Bodies are filled from `--illo-ground` with a breath of
  juniper through `color-mix` (red for the Sedona rocks), behind an
  `@supports` guard: without `color-mix` they fall back to the plain ground
  colour rather than to black.

### The second flush: no bed repeats itself (v5.5, 2026-09-27)

- **Twenty more drawings** in `assets/bloom.svg` (also from
  `scripts/draw_desert.py`, `build_bloom()`): fairy duster, chuparosa,
  desert bluebells, owl's clover, sand verbena, pincushion cactus, desert
  marigold, sacred datura, teddy bear cholla, purple three-awn, creosote and
  soaptree yucca, plus seeded variants of the first flush (the functions take
  a `seed`: same species, different individual) and two colour variants,
  firecracker penstemon and claret cup. `desert.svg` stayed byte-identical.
- **The rule, enforced:** across every bed on the homepage a drawing appears
  at most twice, never twice in one bed, and its second appearance is
  mirrored (`.flip`, the individual `scale` property, so the sway's
  `transform` still applies). `test_no_bed_repeats_itself` fails the build if
  an edit breaks it. When you add a bed, pick drawings that are on the page
  once or not at all.

### Wildlife (v5.4, 2026-09-26; the neighbourhood v5.5, 2026-09-27)

- **Who lives here:** a greater roadrunner on the hero's floor and on the
  Lab's sunset ground (in silhouette), a loose flock crossing the Lab's sky,
  and a red-tailed hawk circling a thermal over Camelback on the contour map
  (wide screens only; since 2026-11-14 the map is at the foot of the page). They're
  drawn by `scripts/draw_fauna.py` into `assets/fauna.svg`, in the plants'
  hand and colour properties, so the Lab's silhouette rule covers them too.
- **The roadrunner is a flip-book driven by scroll.** Its symbol holds six
  run poses and two standing ones (tail down, tail flicked); `--frame` (a
  registered `<integer>`, inherited into the `<use>`) picks one. Its
  position is a function of scroll: over the stretch in which its `.trail`
  rises through the screen, its hip goes from `--run-from` to `--run-to`
  (fractions of the trail's width, set in CSS so breakpoints can move
  them). It chases that spot with a 0.12 s lag, so a flick of the wheel reads
  as a dash; scroll up and it turns round; stop and it stands and flicks its
  tail (`tail-flick`, on `[data-state="idle"]`).
- **Why its feet don't skate:** the legs are solved by two-bone IK from a
  stride loop in which a planted foot sweeps back at an even pace, so one
  stride carries the bird exactly `STRIDE / STANCE` units. The generator
  writes that number (and the frame numbers, viewBox and hip) into
  `js/fauna-data.js`, and `js/roadrunner.js` advances `--frame` by distance
  covered, capped at 7 strides a second so fast scrolling reads as a blur of
  legs instead of strobing. Maths in `js/wildlife.js`, tested in
  `tests/wildlife.test.mjs`; drawing checks in `scripts/test_draw_fauna.py`.
  Change a number in the generator and re-run it; never edit the outputs.
- **The neighbourhood** (`assets/critters.svg`, `js/critter-data.js`, from
  `build_critters()`): one animal to a section, each on its own `.trail` in
  the section's bottom padding, behind its flower bed, and each with its own
  gait in `js/trails.js`. A rattlesnake slithers across the Featured Program
  section (a wave travels down its body, stepped by distance like the
  roadrunner's legs) and at rest flicks its tongue and buzzes its rattle. A
  desert hairy scorpion darts across Work (it commits to a spot, dashes,
  freezes; `dart()` in `js/gaits.js`), raises its tail at rest, and glows
  cyan at dusk the way scorpions do under ultraviolet. A Sonoran Desert toad
  hops across Background in whole hops (`hop()`: it can't stop in mid-air)
  and blinks and breathes at rest. A javelina trots into the footer as the
  page ends and roots about. Frame 6 is every animal's resting pose, so the
  registered `--frame` (initial 6) is right for all of them.
- **Added 2026-11-14.** The javelina was redrawn: the first had a cone for a
  head and single lines for legs and read as a shrew. It now has a wedge head
  a third of its length that ends in a flat disc (the outline's closing line),
  legs with thickness (`j_limb`: an outline left open at the top so it runs
  into the body) and solid hooves; a test holds the snout and the head's share.
  A Gambel's quail hurries three chicks along the bottom of How I build. The
  chicks are separate animals on the same trail: `js/trails.js` leads the
  first animal on a trail by scroll and has each one after it chase the spot
  `data-gap` trail-heights behind the one ahead (`spotBehind` in
  `js/covey.js`), each a little slower to react than the last, so the line
  strings out on a dash, closes up at a stop, and re-forms on the other side
  when she turns round. At rest they peck, out of step (`--i`, which is also
  where a chick stands without the script). A trail goes live only if every
  animal on it is known, so a stale cached `critter-data.js` leaves the covey
  standing still, not half placed. And a hummingbird works three of the
  ocotillo's flower spikes beside the contact heading, on wide screens: pure
  CSS, two stacked drawings (the bird and its wings) so the wings beat by one
  scale about the shoulder while the body holds still. Its positions are in
  the ocotillo's own units (`--u` in `.hummer`), and a test ties the wing
  pivot and the bill tip in the CSS to the generator's numbers.
- **One engine:** `js/trails.js` drives every animal on a trail (gaits:
  run, dart, hop). `js/roadrunner.js` is now a one-line re-export kept only so
  a cached older `main.js` still finds it; new pure logic went into a new
  module (`gaits.js`) rather than new exports on an old one, for the same
  reason.
- **ViewBoxes start at 0 0.** A `<use>` lays its symbol's viewport at the
  outer `<svg>`'s origin, so a symbol whose viewBox starts elsewhere is drawn
  shifted by that much (v5.4's roadrunner stood 13 units below its own feet).
  The generators now shift the drawing into a `0 0 w h` box, measured from
  the paths themselves (`path_points`), and a test holds every symbol to it.
- **Cost:** everything moves by transform. The flock and the hawk are pure
  CSS (a full-width track translated across, the wingbeat a vertical scale
  through zero); the roadrunner's loop runs only while its trail is on
  screen and something is moving. Reduced motion stops all of it and leaves
  each animal standing in its scene (`--rest`, and `--x` for the birds).

### The hero map is real terrain (v5.2 "Arizona", 2026-09-26)

**Moved 2026-11-14:** the map is no longer the hero's background. It is the band at the foot of the
homepage, and the hero holds the painting (see "The painted skyline"). Everything below about how
the map is built still holds; read "the hero" as "the map's box" (`.map-stage`).

The contours in the hero are Camelback Mountain and the Phoenix Mountains,
drawn from USGS elevation data, not noise. The cursor still raises a hill,
and the "field notes" card reads out the real coordinates and elevation
under the pointer, the named peak when you're on one, and a true scale bar.

| File | Job |
|---|---|
| `scripts/build_terrain.py` | Fetches AWS Terrain Tiles, checks the named summits against the data (it refuses to build if one is more than 15 m off), and writes the next three files. Run it only to change the map; the site never runs it. Tests: `scripts/test_build_terrain.py`, offline, on synthetic terrain. |
| `assets/terrain/heightmap.webp` | Elevation on a north-up lat/lon grid (16 m texels, ~160 KB), 12 bits packed into red and green: `v = 16*R + G/16`. Lossless; never re-save it through an image editor. |
| `js/terrain-data.js` | Generated: extent, size, elevation range, named peaks. Don't hand-edit. |
| `js/arizona.js` | Pure helpers: which ground the canvas frames (`viewFor`), pixel-to-coordinate mapping, heightmap decoding and sampling, the legend readout, the scale bar, Phoenix time. Tested in `tests/arizona.test.mjs`. |
| `js/topo.js` | WebGL: uploads the heightmap, draws USGS-style contours (20 ft, 100 ft, a bold index line every 500 ft), the cursor hill and the night sky, and keeps the legend current. |

Things worth knowing before touching it:

- **The shader does its own bilinear filtering**, on a NEAREST texture. A GPU
  filtering the two packed bytes itself may round each to 8 bits, which
  terraces the lines.
- **Colour management is off when decoding the heightmap**
  (`createImageBitmap` with `colorSpaceConversion: 'none'`, or
  `UNPACK_COLORSPACE_CONVERSION_WEBGL = NONE` on the `<img>` fallback). A
  colour profile "correcting" those bytes would move mountains.
- **Framing.** `viewFor` keeps Camelback at a designed spot (upper right on
  desktop, behind the headline on a phone) and zooms in rather than show
  ground the heightmap doesn't have. The view drifts about 100 m on a slow
  loop; `data-seed` on the canvas pins that moment (the OG card uses 0, the
  framing as designed).
- **Elevation readout.** The terrain's value, except within ~90 m of a named
  summit, where it shows the published spot height: the data is smoothed,
  so summits read about 20 ft low, and a local would notice.
- **Cost** is lower than the old procedural shader: one full-screen triangle,
  four texture reads a pixel, the ~2.2-megapixel buffer cap, ~20fps while
  idle, nothing while the hero is off screen or the tab is hidden. Reduced
  motion gets one still frame (the readout still works; the hill doesn't).
  No WebGL, or no heightmap, means no canvas, just paper.
- **Cache safety.** The new helpers went into new files (`arizona.js`,
  `clock.js`, `terrain-data.js`) and `lib.js` kept its exports, including
  the now-unused `coordsFor`, for the same reason `editions.js` exists.
  `coordsFor` can go in any later release.

### The skyline and the clock

- **The footer skyline** is `.footer::before`: `assets/skyline.svg` as a CSS
  mask, filled with `--bg-tint`. It is the real skyline, looking north
  across the city from about 8 km south-southwest of Camelback (eye 60 m up,
  heights doubled), built by the same script from the same data. CSS only,
  so every page with the shared footer has it; phones see a 900px-wide crop
  that keeps Camelback in view.
- **The Phoenix clock** in the contact section is `js/clock.js`
  (`Intl.DateTimeFormat`, `America/Phoenix`), ticking on the minute. With
  JS off, the line still names the time zone.

To change the map (a different peak, extent, or texel size), edit the
constants at the top of `scripts/build_terrain.py` and run it:

```bash
python3 scripts/build_terrain.py   # needs numpy + Pillow; caches tiles in ~/.cache/portfolio-terrain
```

### The painted skyline (2026-11-14)

- **What it is.** `.hero-art` (id `painted-skyline`) in the homepage hero: a pastel drawing of
  Camelback, one of five hours of the same place. It was first a band above the footer (PR 34);
  on 2026-11-14 it traded places with the contour map, which is now that band (see "The map at the
  foot" below). It is a CSS background, not an `<img>`: the rule that matches is the only file
  fetched. On a wide screen it fills the hero and `.hero-painted::before` washes page colour under
  the text column; at 1100px and under (one column) it is a banner above the headline. Its label
  is `.hero-cap`: top right in the sky on a wide screen, under the banner on a narrow one.
- **It keeps time.** There are five paintings of the same place: morning and golden hour on light
  paper, dusk, the small hours and a monsoon storm on dark. The theme picks the family and the
  clock in Phoenix picks the hour: light is morning from 3 AM to 1 PM and golden hour otherwise;
  dark is the small hours from 10 PM to 5 AM, the storm from 3 PM to 10 PM between 15 June and
  30 September, and dusk the rest of the time. The rule is `hourFor` in `js/hours.js` (pure, tested
  in `tests/hours.test.mjs`). **The pick happens in the `<head>` script**, before first paint: it
  sets `data-day` and `data-dusk` on `<html>`, the `.hero-art` rules in `css/site.css` draw the
  matching file, and the script preloads that same file (1200 wide under 900px, 2400 from there:
  keep the breakpoint the same in both places). The rule is therefore written twice, in the head
  script and in `hours.js`; a test runs the head script in a sandbox for every hour of six days and
  holds the two together. `js/plate.js` only does the words: the label for each theme, the line
  about the clock, and the `aria-label`, which follows the theme switch. Without JS the page keeps
  morning. `?hour=golden|night|monsoon|morning|dusk` in the address shows an hour the clock isn't
  showing, in the theme it belongs to (the write-up links to three).
- **It stands in for two things, on the homepage only:** the contact section's afterglow
  (`.contact:has(+ .plate)`) and the footer's flat skyline strip (`body:has(.plate) .footer::before`).
  Every other page keeps the strip.
- **The ridge is `assets/skyline.svg`.** `scripts/paint/camelback.js` reads that file, so the painted
  ridge is the one `build_terrain.py` made. If the skyline is rebuilt, repaint.
- **The source is `scripts/paint/`:** `engine.js` (the renderer: paper tooth, five tools, strokes,
  hatching, a PNG writer; no dependencies, Node 22 or newer), `kit.js` (drawing helpers),
  `camelback.js` (the scene) and `export_assets.py` (Pillow: masters to web sizes). To repaint:

  ```bash
  for m in light golden dark night monsoon; do MODE=$m S=2 node scripts/paint/camelback.js; done
  # about 15 s each (the storm 40 s); writes scripts/paint/out/camelback-<hour>.png (git-ignored, about 22 MB each)
  python scripts/paint/export_assets.py            # assets/painted/camelback-<hour>-{1200,2400}.{webp,jpg}, camelback-detail
  ```

  The randomness is seeded, so the same code renders the same bytes. Every mode builds every position
  (trees, roofs, shrubs) before any paint, which is what keeps the pictures the same place: add a
  new placement to the layout block at the top of the scene, never inside a stage. A new hour is a
  sky ramp, a stage for its sky, and a lean in `adapt()`, which every colour passes through.
  **After any change to the scene, check the stroke counts** the script prints against these:
  morning 113,529, golden 120,648, dusk 104,931, night 109,738, monsoon 185,209. A different count
  in a mode you did not mean to touch is a bug (adding the later hours changed dusk by 77 strokes:
  a helper in `mountain()` shadowed the mode variable), and `UPTO=<stage>` finds the stage.
- **Fit.** `.hero-art` covers its box from `64% 100%`, so Camelback stays in view however the sides
  are cropped (a phone's banner uses `64% 78%`, to keep the ridge and the valley). The file's top
  rows are the page colour (`#f3ebe6` and `#150f24`, the `matte` at the end of the scene), and a CSS
  mask softens the top edge where sky is cropped. If `--bg` changes, repaint.
- **The map at the foot.** `<figure class="plate map-band" id="terrain">` at the end of `<main>`
  holds the contour map that used to be the hero's background: `.map-stage` with the `#topo` canvas,
  the hawk on its thermal, and `.map-legend`, the coordinate, elevation and scale readouts that
  used to sit in the Try it card. `js/topo.js` finds its box with `closest('.map-stage, .hero')`
  (`.hero` is still the share-card page, `scripts/og-card.html`) and reads `--topo-alpha` from the
  canvas, so the band can draw the lines stronger than the faint backdrop they were. `js/main.js`
  starts the map when it comes within 900px of the screen, so a visitor who never scrolls down
  doesn't fetch the heightmap or open a WebGL context. The figure keeps the `plate` class, which is
  what tells the contact section to drop its afterglow and the footer its skyline strip.
- **Elsewhere.** The Lab's fifth card (`.lab-card-wide`, the full width of the grid, with a
  `.paint-stage`) always shows the dusk picture, because the Lab is always dark. It is a lazy
  `<img>`, the only painted `<img>` on the homepage.
  `work/painted-skyline.html` is the write-up. Its stills `liftoff-1600`, `first-attempt-canvas` and
  `second-attempt-paper` come from two earlier pictures of the same session; their sources are not in
  this repo. A test checks that both theme pictures are there and lazy, and that every
  `assets/painted/` file a page names exists.
- **Credit stays exact.** Claude wrote the renderer and drew the pictures, and the write-up's "Who
  did what" section says so. Keep that true if the page is edited.

### The Luck Machine (2026-12-31)

`luck-machine.html`: 200 identical simulated AIs take a test, the best score looks brilliant, and a fresh test
brings it back. Linked from the journey's Open projects page (the line comes from the journey's own source).

- **Files.** `js/luck-math.js` is the arithmetic, with no page in it; `js/luck.js` draws the stage and finds the
  words; `css/luck.css` adds to `css/play.css`, which brings the room and the notes. Nothing is loaded from elsewhere.
- **Exact or simulated.** The numbers under the dials and the hundred squares are calculated (binomial
  distribution, ties settled at random). The rounds are played out. `tests/luck.test.mjs` holds the two to each other.
- **Numbers in the text** (18 points, 720 questions, 3 times in 100) also stand in the HTML, for the first paint and
  for readers without JavaScript. A test fails when they drift from the arithmetic.
- **`?seed=11`** in the address plays the same rounds every time. The share picture uses it (`scripts/og_luck.py`).
- **Colors carry meaning:** gold is the first test, pink the fresh one, and the winner also wears a ring.
- **Credit stays exact.** Claude picked the idea, wrote the page and put it live on its own, in an evening Sam left open.

### The Easy Judge (2026-12-31)

`easy-judge.html`: an AI judge that is right 95% of the time and has caught nothing, and a line to drag. Built like the
Luck Machine and on its frame (`css/play.css`, `css/luck.css`, plus `css/judge.css`): `js/judge-math.js` is the
arithmetic, `js/judge.js` the stage and the words, `tests/judge.test.mjs` holds both. The suspicion scores are laid out
evenly along two bell curves, so there is no luck in the counts. Gold is a bad answer caught (it also wears a ring), pink
one missed, white a good one flagged. The share picture comes from `scripts/og_judge.py`. Claude's pick, like the Luck Machine.

### Checks

```powershell
npm install        # once, in this directory
npm test           # unit tests for js/lib.js, editions.js, arizona.js, wildlife.js, plus the homepage content
                   # checks (tests/homepage-content.test.mjs) (Node's built-in runner)
npm run check      # type-checks js/ via JSDoc + TypeScript, no build output
python -m pytest scripts   # the Python scripts: digest ingest, terrain build, drawings
```

`tests/homepage-content.test.mjs` holds the copy rules that apply to every edit: no em dash anywhere a
reader looks on the homepage or a work sample (text, SVG labels, tab title, link-preview text), every
`#link` and `data-cs` resolves, and each work card has its dialog, in card order, with prev/next links
that go round in one loop. It also holds the card from Anthropic's Claude Code team to its exact words
(quote it, never inflate it) and counts training in people, never leaders. Public copy also carries no
employer-internal numbers, codenames or vendor names, and no head counts for the outsourced teams.

Pure logic lives in `js/lib.js` (and its newer siblings, `editions.js`,
`arizona.js` and `wildlife.js`) precisely so it can be tested without a
browser. If a new
helper doesn't touch the DOM, put it in one of those and test it.

### Images

- `assets/headshot-600.*` and `headshot-96.*` are square crops of the
  original headshot (WebP with a JPEG fallback via `<picture>`).
- `assets/claude-code-card.*` (How I build, Fig. 1) is Sam's photo of the
  package from Anthropic's Claude Code team: a 4:3 crop of the original,
  converted from Display P3 to sRGB, every metadata tag stripped, 1200×900,
  WebP with a JPEG fallback, lazy-loaded.
- `assets/starship-corridor-headless.*` and `starship-corridor-headed.*` are Fig. 1 of
  `work/starship-agent-fleet.html`: the starship's `corridor` camera from one build, shot by
  `npm run verify` (software renderer, 1.9 fps) and `npm run verify:headed` (real GPU, 141 fps) on the
  same machine (2026-10-27). 800x450, WebP with a JPEG fallback. The side-by-side styles are `.duo`
  at the end of `css/site.css`. The figure's labels say "frames a second", not "fps", so one
  camera's numbers don't read as the game's headline 131 fps.
- `assets/og.png` is the link-preview image: the journey's painted opening (round 6, 2026-12-21), rendered and
  shrunk to 256 colors by the private project that builds the journey (`work/pigment/card/card.py` there).
  Until then it was `scripts/og-card.html`, the classic page's contour map, which is kept.
- `404.html` is a page of its own, painted like the journey: it uses the journey's still of the opening, its roadrunner and
  its faces, all by absolute path. Its source is the private project's `work/pigment/live/404.html`.
- `assets/terrain/heightmap.webp` and `assets/skyline.svg` are generated by
  `scripts/build_terrain.py` (see "The hero map is real terrain").
- `assets/painted/*` are the painted skyline's exports and its write-up's stills (see "The
  painted skyline"): WebP with a JPEG fallback, the two theme pictures at 1200 and 2400 wide.
- `favicon.svg` and `assets/apple-touch-icon.png` share the contour mark
  used in the nav.

### The blog is on the same system (2026-09-23)

`blog/index.html`, `blog/_post.template.html`, and every rendered post load
`css/site.css` plus `blog/blog.css`, and run `js/blog.js`. Same nav, footer,
theme toggle, tokens, and focus rings as the homepage; `styles-v4.css` is
gone.

| File | Job |
|---|---|
| `blog/blog.css` | Only what a long read adds: the reading column (`--measure`), the wide lane tables may grow into (`--wide`), the digest's classes, the archive. Sectioned like `site.css`. |
| `js/blog.js` | Entry point for every blog page: theme, frosted nav + read-progress, the archive list, links to the editions either side, reading time. Same one-try/catch-per-feature pattern as `js/main.js`. |
| `js/editions.js` | The pure helpers behind it (`validPosts`, `postNeighbors`, `editionTitle`, `readingMinutes`), tested in `tests/editions.test.mjs`. A separate file on purpose: a visitor can hold a cached `lib.js` from before these existed, and a missing named export stops a module from loading at all. `lib.js`'s `latestPost` reuses `validPosts`, so the homepage card and the archive can't disagree about which posts are valid. |

Things worth knowing before touching the blog:

- **Posts are rendered once, at publish.** Changing the template changes no
  existing post until each is republished: `py scripts/ingest_digest.py --file
  blog/hill-money-watch-DATE.html --force` (repeat `--file` for several). The
  digest drafts are gitignored; if one is missing, it can be rebuilt from the
  rendered post (the post's `.post-body` is the digest's `<article>`, and
  `<title>`/`meta[hmw-date]`/`meta[hmw-summary]` round-trip byte for byte).
- **`blog.css` owns the digest's look.** Digests still carry an inline
  `<style>` so a draft reads when opened by itself, but on the site the
  `.post-body …` rules win on specificity. Older digests' inline rules use v4
  token names (`--paper-2`, `--rule`, `--rule-2`); `blog.css` aliases those to
  v5 values so nothing falls through. The class vocabulary digests may use:
  `hmw-note`, `hmw-meta`, `hmw-lag`, `hmw-sources`, `hmw-table` (plus
  `hmw-trades` / `hmw-tape` / `hmw-status` to keep numeric columns on one
  line), and `pill` + `pill-buy` / `pill-sell` / `pill-roll` / `pill-none`.
- **Bump the `?v=` on the `blog.css` link** (template + `blog/index.html`)
  whenever a change needs HTML and CSS to agree, then republish the posts.
  GitHub Pages lets browsers cache for 10 minutes, and new markup against a
  stale stylesheet renders unstyled.
- **The archive list is rendered by JS** from `blog/posts.json`. With JS off
  (or if `js/blog.js` never arrives), a fallback line says the list needs
  JavaScript; the Research list below it is static.

## skincare.html is precompiled too (2026-08-15, reskinned 2026-09-27)

The skincare protocol page is written in Tailwind utility classes, but it does
**not** load the Tailwind play CDN. `skincare.css` is a static 19KB sheet built
from `skincare.src.css` + `tailwind.skincare.config.js`. After editing any
**class** in `skincare.html`, or anything in `skincare.src.css`, rebuild:

```powershell
npm run build:skincare
# or npm run build  (same thing: skincare is the only build left)
```

Why not the CDN: `cdn.tailwindcss.com` ships ~400KB of JS that JIT-compiles on
every page load (visible flash of unstyled content), and it serves **no CORS
header**, so `integrity`/`crossorigin` can't be used: adding SRI there makes
the script fail to load outright. A static sheet costs a build step and removes
the third-party script entirely.

Two things about that build worth knowing before you touch it:

- The palette lives in CSS custom properties as **rgb channel triplets**
  (`--sk-ink: 28 22 36`), wired into the Tailwind config as
  `rgb(var(--sk-ink) / <alpha-value>)`. That form is what keeps opacity
  modifiers (`bg-paper/50`, `bg-ochre-light/40`, `bg-opacity-90`) generating
  correct CSS. Plain `var(--x)` would silently break all of them.
- Rules in `skincare.src.css` sit **outside** any layer directive on purpose.
  Tailwind content-scans layered CSS and can drop selectors that never appear
  in the HTML, and `[data-theme="dark"]` / `.theme-fade` only ever exist at
  runtime. (When grepping the built file: the minifier unquotes attribute
  selectors to `[data-theme=dark]` and collapses `::after` to `:after`.)

Since v5.5 it wears the site's look. `css/site.css` loads first for the nav,
the footer and the tokens; `skincare.css` (with Tailwind's preflight) comes
after, so the document keeps the base it was built on while the nav and
footer, styled by class, are untouched. `js/page.js` runs the site's theme
toggle and nav (same `sb-theme` key as every page). The `--sk-*` palette is
the site's Sedona day and Sonoran dusk (ochre is red rock; sage and slate
keep their meanings, recovery and BHA, and clear 4.5:1 on their tints);
`font-serif` headings take the site's display cut (Archivo semi-expanded,
750) and `font-mono` is Martian Mono set semi-condensed, as everywhere else.
The document header pins under the fixed nav on wide screens only
(`lg:sticky` + `.doc-head`); on a phone it's too tall to pin. The end-note
keeps `pb-28` so the footer's skyline, which rises into the space above the
footer, doesn't cover it.

## The homepage Lab grid (2026-10-05, cut back and refilled 2026-10-27)

Four cards in a two-column grid (one column under 720px): The Arcade, Answer
Finder, Training wheels and Field guide evals. A fifth, The painted skyline, runs the
full width under them (`.lab-card-wide`; see "The painted skyline"). Each card is one big link: the title's
`.lab-card-link` stretches over the card with `::after` (z-index 1), and the
things that must stay their own (`.lab-chips`, `.lab-links`) sit
at z-index 2. Keep stages as plain `aria-hidden` divs, never links, or the
links nest. Every card carries a `.lab-how` "How it works" line. The Arcade
card shows only the four titles where you watch an AI think, each chip a deep
link (`arcade.html?game=<id>`); the classic clones stay on `arcade.html`, off
the homepage. The Answer Finder card's `[data-ask-focus]` button is wired in
`js/ask.js` (no new export, so a stale cached module can't break the graph).
Two cards left the grid on 2026-10-27: Hill Money Watch (the blog stays, and
its no-verdict rule is a line on the blog index) and Samantha UI (the orb
already lives in the ask bar). `initLatestDispatch` and `initOrb` stay in
`js/lab.js` and find nothing to fill: a cached `main.js` still imports them.
Their `.dispatch-*`, `.orb-*` and `.lab-live` styles are still in `site.css`,
unused (`.ticker` there still runs the blog index's band).
Training wheels and Field guide evals are the two open repos
(github.com/desertcache/training-wheels and /field-guide-evals); their card links 404 until those
repos are public, so publish them before this page. Their stages are plain markup too:
`.guard-stage` is one refused command, the way the hook answers it, and `.eval-stage` is the
held-out scores as bars, each bar's length set by `--p` in its `style`. The 15 and 26 of 40 are
held-out runs that never get redone, so they don't drift; if a new answerer is quoted, change the
bars and the card's sentence together.
Browser tests that click a card's text need `force: true`: the link layer is
on top by design.

## The Lab's rooms: arcade.html and starship.html (2026-09-27)

Both wear the site's chrome: the real nav (Lab marked current), the
homepage's section head (eyebrow, a title whose `<em>` catches the sunset,
a lede, a desert drawing) and the footer with the side quests. `css/play.css`
is the room itself: dark in both themes like the Lab, with the sunset's glow
along its floor. `js/page.js` is their script entry (theme toggle, nav).

- `arcade/main.js` owns the cabinet's contents. Keep every hook it reaches
  for: `#arcade-section`, `#gameCanvas`, `#arcade-menu`, `.arcade-btn`,
  `[data-game]`, `#btn-*`, `#game-over-screen`, `#final-score`,
  `#hud-score`, `#current-score`, `.crt-off`. Pac-Man draws its own score
  (`ownHud`), so the page's HUD shows only for the other games.
- The arcade no longer sets `user-scalable=no` (it blocked pinch zoom, an
  accessibility failure); `touch-action: manipulation` on the cabinet stops
  double-tap zoom mid-game instead.
- **Ten titles plus "Watch the AI play" (2026-10-04).** A game is a module
  `{ id, title, mode, ownHud?, start(env) => { tick } }` in `arcade/games/`,
  listed in `GAMES` in `main.js`, with a `#btn-<id lowercased>` tile and a
  `[data-game=<ID>]` PB span in `arcade.html`. Ids: PACMAN, PACMANAI, SNAKE,
  FLAPPY, BREAKOUT, ASTEROIDS, FOUR, EVOLVE, CROSSING, SWARM, QUADRA. Bigger
  games keep helpers in a folder of the same name (`games/swarm/`, ...).
  PACMANAI is the Pac-Man module started with `env.autopilot = true`; the
  autopilot lives in `games/pacman/autopilot.js` and must leave PACMAN as is.
- **Twelve titles (2026-10-05):** PINBALL (Dust Devil Pinball) and MESA (Mesa
  Lander), plus MESAAI ("Watch it learn"), the Mesa module started with
  `env.learn = true`. PINBALL runs on the `tall` screen mode (450x720 vector).
  Each mode in `engine/canvas.js` `MODES` carries its own display caps
  (`maxW`/`maxH`, CSS px); the window caps the height too (see "Screen size and
  Fill screen" below, which also has the current caps).
- Menu keys: 1-9, 0, - and = start the numbered tiles (0 is 10, - is 11, = is
  12), A starts the AI Pac-Man and L starts Watch it learn. Deep links:
  `?game=<id>`; add `&debug=1` for a seeded RNG and `window.__arcade` (state
  plus per-game test actions).
- Style: Crossing and QUADRA are flat ink-and-paper in the desert palette
  (Crossing draws the site's own roadrunner and plants from `assets/`); Swarm,
  Asteroids and the rest are neon vector. No trademarked names or the source
  games' signature mechanics (Swarm has no captured ship).
- Phones: under 600px the cabinet runs edge to edge with a 4px bezel; the page
  gutter, cabinet padding and bezel used to leave a 288px canvas at 390px.
- `audio.noise()` plays a slice of one shared 2 s buffer; don't go back to a
  fresh buffer per call (1.5 ms spikes in Swarm's explosions).
- **Game deck and "How it works" (2026-10-05).** Under the cabinet, `#game-deck`
  holds one cartridge per entry in `GAMES` (built in `main.js`; labels in
  `CARTS`, pixel icons in `arcade/icons.js` as 12x12 strings). A cartridge
  click, the arrows, `[` / `]`, and the Menu button all switch without leaving
  the page; `sceneChanged()` lights the cartridge, swaps the explainer, and
  rewrites `?game=` with `replaceState`. Buttons blur after a click, or the
  next Space (fire, flap, drop) would click the cartridge and restart the game.
  Explainer copy lives in `arcade/explainers.js`, one entry per id plus MENU;
  every number in it was read from the game's code or test runs, so update it
  with the code. On phones the cabinet drops its menu height while a game runs
  (`.is-playing`), so the deck sits right under the screen.
- **Library menu and now-playing bar (2026-10-05, replaces the cartridge strip
  above).** The menu is twelve tiles in menu-number order (4 across on desktop,
  3 on phones; the number keys follow the grid, arrow keys walk it using the
  live column count). Tiles are static markup in `arcade.html`; `main.js` only
  paints their pixel icons (`[data-icon]`). Pac-Man and Mesa Lander carry an AI
  twin (`btn-pacmanai`, `btn-mesaai`) as a strip on their tile, so there are 12
  tiles but still 14 `GAMES`; `STEPS` is `GAMES` minus the twins and is what `[`
  / `]` and the bar's arrows walk (12 stops). Under the cabinet, `#game-deck` is
  now previous / now playing / next, plus a mode button (Watch the AI / Play it
  yourself) and All games; `renderDeck()` in `main.js` drives it from
  `sceneChanged()`. A dim `.screen::after` scrim sits over the attract demo
  while the menu is up (`.arcade-cabinet:not(.is-playing)`). Tile selectors are
  prefixed `.menu-buttons` because the base `.arcade-btn` rules come later in
  `play.css`. A new game needs a tile, a `[data-game]` PB span, an icon, a
  `LABELS` entry, and (if it has an AI twin) an `AI_TWIN` / `HUMAN_TWIN` pair.
- **Screen size and Fill screen (2026-10-05).** The display canvas used to cap at 800px and 72% of
  the window height. `engine/canvas.js` now caps per mode at 1200x760 (landscape), 600x860 (tall) and
  700x800 (portrait), and the height budget is `innerHeight - pageChrome()`: the nav, the cabinet's
  padding and the bezel, the game bar and its gap, all MEASURED from the live layout, plus 24px of
  air (12 under the nav, where `startGame` scrolls the stage via `showStage()` in `main.js`, which
  honors the html `scroll-padding-top`; 12 below). So cabinet plus game bar fit the window with no
  scrolling, down to a 220px screen (`MIN_H`); a landscape phone can't fit and keeps that floor.
  While a game runs the cabinet drops its 520px menu min-height (`.is-playing`). Pac-Man's integer
  device-pixel scaling still steps in whole multiples, so at 1x DPR a ~780px window gives it 1x.
  Cabinet padding and bezel were trimmed (44px top for the bar, 10px bezel; the CRT overlay,
  scrim and HUD offsets follow). Above 1200px `.cabinet-stage` breaks out of the text column
  (up to 1360px). **The wrapper is `.cabinet-stage`, never `.arcade-stage`:** `site.css` styles
  `.arcade-stage` for the homepage Lab card (16:9, `overflow: hidden`, two decorative bars), and
  the first version of this wrapper reused the name, so at 1360px wide it was pinned to 765px and
  clipped the bottom of the cabinet and the whole game bar. `play.css` and `site.css` share one
  namespace on the arcade page, so grep both before naming a class. The stage wraps the cabinet
  and the game bar; the cabinet bar's FILL SCREEN button
  calls `requestFullscreen()` on it, and in fullscreen `availableBox()` ignores the caps and takes
  the room's own height. Hidden under 600px and where the browser can't fullscreen an element
  (iPhone). Vector games are scaled up from their fixed logical size, so they soften a little past
  1x; pixel-art Pac-Man still scales by whole device pixels.
- **Dust Devil Pinball (2026-10-05).** `games/pinball.js` is the cabinet side
  (input, one tick, sound cues); the game is `games/pinball/`: `physics.js` and
  `rules.js` are pure (Node tests import them), `table.js` holds all geometry as
  data for the physics and `art.js` (the still table is painted once
  offscreen), plus `strip.js` (dot-matrix strip), `sfx.js`, `gfx.js`. 12
  substeps per tick; flippers bounce the ball off their moving surface. Debug:
  `__arcade.gameState` (ball, flippers, score, ballNumber, ballsLeft = balls
  still to come, lanes, targets, tiltWarnings, ballSave in ticks, `.game` =
  rules) and `__arcade.actions` (placeBall, flip, launch, plunge, drain,
  nudge, hitTarget, lane). Tests: `tests/pinball.test.mjs` (38, about 2.6 s),
  including one that pins every number the explainer quotes. Fragile: the
  table is tuned as a whole (sand strip `FELT` + open rail foot = orbit, right
  ledge + left flap = outlane drains, tall left lane pin = plunges); tests pin
  those shots, so change geometry only with them running.
- **Mesa Lander and Watch it learn (2026-10-05).** `games/mesa.js` is the
  cartridge: MESA is the player's game (`mesa/play.js`); `mesa-ai.js` starts it
  with `env.learn = true` for the agent view (`mesa/watch.js`). Physics, levels,
  the agent's fixed world (`env.js`: one mesa, random starts, free fuel), the
  hand-written MLP, Adam and PPO (`net.js`, `learn.js`) and the shown flight
  (`flight.js`) are DOM-free, so Node tests import them. The learner trains
  inside `tick()` on a time budget (6 ms at 1x up to 12 ms at 4x, capped per
  tick and trimmed if the page slips) and stops at 1.5M decisions; one seeded
  RNG feeds every draw, so a seed reproduces training exactly on one JS engine
  (Node and Chrome differ in the last bits of tanh and exp). The lander on
  screen is a frozen copy of the newest brain sampling like the learner: no
  pretrained weights, no hand-written pilot (a scripted pilot exists only
  inside the tests). Debug: `?debug=1&seed=N`, `window.__arcade.gameState`, and
  actions (`setState`, `setSpeed`, `newBrain(seed)`, `runSteps(n)`, `trainOn`,
  `hold({left,main,right})`, `sim(n)`, `setLevel`, `end`). `npm test` covers it
  (`tests/mesa.test.mjs`, about 3 s); the learning gate,
  `node scripts/mesa-train-check.mjs` (5 seeds x 60 s, 4 must reach 70% over
  their last 50 practice attempts), is not in `npm test`. Fragile: the
  defaults in `learn.js`, `env.js` and `physics.js` ARE the gate's
  configuration; change one and re-run the gate, then re-check the on-screen
  labels and the explainer numbers. Known: the side panels' small labels are
  about 6 CSS px on a phone (key numbers are larger), like EVOLVE's brain panel.
- The starship is a separate app (desertcache/starship), framed only when
  you board; this page is the dock. Touch-only or narrow screens get the
  poster and a note.

## The Last Invention: a talk in the Lab (2026-11-25)

A 25-slide presentation on AI and the intelligence explosion that Claude Opus 5.5 wrote, designed and
coded in one Claude Code session from a one-paragraph prompt. The homepage shows it as a second
`.lab-feature` under the Starship (same classes; an inline `margin-top` spaces the two, so `site.css`
and its `?v=` did not change). The poster opens `last-invention/`, the talk itself, full screen.

- **It is built, not hand-edited.** The source is `scripts/last-invention/src/` (the talk exactly as it
  was made: `engine.js` is the WebGL2 particle engine, `formations.js` the shapes, `charts.js` the canvas
  charts, `slides.js` what each slide does, `deck.js` navigation, `audio.js` the synthesized score).
  `node scripts/last-invention/build.js` inlines all of it into `last-invention/index.html`.
  `tests/last-invention.test.mjs` fails if the page is older than its source.
- **It wears the site's type.** `scripts/last-invention/portfolio.css` swaps the talk's Google Fonts for
  the files in `assets/fonts`. `"TLI Display"` is Archivo declared at one width (125%): a face declared
  at one width is drawn at that width whatever the element asks for, so every display rule and the
  canvas text get Archivo Expanded without a `font-stretch` of their own (the canvas reads the families
  from `window.TLI.FONTS`, which the build sets). `"TLI Text"` is Archivo at 100%, roman and italic;
  the act numerals are Martian Mono. It preloads `archivo-latin.woff2` at low priority like every page.
- **It is the one page without the site's chrome.** It is a full-screen show with its own look, so it
  does not load `css/site.css`; the HUD's first link goes back to the Lab. It runs WebGL only on its
  own page, so the homepage pays nothing for it.
- **The poster and the link preview** (`assets/last-invention-poster.*`, `assets/og-last-invention.jpg`)
  are stills of the real title slide: headless Chromium at 1280x720 (software WebGL is fine for a still),
  the mouse held at the centre (the camera leans toward the pointer), the HUD hidden, and
  `TLI.engine.advance(8)` to settle the particles. For the poster, `TLI.textSpecs.title.y = -1.5` and
  `maxW = 6.3` put a smaller title in the lower third: the poster's bar covers the top and the play
  button the middle, and on a phone the two leave no room above the button. The preview is a 1200x630
  centre crop of the plain title frame (title centred, nothing else on screen), as JPEG
  (the star noise makes a PNG about ten times larger).
- **Keys:** arrows, click or Page Down to move; F full screen, M sound, N speaker notes, O all slides.
  The slide id is in the hash (`last-invention/#horizon`), so a link can open on any slide.

## The blog does not update itself (2026-08-15, updated 2026-09-23)

There is **no automation**. Editions are written and published by the
`hill-money-watch` Claude Code skill, which writes a draft digest to
`blog/hill-money-watch-YYYY-MM-DD.html` and runs `scripts/ingest_digest.py
--file` on it; that renders the post into `blog/posts/` and rebuilds
`blog/posts.json`, which the archive and each edition's newer/older links
read. A push to `main` is the deploy.

The two GitHub Actions workflows built on the `hill-money-watch-blog` branch
(`ingest-digest.yml`, `digest-heartbeat.yml`) were deliberately left out of
the merge, and the Google Drive relay they served is retired. They still live
on that branch if a scheduled design is ever revived.

## Research pages live in `blog/research/` (2026-09-25)

Long-form research posts are standalone pages, not Hill Money Watch editions.
They sit in `blog/research/`, **outside `blog/posts/` and `posts.json` on
purpose**: `ingest_digest.py` rebuilds `posts.json` from `blog/posts/*.html`,
and everything that reads it (the archive's Latest-edition card, the edition
numbering) assumes every entry is an edition. The archive links research pages
from a static "Research" list below the editions. A research page has the same
chrome as an edition (nav, theme, footer, read time via `js/blog.js`), and its
`<main>` has no `data-index`, so `blog.js` skips the archive and edition-nav
features.

The one there now is `pdrn-and-spicules.html` (topical PDRN and spicules, 2026-09-25):
a static page with no script of its own. Its two figures are plain HTML/CSS in
`pdrn-and-spicules.css` (`rs-*` classes; positions are CSS custom properties,
log or linear, computed by hand and noted in the markup), so they reflow on a
phone. Every study is linked in its Sources section; the link preview is
`assets/og-pdrn-and-spicules.png` from `scripts/og-pdrn-and-spicules.html`.

## Ask about my work: the glass bar (2026-10-04)

A liquid-glass bar fixed to the bottom of the homepage (`#dock` in `index.html`, styles in
section 7 of `css/site.css`, behaviour in `js/ask.js`). It replaced the Lab's "Ask about my work"
row (PR #12), which is gone.

- **Nothing is generated.** The answer finder is [desertcache/ask](https://github.com/desertcache/ask):
  a 3.9 MB embedding model matches a question to answers Sam approved. `js/ask.js` imports that
  repo's `js/embed.js`, `js/match.js` and `js/config.js` and fetches its `data/bank.json` and
  `models/` from `https://desertcache.github.io/ask/` on first focus or hover, never at page load.
  Those modules are a public contract: a change there must stay compatible with this file.
- **The conversation layer (2026-10-05) is that repo's `js/converse.js`.** It decides each turn:
  follow-ups read against the last answer (one sentence of it, or a linked answer), two questions in
  one message, typo repair, "Sam" read as "he", "Did you mean" chips, and a "tell me more" that skips
  answers already shown. Every reply is still an approved answer or a sentence copied from one. Its
  `turn()` returns the trace steps, the answer parts and the chips, and this file only renders them
  (`stepDetail`, the parts loop in `ask`). If `converse.js` fails to load or throws (an older ask
  deploy, a cache), `legacyConversation` gives the same Turn shape from plain matching, so the bar
  keeps working; the ask repo ships first either way. The trace text speaks of the box in the third
  person here (`voice: 'third'`: "so it won't guess") and the first person on its own page.
- **The orb is the real Samantha orb**, `desertcache/samantha-ui` in controlled mode
  (`?embed=1&control=1&transparent=1`: no scene background or post-processing, so it floats on the
  glass with no disc; the glow is a CSS drop-shadow). This page sets its state by `postMessage({ type: 'orb:state', state })`:
  LISTENING at rest, THINKING while it thinks, SPEAKING while the answer's words appear. The
  orb answers `{ type: 'orb:ready' }` and only accepts messages from desertcache.github.io or
  localhost. It loads after the page does, on `(hover: hover) and (pointer: fine)` screens only.
- **Touch screens get the drawn orb (2026-10-31).** On phones the live orb stuttered and at times
  blew out to fill its square frame: a whole WebGL app in a cross-origin frame, under blurred
  glass, beside the hero's shader, for a 42px picture. `.dock-orb-css` in `css/site.css` draws the
  same three moods (peach, violet and cyan, coral with a ring going out) as three layers, each
  always turning, crossfaded by `data-orb`; the incoming layer fades in at once and the outgoing one
  waits until it's covered, so it never thins out. It moves with transforms and opacity only: a
  2 s trace of a phone shows 0 paints in every mood, where the old still blob (animated
  border-radius under a drop-shadow) repainted every frame. Don't give it a `filter` or an
  animated `border-radius`. Reduced motion gets it still, and desktop shows it until the live orb
  wakes. The cause inside samantha-ui wasn't found (that repo wasn't reachable from the session
  that made this change); if it's fixed there, the media query in `mountOrb` is the switch.
- **Thinking is one line (2026-10-31, replacing the ~3 s paced trace).** Sam found the paced trace
  too long and distracting. Now the trace's summary is a Claude Code-style thinking line: a glyph
  that blooms and closes (`BLOOM`, stepped every 110 ms; no glyph with an emoji form, ✳ draws as a
  green tile on phones) and a verb picked at random (`VERBS`), with light passing over it. It shows
  for `THINK_MS` (1.1 s) from the question, or for as long as a first question takes to load the
  model (its progress sits beside the verb), and no longer. Then it turns into the receipt
  ("Searched 538 phrasings · <1 ms") and the trace sits folded under it: word pieces, the vector,
  the comparison, the ranked answers, and the confidence check against the threshold, plus any
  conversation step (a typo fixed, a split, a follow-up). Scores are shown rounded down, so one
  just under the bar never reads as the bar. The verb is the only playful thing in it; the receipt
  and the trace stay the real work and the real compute time, because the bar promises nothing
  is made up.
- **Answers have a lead, highlights and curated follow-ups** (bank v2: `answer`, `points`, `next`).
  Chips use `next`, falling back to the next-closest matches. The send button is drawn like the page's
  illustrations (paper disc, 1.6px ink line, red-rock arrow; red-rock fill on hover), and it draws
  itself in when the bar arrives (section 7). Sam rejected a glossy painted version as campy.
- **`js/ask.js` keeps its name and its `initAsk` export on purpose.** Pages caches for 10 minutes;
  a cached `main.js` importing a file that no longer exists would take down every module.
- The base reset caps iframes at `max-width: 100%`; the orb's iframe sets `max-width: none`, or it
  renders squeezed and off-centre. It also sets `color-scheme: normal` to match the embedded page: a
  mismatch makes the browser paint the frame opaque.
- The glass turns to night glass in dark mode and while the Lab is behind it (`.on-night`, set on
  scroll). `.has-dock` pads the footer and lifts the toast above the bar. Hidden in print and while
  a case study is open. `/` focuses it; Esc folds the answers.
- **It never sits on the hero (2026-10-08).** On laptops (1366x768, 1440x900, 1536x730) and phones
  it used to land on the hero's buttons, the Claude Code note and the field notes at first paint.
  `ask.js` ("staying clear of the hero") keeps it tucked (`.is-tucked`: see-through and
  click-through, still focusable) while it would cover hero content that starts on the first screen,
  and it slides in once that content scrolls clear. Focus, `/` and the Lab's button bring it back,
  and once used it stays. `html.has-dock` sets `scroll-padding-bottom` so keyboard focus scrolls
  clear of it. Check with a headless pass at those sizes before changing the hero.
- **The hero's "Try it" card (2026-10-27)** replaced the field-notes stats card; its four numbers are
  one line under the calls to action now (`.hero-stats`). It keeps the map-legend chrome, so
  `topo.js` still writes the coordinates, scale and place into it. Its three buttons carry
  `data-ask="<question>"`; `ask.js` wires them at the end of `initAsk`: the bar comes in, stays,
  opens and asks, and the model starts loading on pointer-enter. Each question is an exact phrasing
  in desertcache/ask's bank (`start-here`, `ai-quality`, `claude-code`), so it matches at 1.00;
  keep it that way if you change one. In one column (under 1100px) `.hero-main` is
  `display: contents` and the card is ordered before the Claude Code note. Under 640px it sits right
  under the calls to action, ahead of the lede and the numbers, so a 390x844 phone shows the main
  button and the card's first question on the first screen. Keep the card about this height: the
  hawk's thermal sits above it.

## Getting around: the start of the route and the phone menu (2026-10-05)

- The hero's main button opens `work/ai-copilot-rollout.html`, so the first click lands on the
  strongest proof. The nav's Work link goes to `#featured` (the copilot program), not `#work`,
  so nobody skips the flagship; the scroll-spy keeps Work lit through both (`alias` in `js/chrome.js`).
- Under 900px the nav links fold away and a button opens `#nav-menu`: every section, numbered like
  its eyebrow (a test holds the two together), plus the Résumé. The behaviour is in
  `js/section-menu.js`, its own file on purpose: a cached `chrome.js` without a new export would stop
  every module. The scroll-spy marks the section being read in that list too.
- The phone header row is full. Below 390px the name hides (the mark stays, and the name leads the
  hero), and the mark never shrinks: before, it gave way first and collapsed to a dot. Those rules
  are scoped with `.nav:has(.nav-menu-toggle)`, so pages without the menu keep their header.
- The bar's top-of-page chips start with "Where should I start?" (`start-here` in desertcache/ask),
  which walks a three-stop route. The Lab card and `work/answer-finder.html` quote the bank's size
  (its answer and phrasing counts); a test keeps the two pages in step, so update both when the bank
  grows. They say 67 and 538, and so does the journey (its Ask chapter, the Answer Finder story and the
  stars in its sky): the size of `data/bank.json` in desertcache/ask. The Lab's chips include its `training-wheels` and `field-guide-evals` answers;
  `ask.js` skips an id the live bank doesn't have yet, so the two deploys can land in either order.
- **Section order (2026-11-05):** 01 Featured, 02 Lab, 03 Selected work, 04 How I build, 05
  Background, 06 Toolkit. The copilot program sits right after the hero, so the page leads with
  production AI, and the hero's Try it card keeps something to open on the first screen. The tint
  alternates around the dark Lab: Featured, How I build and Toolkit are tinted, Selected work and
  Background aren't. The nav links still read Work, About, Lab, Contact on every page: changing
  their order would mean republishing every blog post.
- **Section order (2026-10-27, second pass, superseded):** 01 Lab, 02 Featured, 03 Selected work, 04
  How I build, 05 Background, 06 Toolkit, with the main button going to `#lab`.
- **Section order (2026-10-27, first pass, superseded):** 01 Featured, 02 Lab, 03 Selected work, 04
  Background, 05 How I build, 06 Toolkit. The Lab moved up from ~10,600 px down on a laptop to ~2,900.
- **Background and Toolkit, cut back (2026-10-27):** Background keeps its heading, the pattern
  lede, the portrait, two Recognition lines (the Claude Code note and the PR count) and How I
  work; the dated timeline, the facts list and the Leadership box went, since the CV has them.
  Toolkit is one line. Its section stays: the Sedona buttes, the yucca and the globemallow are
  drawn only there, `scripts/test_draw_desert.py` wants every drawing on the homepage, and the
  ask bar's answers link `#stack`. The old `.timeline`/`.tl-*`, `.facts`, `.toolkit` and `.tk`
  styles are still in `site.css`, unused.
- **Section order (2026-10-08, superseded):** 01 Featured, 02 Selected work, 03 Background, 04 How I build,
  05 Lab, 06 Toolkit. Background moved up so the work history starts by ~5,300 px on a laptop
  (it was ~10,800). Every page's nav reads Work, About, Lab, Contact, and the scroll-spy lights About
  through How I build and Toolkit (`alias` in `js/chrome.js`).

## Other invariants

- All asset paths RELATIVE (no leading `/`): the site lives at the /portfolio/ sub-path, no CNAME.
  The one exception is `404.html`: Pages serves it at whatever URL was missing, so its paths are
  absolute (`/portfolio/...`, a test enforces it). A custom domain would mean editing those.
- **Fonts are self-hosted (2026-10-08).** No page loads Google Fonts: the `@font-face` rules are
  section 0 of `css/site.css`, the files and their OFL licenses are in `assets/fonts/` (README
  there), and each page preloads `archivo-latin.woff2` with `fetchpriority="low"` (measured: two
  high-priority preloads cost first paint on slow 4G). A test checks every page.
- **One stylesheet version.** Every page links `css/site.css?v=<same date>`; bump them all together
  (three different strings used to make visitors re-download it between pages).
- **Link previews.** Every page someone might paste (homepage, play pages, work samples, blog)
  carries `og:*` + `twitter:card` tags with an absolute `og:image`; a test enforces it.
- **Offscreen sections pause their CSS animations** (`js/quiet.js` + `.is-offscreen` in site.css).
  The hero map (`topo.js`) and the critters (`trails.js`) pause themselves.
- `sitemap.xml` lists the public pages (not the two noindex work samples, not skincare). Submit
  it in Search Console: robots.txt only counts at the host root, which this project site isn't.
- `.nojekyll` must stay (serves `arcade/` module folder verbatim).
- `mockups/` is untracked on purpose: never `git add -A`.
- Every play page loads `css/site.css` for the chrome (since 2026-09-27):
  arcade.html and starship.html add `css/play.css` (see "The Lab's rooms"),
  and skincare.html adds its own Tailwind build, `skincare.css`.
- starship.html embeds https://desertcache.github.io/starship/ click-to-load only
  (a live Three.js iframe would burn GPU from page load otherwise).
- The homepage's section ids (`#work`, `#lab`, `#about`, `#contact`) are
  linked from the other pages' navs. Rename one and those links break.
