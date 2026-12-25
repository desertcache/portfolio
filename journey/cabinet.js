(() => {
  // arcade/engine/loop.js
  var TICK_MS = 1e3 / 60;
  var MAX_CATCHUP_TICKS = 5;
  function createLoop({ tick, render }) {
    let rafId = null;
    let last = 0;
    let acc = 0;
    let running = false;
    function frame2(now2) {
      if (!running) return;
      rafId = requestAnimationFrame(frame2);
      if (last === 0) last = now2;
      acc += now2 - last;
      last = now2;
      if (acc > TICK_MS * MAX_CATCHUP_TICKS) acc = TICK_MS * MAX_CATCHUP_TICKS;
      while (acc >= TICK_MS) {
        acc -= TICK_MS;
        tick();
        if (!running) return;
      }
      render();
    }
    function onVisibility() {
      if (document.hidden) {
        last = 0;
        acc = 0;
      }
    }
    return {
      start() {
        if (running) return;
        running = true;
        last = 0;
        acc = 0;
        document.addEventListener("visibilitychange", onVisibility);
        rafId = requestAnimationFrame(frame2);
      },
      stop() {
        running = false;
        if (rafId !== null) cancelAnimationFrame(rafId);
        rafId = null;
        document.removeEventListener("visibilitychange", onVisibility);
      },
      get running() {
        return running;
      }
    };
  }

  // arcade/engine/canvas.js
  var MODES = {
    landscape: { w: 800, h: 500, pixelArt: false, maxW: 1200, maxH: 760 },
    // A tall vector screen for the pinball table.
    tall: { w: 450, h: 720, pixelArt: false, maxW: 600, maxH: 860 },
    portrait: { w: 224, h: 288, pixelArt: true, maxW: 700, maxH: 800 }
  };
  var AIR = 24;
  var MIN_H = 220;
  function createScreen(displayCanvas2) {
    const displayCtx = displayCanvas2.getContext("2d");
    const logical = document.createElement("canvas");
    const ctx = logical.getContext("2d");
    let mode = MODES.landscape;
    function setMode(name) {
      mode = MODES[name] || MODES.landscape;
      logical.width = mode.w;
      logical.height = mode.h;
      displayCanvas2.classList.toggle("pixel-art", mode.pixelArt);
      resize();
    }
    const bezel = displayCanvas2.parentElement;
    const room = bezel.parentElement || bezel;
    const px = (s, props) => props.reduce((sum, p) => sum + (parseFloat(s.getPropertyValue(p)) || 0), 0);
    const deck = room.closest(".cabinet-stage")?.querySelector(".game-deck") ?? null;
    function verticalEdge() {
      return room === bezel ? 0 : px(getComputedStyle(room), ["padding-top", "padding-bottom", "border-top-width", "border-bottom-width"]) + px(getComputedStyle(bezel), ["padding-top", "padding-bottom", "border-top-width", "border-bottom-width"]);
    }
    function pageChrome() {
      const nav = document.getElementById("nav");
      const bar = deck ? deck.offsetHeight + px(getComputedStyle(deck), ["margin-top"]) : 0;
      return (nav ? nav.offsetHeight : 68) + verticalEdge() + bar + AIR;
    }
    function availableBox() {
      const roomInner = room === bezel ? room.clientWidth : room.clientWidth - px(getComputedStyle(room), ["padding-left", "padding-right"]);
      const bezelEdge = room === bezel ? 0 : px(getComputedStyle(bezel), ["padding-left", "padding-right", "border-left-width", "border-right-width"]);
      const w = Math.max(160, roomInner - bezelEdge);
      if (document.fullscreenElement) {
        return { w, h: Math.max(160, room.clientHeight - verticalEdge()) };
      }
      const h = Math.max(MIN_H, Math.min(window.innerHeight - pageChrome(), mode.maxH));
      return { w: Math.min(w, mode.maxW), h };
    }
    function resize() {
      const dpr = window.devicePixelRatio || 1;
      const box = availableBox();
      if (mode.pixelArt) {
        const kCss = Math.max(1, Math.min(box.w / mode.w, box.h / mode.h));
        const k = Math.max(1, Math.floor(kCss * dpr));
        displayCanvas2.width = mode.w * k;
        displayCanvas2.height = mode.h * k;
        displayCanvas2.style.width = `${mode.w * k / dpr}px`;
        displayCanvas2.style.height = `${mode.h * k / dpr}px`;
      } else {
        const scale = Math.min(box.w / mode.w, box.h / mode.h);
        const cssW = Math.floor(mode.w * scale);
        const cssH = Math.floor(mode.h * scale);
        displayCanvas2.width = Math.floor(cssW * dpr);
        displayCanvas2.height = Math.floor(cssH * dpr);
        displayCanvas2.style.width = `${cssW}px`;
        displayCanvas2.style.height = `${cssH}px`;
      }
      blit();
    }
    function blit() {
      displayCtx.imageSmoothingEnabled = !mode.pixelArt;
      displayCtx.clearRect(0, 0, displayCanvas2.width, displayCanvas2.height);
      displayCtx.drawImage(logical, 0, 0, displayCanvas2.width, displayCanvas2.height);
    }
    function toLogical(clientX, clientY) {
      const rect = displayCanvas2.getBoundingClientRect();
      return {
        x: (clientX - rect.left) / rect.width * mode.w,
        y: (clientY - rect.top) / rect.height * mode.h
      };
    }
    const observer = new ResizeObserver(() => resize());
    observer.observe(room);
    if (deck) observer.observe(deck);
    window.addEventListener("resize", resize);
    setMode("landscape");
    return {
      ctx,
      blit,
      setMode,
      resize,
      toLogical,
      get w() {
        return mode.w;
      },
      get h() {
        return mode.h;
      },
      get element() {
        return displayCanvas2;
      }
    };
  }

  // arcade/engine/input.js
  var GAME_KEYS = /* @__PURE__ */ new Set([
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    " ",
    "Spacebar"
  ]);
  function createInput(screen2) {
    const canvas = screen2.element;
    const held = /* @__PURE__ */ new Set();
    let listeners = [];
    function on(target, event, fn, options) {
      target.addEventListener(event, fn, options);
      listeners.push([target, event, fn, options]);
    }
    function baseKeyDown(e) {
      if (GAME_KEYS.has(e.key)) e.preventDefault();
      held.add(e.key);
    }
    function baseKeyUp(e) {
      held.delete(e.key);
    }
    const api = {
      // --- polling ---
      held(key) {
        return held.has(key);
      },
      // --- keyboard events (e.key names) ---
      onKeyDown(fn) {
        on(document, "keydown", fn);
      },
      onKeyUp(fn) {
        on(document, "keyup", fn);
      },
      // --- mouse (logical coordinates) ---
      onMouseMove(fn) {
        on(canvas, "mousemove", (e) => {
          const p = screen2.toLogical(e.clientX, e.clientY);
          fn(p.x, p.y, e);
        });
      },
      onClick(fn) {
        on(canvas, "click", (e) => {
          const p = screen2.toLogical(e.clientX, e.clientY);
          fn(p.x, p.y, e);
        });
      },
      // --- touch helpers ---
      // Swipe: fires on each committed 20px move, then re-arms from the current
      // point, so one continuous drag can steer repeatedly (Snake, Pac-Man).
      onSwipe(fn) {
        let sx = 0, sy = 0, tracking = false;
        on(canvas, "touchstart", (e) => {
          e.preventDefault();
          tracking = true;
          sx = e.touches[0].clientX;
          sy = e.touches[0].clientY;
        }, { passive: false });
        on(canvas, "touchmove", (e) => {
          e.preventDefault();
          if (!tracking) return;
          const dx = e.touches[0].clientX - sx;
          const dy = e.touches[0].clientY - sy;
          if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
          const dir = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? "right" : "left" : dy > 0 ? "down" : "up";
          sx = e.touches[0].clientX;
          sy = e.touches[0].clientY;
          fn(dir);
        }, { passive: false });
        on(canvas, "touchend", () => {
          tracking = false;
        });
      },
      // Tap: touchstart anywhere on the canvas (Flappy flap).
      onTap(fn) {
        on(canvas, "touchstart", (e) => {
          e.preventDefault();
          const t = e.touches[0];
          const p = screen2.toLogical(t.clientX, t.clientY);
          fn(p.x, p.y);
        }, { passive: false });
      },
      // Drag: logical x/y for both touchstart and touchmove (Breakout paddle).
      onDrag(fn) {
        const handle = (e) => {
          e.preventDefault();
          const t = e.touches[0];
          const p = screen2.toLogical(t.clientX, t.clientY);
          fn(p.x, p.y);
        };
        on(canvas, "touchstart", handle, { passive: false });
        on(canvas, "touchmove", handle, { passive: false });
      },
      // Raw multi-touch tracking in logical coords (Asteroids control zones).
      trackTouches() {
        const active = /* @__PURE__ */ new Map();
        const read2 = (e) => {
          e.preventDefault();
          for (const t of e.changedTouches) {
            active.set(t.identifier, screen2.toLogical(t.clientX, t.clientY));
          }
        };
        on(canvas, "touchstart", read2, { passive: false });
        on(canvas, "touchmove", read2, { passive: false });
        on(canvas, "touchend", (e) => {
          e.preventDefault();
          for (const t of e.changedTouches) active.delete(t.identifier);
        }, { passive: false });
        on(canvas, "touchcancel", (e) => {
          for (const t of e.changedTouches) active.delete(t.identifier);
        });
        return active;
      },
      attach() {
        on(document, "keydown", baseKeyDown);
        on(document, "keyup", baseKeyUp);
      },
      detachAll() {
        for (const [target, event, fn, options] of listeners) {
          target.removeEventListener(event, fn, options);
        }
        listeners = [];
        held.clear();
      }
    };
    return api;
  }

  // arcade/engine/fx.js
  function createFx(ctx) {
    let particles = [];
    let shakeFrames = 0;
    let shakeMag = 0;
    let pauseFrames = 0;
    return {
      burst(x, y, count, color, speedRange, lifeRange) {
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = speedRange[0] + Math.random() * (speedRange[1] - speedRange[0]);
          const life = lifeRange[0] + Math.random() * (lifeRange[1] - lifeRange[0]);
          particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life,
            maxLife: life,
            color,
            size: 1 + Math.random() * 2
          });
        }
      },
      updateAndDraw() {
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.life--;
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.fillStyle = p.color;
          ctx.shadowBlur = 8;
          ctx.shadowColor = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          if (p.life <= 0) particles.splice(i, 1);
        }
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
      },
      clear() {
        particles = [];
        shakeFrames = 0;
        pauseFrames = 0;
      },
      get count() {
        return particles.length;
      },
      // --- screenshake ---
      shake(magnitude, frames) {
        shakeMag = Math.max(shakeMag, magnitude);
        shakeFrames = Math.max(shakeFrames, frames);
      },
      // Call at the top of a game's draw; returns {x, y} translation to apply.
      shakeOffset() {
        if (shakeFrames <= 0) {
          shakeMag = 0;
          return { x: 0, y: 0 };
        }
        shakeFrames--;
        return {
          x: (Math.random() - 0.5) * 2 * shakeMag,
          y: (Math.random() - 0.5) * 2 * shakeMag
        };
      },
      // --- hit-pause (freeze frames) ---
      hitPause(frames) {
        pauseFrames = Math.max(pauseFrames, frames);
      },
      // Games call this first in tick(); when true, skip the update this tick.
      consumePause() {
        if (pauseFrames > 0) {
          pauseFrames--;
          return true;
        }
        return false;
      }
    };
  }

  // arcade/engine/audio.js
  function createAudio({ muted = false, onPlay } = {}) {
    let ctx = null;
    let master = null;
    let isMuted = muted;
    let loopName = null;
    let loopStop = null;
    let userGestured = false;
    function ensure() {
      if (!userGestured) return null;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    function tone({ f, dur = 0.08, type = "square", vol = 0.12, at = 0, slideTo = null, attack = 2e-3 }) {
      const t0 = ctx.currentTime + at;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, t0);
      if (slideTo != null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + attack);
      gain.gain.exponentialRampToValueAtTime(1e-4, t0 + dur);
      osc.connect(gain).connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }
    let noiseBuffer = null;
    function noise({ dur = 0.2, vol = 0.15, at = 0, filterFrom = 4e3, filterTo = 100 }) {
      const t0 = ctx.currentTime + at;
      if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
        const length = ctx.sampleRate * 2;
        noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = dur > noiseBuffer.duration;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(filterFrom, t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterTo), t0 + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(1e-4, t0 + dur);
      src.connect(filter).connect(gain).connect(master);
      src.start(t0, Math.random() * Math.max(0, noiseBuffer.duration - dur));
      src.stop(t0 + dur + 0.02);
    }
    function seq(steps, stepDur = 0.09) {
      steps.forEach((step, i) => {
        if (step) tone({ dur: stepDur * 0.9, ...step, at: (step.at ?? 0) + i * stepDur });
      });
    }
    const helpers = { tone, noise, seq, get ctx() {
      return ctx;
    }, get out() {
      return master;
    } };
    return {
      // Called from a real user-gesture handler; safe to call repeatedly.
      unlock() {
        userGestured = true;
        ensure();
      },
      get ready() {
        return !!ctx && ctx.state === "running";
      },
      get muted() {
        return isMuted;
      },
      setMuted(m) {
        isMuted = m;
        if (m) this.stopLoop();
      },
      // One-shot sfx. `name` feeds the debug sfx log; `fn` gets the helpers.
      play(name, fn) {
        if (isMuted || !ensure()) return;
        if (onPlay) onPlay(name);
        fn(helpers);
      },
      // Single background-loop channel (sirens, thrust rumble). Calling with
      // the same name is a no-op, so games may call this every tick.
      setLoop(name, builder) {
        if (name === loopName) return;
        this.stopLoop();
        if (isMuted || !ensure()) return;
        if (onPlay) onPlay(`loop:${name}`);
        loopName = name;
        loopStop = builder(helpers) || null;
      },
      stopLoop() {
        if (loopStop) loopStop();
        loopStop = null;
        loopName = null;
      }
    };
  }

  // arcade/engine/storage.js
  var PB_KEY = "sb_arcade_pb_v1";
  var SETTINGS_KEY = "sb_arcade_settings_v1";
  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
    }
  }
  function getPBs() {
    return read(PB_KEY, {});
  }
  function getPB(gameId) {
    return getPBs()[gameId] ?? null;
  }
  function recordPB(gameId, score) {
    if (!gameId || score == null) return false;
    const pbs = getPBs();
    if (score > (pbs[gameId] || 0)) {
      pbs[gameId] = score;
      write(PB_KEY, pbs);
      return true;
    }
    return false;
  }
  var DEFAULT_SETTINGS = { muted: false, crt: true };
  function getSettings() {
    return { ...DEFAULT_SETTINGS, ...read(SETTINGS_KEY, {}) };
  }
  function setSetting(name, value) {
    const settings = getSettings();
    settings[name] = value;
    write(SETTINGS_KEY, settings);
  }

  // arcade/games/pacman/maze.js
  var TILE = 8;
  var COLS = 28;
  var ROWS = 31;
  var MAZE_Y = 24;
  var MAP = [
    "############################",
    "#............##............#",
    "#.####.#####.##.#####.####.#",
    "#o####.#####.##.#####.####o#",
    "#.####.#####.##.#####.####.#",
    "#..........................#",
    "#.####.##.########.##.####.#",
    "#.####.##.########.##.####.#",
    "#......##....##....##......#",
    "######.##### ## #####.######",
    "     #.##### ## #####.#     ",
    "     #.##__________##.#     ",
    "     #.##_###==###_##.#     ",
    "######.##_#HHHHHH#_##.######",
    "______.___#HHHHHH#___.______",
    "######.##_#HHHHHH#_##.######",
    "     #.##_########_##.#     ",
    "     #.##__________##.#     ",
    "     #.##_########_##.#     ",
    "######.##_########_##.######",
    "#............##............#",
    "#.####.#####.##.#####.####.#",
    "#.####.#####.##.#####.####.#",
    "#o..##.......__.......##..o#",
    "###.##.##.########.##.##.###",
    "###.##.##.########.##.##.###",
    "#......##....##....##......#",
    "#.##########.##.##########.#",
    "#.##########.##.##########.#",
    "#..........................#",
    "############################"
  ];
  var RED_ZONE = /* @__PURE__ */ new Set(["12,11", "13,11", "14,11", "15,11", "12,23", "13,23", "14,23", "15,23"]);
  var HOUSE = {
    doorX: 14 * TILE,
    // pixel x of the door center
    doorRow: 12,
    centerY: MAZE_Y + 14.5 * TILE,
    // vertical center of the house interior
    slots: { blinky: 14 * TILE, pinky: 14 * TILE, inky: 12 * TILE, clyde: 16 * TILE }
  };
  function createMaze() {
    const grid = MAP.map((row) => row.split(""));
    const dots2 = /* @__PURE__ */ new Set();
    const energizers = /* @__PURE__ */ new Set();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] === ".") dots2.add(`${c},${r}`);
        if (grid[r][c] === "o") energizers.add(`${c},${r}`);
      }
    }
    const totalDots = dots2.size + energizers.size;
    function tileAt(col, row) {
      if (row < 0 || row >= ROWS) return " ";
      if (col < 0 || col >= COLS) return row === 14 ? "_" : " ";
      return grid[row][col];
    }
    const isWallChar = (ch) => ch === "#";
    return {
      grid,
      dots: dots2,
      energizers,
      totalDots,
      tileAt,
      // Pac-Man walks dots/energizer/plain-path tiles only.
      pacCanEnter(col, row) {
        const t = tileAt(col, row);
        return t === "." || t === "o" || t === "_";
      },
      // Ghosts additionally traverse the door and house interior.
      ghostCanEnter(col, row, { useDoor = false } = {}) {
        const t = tileAt(col, row);
        if (t === "=" || t === "H") return useDoor;
        return t === "." || t === "o" || t === "_";
      },
      isRedZone(col, row) {
        return RED_ZONE.has(`${col},${row}`);
      },
      isTunnel(col, row) {
        return row === 14 && (col <= 5 || col >= 22);
      },
      eatAt(col, row) {
        const key = `${col},${row}`;
        if (dots2.delete(key)) return "dot";
        if (energizers.delete(key)) return "energizer";
        return null;
      },
      get remaining() {
        return dots2.size + energizers.size;
      },
      reset() {
        dots2.clear();
        energizers.clear();
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (grid[r][c] === ".") dots2.add(`${c},${r}`);
            if (grid[r][c] === "o") energizers.add(`${c},${r}`);
          }
        }
      },
      walls: prerenderWalls("#2121de"),
      wallsFlash: prerenderWalls("#f8f8ff"),
      drawDots(ctx, { blinkOn = true, color = "#ffb8ae" } = {}) {
        ctx.fillStyle = color;
        for (const key of dots2) {
          const [c, r] = key.split(",").map(Number);
          ctx.fillRect(c * TILE + 3, MAZE_Y + r * TILE + 3, 2, 2);
        }
        if (blinkOn) {
          for (const key of energizers) {
            const [c, r] = key.split(",").map(Number);
            ctx.beginPath();
            ctx.arc(c * TILE + 4, MAZE_Y + r * TILE + 4, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    };
    function prerenderWalls(color) {
      const canvas = document.createElement("canvas");
      canvas.width = COLS * TILE;
      canvas.height = ROWS * TILE + MAZE_Y + 16;
      const ctx = canvas.getContext("2d");
      ctx.translate(0, MAZE_Y);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      const wall = (c, r) => {
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;
        const ch = grid[r][c];
        return isWallChar(ch) || ch === "=";
      };
      const IN = 2;
      const R2 = 2;
      ctx.beginPath();
      for (let r = 0; r <= ROWS; r++) {
        for (let c = 0; c <= COLS; c++) {
          const tl = wall(c - 1, r - 1), tr = wall(c, r - 1);
          const bl = wall(c - 1, r), br = wall(c, r);
          const x = c * TILE, y = r * TILE;
          const n = (tl ? 8 : 0) | (tr ? 4 : 0) | (bl ? 2 : 0) | (br ? 1 : 0);
          switch (n) {
            case 0:
            case 15:
              break;
            case 3:
              line(x - 4, y + IN, x + 4, y + IN);
              break;
            case 12:
              line(x - 4, y - IN, x + 4, y - IN);
              break;
            case 5:
              line(x + IN, y - 4, x + IN, y + 4);
              break;
            case 10:
              line(x - IN, y - 4, x - IN, y + 4);
              break;
            case 1:
              corner(x + IN, y + 4, x + IN, y + IN, x + 4, y + IN);
              break;
            case 2:
              corner(x - 4, y + IN, x - IN, y + IN, x - IN, y + 4);
              break;
            case 4:
              corner(x + 4, y - IN, x + IN, y - IN, x + IN, y - 4);
              break;
            case 8:
              corner(x - IN, y - 4, x - IN, y - IN, x - 4, y - IN);
              break;
            case 7:
              concave(x, y, -1, -1);
              break;
            case 11:
              concave(x, y, 1, -1);
              break;
            case 13:
              concave(x, y, -1, 1);
              break;
            case 14:
              concave(x, y, 1, 1);
              break;
            case 6:
              corner(x + 4, y - IN, x + IN, y - IN, x + IN, y - 4);
              corner(x - 4, y + IN, x - IN, y + IN, x - IN, y + 4);
              break;
            case 9:
              corner(x - IN, y - 4, x - IN, y - IN, x - 4, y - IN);
              corner(x + IN, y + 4, x + IN, y + IN, x + 4, y + IN);
              break;
            default:
              break;
          }
        }
      }
      ctx.stroke();
      ctx.fillStyle = "#ffb8ff";
      ctx.fillRect(13 * TILE, 12 * TILE + 3, 2 * TILE, 2);
      return canvas;
      function line(x0, y0, x1, y1) {
        ctx.moveTo(x0 + 0.5, y0 + 0.5);
        ctx.lineTo(x1 + 0.5, y1 + 0.5);
      }
      function corner(x0, y0, cx2, cy2, x1, y1) {
        ctx.moveTo(x0 + 0.5, y0 + 0.5);
        ctx.quadraticCurveTo(cx2 + 0.5, cy2 + 0.5, x1 + 0.5, y1 + 0.5);
      }
      function concave(x, y, sx, sy) {
        const lineX = x - sx * IN;
        const lineY = y - sy * IN;
        ctx.moveTo(x + sx * 4 + 0.5, lineY + 0.5);
        ctx.lineTo(lineX + sx * R2 + 0.5, lineY + 0.5);
        ctx.quadraticCurveTo(lineX + 0.5, lineY + 0.5, lineX + 0.5, lineY + sy * R2 + 0.5);
        ctx.lineTo(lineX + 0.5, y + sy * 4 + 0.5);
      }
    }
  }

  // arcade/games/pacman/levels.js
  var BASE_SPEED = 75.75757575 / 60;
  var FRUIT = {
    cherry: { points: 100 },
    strawberry: { points: 300 },
    peach: { points: 500 },
    apple: { points: 700 },
    grapes: { points: 1e3 },
    galaxian: { points: 2e3 },
    bell: { points: 3e3 },
    key: { points: 5e3 }
  };
  var FRUIT_ORDER = [
    "cherry",
    "strawberry",
    "peach",
    "peach",
    "apple",
    "apple",
    "grapes",
    "grapes",
    "galaxian",
    "galaxian",
    "bell",
    "bell",
    "key"
  ];
  function fruitForLevel(level) {
    const name = FRUIT_ORDER[Math.min(level, 13) - 1];
    return { name, points: FRUIT[name].points };
  }
  var TICK = 1 / 60;
  function wavesForLevel(level) {
    if (level === 1) {
      return [7, 20, 7, 20, 5, 20, 5, Infinity];
    }
    if (level <= 4) {
      return [7, 20, 7, 20, 5, 1033, TICK, Infinity];
    }
    return [5, 20, 5, 20, 5, 1037, TICK, Infinity];
  }
  function elroyDots(level) {
    if (level === 1) return 20;
    if (level === 2) return 30;
    if (level <= 5) return 40;
    if (level <= 8) return 50;
    if (level <= 11) return 60;
    if (level <= 14) return 80;
    if (level <= 18) return 100;
    return 120;
  }
  function levelSpec(level) {
    let speeds;
    if (level === 1) {
      speeds = {
        pac: 0.8,
        pacDots: 0.71,
        pacFright: 0.9,
        pacFrightDots: 0.79,
        ghost: 0.75,
        ghostFright: 0.5,
        ghostTunnel: 0.4,
        elroy1: 0.8,
        elroy2: 0.85
      };
    } else if (level <= 4) {
      speeds = {
        pac: 0.9,
        pacDots: 0.79,
        pacFright: 0.95,
        pacFrightDots: 0.83,
        ghost: 0.85,
        ghostFright: 0.55,
        ghostTunnel: 0.45,
        elroy1: 0.9,
        elroy2: 0.95
      };
    } else if (level <= 20) {
      speeds = {
        pac: 1,
        pacDots: 0.87,
        pacFright: 1,
        pacFrightDots: 0.87,
        ghost: 0.95,
        ghostFright: 0.6,
        ghostTunnel: 0.5,
        elroy1: 1,
        elroy2: 1.05
      };
    } else {
      speeds = {
        pac: 0.9,
        pacDots: 0.79,
        pacFright: 0.9,
        pacFrightDots: 0.79,
        ghost: 0.95,
        ghostFright: 0.95,
        ghostTunnel: 0.5,
        elroy1: 1,
        elroy2: 1.05
      };
    }
    const frightTable = {
      1: [6, 5],
      2: [5, 5],
      3: [4, 5],
      4: [3, 5],
      5: [2, 5],
      6: [5, 5],
      7: [2, 5],
      8: [2, 5],
      9: [1, 3],
      10: [5, 5],
      11: [2, 5],
      12: [1, 3],
      13: [1, 3],
      14: [3, 5],
      15: [1, 3],
      16: [1, 3],
      17: [0, 0],
      18: [1, 3]
    };
    const [frightSeconds, frightFlashes] = level <= 18 ? frightTable[level] : [0, 0];
    let dotLimits;
    if (level === 1) dotLimits = { pinky: 0, inky: 30, clyde: 60 };
    else if (level === 2) dotLimits = { pinky: 0, inky: 0, clyde: 50 };
    else dotLimits = { pinky: 0, inky: 0, clyde: 0 };
    return {
      level,
      speeds,
      frightSeconds,
      frightFlashes,
      waves: wavesForLevel(level),
      fruit: fruitForLevel(level),
      elroy1Dots: elroyDots(level),
      elroy2Dots: Math.floor(elroyDots(level) / 2),
      houseDotLimits: dotLimits,
      // Global counter limits used only after a life is lost (Dossier §house).
      globalDotLimits: { pinky: 7, inky: 17, clyde: 32 },
      noDotReleaseSeconds: level <= 4 ? 4 : 3
    };
  }
  var SCORING = {
    dot: 10,
    energizer: 50,
    ghost: [200, 400, 800, 1600],
    // chain within one energizer
    extraLifeAt: 1e4
  };

  // arcade/games/pacman/actors.js
  var DIRS = {
    up: { x: 0, y: -1 },
    left: { x: -1, y: 0 },
    down: { x: 0, y: 1 },
    right: { x: 1, y: 0 }
  };
  function tileOf(actor) {
    return {
      col: Math.floor(actor.x / TILE),
      row: Math.floor((actor.y - MAZE_Y) / TILE)
    };
  }
  function centerOf(col, row) {
    return { x: col * TILE + TILE / 2, y: MAZE_Y + row * TILE + TILE / 2 };
  }
  function isReverse(a, b) {
    return a.x === -b.x && a.y === -b.y && (a.x !== 0 || a.y !== 0);
  }
  function wrapTunnel(actor) {
    const min = -TILE, max = COLS * TILE + TILE;
    if (actor.x < min) actor.x = max;
    else if (actor.x > max) actor.x = min;
  }
  function stepActor(actor, speed, { canEnter, chooseDir: chooseDir2, onTile }) {
    let remaining = speed;
    let guard = 8;
    while (remaining > 1e-4 && guard-- > 0) {
      const { col, row } = tileOf(actor);
      const tileKey = `${col},${row}`;
      if (onTile && actor._tileKey !== tileKey) {
        actor._tileKey = tileKey;
        onTile(col, row);
      }
      const c = centerOf(col, row);
      const ahead = (c.x - actor.x) * actor.dir.x + (c.y - actor.y) * actor.dir.y;
      if (ahead > 1e-4) {
        const move2 = Math.min(remaining, ahead);
        actor.x += actor.dir.x * move2;
        actor.y += actor.dir.y * move2;
        remaining -= move2;
        if (remaining <= 1e-4) return;
      }
      if (chooseDir2 && actor._decidedKey !== tileKey) {
        actor._decidedKey = tileKey;
        const next = chooseDir2(col, row);
        if (next && next !== actor.dir) {
          actor.dir = next;
          actor.x = c.x;
          actor.y = c.y;
        }
      }
      const nextCol = col + actor.dir.x;
      const nextRow = row + actor.dir.y;
      if (!canEnter(nextCol, nextRow)) {
        actor.x = c.x;
        actor.y = c.y;
        actor.blocked = true;
        return;
      }
      actor.blocked = false;
      const move = Math.min(remaining, TILE);
      actor.x += actor.dir.x * move;
      actor.y += actor.dir.y * move;
      remaining -= move;
    }
  }
  function resetTileMemory(actor) {
    actor._tileKey = null;
    actor._decidedKey = null;
  }

  // arcade/games/pacman/sprites.js
  var GHOST_COLORS = {
    blinky: "#ff0000",
    pinky: "#ffb8ff",
    inky: "#00ffff",
    clyde: "#ffb852"
  };
  var DIR_ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
  function drawPac(ctx, x, y, dirName2, phase) {
    const r = 7;
    const open = phase * 0.96;
    const a = DIR_ANGLE[dirName2] ?? 0;
    ctx.fillStyle = "#ffff00";
    ctx.beginPath();
    if (open < 0.02) {
      ctx.arc(x, y, r, 0, Math.PI * 2);
    } else {
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, a + open, a - open + Math.PI * 2);
      ctx.closePath();
    }
    ctx.fill();
  }
  function drawPacDeath(ctx, x, y, t) {
    ctx.fillStyle = "#ffff00";
    if (t < 0.85) {
      const open = 0.35 + t / 0.85 * (Math.PI - 0.35);
      const a = -Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, 7, a + open, a - open + Math.PI * 2);
      ctx.closePath();
      ctx.fill();
    } else {
      const k = (t - 0.85) / 0.15;
      const r = 2 + k * 6;
      ctx.strokeStyle = "#ffff00";
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5);
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        ctx.stroke();
      }
    }
  }
  function drawGhost(ctx, x, y, { color = "#ff0000", dirName: dirName2 = "left", frame: frame2 = 0, mode = "normal" } = {}) {
    const r = 7;
    const top = y - 2;
    if (mode !== "eyes") {
      ctx.fillStyle = mode === "fright" ? "#2121de" : mode === "frightFlash" ? "#f8f8ff" : color;
      ctx.beginPath();
      ctx.arc(x, top, r, Math.PI, 0);
      ctx.lineTo(x + r, y + 5);
      const w = r * 2 / 6;
      if (frame2 === 0) {
        for (let i = 0; i < 3; i++) {
          const sx = x + r - i * 2 * w;
          ctx.lineTo(sx - w, y + 2.5);
          ctx.lineTo(sx - 2 * w, y + 5);
        }
      } else {
        ctx.lineTo(x + r - w * 0.5, y + 2.5);
        for (let i = 0; i < 2; i++) {
          const sx = x + r - w * 0.5 - i * 2 * w;
          ctx.lineTo(sx - w, y + 5);
          ctx.lineTo(sx - 2 * w, y + 2.5);
        }
        ctx.lineTo(x - r, y + 5);
      }
      ctx.closePath();
      ctx.fill();
    }
    if (mode === "fright" || mode === "frightFlash") {
      const fg = mode === "fright" ? "#ffb8ae" : "#ff0000";
      ctx.fillStyle = fg;
      ctx.fillRect(x - 4, top - 1, 2, 2);
      ctx.fillRect(x + 2, top - 1, 2, 2);
      ctx.strokeStyle = fg;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - 5, y + 2.5);
      for (let i = 0; i < 4; i++) {
        ctx.lineTo(x - 5 + (i * 2.5 + 1.25), y + (i % 2 === 0 ? 1 : 2.5) + 0.5);
      }
      ctx.stroke();
      return;
    }
    const d = DIR_ANGLE[dirName2] ?? Math.PI;
    const px = Math.cos(d) * 1.6;
    const py = Math.sin(d) * 1.6 - (dirName2 === "up" ? 0.5 : 0);
    ctx.fillStyle = "#f8f8ff";
    for (const ex of [-3.5, 3.5]) {
      ctx.beginPath();
      ctx.ellipse(x + ex + px * 0.6, top - 1 + py * 0.6, 2.4, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#2121de";
    for (const ex of [-3.5, 3.5]) {
      ctx.beginPath();
      ctx.arc(x + ex + px, top - 1 + py, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function drawFruit(ctx, x, y, name) {
    switch (name) {
      case "cherry": {
        ctx.strokeStyle = "#00aa00";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 4, y - 5);
        ctx.quadraticCurveTo(x, y - 4, x - 3, y + 1);
        ctx.moveTo(x + 4, y - 5);
        ctx.quadraticCurveTo(x + 3, y - 1, x + 2, y + 2);
        ctx.stroke();
        ctx.fillStyle = "#ff0000";
        circle2(x - 3, y + 3, 3);
        circle2(x + 2, y + 4, 3);
        break;
      }
      case "strawberry": {
        ctx.fillStyle = "#ff0000";
        ctx.beginPath();
        ctx.moveTo(x - 5, y - 2);
        ctx.quadraticCurveTo(x, y - 6, x + 5, y - 2);
        ctx.quadraticCurveTo(x + 4, y + 4, x, y + 6);
        ctx.quadraticCurveTo(x - 4, y + 4, x - 5, y - 2);
        ctx.fill();
        ctx.fillStyle = "#00aa00";
        ctx.fillRect(x - 2, y - 6, 4, 2);
        ctx.fillStyle = "#f8f8ff";
        for (const [sx, sy] of [[-2, 0], [1, 2], [-1, 3], [2, -1]]) ctx.fillRect(x + sx, y + sy, 1, 1);
        break;
      }
      case "peach": {
        ctx.fillStyle = "#ffb847";
        circle2(x, y + 1, 5);
        stem();
        break;
      }
      case "apple": {
        ctx.fillStyle = "#ff0000";
        circle2(x - 2, y + 1, 4);
        circle2(x + 2, y + 1, 4);
        circle2(x, y + 2, 4);
        stem();
        break;
      }
      case "grapes": {
        ctx.fillStyle = "#00aa00";
        ctx.fillRect(x - 1, y - 6, 2, 3);
        ctx.fillStyle = "#a044ff";
        for (const [gx, gy] of [[-3, -1], [0, -2], [3, -1], [-2, 2], [1, 2], [-1, 5], [2, 4]]) {
          circle2(x + gx, y + gy, 2.2);
        }
        break;
      }
      case "galaxian": {
        ctx.fillStyle = "#ffff00";
        ctx.beginPath();
        ctx.moveTo(x, y + 5);
        ctx.lineTo(x - 5, y - 3);
        ctx.lineTo(x + 5, y - 3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ff0000";
        ctx.fillRect(x - 6, y - 4, 3, 2);
        ctx.fillRect(x + 3, y - 4, 3, 2);
        ctx.fillRect(x - 1, y - 6, 2, 4);
        break;
      }
      case "bell": {
        ctx.fillStyle = "#ffff00";
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.quadraticCurveTo(x + 5, y - 4, x + 5, y + 3);
        ctx.lineTo(x - 5, y + 3);
        ctx.quadraticCurveTo(x - 5, y - 4, x, y - 6);
        ctx.fill();
        ctx.fillStyle = "#00ffff";
        ctx.fillRect(x - 5, y + 3, 10, 2);
        ctx.fillRect(x - 1, y + 5, 2, 2);
        break;
      }
      case "key": {
        ctx.fillStyle = "#00ffff";
        ctx.beginPath();
        ctx.arc(x, y - 4, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0a0a0e";
        ctx.beginPath();
        ctx.arc(x, y - 4, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f8f8ff";
        ctx.fillRect(x - 1, y - 1, 2, 7);
        ctx.fillRect(x + 1, y + 2, 2, 1);
        ctx.fillRect(x + 1, y + 4, 2, 1);
        break;
      }
      default:
        break;
    }
    function circle2(cx2, cy2, r) {
      ctx.beginPath();
      ctx.arc(cx2, cy2, r, 0, Math.PI * 2);
      ctx.fill();
    }
    function stem() {
      ctx.strokeStyle = "#00aa00";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y - 3);
      ctx.quadraticCurveTo(x + 1, y - 6, x + 3, y - 7);
      ctx.stroke();
    }
  }

  // arcade/games/pacman/ghosts.js
  var DIR_ORDER = ["up", "left", "down", "right"];
  var SCATTER_TARGETS = {
    blinky: { col: 25, row: -3 },
    pinky: { col: 2, row: -3 },
    inky: { col: 27, row: 32 },
    clyde: { col: 0, row: 32 }
  };
  var EXIT_Y = MAZE_Y + 11 * TILE + TILE / 2;
  function createGhost(name) {
    const atHome = name !== "blinky";
    return {
      name,
      color: GHOST_COLORS[name],
      x: HOUSE.slots[name],
      y: atHome ? HOUSE.centerY : EXIT_Y,
      dir: atHome ? DIRS.up : DIRS.left,
      state: atHome ? "home" : "normal",
      // home | leaving | normal | eyes | entering
      frightened: false,
      elroy: 0,
      // blinky only: 0 | 1 | 2
      dotCounter: 0,
      // personal house counter
      animFrame: 0
    };
  }
  function ghostTarget(ghost, world) {
    if (ghost.state === "eyes") return { col: 13, row: 11 };
    if (ghost.frightened) return null;
    const mode = ghost.name === "blinky" && ghost.elroy > 0 ? "chase" : world.mode;
    if (mode === "scatter") return SCATTER_TARGETS[ghost.name];
    const pac = world.pac;
    const pd = pac.dir;
    switch (ghost.name) {
      case "blinky":
        return { col: pac.col, row: pac.row };
      case "pinky": {
        let col = pac.col + pd.x * 4;
        let row = pac.row + pd.y * 4;
        if (pd.y === -1) col -= 4;
        return { col, row };
      }
      case "inky": {
        let pcol = pac.col + pd.x * 2;
        let prow = pac.row + pd.y * 2;
        if (pd.y === -1) pcol -= 2;
        const b = tileOf(world.blinky);
        return { col: pcol * 2 - b.col, row: prow * 2 - b.row };
      }
      case "clyde": {
        const g = tileOf(ghost);
        const d2 = (g.col - pac.col) ** 2 + (g.row - pac.row) ** 2;
        return d2 > 64 ? { col: pac.col, row: pac.row } : SCATTER_TARGETS.clyde;
      }
      default:
        return { col: pac.col, row: pac.row };
    }
  }
  function speedFor(ghost, world, col, row) {
    const s = world.level.speeds;
    let pct;
    if (ghost.state === "eyes" || ghost.state === "entering") pct = 1.6;
    else if (ghost.state === "home" || ghost.state === "leaving") pct = 0.45;
    else if (world.maze.isTunnel(col, row)) pct = s.ghostTunnel;
    else if (ghost.frightened) pct = s.ghostFright;
    else if (ghost.name === "blinky" && ghost.elroy === 2) pct = s.elroy2;
    else if (ghost.name === "blinky" && ghost.elroy === 1) pct = s.elroy1;
    else pct = s.ghost;
    return BASE_SPEED * pct;
  }
  function chooseDir(ghost, world, col, row) {
    const maze = world.maze;
    const options = [];
    for (const dirName2 of DIR_ORDER) {
      const d = DIRS[dirName2];
      if (isReverse(d, ghost.dir)) continue;
      const nc = col + d.x;
      const nr = row + d.y;
      const useDoor = ghost.state === "eyes";
      if (!maze.ghostCanEnter(nc, nr, { useDoor })) continue;
      if (dirName2 === "up" && !ghost.frightened && ghost.state === "normal" && maze.isRedZone(col, row)) continue;
      options.push({ d, nc, nr });
    }
    if (options.length === 0) {
      return { x: -ghost.dir.x, y: -ghost.dir.y };
    }
    if (options.length === 1) return options[0].d;
    if (ghost.frightened && ghost.state === "normal") {
      return options[Math.floor(world.rng() * options.length)].d;
    }
    const target = ghostTarget(ghost, world) || SCATTER_TARGETS[ghost.name];
    let best = options[0];
    let bestDist = Infinity;
    for (const opt of options) {
      const dist = (opt.nc - target.col) ** 2 + (opt.nr - target.row) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = opt;
      }
    }
    return best.d;
  }
  function reverseGhost(ghost) {
    if (ghost.state !== "normal") return;
    ghost.dir = { x: -ghost.dir.x, y: -ghost.dir.y };
    resetTileMemory(ghost);
  }
  function updateGhost(ghost, world) {
    ghost.animFrame = (ghost.animFrame + 1) % 16;
    switch (ghost.state) {
      case "home": {
        ghost.y += ghost.dir.y * 0.4;
        if (ghost.y < HOUSE.centerY - 3) ghost.dir = DIRS.down;
        else if (ghost.y > HOUSE.centerY + 3) ghost.dir = DIRS.up;
        return;
      }
      case "leaving": {
        if (Math.abs(ghost.x - HOUSE.doorX) > 0.5) {
          ghost.x += Math.sign(HOUSE.doorX - ghost.x) * 0.45;
          ghost.dir = ghost.x < HOUSE.doorX ? DIRS.right : DIRS.left;
        } else {
          ghost.x = HOUSE.doorX;
          ghost.dir = DIRS.up;
          ghost.y -= 0.45;
          if (ghost.y <= EXIT_Y) {
            ghost.y = EXIT_Y;
            ghost.dir = DIRS.left;
            ghost.state = "normal";
            resetTileMemory(ghost);
          }
        }
        return;
      }
      case "entering": {
        ghost.dir = DIRS.down;
        ghost.y += 1.6;
        if (ghost.y >= HOUSE.centerY) {
          ghost.y = HOUSE.centerY;
          ghost.frightened = false;
          ghost.state = "leaving";
        }
        return;
      }
      case "eyes": {
        const { col, row } = tileOf(ghost);
        if (row === 11 && Math.abs(ghost.x - HOUSE.doorX) < 2 && Math.abs(ghost.y - EXIT_Y) < 2) {
          ghost.x = HOUSE.doorX;
          ghost.y = EXIT_Y;
          ghost.state = "entering";
          return;
        }
        stepActor(ghost, speedFor(ghost, world, col, row), {
          canEnter: (c, r) => world.maze.ghostCanEnter(c, r, { useDoor: true }),
          chooseDir: (c, r) => chooseDir(ghost, world, c, r)
        });
        wrapTunnel(ghost);
        return;
      }
      case "normal":
      default: {
        const { col, row } = tileOf(ghost);
        stepActor(ghost, speedFor(ghost, world, col, row), {
          canEnter: (c, r) => world.maze.ghostCanEnter(c, r),
          chooseDir: (c, r) => chooseDir(ghost, world, c, r)
        });
        wrapTunnel(ghost);
      }
    }
  }
  function dirName(dir) {
    for (const name of DIR_ORDER) {
      if (DIRS[name].x === dir.x && DIRS[name].y === dir.y) return name;
    }
    return "left";
  }

  // arcade/engine/font.js
  var GLYPHS = {
    "0": [14, 17, 19, 21, 25, 17, 14],
    "1": [4, 12, 4, 4, 4, 4, 14],
    "2": [14, 17, 1, 2, 4, 8, 31],
    "3": [31, 2, 4, 2, 1, 17, 14],
    "4": [2, 6, 10, 18, 31, 2, 2],
    "5": [31, 16, 30, 1, 1, 17, 14],
    "6": [6, 8, 16, 30, 17, 17, 14],
    "7": [31, 1, 2, 4, 8, 8, 8],
    "8": [14, 17, 17, 14, 17, 17, 14],
    "9": [14, 17, 17, 15, 1, 2, 12],
    A: [14, 17, 17, 31, 17, 17, 17],
    B: [30, 17, 17, 30, 17, 17, 30],
    C: [14, 17, 16, 16, 16, 17, 14],
    D: [28, 18, 17, 17, 17, 18, 28],
    E: [31, 16, 16, 30, 16, 16, 31],
    F: [31, 16, 16, 30, 16, 16, 16],
    G: [14, 17, 16, 23, 17, 17, 15],
    H: [17, 17, 17, 31, 17, 17, 17],
    I: [14, 4, 4, 4, 4, 4, 14],
    J: [7, 2, 2, 2, 2, 18, 12],
    K: [17, 18, 20, 24, 20, 18, 17],
    L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17],
    N: [17, 17, 25, 21, 19, 17, 17],
    O: [14, 17, 17, 17, 17, 17, 14],
    P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13],
    R: [30, 17, 17, 30, 20, 18, 17],
    S: [15, 16, 16, 14, 1, 1, 30],
    T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14],
    V: [17, 17, 17, 17, 17, 10, 4],
    W: [17, 17, 17, 21, 21, 21, 10],
    X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 17, 10, 4, 4, 4],
    Z: [31, 1, 2, 4, 8, 16, 31],
    ".": [0, 0, 0, 0, 0, 12, 12],
    ",": [0, 0, 0, 0, 12, 4, 8],
    "-": [0, 0, 0, 31, 0, 0, 0],
    "/": [1, 1, 2, 4, 8, 16, 16],
    "!": [4, 4, 4, 4, 4, 0, 4],
    "?": [14, 17, 1, 2, 4, 0, 4],
    ":": [0, 12, 12, 0, 12, 12, 0],
    '"': [10, 10, 10, 0, 0, 0, 0],
    "'": [4, 4, 4, 0, 0, 0, 0],
    " ": [0, 0, 0, 0, 0, 0, 0]
  };
  var CELL = 8;
  function drawText(ctx, text4, x, y, { color = "#fff", scale = 1, align = "left" } = {}) {
    const str = String(text4).toUpperCase();
    const width = str.length * CELL * scale;
    let cx2 = x;
    if (align === "right") cx2 = x - width;
    else if (align === "center") cx2 = x - width / 2;
    ctx.fillStyle = color;
    for (const ch of str) {
      const rows = GLYPHS[ch];
      if (rows) {
        for (let r = 0; r < 7; r++) {
          const bits = rows[r];
          for (let c = 0; c < 5; c++) {
            if (bits & 1 << 4 - c) {
              ctx.fillRect(cx2 + (c + 1) * scale, y + (r + 1) * scale, scale, scale);
            }
          }
        }
      }
      cx2 += CELL * scale;
    }
  }

  // arcade/games/pacman/autopilot.js
  var N = COLS * ROWS;
  var INF = 1e9;
  var DIR_LIST = [DIRS.up, DIRS.left, DIRS.down, DIRS.right];
  var NAMES = { blinky: "BLINKY", pinky: "PINKY", inky: "INKY", clyde: "CLYDE" };
  var EXIT_COLS = [13, 14];
  var EXIT_ROW = 11;
  var DEFAULTS = {
    deadly: 10,
    // margin below this: a collision is likely
    caution: 44,
    // margin below this costs extra
    deadlyCost: 1500,
    cautionWeight: 3,
    energizerAvoid: 220,
    // cost to pass a power pellet we want to save
    energizerWant: 320,
    // bonus for a power pellet when threatened
    threat: 110,
    // a ghost could reach Pac-Man's tile within this many ticks
    huntBonus: 460,
    huntSlack: 36,
    // must reach a frightened ghost this long before fright ends
    fruitBonus: 160,
    escDepth: 16,
    // tiles Pac-Man must be able to keep running after a goal
    escPause: 0.5,
    // extra ticks per tile in that check (dots slow Pac-Man down)
    fleeDepth: 18,
    escMargin: 8,
    reversePenalty: 6,
    fleeKeep: 20,
    predHorizon: 260,
    // ticks of ghost look-ahead
    hShort: 40,
    // worst-case reach is trusted fully this far ahead
    inflate: 3,
    // and discounted by this factor beyond it
    fleeRadius: 150,
    // flee mode only scores tiles Pac-Man can reach this soon
    maxChecks: 18
  };
  var wrapCol = (c) => (c % COLS + COLS) % COLS;
  function createAutopilot(maze, tune = null) {
    const T = { ...DEFAULTS, ...tune || {} };
    const walk = new Uint8Array(N);
    const nbr = new Int16Array(N * 4).fill(-1);
    const edgeLen = new Uint8Array(N * 4);
    const tunnel = new Uint8Array(N);
    const keyToIdx = /* @__PURE__ */ new Map();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        if (maze.pacCanEnter(c, r)) walk[i] = 1;
        keyToIdx.set(`${c},${r}`, i);
        if (r === 14 && (c <= 5 || c >= 22)) tunnel[i] = 1;
      }
    }
    for (let i = 0; i < N; i++) {
      if (!walk[i]) continue;
      const c = i % COLS, r = i / COLS | 0;
      for (let k = 0; k < 4; k++) {
        let nc = c + DIR_LIST[k].x;
        const nr = r + DIR_LIST[k].y;
        if (nr === 14) nc = wrapCol(nc);
        if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
        const j = nr * COLS + nc;
        if (walk[j]) {
          nbr[i * 4 + k] = j;
          edgeLen[i * 4 + k] = Math.abs(nc - c) > 1 ? 3 : 1;
        }
      }
    }
    const walkList = [];
    for (let i = 0; i < N; i++) if (walk[i]) walkList.push(i);
    const heapT = new Float64Array(N * 8);
    const heapV = new Int32Array(N * 8);
    let hn = 0;
    const done = new Uint8Array(N);
    const fields = [0, 1, 2, 3].map(() => new Float64Array(N));
    const tgMin = new Float64Array(N);
    const tgWho = new Int8Array(N);
    const cost = new Float64Array(N);
    const time = new Float64Array(N);
    const prev = new Int16Array(N);
    const pellet = new Uint8Array(N);
    const margin = new Float32Array(N);
    const seen = new Int32Array(N);
    let seenGen = 1;
    const queue = new Int16Array(N);
    const nextQueue = new Int16Array(N);
    function push(t, v) {
      let i = hn++;
      while (i > 0) {
        const p = i - 1 >> 1;
        if (heapT[p] <= t) break;
        heapT[i] = heapT[p];
        heapV[i] = heapV[p];
        i = p;
      }
      heapT[i] = t;
      heapV[i] = v;
    }
    function pop() {
      const v = heapV[0];
      const t = heapT[--hn];
      const val = heapV[hn];
      let i = 0;
      for (; ; ) {
        let ch = 2 * i + 1;
        if (ch >= hn) break;
        if (ch + 1 < hn && heapT[ch + 1] < heapT[ch]) ch++;
        if (heapT[ch] >= t) break;
        heapT[i] = heapT[ch];
        heapV[i] = heapV[ch];
        i = ch;
      }
      heapT[i] = t;
      heapV[i] = val;
      return v;
    }
    const idxOf = (x, y) => {
      const r = Math.floor((y - MAZE_Y) / TILE);
      const c = wrapCol(Math.floor(x / TILE));
      return r * COLS + c;
    };
    const st = {
      off: false,
      // a human took over
      overlay: true,
      path: [],
      goal: -1,
      kind: "none",
      thought: "",
      color: "#ffffff",
      hasPlan: false,
      lastTile: -1,
      lastPlanTick: -999,
      lastSig: "",
      plans: 0,
      ticks: 0,
      totalMs: 0,
      maxMs: 0,
      warmMaxMs: 0,
      // worst tick after the first 120 (JIT warm-up excluded)
      over1: 0,
      over2: 0,
      planMs: 0,
      maxPlanMs: 0,
      takeoverTick: 0
    };
    function ghostDijkstra(out, seeds, block, ticksAt) {
      out.fill(INF);
      done.fill(0);
      hn = 0;
      if (block >= 0) {
        out[block] = 0;
        done[block] = 1;
      }
      for (const [i, t] of seeds) {
        if (i >= 0 && t < out[i]) {
          out[i] = t;
          push(t, i);
        }
      }
      while (hn > 0) {
        const u = pop();
        if (done[u]) continue;
        done[u] = 1;
        const tu = out[u];
        const step = ticksAt(u);
        for (let k = 0; k < 4; k++) {
          const v = nbr[u * 4 + k];
          if (v < 0 || done[v]) continue;
          const tv = tu + step * edgeLen[u * 4 + k];
          if (tv < out[v]) {
            out[v] = tv;
            push(tv, v);
          }
        }
      }
    }
    function houseDelay(g, s) {
      if (g.state === "eyes") {
        const e = idxOf(g.x, g.y);
        const er = e / COLS | 0, ec = e % COLS;
        const manhattan = Math.abs(er - EXIT_ROW) + Math.abs(ec - 13.5);
        return manhattan * TILE / (1.6 * BASE_SPEED) + 15 + 75;
      }
      if (g.state === "entering") return 15 + 75;
      const exit = (Math.abs(g.x - s.doorX) + Math.max(0, g.y - s.exitY)) / 0.45;
      if (g.state === "leaving") return exit;
      return (s.homeWait[g.name] ?? 240) + exit;
    }
    function ghostField(g, s, out) {
      const sp = s.spec.speeds;
      const F = s.frightTimer;
      const isBlinky = g.name === "blinky";
      const normalPct = isBlinky && g.elroy === 2 ? sp.elroy2 : isBlinky && g.elroy === 1 ? sp.elroy1 : sp.ghost;
      const vN = BASE_SPEED * normalPct;
      const vT = BASE_SPEED * sp.ghostTunnel;
      const vF = BASE_SPEED * sp.ghostFright;
      const ticksNormal = (i) => TILE / (tunnel[i] ? vT : vN);
      const ticksFright = (i) => TILE / (tunnel[i] ? vT : vF);
      if (g.state === "normal") {
        const G = idxOf(g.x, g.y);
        const c = Math.floor(g.x / TILE), r = Math.floor((g.y - MAZE_Y) / TILE);
        const cx2 = c * TILE + TILE / 2, cy2 = MAZE_Y + r * TILE + TILE / 2;
        const off = (g.x - cx2) * g.dir.x + (g.y - cy2) * g.dir.y;
        const v = g.frightened ? tunnel[G] ? vT : vF : tunnel[G] ? vT : vN;
        const seeds2 = [];
        for (let k = 0; k < 4; k++) {
          const j = walk[G] ? nbr[G * 4 + k] : -1;
          if (j < 0) continue;
          const d = DIR_LIST[k];
          if (d.x === -g.dir.x && d.y === -g.dir.y) {
            if (!g.frightened && s.flipIn < INF) seeds2.push([j, s.flipIn + (TILE + off) / v]);
          } else if (d.x === g.dir.x && d.y === g.dir.y) {
            seeds2.push([j, Math.max(0, TILE - off) / v]);
          } else if (off <= 0.01) {
            seeds2.push([j, (TILE - off) / v]);
          }
        }
        if (!walk[G]) {
          const r14 = 14 * COLS;
          seeds2.push([r14 + 0, 4], [r14 + COLS - 1, 4]);
        }
        ghostDijkstra(out, seeds2, walk[G] ? G : -1, g.frightened ? ticksFright : ticksNormal);
        if (g.frightened) {
          const ratio = vF / vN;
          for (const i of walkList) {
            const t = out[i];
            if (t >= INF) continue;
            out[i] = t <= F ? F : F + (t - F) * ratio;
          }
        }
        return;
      }
      const delay = houseDelay(g, s);
      const seeds = EXIT_COLS.map((c) => [EXIT_ROW * COLS + c, delay]);
      ghostDijkstra(out, seeds, -1, ticksNormal);
      if (g.frightened && F > 0) {
        for (const i of walkList) if (out[i] < F) out[i] = F;
      }
    }
    const pred = [0, 1, 2, 3].map(() => new Float64Array(N));
    const blinkyTrack = [];
    let prevPlan = null;
    const SCATTER = { blinky: [25, -3], pinky: [2, -3], inky: [27, 32], clyde: [0, 32] };
    const dirIndex = (d) => d.y === -1 ? 0 : d.x === -1 ? 1 : d.y === 1 ? 2 : 3;
    function pacAt(t, s, tick, out) {
      const pc = wrapCol(Math.floor(s.pac.x / TILE));
      const pr = Math.floor((s.pac.y - MAZE_Y) / TILE);
      out.col = pc;
      out.row = pr;
      out.dir = s.pac.dir;
      if (!prevPlan) return out;
      const e = tick - prevPlan.tick + t;
      const { tiles, times, dirs } = prevPlan;
      let i = -1;
      while (i + 1 < tiles.length && times[i + 1] <= e) i++;
      if (i < 0) return out;
      out.col = tiles[i] % COLS;
      out.row = tiles[i] / COLS | 0;
      out.dir = dirs[i];
      return out;
    }
    function blinkyAt(t, fallback) {
      let c = fallback.c, r = fallback.r;
      for (let k = 0; k < blinkyTrack.length; k += 3) {
        if (blinkyTrack[k] > t) break;
        c = blinkyTrack[k + 1];
        r = blinkyTrack[k + 2];
      }
      return { c, r };
    }
    const pp = { col: 0, row: 0, dir: DIRS.left };
    function targetFor(name, mode, c, r, t, s, tick, blinkyNow) {
      if (mode === "scatter") return SCATTER[name];
      pacAt(t, s, tick, pp);
      const pd = pp.dir;
      switch (name) {
        case "pinky":
          return [pp.col + pd.x * 4 - (pd.y === -1 ? 4 : 0), pp.row + pd.y * 4];
        case "inky": {
          const pcol = pp.col + pd.x * 2 - (pd.y === -1 ? 2 : 0);
          const prow = pp.row + pd.y * 2;
          const b = blinkyAt(t, blinkyNow);
          return [pcol * 2 - b.c, prow * 2 - b.r];
        }
        case "clyde": {
          const d2 = (c - pp.col) ** 2 + (r - pp.row) ** 2;
          return d2 > 64 ? [pp.col, pp.row] : SCATTER.clyde;
        }
        default:
          return [pp.col, pp.row];
      }
    }
    function simulateGhost(g, init, s, tick, out, blinkyNow) {
      out.fill(INF);
      const sp = s.spec.speeds;
      const isBlinky = g.name === "blinky";
      const pct = isBlinky && g.elroy === 2 ? sp.elroy2 : isBlinky && g.elroy === 1 ? sp.elroy1 : sp.ghost;
      const vN = BASE_SPEED * pct;
      const vT = BASE_SPEED * sp.ghostTunnel;
      let { i, dir, t } = init;
      let needDecide = !init.decided;
      let mode = s.mode;
      let flipped = s.flipIn >= INF;
      out[i] = Math.max(0, t);
      for (let guard = 0; guard < 60 && t < T.predHorizon; guard++) {
        if (!flipped && s.flipIn <= t) {
          flipped = true;
          mode = mode === "scatter" ? "chase" : "scatter";
          dir = { x: -dir.x, y: -dir.y };
          needDecide = false;
        }
        const c = i % COLS, r = i / COLS | 0;
        if (needDecide) {
          let best = null, bestD = INF, count = 0, only = null;
          const tm = isBlinky && g.elroy > 0 ? "chase" : mode;
          let target = null;
          for (let k2 = 0; k2 < 4; k2++) {
            const d = DIR_LIST[k2];
            if (d.x === -dir.x && d.y === -dir.y) continue;
            if (nbr[i * 4 + k2] < 0) continue;
            if (k2 === 0 && maze.isRedZone(c, r)) continue;
            count++;
            only = d;
            if (!target) target = targetFor(g.name, tm, c, r, t, s, tick, blinkyNow);
            const dd = (c + d.x - target[0]) ** 2 + (r + d.y - target[1]) ** 2;
            if (dd < bestD) {
              bestD = dd;
              best = d;
            }
          }
          dir = count === 0 ? { x: -dir.x, y: -dir.y } : count === 1 ? only : best;
        }
        needDecide = true;
        const k = dirIndex(dir);
        const j = nbr[i * 4 + k];
        if (j < 0) {
          dir = { x: -dir.x, y: -dir.y };
          continue;
        }
        t += TILE * edgeLen[i * 4 + k] / (tunnel[i] ? vT : vN);
        i = j;
        if (t < out[i]) out[i] = t;
        if (isBlinky) blinkyTrack.push(t, i % COLS, i / COLS | 0);
      }
    }
    function predictGhost(g, s, tick, out, blinkyNow) {
      if (g.frightened) {
        out.fill(INF);
        return;
      }
      if (g.state === "normal") {
        const c = Math.floor(g.x / TILE), r = Math.floor((g.y - MAZE_Y) / TILE);
        const i = r * COLS + wrapCol(c);
        if (!walk[i]) {
          out.fill(INF);
          return;
        }
        const cx2 = c * TILE + TILE / 2, cy2 = MAZE_Y + r * TILE + TILE / 2;
        const off = (g.x - cx2) * g.dir.x + (g.y - cy2) * g.dir.y;
        const sp = s.spec.speeds;
        const v = BASE_SPEED * (tunnel[i] ? sp.ghostTunnel : sp.ghost);
        simulateGhost(g, { i, dir: g.dir, t: -off / v, decided: g._decidedKey === `${c},${r}` }, s, tick, out, blinkyNow);
        return;
      }
      const delay = houseDelay(g, s);
      simulateGhost(g, { i: EXIT_ROW * COLS + 14, dir: DIRS.left, t: delay, decided: false }, s, tick, out, blinkyNow);
    }
    function penalty(m) {
      if (m < T.deadly) return T.deadlyCost + (T.deadly - m) * 20;
      if (m < T.caution) return (T.caution - m) * T.cautionWeight;
      return 0;
    }
    function escapeDepth(x, t0, maxD, tileTicks, powerSaves) {
      seenGen++;
      let qn = 1;
      queue[0] = x;
      seen[x] = seenGen;
      let depth = 0;
      for (let d = 1; d <= maxD; d++) {
        const t = t0 + d * tileTicks;
        let nn = 0;
        for (let q = 0; q < qn; q++) {
          const u = queue[q];
          for (let k = 0; k < 4; k++) {
            const v = nbr[u * 4 + k];
            if (v < 0 || seen[v] === seenGen) continue;
            if (tgMin[v] - t < T.escMargin) continue;
            if (powerSaves && pellet[v] === 2) return maxD;
            seen[v] = seenGen;
            nextQueue[nn++] = v;
          }
        }
        if (nn === 0) break;
        depth = d;
        for (let q = 0; q < nn; q++) queue[q] = nextQueue[q];
        qn = nn;
      }
      return depth;
    }
    function plan(s, tick) {
      const t0 = performance.now();
      const { pac, ghosts, spec } = s;
      const F = s.frightTimer;
      pellet.fill(0);
      for (const key of s.dots) pellet[keyToIdx.get(key)] = 1;
      for (const key of s.energizers) pellet[keyToIdx.get(key)] = 2;
      const dotsLeft = s.dots.size;
      tgMin.fill(INF);
      tgWho.fill(-1);
      blinkyTrack.length = 0;
      const b0 = ghosts.find((g) => g.name === "blinky");
      const blinkyNow = { c: wrapCol(Math.floor(b0.x / TILE)), r: Math.floor((b0.y - MAZE_Y) / TILE) };
      for (let gi = 0; gi < ghosts.length; gi++) {
        const out = fields[gi];
        const pr2 = pred[gi];
        ghostField(ghosts[gi], s, out);
        predictGhost(ghosts[gi], s, tick, pr2, blinkyNow);
        for (const i of walkList) {
          const w = out[i];
          let eff = w <= T.hShort ? w : T.hShort + (w - T.hShort) * T.inflate;
          if (pr2[i] < eff) eff = pr2[i];
          out[i] = eff;
          if (eff < tgMin[i]) {
            tgMin[i] = eff;
            tgWho[i] = gi;
          }
        }
      }
      const P = idxOf(pac.x, pac.y);
      const pc = Math.floor(pac.x / TILE), pr = Math.floor((pac.y - MAZE_Y) / TILE);
      const pcx = pc * TILE + TILE / 2, pcy = MAZE_Y + pr * TILE + TILE / 2;
      const off = (pac.x - pcx) * pac.dir.x + (pac.y - pcy) * pac.dir.y;
      const vFr = BASE_SPEED * spec.speeds.pacFright;
      const vNo = BASE_SPEED * spec.speeds.pac;
      const pacV = (t) => t < F ? vFr : vNo;
      const threatAtPac = walk[P] ? tgMin[P] : INF;
      const threatened = threatAtPac < T.threat;
      const anyNormalOut = ghosts.some((g) => g.state === "normal" && !g.frightened);
      const wantEnergizer = threatened && (F === 0 || F < 90) && anyNormalOut || dotsLeft === 0;
      const pause = (i) => pellet[i] === 1 ? 1 : pellet[i] === 2 ? 3 : 0;
      if (walk[P] && pellet[P]) pellet[P] = 0;
      cost.fill(INF);
      time.fill(INF);
      prev.fill(-1);
      done.fill(0);
      hn = 0;
      if (!walk[P]) {
        st.hasPlan = false;
        return;
      }
      cost[P] = 0;
      time[P] = 0;
      done[P] = 1;
      margin.fill(INF);
      for (let k = 0; k < 4; k++) {
        const j = nbr[P * 4 + k];
        if (j < 0) continue;
        const d = DIR_LIST[k];
        let px;
        let extra = 0;
        if (d.x === pac.dir.x && d.y === pac.dir.y) px = TILE - off;
        else if (d.x === -pac.dir.x && d.y === -pac.dir.y) {
          px = TILE + off;
          extra = T.reversePenalty;
        } else px = TILE + Math.abs(off);
        const tv = Math.max(1, px) / pacV(0) + pause(j);
        const m = tgMin[j] - tv;
        let cv = tv + penalty(m) + extra;
        if (pellet[j] === 2 && !wantEnergizer) cv += T.energizerAvoid;
        if (cv < cost[j]) {
          cost[j] = cv;
          time[j] = tv;
          prev[j] = P;
          push(cv, j);
        }
      }
      while (hn > 0) {
        const u = pop();
        if (done[u]) continue;
        done[u] = 1;
        const tu = time[u];
        const step = TILE / pacV(tu);
        for (let k = 0; k < 4; k++) {
          const v = nbr[u * 4 + k];
          if (v < 0 || done[v]) continue;
          const tv = tu + step * edgeLen[u * 4 + k] + pause(v);
          const m = tgMin[v] - tv;
          let cv = cost[u] + (tv - tu) + penalty(m);
          if (pellet[v] === 2 && !wantEnergizer) cv += T.energizerAvoid;
          if (cv < cost[v]) {
            cost[v] = cv;
            time[v] = tv;
            prev[v] = u;
            push(cv, v);
          }
        }
      }
      for (const i of walkList) margin[i] = tgMin[i] - time[i];
      margin[P] = tgMin[P];
      const cands = [];
      let nearestPellet = -1;
      let nearestTime = INF;
      for (const i of walkList) {
        if (pellet[i] === 1 || pellet[i] === 2 && dotsLeft === 0) {
          cands.push({ i, score: cost[i], kind: "dot" });
          if (time[i] < nearestTime) {
            nearestTime = time[i];
            nearestPellet = i;
          }
        } else if (pellet[i] === 2) {
          if (wantEnergizer) cands.push({ i, score: cost[i] - T.energizerWant, kind: "power", noEsc: true });
          else cands.push({ i, score: cost[i] + 400, kind: "dot" });
        }
      }
      for (let gi = 0; gi < ghosts.length; gi++) {
        const g = ghosts[gi];
        if (g.state !== "normal" || !g.frightened) continue;
        const i = idxOf(g.x, g.y);
        if (!walk[i] || time[i] > F - T.huntSlack) continue;
        cands.push({ i, score: cost[i] - T.huntBonus, kind: "hunt", name: g.name });
      }
      if (s.fruit) {
        for (const c of [13, 14]) {
          const i = 17 * COLS + c;
          if (time[i] < s.fruit.timer - 10) cands.push({ i, score: cost[i] - T.fruitBonus, kind: "fruit" });
        }
      }
      cands.sort((a, b) => a.score - b.score);
      let chosen = null;
      const tileTicks = TILE / vNo + T.escPause;
      const powerSaves = spec.frightSeconds > 0;
      let checks = 0;
      for (const cnd of cands) {
        if (cost[cnd.i] >= T.deadlyCost) continue;
        if (cnd.noEsc || escapeDepth(cnd.i, time[cnd.i], T.escDepth, tileTicks, powerSaves) >= T.escDepth) {
          chosen = cnd;
          break;
        }
        if (++checks >= T.maxChecks) break;
      }
      let kind;
      let goal;
      if (chosen) {
        kind = chosen.kind;
        goal = chosen.i;
        st.fleeGoal = -1;
      } else {
        let best = -1, bestVal = -INF, keepVal = -INF;
        for (const i of walkList) {
          if (i === P || cost[i] >= T.deadlyCost || time[i] > T.fleeRadius) continue;
          const depth = escapeDepth(i, time[i], T.fleeDepth, tileTicks, powerSaves);
          const val = depth * 12 + Math.min(margin[i], 90) + (pellet[i] === 2 ? 150 : 0) - time[i] * 0.05;
          if (val > bestVal) {
            bestVal = val;
            best = i;
          }
          if (i === st.fleeGoal) keepVal = val;
        }
        if (keepVal > -INF && keepVal >= bestVal - T.fleeKeep) best = st.fleeGoal;
        st.fleeGoal = best;
        if (best >= 0) {
          kind = pellet[best] === 2 ? "power" : "flee";
          goal = best;
        } else {
          let bv = -INF;
          for (let k = 0; k < 4; k++) {
            const j = nbr[P * 4 + k];
            if (j >= 0 && tgMin[j] - time[j] > bv) {
              bv = tgMin[j] - time[j];
              best = j;
            }
          }
          kind = "trapped";
          goal = best;
        }
      }
      const path = [];
      for (let i = goal; i >= 0 && i !== P && path.length < N; i = prev[i]) path.push(i);
      path.reverse();
      let dir = null;
      if (path.length) {
        for (let k = 0; k < 4; k++) if (nbr[P * 4 + k] === path[0]) dir = DIR_LIST[k];
      }
      const ptiles = [P], ptimes = [0], pdirs = [pac.dir];
      let from = P;
      for (const i of path) {
        let d = pdirs[pdirs.length - 1];
        for (let k = 0; k < 4; k++) if (nbr[from * 4 + k] === i) d = DIR_LIST[k];
        ptiles.push(i);
        ptimes.push(time[i]);
        pdirs.push(d);
        from = i;
      }
      prevPlan = { tiles: ptiles, times: ptimes, dirs: pdirs, tick };
      const who = (i) => i >= 0 && tgWho[i] >= 0 ? NAMES[ghosts[tgWho[i]].name] : null;
      const threatName = who(P);
      const tiles = path.length;
      const tl = (n) => `${n} TILE${n === 1 ? "" : "S"}`;
      let thought, color;
      switch (kind) {
        case "hunt":
          thought = `HUNT ${NAMES[chosen.name]} ${tl(tiles)}`;
          color = "#8fb8ff";
          break;
        case "power":
          thought = threatName ? `FLEE ${threatName} > POWER PELLET` : `GO FOR POWER PELLET ${tl(tiles)}`;
          color = "#ffb8ae";
          break;
        case "fruit":
          thought = `GRAB FRUIT ${tl(tiles)}`;
          color = "#7dff7d";
          break;
        case "flee":
          thought = threatName ? `FLEE ${threatName} > OPEN SPACE` : "FLEE > OPEN SPACE";
          color = "#ff6b6b";
          break;
        case "trapped":
          thought = threatName ? `CORNERED BY ${threatName}` : "CORNERED";
          color = "#ff3b3b";
          break;
        default: {
          const skipped = nearestPellet >= 0 && nearestPellet !== goal && time[goal] > nearestTime + 12;
          const danger = who(nearestPellet);
          if (skipped && danger) thought = `AVOID ${danger} > DOT ${tl(tiles)}`;
          else if (threatened && threatName) thought = `DODGE ${threatName} > DOT ${tl(tiles)}`;
          else thought = `NEAREST SAFE DOT ${tl(tiles)}`;
          color = "#f8f8ff";
        }
      }
      st.path = path;
      st.goal = goal;
      st.kind = kind;
      st.thought = thought;
      st.color = color;
      st.dir = dir;
      st.hasPlan = true;
      st.plans++;
      st.lastPlanTick = tick;
      const ms = performance.now() - t0;
      st.planMs = ms;
      if (ms > st.maxPlanMs) st.maxPlanMs = ms;
    }
    function signature(s) {
      let sig = s.frightTimer > 0 ? "F" : "N";
      sig += s.flipIn < 2 ? "x" : "";
      for (const g of s.ghosts) sig += g.state[0] + (g.frightened ? 1 : 0);
      if (s.fruit) sig += "f";
      return sig;
    }
    return {
      get active() {
        return !st.off;
      },
      get overlay() {
        return st.overlay;
      },
      state: st,
      takeOver(tick) {
        if (st.off) return;
        st.off = true;
        st.takeoverTick = tick;
      },
      toggleOverlay() {
        st.overlay = !st.overlay;
      },
      // Called once per play tick before Pac-Man moves. Returns the direction
      // to request (a DIRS entry) or null to leave the current request alone.
      update(s, tick) {
        if (st.off) return null;
        if (s.pac.x < 0 || s.pac.x >= COLS * TILE) return null;
        const t0 = performance.now();
        const P = idxOf(s.pac.x, s.pac.y);
        const sig = signature(s);
        if (P !== st.lastTile || sig !== st.lastSig || tick - st.lastPlanTick >= 8) {
          plan(s, tick);
          st.lastTile = P;
          st.lastSig = sig;
        }
        const ms = performance.now() - t0;
        st.ticks++;
        st.totalMs += ms;
        if (ms > st.maxMs) st.maxMs = ms;
        if (st.ticks > 120 && ms > st.warmMaxMs) st.warmMaxMs = ms;
        if (ms > 1) st.over1++;
        if (ms > 2) st.over2++;
        return st.hasPlan ? st.dir : null;
      },
      // Danger tint and planned path, drawn between the maze and the actors.
      drawUnder(ctx, pac) {
        if (st.off || !st.overlay || !st.hasPlan) return;
        ctx.save();
        for (const i of walkList) {
          const m = margin[i];
          if (m >= T.caution) continue;
          const k = Math.min(1, (T.caution - m) / T.caution);
          ctx.fillStyle = `rgba(255, 40, 60, ${(0.06 + 0.16 * k).toFixed(3)})`;
          ctx.fillRect(i % COLS * TILE, MAZE_Y + (i / COLS | 0) * TILE, TILE, TILE);
        }
        const path = st.path;
        if (path.length) {
          ctx.strokeStyle = st.color;
          ctx.globalAlpha = 0.75;
          ctx.lineWidth = 1;
          ctx.beginPath();
          let lx = Math.round(pac.x), ly = Math.round(pac.y);
          ctx.moveTo(lx + 0.5, ly + 0.5);
          for (const i of path) {
            const x = i % COLS * TILE + TILE / 2;
            const y = MAZE_Y + (i / COLS | 0) * TILE + TILE / 2;
            if (Math.abs(x - lx) > TILE * 2) ctx.moveTo(x + 0.5, y + 0.5);
            else if (x !== lx && y !== ly) {
              ctx.lineTo(x + 0.5, ly + 0.5);
              ctx.lineTo(x + 0.5, y + 0.5);
            } else ctx.lineTo(x + 0.5, y + 0.5);
            lx = x;
            ly = y;
          }
          ctx.stroke();
          const g = path[path.length - 1];
          const gx = g % COLS * TILE, gy = MAZE_Y + (g / COLS | 0) * TILE;
          ctx.globalAlpha = 1;
          ctx.fillStyle = st.color;
          for (const [x, y] of [[gx - 1, gy - 1], [gx + 6, gy - 1], [gx - 1, gy + 6], [gx + 6, gy + 6]]) {
            ctx.fillRect(x, y, 3, 1);
            ctx.fillRect(x + (x < gx ? 0 : 2), y + (y < gy ? 0 : -2), 1, 3);
          }
        }
        ctx.restore();
      },
      // The thought line in the free HUD row above the maze.
      drawOver(ctx, W4, tick, phase) {
        const y = 2 * TILE;
        if (st.off) {
          const age = tick - st.takeoverTick;
          const color = age < 180 ? Math.floor(age / 15) % 2 === 0 ? "#ffff00" : "#f8f8ff" : "#7a7a8c";
          drawThought(ctx, "YOU HAVE CONTROL", W4 / 2, y, color, "center");
          return;
        }
        if (phase === "levelclear") return;
        if (phase === "ready") {
          const msg = Math.floor(tick / 90) % 2 === 0 ? "ARROW OR SWIPE TO TAKE OVER" : "O SHOWS OR HIDES THOUGHTS";
          drawThought(ctx, msg, W4 / 2, y, "#ffff00", "center");
          return;
        }
        if (!st.overlay) {
          drawThought(ctx, "AI PLAYING", W4 / 2, y, "#7a7a8c", "center");
          return;
        }
        if (st.hasPlan && st.thought) drawThought(ctx, st.thought, W4 / 2, y, st.color, "center");
      },
      stats() {
        return {
          kind: st.kind,
          thought: st.thought,
          off: st.off,
          overlay: st.overlay,
          path: st.path.map((i) => ({ col: i % COLS, row: i / COLS | 0 })),
          plans: st.plans,
          ticks: st.ticks,
          avgMs: st.ticks ? st.totalMs / st.ticks : 0,
          maxMs: st.maxMs,
          warmMaxMs: st.warmMaxMs,
          over1: st.over1,
          over2: st.over2,
          lastPlanMs: st.planMs,
          maxPlanMs: st.maxPlanMs
        };
      }
    };
  }
  var EXTRA_GLYPHS = {
    ">": [16, 8, 4, 2, 4, 8, 16],
    "+": [0, 4, 4, 31, 4, 4, 0]
  };
  function drawThought(ctx, text4, x, y, color, align = "left") {
    const str = String(text4).toUpperCase();
    const width = str.length * TILE;
    const x0 = align === "center" ? Math.round(x - width / 2) : x;
    drawText(ctx, str, x0, y, { color });
    ctx.fillStyle = color;
    for (let n = 0; n < str.length; n++) {
      const rows = EXTRA_GLYPHS[str[n]];
      if (!rows) continue;
      const cx2 = x0 + n * TILE;
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if (rows[r] & 1 << 4 - c) ctx.fillRect(cx2 + c + 1, y + r + 1, 1, 1);
        }
      }
    }
  }

  // arcade/games/pacman/sfx.js
  function playIntro(audio2) {
    audio2.play("pm-intro", (h) => {
      const B3 = 246.9, Cs4 = 277.2, D4 = 293.7, Ds4 = 311.1, E4 = 329.6, F4 = 349.2, Fs4 = 370, G4 = 392, Gs4 = 415.3, B4 = 493.9, C4 = 261.6, C5 = 523.3, E5 = 659.3, Fs5 = 740, B5 = 987.8, G5 = 784, A4 = 440;
      const mel = [
        [B4, 0],
        [B5, 1],
        [Fs5, 2],
        [Ds4 * 2, 3],
        [B5, 4.5],
        [Fs5, 6],
        [Ds4 * 2, 8],
        [C5, 12],
        [C5 * 2, 13],
        [G5, 14],
        [E5, 15],
        [C5 * 2, 16.5],
        [G5, 18],
        [E5, 20],
        [B4, 24],
        [B5, 25],
        [Fs5, 26],
        [Ds4 * 2, 27],
        [B5, 28.5],
        [Fs5, 30],
        [Ds4 * 2, 32],
        [Ds4 * 2, 36],
        [E5, 37],
        [F4 * 2, 38],
        [F4 * 2, 40],
        [Fs5, 41],
        [G4 * 2, 42],
        [G4 * 2, 44],
        [Gs4 * 2, 45],
        [A4 * 2, 46],
        [B5, 48]
      ];
      const bass = [
        [B3, 0],
        [B3, 4],
        [B3, 8],
        [B3 * 0.75, 10],
        [C4, 12],
        [C4, 16],
        [C4, 20],
        [C4 * 0.75, 22],
        [B3, 24],
        [B3, 28],
        [B3, 32],
        [B3 * 0.75, 34],
        [Ds4, 36],
        [E4, 40],
        [Fs4, 44],
        [B3, 48]
      ];
      const STEP = 0.085;
      for (const [f, t] of mel) h.tone({ f, at: t * STEP, dur: STEP * 1.6, type: "triangle", vol: 0.13 });
      for (const [f, t] of bass) h.tone({ f: f / 2, at: t * STEP, dur: STEP * 3.2, type: "square", vol: 0.08 });
    });
  }
  var wakaFlip = false;
  function playWaka(audio2) {
    wakaFlip = !wakaFlip;
    if (wakaFlip) {
      audio2.play("pm-waka", (h) => h.tone({ f: 550, slideTo: 330, dur: 0.055, type: "square", vol: 0.1 }));
    } else {
      audio2.play("pm-waka", (h) => h.tone({ f: 330, slideTo: 550, dur: 0.055, type: "square", vol: 0.1 }));
    }
  }
  function playFruit(audio2) {
    audio2.play("pm-fruit", (h) => {
      h.tone({ f: 300, slideTo: 140, dur: 0.12, type: "square", vol: 0.13 });
      h.tone({ f: 140, slideTo: 420, dur: 0.12, at: 0.12, type: "square", vol: 0.13 });
    });
  }
  function playGhostEat(audio2) {
    audio2.play("pm-ghost-eat", (h) => h.tone({ f: 180, slideTo: 900, dur: 0.28, type: "sawtooth", vol: 0.15 }));
  }
  function playExtraLife(audio2) {
    audio2.play("pm-extra-life", (h) => h.seq([
      { f: 880, type: "square", vol: 0.12 },
      { f: 1174, type: "square", vol: 0.12 },
      { f: 880, type: "square", vol: 0.12 },
      { f: 1174, type: "square", vol: 0.12 },
      { f: 1568, type: "square", vol: 0.13 }
    ], 0.09));
  }
  function playDeath(audio2) {
    audio2.play("pm-death", (h) => {
      for (let i = 0; i < 6; i++) {
        h.tone({ f: 700 - i * 90, slideTo: 480 - i * 70, dur: 0.14, at: i * 0.13, type: "sawtooth", vol: 0.12 });
      }
      h.noise({ dur: 0.1, vol: 0.12, at: 0.85, filterFrom: 800, filterTo: 200 });
      h.noise({ dur: 0.1, vol: 0.12, at: 1, filterFrom: 800, filterTo: 200 });
    });
  }
  function lfoLoop(h, { carrier, carrierType = "sawtooth", rate, depth, vol, lowpass = null }) {
    const osc = h.ctx.createOscillator();
    osc.type = carrierType;
    osc.frequency.value = carrier;
    const lfo = h.ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = rate;
    const lfoGain = h.ctx.createGain();
    lfoGain.gain.value = depth;
    lfo.connect(lfoGain).connect(osc.frequency);
    const gain = h.ctx.createGain();
    gain.gain.value = vol;
    let head = osc;
    if (lowpass) {
      const filter = h.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = lowpass;
      head = osc.connect(filter);
    }
    head.connect(gain).connect(h.out);
    osc.start();
    lfo.start();
    return () => {
      try {
        osc.stop();
        lfo.stop();
      } catch {
      }
      gain.disconnect();
    };
  }
  function sirenLoop(stage2) {
    return {
      name: `pm-siren-${stage2}`,
      builder: (h) => lfoLoop(h, {
        carrier: 320 + stage2 * 110,
        rate: 1.4 + stage2 * 0.35,
        depth: 55 + stage2 * 18,
        vol: 0.022,
        lowpass: 900
      })
    };
  }
  var frightLoop = {
    name: "pm-fright",
    builder: (h) => lfoLoop(h, { carrier: 180, rate: 7, depth: 90, vol: 0.04, lowpass: 1200 })
  };
  var eyesLoop = {
    name: "pm-eyes",
    builder: (h) => lfoLoop(h, { carrier: 900, carrierType: "triangle", rate: 5, depth: 350, vol: 0.05 })
  };

  // arcade/games/pacman/index.js
  var GHOST_ORDER = ["blinky", "pinky", "inky", "clyde"];
  var HOUSE_PREFERENCE = ["pinky", "inky", "clyde"];
  var FRUIT_POS = { x: 14 * TILE, y: MAZE_Y + 17 * TILE + TILE / 2 };
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var pacman_default = {
    id: "PACMAN",
    title: "Pac-Man",
    mode: "portrait",
    ownHud: true,
    // renders its own score/lives HUD in-canvas
    start(env) {
      const { ctx, W: W4, H: H3 } = env;
      const rng = env.debug ? mulberry32(env.seed ?? 12648430) : Math.random;
      const maze = createMaze();
      const auto = env.autopilot ? createAutopilot(maze, env.debug ? env.autopilotTune : null) : null;
      let level = 1;
      let spec = levelSpec(level);
      let score = 0;
      let lives = 3;
      let extraLifeAwarded = false;
      let hiScore = Math.max(env.pb || 0, 0);
      const fruitHistory = [spec.fruit.name];
      let firstReady = true;
      let pac, ghosts, ghostList;
      let ghostMode, waveIndex, waveTimer;
      let frightTimer = 0;
      let ghostChain = 0;
      let dotsEaten = 0;
      let usePersonalCounters = true;
      let globalDotCounter = 0;
      let noDotTimer = 0;
      let fruit = null;
      let fruitShown = { 70: false, 170: false };
      let scoreTags = [];
      let freezeTimer = 0;
      let hiddenGhost = null;
      let phase = "ready";
      let phaseTimer = 0;
      let animTick = 0;
      function resetActors() {
        pac = {
          x: 14 * TILE,
          y: MAZE_Y + 23 * TILE + TILE / 2,
          dir: DIRS.left,
          nextDir: DIRS.left,
          mouth: 0,
          eatPause: 0
        };
        resetTileMemory(pac);
        ghosts = {};
        for (const name of GHOST_ORDER) ghosts[name] = createGhost(name);
        ghostList = GHOST_ORDER.map((n) => ghosts[n]);
        ghostMode = "scatter";
        waveIndex = 0;
        waveTimer = 0;
        frightTimer = 0;
        ghostChain = 0;
        noDotTimer = 0;
        freezeTimer = 0;
        hiddenGhost = null;
        scoreTags = [];
        fruit = null;
      }
      function startLevel(newLevel) {
        level = newLevel;
        spec = levelSpec(level);
        maze.reset();
        dotsEaten = 0;
        fruitShown = { 70: false, 170: false };
        usePersonalCounters = true;
        globalDotCounter = 0;
        if (fruitHistory[fruitHistory.length - 1] !== spec.fruit.name || level === 1) {
          if (level > 1) fruitHistory.push(spec.fruit.name);
          if (fruitHistory.length > 7) fruitHistory.shift();
        }
        resetActors();
        enterReady();
      }
      function enterReady() {
        phase = "ready";
        phaseTimer = firstReady ? 260 : 130;
        if (firstReady) playIntro(env.audio);
        firstReady = false;
        env.audio.stopLoop();
      }
      function addScore(points) {
        score += points;
        if (score > hiScore) hiScore = score;
        env.onScore(score);
        if (!extraLifeAwarded && score >= SCORING.extraLifeAt) {
          extraLifeAwarded = true;
          lives++;
          playExtraLife(env.audio);
        }
      }
      const keyDirs = {
        ArrowUp: "up",
        ArrowLeft: "left",
        ArrowDown: "down",
        ArrowRight: "right",
        w: "up",
        a: "left",
        s: "down",
        d: "right",
        W: "up",
        A: "left",
        S: "down",
        D: "right"
      };
      env.input.onKeyDown((e) => {
        const d = keyDirs[e.key];
        if (auto && (e.key === "o" || e.key === "O")) auto.toggleOverlay();
        if (d && auto) auto.takeOver(animTick);
        if (d) pac.nextDir = DIRS[d];
      });
      env.input.onSwipe((d) => {
        if (auto) auto.takeOver(animTick);
        pac.nextDir = DIRS[d];
      });
      function preferredHomeGhost() {
        for (const name of HOUSE_PREFERENCE) {
          if (ghosts[name].state === "home") return ghosts[name];
        }
        return null;
      }
      function onDotEaten() {
        noDotTimer = 0;
        if (usePersonalCounters) {
          const g = preferredHomeGhost();
          if (g) g.dotCounter++;
        } else {
          globalDotCounter++;
        }
      }
      function updateHouse() {
        const g = preferredHomeGhost();
        if (!g) return;
        if (usePersonalCounters) {
          if (g.dotCounter >= spec.houseDotLimits[g.name]) g.state = "leaving";
        } else if (globalDotCounter >= spec.globalDotLimits[g.name]) {
          g.state = "leaving";
        }
        noDotTimer++;
        if (noDotTimer >= spec.noDotReleaseSeconds * 60) {
          noDotTimer = 0;
          const still = preferredHomeGhost();
          if (still) still.state = "leaving";
        }
      }
      function eatAt(col, row) {
        const ate = maze.eatAt(col, row);
        if (!ate) return;
        dotsEaten++;
        onDotEaten();
        playWaka(env.audio);
        if (ate === "dot") {
          addScore(SCORING.dot);
          pac.eatPause = 1;
        } else {
          addScore(SCORING.energizer);
          pac.eatPause = 3;
          startFright();
        }
        if ((dotsEaten === 70 || dotsEaten === 170) && !fruitShown[dotsEaten]) {
          fruitShown[dotsEaten] = true;
          fruit = { timer: 540 + Math.floor(rng() * 60) };
        }
        updateElroy();
      }
      function startFright() {
        ghostChain = 0;
        if (spec.frightSeconds > 0) frightTimer = spec.frightSeconds * 60;
        for (const g of ghostList) {
          if (g.state === "eyes" || g.state === "entering") continue;
          if (spec.frightSeconds > 0) g.frightened = true;
          reverseGhost(g);
        }
      }
      function updateElroy() {
        const blinky = ghosts.blinky;
        const clydeOut = ghosts.clyde.state !== "home";
        if (!clydeOut) {
          blinky.elroy = 0;
          return;
        }
        const left = maze.remaining;
        blinky.elroy = left <= spec.elroy2Dots ? 2 : left <= spec.elroy1Dots ? 1 : 0;
      }
      function movePac() {
        if (pac.eatPause > 0) {
          pac.eatPause--;
          return;
        }
        if (isReverse(pac.nextDir, pac.dir)) {
          pac.dir = pac.nextDir;
          resetTileMemory(pac);
        }
        const { col, row } = tileOf(pac);
        const c = centerOf(col, row);
        const perp = pac.nextDir !== pac.dir && pac.nextDir.x !== pac.dir.x && pac.nextDir.y !== pac.dir.y;
        if (perp) {
          const offAxis = pac.dir.x !== 0 ? Math.abs(pac.x - c.x) : Math.abs(pac.y - c.y);
          if (offAxis <= 3 && maze.pacCanEnter(col + pac.nextDir.x, row + pac.nextDir.y)) {
            pac.x = c.x;
            pac.y = c.y;
            pac.dir = pac.nextDir;
            resetTileMemory(pac);
          }
        }
        const speedPct = frightTimer > 0 ? spec.speeds.pacFright : spec.speeds.pac;
        stepActor(pac, BASE_SPEED * speedPct, {
          canEnter: (cc, rr3) => maze.pacCanEnter(cc, rr3),
          chooseDir: (cc, rr3) => {
            if (pac.nextDir !== pac.dir && maze.pacCanEnter(cc + pac.nextDir.x, rr3 + pac.nextDir.y)) {
              return pac.nextDir;
            }
            return null;
          },
          onTile: (cc, rr3) => eatAt(cc, rr3)
        });
        wrapTunnel(pac);
        if (!pac.blocked) pac.mouth = (pac.mouth + 1) % 20;
      }
      function updateWaves() {
        if (frightTimer > 0) {
          frightTimer--;
          if (frightTimer === 0) {
            for (const g of ghostList) g.frightened = false;
            ghostChain = 0;
          }
          return;
        }
        const waveSeconds = spec.waves[waveIndex];
        if (waveSeconds !== Infinity) {
          waveTimer++;
          if (waveTimer >= waveSeconds * 60) {
            waveTimer = 0;
            waveIndex++;
            ghostMode = waveIndex % 2 === 0 ? "scatter" : "chase";
            for (const g of ghostList) reverseGhost(g);
          }
        }
      }
      function checkCollisions() {
        const pt = tileOf(pac);
        for (const g of ghostList) {
          if (g.state !== "normal") continue;
          const gt = tileOf(g);
          if (gt.col !== pt.col || gt.row !== pt.row) continue;
          if (g.frightened) {
            ghostChain = Math.min(ghostChain + 1, 4);
            const points = SCORING.ghost[ghostChain - 1];
            addScore(points);
            playGhostEat(env.audio);
            scoreTags.push({ x: g.x, y: g.y, text: String(points), timer: 60, color: "#00ffff" });
            g.state = "eyes";
            g.frightened = false;
            resetTileMemory(g);
            freezeTimer = 40;
            hiddenGhost = g;
          } else {
            phase = "dying";
            phaseTimer = 0;
            env.audio.stopLoop();
            return;
          }
        }
      }
      function onDeathComplete() {
        lives--;
        if (lives > 0) {
          usePersonalCounters = false;
          globalDotCounter = 0;
          resetActors();
          enterReady();
        } else {
          phase = "gameover";
          phaseTimer = 200;
          env.audio.stopLoop();
        }
      }
      function updateLoops() {
        if (env.audio.muted) return;
        if (phase !== "play") return;
        const anyEyes = ghostList.some((g) => g.state === "eyes" || g.state === "entering");
        if (anyEyes) {
          env.audio.setLoop(eyesLoop.name, eyesLoop.builder);
        } else if (frightTimer > 0) {
          env.audio.setLoop(frightLoop.name, frightLoop.builder);
        } else {
          const left = maze.remaining;
          const stage2 = left > 196 ? 0 : left > 144 ? 1 : left > 96 ? 2 : left > 48 ? 3 : 4;
          const siren = sirenLoop(stage2);
          env.audio.setLoop(siren.name, siren.builder);
        }
      }
      function drawHud() {
        const oneUpOn = Math.floor(animTick / 16) % 2 === 0;
        if (oneUpOn) drawText(ctx, "1UP", 3 * TILE, 0, { color: "#f8f8ff" });
        drawText(ctx, "HIGH SCORE", 9 * TILE, 0, { color: "#f8f8ff" });
        drawText(ctx, String(score || "00"), 7 * TILE, TILE, { color: "#f8f8ff", align: "right" });
        if (hiScore > 0) {
          drawText(ctx, String(hiScore), 17 * TILE, TILE, { color: "#f8f8ff", align: "right" });
        }
        for (let i = 0; i < Math.min(lives - 1, 5); i++) {
          drawPac(ctx, 3 * TILE + i * 2 * TILE, H3 - TILE, "left", 0.7);
        }
        for (let i = 0; i < fruitHistory.length; i++) {
          const x = W4 - 3 * TILE - i * 2 * TILE;
          drawFruit(ctx, x, H3 - TILE, fruitHistory[fruitHistory.length - 1 - i]);
        }
      }
      function drawActors({ pacVisible = true, ghostsVisible = true } = {}) {
        if (fruit) drawFruit(ctx, FRUIT_POS.x, FRUIT_POS.y, spec.fruit.name);
        if (pacVisible) {
          const openness = pac.blocked ? 0.6 : Math.abs(pac.mouth % 10 - 5) / 5;
          drawPac(ctx, pac.x, pac.y, dirName(pac.dir), openness);
        }
        if (ghostsVisible) {
          const flashing = frightTimer > 0 && frightTimer < spec.frightFlashes * 28 * 2;
          for (const g of ghostList) {
            if (g === hiddenGhost && freezeTimer > 0) continue;
            let mode = "normal";
            if (g.state === "eyes" || g.state === "entering") mode = "eyes";
            else if (g.frightened) {
              mode = flashing && Math.floor(animTick / 14) % 2 === 0 ? "frightFlash" : "fright";
            }
            drawGhost(ctx, g.x, g.y, {
              color: g.color,
              dirName: dirName(g.dir),
              frame: Math.floor(g.animFrame / 8),
              mode
            });
          }
        }
        for (const tag of scoreTags) {
          drawText(ctx, tag.text, tag.x, tag.y - 3, { color: tag.color, align: "center" });
        }
      }
      function drawDebug() {
        if (!env.debug) return;
        ctx.save();
        ctx.globalAlpha = 0.85;
        for (const g of ghostList) {
          if (g.state !== "normal" || g.frightened) continue;
          const t = ghostTarget(g, world());
          if (!t) continue;
          ctx.strokeStyle = g.color;
          ctx.strokeRect(t.col * TILE + 1, MAZE_Y + t.row * TILE + 1, TILE - 2, TILE - 2);
        }
        ctx.restore();
        drawText(ctx, `${ghostMode} W${waveIndex}`, 0, H3 - 3 * TILE, { color: "#888", scale: 1 });
      }
      const world = () => ({
        maze,
        mode: ghostMode,
        level: spec,
        rng,
        pac: { ...tileOf(pac), x: pac.x, y: pac.y, dir: pac.dir },
        blinky: ghosts.blinky
      });
      const NEVER = 1e9;
      function aiSnapshot() {
        const waveSeconds = spec.waves[waveIndex];
        const flipIn = waveSeconds === Infinity ? NEVER : frightTimer + Math.max(0, waveSeconds * 60 - waveTimer);
        const homeWait = {};
        let wait = null;
        for (const name of HOUSE_PREFERENCE) {
          const g = ghosts[name];
          if (g.state !== "home") continue;
          if (wait === null) {
            const need = usePersonalCounters ? spec.houseDotLimits[name] - g.dotCounter : spec.globalDotLimits[name] - globalDotCounter;
            const noDotLeft = spec.noDotReleaseSeconds * 60 - noDotTimer;
            wait = Math.max(0, Math.min(Math.max(0, need) * 9, noDotLeft));
          } else {
            wait += 150;
          }
          homeWait[name] = wait;
        }
        return {
          pac,
          ghosts: ghostList,
          spec,
          mode: ghostMode,
          frightTimer,
          flipIn,
          homeWait,
          doorX: HOUSE.doorX,
          exitY: MAZE_Y + 11 * TILE + TILE / 2,
          fruit,
          dots: maze.dots,
          energizers: maze.energizers
        };
      }
      function autopilotStep() {
        if (!auto || !auto.active) return;
        const dir = auto.update(aiSnapshot(), animTick);
        if (dir) pac.nextDir = dir;
      }
      function draw() {
        ctx.fillStyle = "#0a0a0e";
        ctx.fillRect(0, 0, W4, H3);
        const flashOn = phase === "levelclear" && phaseTimer < 100 && Math.floor(phaseTimer / 12) % 2 === 0;
        ctx.drawImage(flashOn ? maze.wallsFlash : maze.walls, 0, 0);
        if (phase !== "levelclear") {
          maze.drawDots(ctx, { blinkOn: Math.floor(animTick / 10) % 2 === 0 });
        }
        drawHud();
        if (auto && (phase === "play" || phase === "ready")) auto.drawUnder(ctx, pac);
      }
      function expose() {
        if (!env.debug) return;
        env.expose({
          phase,
          level,
          score,
          lives,
          mode: ghostMode,
          waveIndex,
          frightTimer,
          dotsEaten,
          dotsRemaining: maze.remaining,
          totalDots: maze.totalDots,
          pac: tileOf(pac),
          ghosts: Object.fromEntries(ghostList.map((g) => [g.name, {
            state: g.state,
            frightened: g.frightened,
            elroy: g.elroy,
            tile: tileOf(g),
            target: g.state === "normal" && !g.frightened ? ghostTarget(g, world()) : null
          }])),
          ...auto ? { ai: auto.stats() } : {}
        });
      }
      startLevel(1);
      if (env.debug && env.exposeActions) {
        env.exposeActions({
          fright: () => startFright(),
          teleport: (col, row) => {
            const c = centerOf(col, row);
            pac.x = c.x;
            pac.y = c.y;
            resetTileMemory(pac);
          },
          spawnFruit: () => {
            fruit = { timer: 540 };
          },
          eatAllBut: (n) => {
            for (const key of [...maze.dots]) {
              if (maze.dots.size <= n) break;
              maze.dots.delete(key);
              dotsEaten++;
            }
            if (n === 0) {
              for (const key of [...maze.energizers]) {
                maze.energizers.delete(key);
                dotsEaten++;
              }
            }
            updateElroy();
          }
        });
      }
      return {
        tick() {
          animTick++;
          switch (phase) {
            case "ready": {
              phaseTimer--;
              autopilotStep();
              draw();
              drawActors();
              drawText(ctx, "READY!", 14 * TILE, MAZE_Y + 17 * TILE, { color: "#ffff00", align: "center" });
              if (phaseTimer <= 0) phase = "play";
              break;
            }
            case "play": {
              if (freezeTimer > 0) {
                freezeTimer--;
                if (freezeTimer === 0) hiddenGhost = null;
                draw();
                drawActors({ pacVisible: freezeTimer === 0 });
                break;
              }
              updateWaves();
              autopilotStep();
              movePac();
              const w = world();
              for (const g of ghostList) updateGhost(g, w);
              updateHouse();
              updateElroy();
              checkCollisions();
              if (fruit && --fruit.timer <= 0) fruit = null;
              const pt = tileOf(pac);
              if (fruit && pt.row === 17 && (pt.col === 13 || pt.col === 14)) {
                fruit = null;
                addScore(spec.fruit.points);
                playFruit(env.audio);
                scoreTags.push({ x: FRUIT_POS.x, y: FRUIT_POS.y, text: String(spec.fruit.points), timer: 90, color: "#ffb8ff" });
              }
              for (let i = scoreTags.length - 1; i >= 0; i--) {
                if (--scoreTags[i].timer <= 0) scoreTags.splice(i, 1);
              }
              updateLoops();
              draw();
              drawActors();
              drawDebug();
              if (maze.remaining === 0) {
                phase = "levelclear";
                phaseTimer = 160;
                env.audio.stopLoop();
              }
              break;
            }
            case "dying": {
              phaseTimer++;
              draw();
              if (phaseTimer < 50) {
                drawActors();
              } else {
                if (phaseTimer === 50) playDeath(env.audio);
                drawActors({ pacVisible: false, ghostsVisible: false });
                drawPacDeath(ctx, pac.x, pac.y, Math.min((phaseTimer - 50) / 90, 1));
              }
              if (phaseTimer >= 150) onDeathComplete();
              break;
            }
            case "levelclear": {
              phaseTimer--;
              draw();
              if (phaseTimer >= 100) drawActors({ ghostsVisible: false });
              if (phaseTimer <= 0) startLevel(level + 1);
              break;
            }
            case "gameover": {
              phaseTimer--;
              draw();
              drawText(ctx, "GAME OVER", 14 * TILE, MAZE_Y + 17 * TILE, { color: "#ff0000", align: "center" });
              if (phaseTimer <= 0) {
                env.onGameOver(score);
                return;
              }
              break;
            }
            default:
              break;
          }
          if (auto && phase !== "gameover") auto.drawOver(ctx, W4, animTick, phase);
          expose();
        }
      };
    }
  };

  // arcade/engine/sprites.js
  function makeSprite(w, h, draw) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    draw(ctx, w, h);
    return canvas;
  }
  function makeGlowSprite(w, h, pad, color, blur, draw) {
    return makeSprite(w + pad * 2, h + pad * 2, (ctx) => {
      ctx.save();
      ctx.translate(pad, pad);
      ctx.shadowBlur = blur;
      ctx.shadowColor = color;
      draw(ctx, w, h);
      ctx.restore();
    });
  }

  // arcade/games/snake.js
  var snake_default = {
    id: "SNAKE",
    title: "Neon Snake",
    mode: "landscape",
    start(env) {
      const { ctx, W: W4, H: H3 } = env;
      const grid = 20;
      let count = 0;
      let score = 0;
      let speedControl = 8;
      env.onScore(0);
      const applePad = 12;
      const appleSprite = makeGlowSprite(grid - 1, grid - 1, applePad, "#ef4444", 10, (c, w, h) => {
        c.fillStyle = "#ef4444";
        c.fillRect(0, 0, w, h);
      });
      const segPad = 10;
      const segSprite = makeGlowSprite(grid - 1, grid - 1, segPad, "#3b82f6", 8, (c, w, h) => {
        c.fillStyle = "#3b82f6";
        c.fillRect(0, 0, w, h);
      });
      const snake = {
        x: 160,
        y: 160,
        dx: grid,
        dy: 0,
        cells: [],
        maxCells: 4
      };
      const apple = { x: 320, y: 320 };
      env.input.onKeyDown((e) => {
        if (e.key === "ArrowLeft" && snake.dx === 0) {
          snake.dx = -grid;
          snake.dy = 0;
        } else if (e.key === "ArrowUp" && snake.dy === 0) {
          snake.dy = -grid;
          snake.dx = 0;
        } else if (e.key === "ArrowRight" && snake.dx === 0) {
          snake.dx = grid;
          snake.dy = 0;
        } else if (e.key === "ArrowDown" && snake.dy === 0) {
          snake.dy = grid;
          snake.dx = 0;
        }
      });
      const deathSfx = () => env.audio.play("snake-death", (h) => {
        h.noise({ dur: 0.3, vol: 0.2 });
        h.tone({ f: 220, slideTo: 55, dur: 0.35, type: "sawtooth", vol: 0.12 });
      });
      env.input.onSwipe((dir) => {
        if (dir === "right" && snake.dx === 0) {
          snake.dx = grid;
          snake.dy = 0;
        } else if (dir === "left" && snake.dx === 0) {
          snake.dx = -grid;
          snake.dy = 0;
        } else if (dir === "down" && snake.dy === 0) {
          snake.dy = grid;
          snake.dx = 0;
        } else if (dir === "up" && snake.dy === 0) {
          snake.dy = -grid;
          snake.dx = 0;
        }
      });
      const drawGrid = () => {
        ctx.strokeStyle = "rgba(59,130,246,0.05)";
        ctx.beginPath();
        for (let x = grid; x < W4; x += grid) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, H3);
        }
        for (let y = grid; y < H3; y += grid) {
          ctx.moveTo(0, y);
          ctx.lineTo(W4, y);
        }
        ctx.stroke();
      };
      return {
        tick() {
          if (env.fx.consumePause()) return;
          if (++count < speedControl) return;
          count = 0;
          ctx.clearRect(0, 0, W4, H3);
          const o = env.fx.shakeOffset();
          ctx.save();
          ctx.translate(o.x, o.y);
          drawGrid();
          env.fx.updateAndDraw();
          snake.x += snake.dx;
          snake.y += snake.dy;
          if (snake.x < 0 || snake.x >= W4 || snake.y < 0 || snake.y >= H3) {
            env.fx.burst(snake.x + grid / 2, snake.y + grid / 2, 30, "#3b82f6", [2, 6], [20, 50]);
            env.fx.shake(6, 18);
            env.fx.hitPause(6);
            deathSfx();
            ctx.restore();
            env.onGameOver(score);
            return;
          }
          snake.cells.unshift({ x: snake.x, y: snake.y });
          if (snake.cells.length > snake.maxCells) snake.cells.pop();
          ctx.drawImage(appleSprite, apple.x - applePad, apple.y - applePad);
          for (let i = 0; i < snake.cells.length; i++) {
            ctx.drawImage(segSprite, snake.cells[i].x - segPad, snake.cells[i].y - segPad);
            if (i === 0) {
              ctx.fillStyle = "#93c5fd";
              ctx.fillRect(snake.cells[i].x + 5, snake.cells[i].y + 5, grid - 11, grid - 11);
            }
            if (snake.cells[i].x === apple.x && snake.cells[i].y === apple.y) {
              snake.maxCells++;
              score += 10;
              env.onScore(score);
              env.fx.burst(apple.x + 10, apple.y + 10, 10, "#ef4444", [1, 3], [10, 20]);
              env.fx.hitPause(2);
              const step = Math.min(snake.maxCells - 4, 24);
              env.audio.play("snake-eat", (h) => h.tone({
                f: 440 * Math.pow(2, step / 24),
                dur: 0.07,
                type: "square",
                vol: 0.1
              }));
              if (score % 100 === 0 && speedControl > 2) speedControl--;
              apple.x = Math.floor(Math.random() * (W4 / grid)) * grid;
              apple.y = Math.floor(Math.random() * (H3 / grid)) * grid;
            }
            for (let j = i + 1; j < snake.cells.length; j++) {
              if (snake.cells[i].x === snake.cells[j].x && snake.cells[i].y === snake.cells[j].y) {
                env.fx.burst(snake.x + grid / 2, snake.y + grid / 2, 30, "#3b82f6", [2, 6], [20, 50]);
                env.fx.shake(6, 18);
                env.fx.hitPause(6);
                deathSfx();
                ctx.restore();
                env.onGameOver(score);
                return;
              }
            }
          }
          ctx.restore();
        }
      };
    }
  };

  // arcade/games/flappy.js
  var flappy_default = {
    id: "FLAPPY",
    title: "Flappy UFO",
    mode: "landscape",
    start(env) {
      const { ctx, W: W4, H: H3 } = env;
      ctx.clearRect(0, 0, W4, H3);
      const gravity2 = 0.15;
      const jumpThrust = -4.5;
      const speed = 2;
      const pipeWidth = 60;
      const pipeGap = 200;
      let score = 0;
      env.onScore(0);
      const ufo = { x: 100, y: 200, radius: 12, velocity: 0 };
      const pipes = [{ x: W4, topHeight: 200 }];
      const starLayers = [
        { count: 40, speed: 0.3, size: 1, alpha: 0.3 },
        { count: 25, speed: 0.6, size: 1.5, alpha: 0.5 },
        { count: 12, speed: 1, size: 2, alpha: 0.8 }
      ].map((layer) => ({
        ...layer,
        stars: Array.from({ length: layer.count }, () => ({
          x: Math.random() * W4,
          y: Math.random() * H3
        }))
      }));
      const glowPad = 18;
      const ufoGlow = makeGlowSprite(ufo.radius * 2, ufo.radius * 2, glowPad, "#c084fc", 15, (g, w, h) => {
        g.beginPath();
        g.arc(w / 2, h / 2, ufo.radius, 0, Math.PI * 2);
        g.fillStyle = "#c084fc";
        g.fill();
      });
      const flap = () => {
        ufo.velocity = jumpThrust;
        env.fx.burst(ufo.x, ufo.y + 14, 4, "#e879f9", [0.5, 1.5], [6, 14]);
        env.audio.play("flappy-flap", (h) => h.tone({ f: 320, slideTo: 560, dur: 0.09, type: "triangle", vol: 0.12 }));
      };
      env.input.onKeyDown((e) => {
        if (e.key === " " || e.key === "ArrowUp") flap();
      });
      env.input.onTap(flap);
      const deathSfx = () => env.audio.play("flappy-death", (h) => {
        h.noise({ dur: 0.3, vol: 0.2 });
        h.tone({ f: 400, slideTo: 60, dur: 0.4, type: "sawtooth", vol: 0.12 });
      });
      return {
        tick() {
          ctx.clearRect(0, 0, W4, H3);
          const shake = env.fx.shakeOffset();
          ctx.save();
          ctx.translate(shake.x, shake.y);
          ctx.fillStyle = "#ffffff";
          for (let l = 0; l < starLayers.length; l++) {
            const layer = starLayers[l];
            ctx.globalAlpha = layer.alpha;
            for (let s = 0; s < layer.stars.length; s++) {
              const star = layer.stars[s];
              star.x -= layer.speed;
              if (star.x < 0) star.x += W4;
              ctx.fillRect(star.x, star.y, layer.size, layer.size);
            }
          }
          ctx.globalAlpha = 1;
          env.fx.updateAndDraw();
          ufo.velocity += gravity2;
          ufo.y += ufo.velocity;
          const lean = Math.max(-1, Math.min(1, ufo.velocity / -jumpThrust));
          const sx = Math.max(0.9, Math.min(1.15, 1 + lean * 0.15));
          const sy = Math.max(0.9, Math.min(1.15, 1 - lean * 0.15));
          ctx.save();
          ctx.translate(ufo.x, ufo.y);
          ctx.scale(sx, sy);
          ctx.drawImage(ufoGlow, -ufo.radius - glowPad, -ufo.radius - glowPad);
          ctx.beginPath();
          ctx.arc(0, 0, ufo.radius, 0, Math.PI * 2);
          ctx.fillStyle = "#c084fc";
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(0, 2, ufo.radius + 6, Math.floor(ufo.radius / 2), 0, 0, Math.PI * 2);
          ctx.strokeStyle = "#e879f9";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
          for (let i = 0; i < pipes.length; i++) {
            const p = pipes[i];
            p.x -= speed;
            const bottomY = p.topHeight + pipeGap;
            const topGrad = ctx.createLinearGradient(0, 0, 0, p.topHeight);
            topGrad.addColorStop(0, "#0d9668");
            topGrad.addColorStop(1, "#10b981");
            ctx.fillStyle = topGrad;
            ctx.fillRect(p.x, 0, pipeWidth, p.topHeight);
            const bottomGrad = ctx.createLinearGradient(0, bottomY, 0, H3);
            bottomGrad.addColorStop(0, "#10b981");
            bottomGrad.addColorStop(1, "#0d9668");
            ctx.fillStyle = bottomGrad;
            ctx.fillRect(p.x, bottomY, pipeWidth, H3 - bottomY);
            ctx.fillStyle = "#34d399";
            ctx.fillRect(p.x, p.topHeight - 3, pipeWidth, 3);
            ctx.fillRect(p.x, bottomY, pipeWidth, 3);
            if (ufo.x + ufo.radius > p.x && ufo.x - ufo.radius < p.x + pipeWidth) {
              if (ufo.y - ufo.radius < p.topHeight || ufo.y + ufo.radius > bottomY) {
                env.fx.burst(ufo.x, ufo.y, 40, "#c084fc", [2, 7], [20, 50]);
                env.fx.shake(6, 18);
                deathSfx();
                ctx.restore();
                env.onGameOver(score);
                return;
              }
            }
            if (p.x + pipeWidth / 2 < ufo.x && !p.scored) {
              p.scored = true;
              score++;
              env.onScore(score);
              env.fx.burst(ufo.x + 20, ufo.y, 6, "#34d399", [0.5, 2], [10, 20]);
              env.audio.play("flappy-score", (h) => h.seq([
                { f: 880, type: "triangle", vol: 0.1 },
                { f: 1318, type: "triangle", vol: 0.1 }
              ], 0.07));
            }
          }
          const lastPipe = pipes[pipes.length - 1];
          if (lastPipe && lastPipe.x < W4 - 250) {
            const rHeight = Math.floor(Math.random() * (H3 - pipeGap - 100)) + 50;
            pipes.push({ x: W4, topHeight: rHeight, scored: false });
          }
          if (pipes[0] && pipes[0].x < -pipeWidth) pipes.shift();
          if (ufo.y > H3 || ufo.y < 0) {
            env.fx.burst(ufo.x, ufo.y, 40, "#c084fc", [2, 7], [20, 50]);
            env.fx.shake(6, 18);
            deathSfx();
            ctx.restore();
            env.onGameOver(score);
            return;
          }
          ctx.restore();
        }
      };
    }
  };

  // arcade/games/breakout.js
  var breakout_default = {
    id: "BREAKOUT",
    title: "Breakout",
    mode: "landscape",
    start(env) {
      const { ctx, W: W4, H: H3 } = env;
      ctx.clearRect(0, 0, W4, H3);
      let score = 0;
      let bricksDestroyed = 0;
      env.onScore(0);
      const paddleW = 100, paddleH = 12;
      let paddleX = (W4 - paddleW) / 2;
      const ballRadius = 6;
      let ballX = W4 / 2;
      let ballY = H3 - 40;
      const ballSpeedBase = 4;
      let ballDX = ballSpeedBase * (Math.random() > 0.5 ? 1 : -1);
      let ballDY = -ballSpeedBase;
      const cols = 8, rows = 5;
      const brickPad = 4;
      const brickTopOffset = 40;
      const rowColors = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#3b82f6"];
      let bricks = [];
      const brickGlowPad = 10, paddleGlowPad = 12, ballGlowPad = 14;
      const brickSpriteW = Math.ceil((W4 - brickPad * (cols + 1)) / cols);
      const brickSprites = rowColors.map((color) => makeGlowSprite(brickSpriteW, 18, brickGlowPad, color, 8, (c, w, h) => {
        c.fillStyle = color;
        c.fillRect(0, 0, w, h);
      }));
      const makePaddleSprite = (color) => makeGlowSprite(paddleW, paddleH, paddleGlowPad, color, 10, (c, w, h) => {
        c.fillStyle = color;
        c.fillRect(0, 0, w, h);
      });
      const paddleSprite = makePaddleSprite("#e879f9");
      const paddleFlashSprite = makePaddleSprite("#ffffff");
      const ballSprite = makeGlowSprite(ballRadius * 2, ballRadius * 2, ballGlowPad, "#ffffff", 12, (c, w, h) => {
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.arc(w / 2, h / 2, ballRadius, 0, Math.PI * 2);
        c.fill();
      });
      const trail = [];
      const trailMax = 6;
      let streak = 0;
      let paddleFlash = 0;
      function buildBricks() {
        bricks = [];
        const brickW = (W4 - brickPad * (cols + 1)) / cols;
        const brickH = 18;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            bricks.push({
              x: brickPad + c * (brickW + brickPad),
              y: brickTopOffset + r * (brickH + brickPad),
              w: brickW,
              h: brickH,
              color: rowColors[r],
              row: r,
              alive: true
            });
          }
        }
      }
      buildBricks();
      const movePaddle = (x) => {
        paddleX = Math.max(0, Math.min(W4 - paddleW, x - paddleW / 2));
      };
      env.input.onMouseMove(movePaddle);
      env.input.onDrag(movePaddle);
      return {
        tick() {
          if (env.fx.consumePause()) return;
          ctx.clearRect(0, 0, W4, H3);
          const shake = env.fx.shakeOffset();
          ctx.save();
          ctx.translate(shake.x, shake.y);
          env.fx.updateAndDraw();
          ballX += ballDX;
          ballY += ballDY;
          trail.push({ x: ballX, y: ballY });
          if (trail.length > trailMax) trail.shift();
          if (ballX - ballRadius < 0 || ballX + ballRadius > W4) {
            ballDX = -ballDX;
            env.audio.play("breakout-wall", (h) => h.tone({ f: 160, dur: 0.04, vol: 0.08 }));
          }
          if (ballY - ballRadius < 0) {
            ballDY = -ballDY;
            env.audio.play("breakout-wall", (h) => h.tone({ f: 160, dur: 0.04, vol: 0.08 }));
          }
          if (ballY + ballRadius > H3) {
            env.fx.shake(7, 20);
            env.audio.play("breakout-death", (h) => {
              h.noise({ dur: 0.25, vol: 0.16 });
              h.tone({ f: 300, slideTo: 50, dur: 0.4, type: "sawtooth", vol: 0.12 });
            });
            ctx.restore();
            env.onGameOver(score);
            return;
          }
          if (ballDY > 0 && ballY + ballRadius >= H3 - 25 - paddleH && ballY + ballRadius <= H3 - 25 && ballX >= paddleX && ballX <= paddleX + paddleW) {
            const hitPos = (ballX - paddleX) / paddleW;
            const angle = (hitPos - 0.5) * Math.PI * 0.7;
            const speed = Math.sqrt(ballDX * ballDX + ballDY * ballDY);
            ballDX = speed * Math.sin(angle);
            ballDY = -speed * Math.cos(angle);
            streak = 0;
            paddleFlash = 4;
            env.audio.play("breakout-paddle", (h) => h.tone({ f: 220, dur: 0.05, vol: 0.12 }));
          }
          for (let i = 0; i < bricks.length; i++) {
            const b = bricks[i];
            if (!b.alive) continue;
            if (ballX + ballRadius > b.x && ballX - ballRadius < b.x + b.w && ballY + ballRadius > b.y && ballY - ballRadius < b.y + b.h) {
              b.alive = false;
              score += 10;
              bricksDestroyed++;
              env.onScore(score);
              env.fx.burst(b.x + b.w / 2, b.y + b.h / 2, 12, b.color, [1, 3], [15, 30]);
              env.fx.shake(Math.min(2 + streak, 6), 6);
              env.fx.hitPause(1);
              const brickFreq = [880, 784, 659, 587, 523][b.row];
              const streakFreq = brickFreq * Math.pow(2, Math.min(streak, 12) / 12);
              env.audio.play("breakout-brick", (h) => h.tone({ f: streakFreq, dur: 0.06, vol: 0.11 }));
              streak++;
              if (bricksDestroyed % 15 === 0) {
                const spd = Math.sqrt(ballDX * ballDX + ballDY * ballDY);
                const factor = (spd + 0.5) / spd;
                ballDX *= factor;
                ballDY *= factor;
              }
              const overlapLeft = ballX + ballRadius - b.x;
              const overlapRight = b.x + b.w - (ballX - ballRadius);
              const overlapTop = ballY + ballRadius - b.y;
              const overlapBottom = b.y + b.h - (ballY - ballRadius);
              const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
              if (minOverlap === overlapTop || minOverlap === overlapBottom) ballDY = -ballDY;
              else ballDX = -ballDX;
              break;
            }
          }
          if (bricks.every((b) => !b.alive)) {
            buildBricks();
            const spd = Math.sqrt(ballDX * ballDX + ballDY * ballDY);
            const factor = (spd + 1) / spd;
            ballDX *= factor;
            ballDY *= factor;
          }
          for (let i = 0; i < bricks.length; i++) {
            const b = bricks[i];
            if (!b.alive) continue;
            ctx.drawImage(brickSprites[b.row], b.x - brickGlowPad, b.y - brickGlowPad);
          }
          for (let i = 0; i < trail.length; i++) {
            const t = i / (trailMax - 1);
            ctx.globalAlpha = 0.05 + 0.25 * t;
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(trail[i].x, trail[i].y, 2 + 3 * t, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
          ctx.drawImage(
            paddleFlash > 0 ? paddleFlashSprite : paddleSprite,
            paddleX - paddleGlowPad,
            H3 - 25 - paddleH - paddleGlowPad
          );
          if (paddleFlash > 0) paddleFlash--;
          ctx.drawImage(ballSprite, ballX - ballRadius - ballGlowPad, ballY - ballRadius - ballGlowPad);
          ctx.restore();
        }
      };
    }
  };

  // arcade/games/asteroids.js
  var SHIP_PAD = 12;
  var BULLET_PAD = 8;
  var AST_PAD = 10;
  var asteroids_default = {
    id: "ASTEROIDS",
    title: "Asteroids",
    mode: "landscape",
    start(env) {
      const { ctx, W: W4, H: H3, input: input2, fx: fx2 } = env;
      ctx.clearRect(0, 0, W4, H3);
      let score = 0;
      let wave = 1;
      let frame2 = 0;
      let bannerTimer = 0;
      env.onScore(0);
      const ship = {
        x: W4 / 2,
        y: H3 / 2,
        angle: -Math.PI / 2,
        vx: 0,
        vy: 0,
        radius: 14
      };
      const shipSprite = makeGlowSprite(ship.radius * 2, ship.radius * 2, SHIP_PAD, "#22d3ee", 10, (c) => {
        c.translate(ship.radius, ship.radius);
        c.strokeStyle = "#22d3ee";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(ship.radius, 0);
        c.lineTo(-ship.radius * 0.7, -ship.radius * 0.6);
        c.lineTo(-ship.radius * 0.4, 0);
        c.lineTo(-ship.radius * 0.7, ship.radius * 0.6);
        c.closePath();
        c.stroke();
      });
      const bulletSprite = makeGlowSprite(4, 4, BULLET_PAD, "#fbbf24", 6, (c) => {
        c.fillStyle = "#fbbf24";
        c.beginPath();
        c.arc(2, 2, 2, 0, Math.PI * 2);
        c.fill();
      });
      const bullets = [];
      const asteroids = [];
      let lastShot = 0;
      const SHOOT_COOLDOWN = 200;
      const touches = input2.trackTouches();
      function spawnAsteroids(count) {
        for (let i = 0; i < count; i++) {
          let ax, ay;
          do {
            ax = Math.random() * W4;
            ay = Math.random() * H3;
          } while (Math.hypot(ax - ship.x, ay - ship.y) < 120);
          const angle = Math.random() * Math.PI * 2;
          const spd = 0.5 + Math.random() * 1;
          asteroids.push(makeAsteroid(ax, ay, 40, Math.cos(angle) * spd, Math.sin(angle) * spd));
        }
        bannerTimer = 90;
      }
      function makeAsteroid(x, y, radius, vx, vy) {
        const verts = 8 + Math.floor(Math.random() * 5);
        const shape2 = [];
        for (let i = 0; i < verts; i++) {
          const a = i / verts * Math.PI * 2;
          const r = radius * (0.7 + Math.random() * 0.3);
          shape2.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
        }
        const sprite = makeGlowSprite(radius * 2, radius * 2, AST_PAD, "#a78bfa", 5, (c) => {
          c.translate(radius, radius);
          c.strokeStyle = "#a78bfa";
          c.lineWidth = 1.5;
          c.beginPath();
          c.moveTo(shape2[0].x, shape2[0].y);
          for (let v = 1; v < shape2.length; v++) {
            c.lineTo(shape2[v].x, shape2[v].y);
          }
          c.closePath();
          c.stroke();
        });
        const pts = radius >= 35 ? 20 : radius >= 18 ? 50 : 100;
        return { x, y, vx, vy, radius, sprite, points: pts };
      }
      spawnAsteroids(3 + wave);
      input2.onKeyDown((e) => {
        if (e.key === " ") shoot();
      });
      function getTouchZone(t) {
        if (t.x < W4 * 0.25) return "left";
        if (t.x > W4 * 0.75) return "right";
        if (t.y > H3 * 0.6) return "thrust";
        return "shoot";
      }
      function touchActive(zone) {
        for (const t of touches.values()) {
          if (getTouchZone(t) === zone) return true;
        }
        return false;
      }
      input2.onTap((x, y) => {
        if (getTouchZone({ x, y }) === "shoot") shoot();
      });
      function shoot() {
        const now2 = Date.now();
        if (now2 - lastShot < SHOOT_COOLDOWN) return;
        lastShot = now2;
        env.audio.play("ast-shoot", (h) => h.tone({ f: 880, slideTo: 120, dur: 0.12, vol: 0.1 }));
        bullets.push({
          x: ship.x + Math.cos(ship.angle) * ship.radius,
          y: ship.y + Math.sin(ship.angle) * ship.radius,
          vx: Math.cos(ship.angle) * 6 + ship.vx * 0.5,
          vy: Math.sin(ship.angle) * 6 + ship.vy * 0.5,
          life: 60
        });
      }
      function wrap(obj) {
        if (obj.x < 0) obj.x += W4;
        if (obj.x > W4) obj.x -= W4;
        if (obj.y < 0) obj.y += H3;
        if (obj.y > H3) obj.y -= H3;
      }
      return {
        tick() {
          if (fx2.consumePause()) return;
          ctx.clearRect(0, 0, W4, H3);
          frame2++;
          const shake = fx2.shakeOffset();
          ctx.save();
          ctx.translate(shake.x, shake.y);
          fx2.updateAndDraw();
          const rotSpeed = 0.06;
          if (input2.held("ArrowLeft") || touchActive("left")) ship.angle -= rotSpeed;
          if (input2.held("ArrowRight") || touchActive("right")) ship.angle += rotSpeed;
          const thrusting = input2.held("ArrowUp") || touchActive("thrust");
          if (thrusting) {
            ship.vx += Math.cos(ship.angle) * 0.12;
            ship.vy += Math.sin(ship.angle) * 0.12;
            env.audio.setLoop("ast-thrust", (h) => {
              const length = Math.floor(h.ctx.sampleRate * 0.5);
              const buffer = h.ctx.createBuffer(1, length, h.ctx.sampleRate);
              const data = buffer.getChannelData(0);
              for (let s = 0; s < length; s++) data[s] = Math.random() * 2 - 1;
              const src = h.ctx.createBufferSource();
              src.buffer = buffer;
              src.loop = true;
              const filter = h.ctx.createBiquadFilter();
              filter.type = "lowpass";
              filter.frequency.value = 110;
              const gain = h.ctx.createGain();
              gain.gain.value = 0.12;
              src.connect(filter).connect(gain).connect(h.out);
              src.start();
              return () => {
                try {
                  src.stop();
                } catch {
                }
              };
            });
          } else {
            env.audio.stopLoop();
          }
          ship.vx *= 0.995;
          ship.vy *= 0.995;
          ship.x += ship.vx;
          ship.y += ship.vy;
          wrap(ship);
          if (thrusting && frame2 % 2 === 0) {
            fx2.burst(
              ship.x - Math.cos(ship.angle) * ship.radius,
              ship.y - Math.sin(ship.angle) * ship.radius,
              2,
              "#f97316",
              [0.5, 2],
              [8, 18]
            );
          }
          ctx.save();
          ctx.translate(ship.x, ship.y);
          ctx.rotate(ship.angle);
          ctx.drawImage(shipSprite, -SHIP_PAD - ship.radius, -SHIP_PAD - ship.radius);
          if (thrusting) {
            ctx.strokeStyle = "#f97316";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-ship.radius * 0.5, -ship.radius * 0.25);
            ctx.lineTo(-ship.radius * 0.9 - Math.random() * 5, 0);
            ctx.lineTo(-ship.radius * 0.5, ship.radius * 0.25);
            ctx.stroke();
          }
          ctx.restore();
          for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i];
            b.x += b.vx;
            b.y += b.vy;
            b.life--;
            wrap(b);
            if (b.life <= 0) {
              bullets.splice(i, 1);
              continue;
            }
            ctx.drawImage(bulletSprite, b.x - BULLET_PAD - 2, b.y - BULLET_PAD - 2);
          }
          for (let i = asteroids.length - 1; i >= 0; i--) {
            const a = asteroids[i];
            a.x += a.vx;
            a.y += a.vy;
            wrap(a);
            ctx.drawImage(a.sprite, a.x - a.radius - AST_PAD, a.y - a.radius - AST_PAD);
            for (let j = bullets.length - 1; j >= 0; j--) {
              const b = bullets[j];
              if (Math.hypot(b.x - a.x, b.y - a.y) < a.radius) {
                score += a.points;
                env.onScore(score);
                bullets.splice(j, 1);
                const big = a.radius >= 35;
                const mid = !big && a.radius >= 18;
                fx2.burst(a.x, a.y, big ? 30 : mid ? 20 : 12, "#a78bfa", [1, 4], [20, 40]);
                if (big) {
                  fx2.shake(4, 10);
                  fx2.hitPause(2);
                } else if (mid) {
                  fx2.shake(2, 6);
                }
                env.audio.play("ast-explode", (h) => h.noise({
                  dur: big ? 0.5 : mid ? 0.35 : 0.22,
                  vol: big ? 0.25 : mid ? 0.18 : 0.14,
                  filterFrom: big ? 1200 : 2400
                }));
                if (big) {
                  for (let k = 0; k < 2; k++) {
                    const ang = Math.random() * Math.PI * 2;
                    const spd = 1 + Math.random() * 1;
                    asteroids.push(makeAsteroid(a.x, a.y, 20, Math.cos(ang) * spd, Math.sin(ang) * spd));
                  }
                } else if (mid) {
                  for (let k = 0; k < 2; k++) {
                    const ang = Math.random() * Math.PI * 2;
                    const spd = 1.5 + Math.random() * 1.5;
                    asteroids.push(makeAsteroid(a.x, a.y, 10, Math.cos(ang) * spd, Math.sin(ang) * spd));
                  }
                }
                asteroids.splice(i, 1);
                break;
              }
            }
          }
          for (let i = 0; i < asteroids.length; i++) {
            if (Math.hypot(ship.x - asteroids[i].x, ship.y - asteroids[i].y) < ship.radius + asteroids[i].radius * 0.7) {
              fx2.burst(ship.x, ship.y, 50, "#22d3ee", [2, 8], [30, 60]);
              fx2.shake(8, 24);
              env.audio.play("ast-death", (h) => {
                h.noise({ dur: 0.6, vol: 0.28, filterFrom: 1e3 });
                h.tone({ f: 160, slideTo: 40, dur: 0.6, type: "sawtooth", vol: 0.12 });
              });
              ctx.restore();
              env.onGameOver(score);
              return;
            }
          }
          if (asteroids.length === 0) {
            wave++;
            spawnAsteroids(3 + wave);
            env.audio.play("ast-wave", (h) => h.seq([
              { f: 660, vol: 0.1 },
              { f: 880, vol: 0.1 },
              { f: 1100, vol: 0.1 }
            ], 0.08));
          }
          if (bannerTimer > 0) {
            bannerTimer--;
            ctx.globalAlpha = Math.min(1, bannerTimer / 30);
            drawText(ctx, `WAVE ${wave}`, W4 / 2, 60, { color: "#22d3ee", scale: 3, align: "center" });
            ctx.globalAlpha = 1;
          }
          ctx.restore();
        }
      };
    }
  };

  // arcade/games/pacman-ai.js
  var pacman_ai_default = {
    ...pacman_default,
    id: "PACMANAI",
    title: "Pac-Man: watch the AI play",
    start(env) {
      return pacman_default.start({ ...env, autopilot: true });
    }
  };

  // arcade/games/four/engine.js
  var COLS2 = 7;
  var ROWS2 = 6;
  var CELLS = COLS2 * ROWS2;
  var WIN = 1e6;
  var PROVEN = WIN - 100;
  var INF2 = 1e9;
  var cellIndex = (c, r) => c * ROWS2 + r;
  var CENTER_ORDER = [3, 2, 4, 1, 5, 0, 6];
  var lines = [];
  for (let c = 0; c < COLS2; c++) {
    for (let r = 0; r < ROWS2; r++) {
      for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        const ec = c + 3 * dc, er = r + 3 * dr;
        if (ec < 0 || ec >= COLS2 || er < 0 || er >= ROWS2) continue;
        lines.push([0, 1, 2, 3].map((k) => cellIndex(c + k * dc, r + k * dr)));
      }
    }
  }
  var LINES = lines;
  var NL = lines.length;
  var cellLineStart = new Int32Array(CELLS + 1);
  var cellLineList = [];
  for (let i = 0; i < CELLS; i++) {
    cellLineStart[i] = cellLineList.length;
    lines.forEach((ln, w) => {
      if (ln.includes(i)) cellLineList.push(w);
    });
  }
  cellLineStart[CELLS] = cellLineList.length;
  var CELL_LINES = Int16Array.from(cellLineList);
  var WT = [0, 1, 8, 60, 0];
  var PARITY = 40;
  var LINE_CELLS = Int8Array.from(lines.flat());
  function makeRng(seed) {
    let a = seed >>> 0;
    return () => {
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var zr = makeRng(12648430);
  var Z1 = new Int32Array(CELLS * 2);
  var Z2 = new Int32Array(CELLS * 2);
  for (let i = 0; i < CELLS * 2; i++) {
    Z1[i] = zr() * 4294967296 | 0;
    Z2[i] = zr() * 4294967296 | 0;
  }
  var Board = class _Board {
    constructor() {
      this.cells = new Int8Array(CELLS);
      this.h = new Int8Array(COLS2);
      this.cnt = new Uint8Array(NL * 2);
      this.lb = new Int16Array(NL);
      this.ev = 0;
      this.ply = 0;
      this.h1 = 0;
      this.h2 = 0;
    }
    clone() {
      const b = new _Board();
      b.cells.set(this.cells);
      b.h.set(this.h);
      b.cnt.set(this.cnt);
      b.lb.set(this.lb);
      b.ev = this.ev;
      b.ply = this.ply;
      b.h1 = this.h1;
      b.h2 = this.h2;
      return b;
    }
    canPlay(c) {
      return this.h[c] < ROWS2;
    }
    // Parity bonus of line w as it stands: nonzero only for a live three whose
    // empty cell is on its owner's row parity.
    lineBonus(w) {
      const c1 = this.cnt[w * 2], c2 = this.cnt[w * 2 + 1];
      let owner;
      if (c1 === 3 && c2 === 0) owner = 1;
      else if (c2 === 3 && c1 === 0) owner = 2;
      else return 0;
      let e = LINE_CELLS[w * 4];
      for (let k = 1; k < 4 && this.cells[e] !== 0; k++) e = LINE_CELLS[w * 4 + k];
      const odd = e % ROWS2 % 2 === 0;
      if (owner === 1) return odd ? PARITY : 0;
      return odd ? 0 : -PARITY;
    }
    // Drop a disc for player p in column c. Returns true if it makes four.
    play(c, p) {
      const i = c * ROWS2 + this.h[c]++;
      this.cells[i] = p;
      const cnt = this.cnt, lb = this.lb;
      const mine = p - 1, theirs = 2 - p;
      let ev = this.ev, win = false;
      for (let k = cellLineStart[i], e = cellLineStart[i + 1]; k < e; k++) {
        const w = CELL_LINES[k] * 2;
        const a = cnt[w + mine], b = cnt[w + theirs];
        const sign = p === 1 ? 1 : -1;
        if (b === 0) {
          ev += sign * (WT[a + 1] - WT[a]);
          if (a === 3) win = true;
        } else if (a === 0) {
          ev += sign * WT[b];
        }
        cnt[w + mine] = a + 1;
        const wi = w >> 1, nb = this.lineBonus(wi);
        ev += nb - lb[wi];
        lb[wi] = nb;
      }
      this.ev = ev;
      this.ply++;
      this.h1 ^= Z1[i * 2 + mine];
      this.h2 ^= Z2[i * 2 + mine];
      return win;
    }
    undo(c) {
      const i = c * ROWS2 + --this.h[c];
      const p = this.cells[i];
      this.cells[i] = 0;
      const cnt = this.cnt, lb = this.lb;
      const mine = p - 1, theirs = 2 - p;
      const sign = p === 1 ? 1 : -1;
      let ev = this.ev;
      for (let k = cellLineStart[i], e = cellLineStart[i + 1]; k < e; k++) {
        const w = CELL_LINES[k] * 2;
        const a = cnt[w + mine] - 1, b = cnt[w + theirs];
        if (b === 0) ev -= sign * (WT[a + 1] - WT[a]);
        else if (a === 0) ev -= sign * WT[b];
        cnt[w + mine] = a;
        const wi = w >> 1, nb = this.lineBonus(wi);
        ev += nb - lb[wi];
        lb[wi] = nb;
      }
      this.ev = ev;
      this.ply--;
      this.h1 ^= Z1[i * 2 + mine];
      this.h2 ^= Z2[i * 2 + mine];
    }
    // Would a disc of player p on empty cell i complete four?
    isWinCell(i, p) {
      const cnt = this.cnt, mine = p - 1, theirs = 2 - p;
      for (let k = cellLineStart[i], e = cellLineStart[i + 1]; k < e; k++) {
        const w = CELL_LINES[k] * 2;
        if (cnt[w + mine] === 3 && cnt[w + theirs] === 0) return true;
      }
      return false;
    }
    // Would dropping in column c win for p right now?
    wouldWin(c, p) {
      const r = this.h[c];
      return r < ROWS2 && this.isWinCell(c * ROWS2 + r, p);
    }
    // Every empty cell (playable now or not) where p would complete four.
    threatCells(p) {
      const out = [];
      for (let i = 0; i < CELLS; i++) if (this.cells[i] === 0 && this.isWinCell(i, p)) out.push(i);
      return out;
    }
    // Count lines holding k discs of p and none of the opponent.
    openLines(p, k) {
      let n = 0;
      const mine = p - 1, theirs = 2 - p;
      for (let w = 0; w < NL; w++) if (this.cnt[w * 2 + mine] === k && this.cnt[w * 2 + theirs] === 0) n++;
      return n;
    }
    // The four cells of a completed line, or null.
    winLine() {
      for (let w = 0; w < NL; w++) {
        if (this.cnt[w * 2] === 4 || this.cnt[w * 2 + 1] === 4) return LINES[w].slice();
      }
      return null;
    }
    full() {
      return this.ply === CELLS;
    }
  };
  var EXACT = 1;
  var LOWER = 2;
  var UPPER = 3;
  var Table = class {
    constructor(bits = 19) {
      const n = 1 << bits;
      this.mask = n - 1;
      this.k1 = new Int32Array(n);
      this.k2 = new Int32Array(n);
      this.val = new Int32Array(n);
      this.dep = new Int8Array(n);
      this.flag = new Int8Array(n);
      this.move = new Int8Array(n);
    }
    clear() {
      this.flag.fill(0);
    }
  };
  var LEVELS = {
    easy: { name: "Easy", maxDepth: 2, softCap: 2e3, hardCap: 2e4, noise: 90, blunder: 0.15 },
    normal: { name: "Normal", maxDepth: 6, softCap: 4e4, hardCap: 2e5, noise: 6, blunder: 0 },
    hard: { name: "Hard", maxDepth: 42, softCap: 32e4, hardCap: 13e5, noise: 0, blunder: 0 }
  };
  var MAXF = CELLS + 2;
  var Search = class {
    // board: the live position (cloned); me: the side to move (1 or 2).
    constructor(board, me, level, table, rng) {
      this.b = board.clone();
      this.root = board.clone();
      this.me = me;
      this.level = level;
      this.tt = table;
      this.rng = rng;
      this.rootPly = board.ply;
      this.nodes = 0;
      this.done = false;
      this.depth = 1;
      this.completedDepth = 0;
      this.rootMoves = CENTER_ORDER.filter((c) => board.canPlay(c));
      this.ri = 0;
      this.curRoot = -1;
      this.iterScores = new Array(COLS2).fill(null);
      this.scores = new Array(COLS2).fill(null);
      this.best = this.rootMoves[0];
      this.bestScore = 0;
      this.choice = -1;
      this.blundered = false;
      this.hist = new Int32Array(COLS2 * 2);
      this.sp = -1;
      this.fN = new Int8Array(MAXF);
      this.fMi = new Int8Array(MAXF);
      this.fAlpha = new Float64Array(MAXF);
      this.fBeta = new Float64Array(MAXF);
      this.fAlphaOrig = new Float64Array(MAXF);
      this.fBest = new Float64Array(MAXF);
      this.fBestMove = new Int8Array(MAXF);
      this.fDepth = new Int8Array(MAXF);
      this.fP = new Int8Array(MAXF);
      this.mv = new Int8Array(MAXF * COLS2);
      if (this.rootMoves.length === 0) this.finish();
    }
    // Open a node for side p. Returns its value if it resolves at once, or NaN
    // after pushing a frame at index sp.
    enter(sp, depth, alpha, beta, p) {
      this.nodes++;
      const b = this.b;
      if (b.ply === CELLS) return 0;
      const o = 3 - p;
      for (let c = 0; c < COLS2; c++) if (b.wouldWin(c, p)) return WIN - (b.ply + 1);
      if (depth <= 0) return p === 1 ? b.ev : -b.ev;
      const tt = this.tt;
      let ttMove = -1;
      const alphaOrig = alpha;
      const e = b.h1 & tt.mask;
      if (tt.flag[e] && tt.k1[e] === b.h1 && tt.k2[e] === b.h2) {
        ttMove = tt.move[e];
        if (tt.dep[e] >= depth) {
          const v = tt.val[e], f = tt.flag[e];
          if (f === EXACT) return v;
          if (f === LOWER) {
            if (v > alpha) alpha = v;
          } else if (v < beta) beta = v;
          if (alpha >= beta) return v;
        }
      }
      let forced = -1, threats = 0;
      for (let c = 0; c < COLS2; c++) {
        if (b.wouldWin(c, o)) {
          threats++;
          forced = c;
        }
      }
      if (threats >= 2) return -(WIN - (b.ply + 2));
      const base = sp * COLS2, mv = this.mv;
      let n = 0;
      if (forced >= 0) {
        mv[base] = forced;
        n = 1;
      } else {
        const hist = this.hist, ho = (p - 1) * COLS2;
        let nLate = 0;
        const late = [0, 0, 0, 0, 0, 0, 0];
        for (let k = 0; k < COLS2; k++) {
          const c = CENTER_ORDER[k];
          const r = b.h[c];
          if (r >= ROWS2) continue;
          if (r + 1 < ROWS2 && b.isWinCell(c * ROWS2 + r + 1, o)) {
            late[nLate++] = c;
            continue;
          }
          if (c === ttMove) continue;
          let j = n;
          const hs = hist[ho + c];
          while (j > 0 && hist[ho + mv[base + j - 1]] < hs) {
            mv[base + j] = mv[base + j - 1];
            j--;
          }
          mv[base + j] = c;
          n++;
        }
        if (ttMove >= 0 && b.h[ttMove] < ROWS2 && !(b.h[ttMove] + 1 < ROWS2 && b.isWinCell(ttMove * ROWS2 + b.h[ttMove] + 1, o))) {
          for (let j = n; j > 0; j--) mv[base + j] = mv[base + j - 1];
          mv[base] = ttMove;
          n++;
        }
        for (let k = 0; k < nLate; k++) mv[base + n++] = late[k];
      }
      this.fN[sp] = n;
      this.fMi[sp] = 0;
      this.fAlpha[sp] = alpha;
      this.fBeta[sp] = beta;
      this.fAlphaOrig[sp] = alphaOrig;
      this.fBest[sp] = -INF2;
      this.fBestMove[sp] = mv[base];
      this.fDepth[sp] = depth;
      this.fP[sp] = p;
      return NaN;
    }
    // A child of frame sp, reached by column c, returned v (from sp's side).
    apply(sp, c, v) {
      if (v > this.fBest[sp]) {
        this.fBest[sp] = v;
        this.fBestMove[sp] = c;
      }
      if (v > this.fAlpha[sp]) {
        this.fAlpha[sp] = v;
        if (v >= this.fBeta[sp]) {
          const d = this.fDepth[sp];
          this.hist[(this.fP[sp] - 1) * COLS2 + c] += d * d;
        }
      }
    }
    // Start the next root move (or the next iteration). Returns false when the
    // search is finished.
    nextRoot() {
      const b = this.b;
      for (; ; ) {
        if (this.ri >= this.rootMoves.length) {
          this.completedDepth = this.depth;
          this.scores = this.iterScores.slice();
          this.pickBest(this.scores);
          const remaining = CELLS - this.rootPly;
          const L = this.level;
          if (this.depth >= L.maxDepth || this.depth >= remaining || this.bestScore >= PROVEN || this.bestScore <= -PROVEN || this.nodes >= L.softCap || this.rootMoves.length === 1) {
            return false;
          }
          this.depth++;
          const sc = this.scores;
          this.rootMoves.sort((x, y) => sc[y] - sc[x]);
          this.iterScores = new Array(COLS2).fill(null);
          this.ri = 0;
        }
        const c = this.rootMoves[this.ri];
        this.curRoot = c;
        if (b.play(c, this.me)) {
          this.nodes++;
          this.iterScores[c] = WIN - b.ply;
          b.undo(c);
          this.ri++;
          continue;
        }
        const v = this.enter(0, this.depth - 1, -INF2, INF2, 3 - this.me);
        if (v === v) {
          this.iterScores[c] = -v;
          b.undo(c);
          this.ri++;
          continue;
        }
        this.sp = 0;
        return true;
      }
    }
    pickBest(sc) {
      let best = -1, bs = -INF2;
      for (const c of this.rootMoves) {
        if (sc[c] != null && sc[c] > bs) {
          bs = sc[c];
          best = c;
        }
      }
      if (best >= 0) {
        this.best = best;
        this.bestScore = bs;
      }
    }
    // Run until done or until shouldYield() says the slice is spent (checked
    // every 64 nodes). Returns true once the search has finished.
    run(shouldYield) {
      if (this.done) return true;
      const b = this.b;
      const fN = this.fN, fMi = this.fMi, fAlpha = this.fAlpha, fBeta = this.fBeta, mv = this.mv;
      let sp = this.sp;
      let iter = 0;
      for (; ; ) {
        if (sp < 0) {
          if (!this.nextRoot()) {
            this.finish();
            return true;
          }
          sp = this.sp;
          continue;
        }
        if ((++iter & 63) === 0) {
          if (this.nodes >= this.level.hardCap) {
            this.sp = sp;
            this.abort();
            return true;
          }
          if (shouldYield && shouldYield()) {
            this.sp = sp;
            return false;
          }
        }
        const base = sp * COLS2;
        if (fMi[sp] < fN[sp] && fAlpha[sp] < fBeta[sp]) {
          const c = mv[base + fMi[sp]++];
          const p = this.fP[sp];
          let v;
          if (b.play(c, p)) {
            this.nodes++;
            v = WIN - b.ply;
            b.undo(c);
          } else {
            const child = this.enter(sp + 1, this.fDepth[sp] - 1, -fBeta[sp], -fAlpha[sp], 3 - p);
            if (child !== child) {
              sp++;
              continue;
            }
            v = -child;
            b.undo(c);
          }
          this.apply(sp, c, v);
        } else {
          const val = this.fBest[sp];
          const tt = this.tt;
          const e = b.h1 & tt.mask;
          tt.k1[e] = b.h1;
          tt.k2[e] = b.h2;
          tt.val[e] = val;
          tt.dep[e] = this.fDepth[sp];
          tt.move[e] = this.fBestMove[sp];
          tt.flag[e] = val <= this.fAlphaOrig[sp] ? UPPER : val >= fBeta[sp] ? LOWER : EXACT;
          sp--;
          if (sp < 0) {
            this.iterScores[this.curRoot] = -val;
            b.undo(this.curRoot);
            this.ri++;
            this.sp = -1;
          } else {
            const c = mv[sp * COLS2 + fMi[sp] - 1];
            b.undo(c);
            this.apply(sp, c, -val);
          }
        }
      }
    }
    // Hard node cap hit mid-iteration: keep the last full iteration, upgraded by
    // the partial one if the previous best was already re-searched at this depth.
    abort() {
      const prevBest = this.best;
      const part = this.iterScores;
      if (part[prevBest] != null) {
        const merged = this.scores.slice();
        for (let c = 0; c < COLS2; c++) if (part[c] != null) merged[c] = part[c];
        this.pickBest(part);
        this.scores = merged;
        this.partialDepth = this.depth;
      }
      this.finish();
    }
    // Wall-clock safety valve for slow devices (never used in debug runs).
    stop() {
      if (!this.done) this.abort();
    }
    finish() {
      this.done = true;
      this.sp = -1;
      const moves = this.rootMoves;
      if (moves.length === 0) {
        this.choice = -1;
        return;
      }
      const L = this.level;
      let choice = this.best;
      if (this.bestScore <= -PROVEN) {
        const opp = 3 - this.me;
        let bs = -INF2;
        for (const c of moves) {
          const s = this.scores[c];
          if (s != null && this.root.wouldWin(c, opp) && s > bs) {
            bs = s;
            choice = c;
          }
        }
        this.best = choice;
        if (bs > -INF2) this.bestScore = bs;
      }
      if (L.noise > 0 && this.bestScore > -PROVEN) {
        let bs = -INF2;
        for (const c of moves) {
          const s = this.scores[c];
          if (s == null) continue;
          const v = Math.abs(s) >= PROVEN ? s : s + (this.rng() * 2 - 1) * L.noise;
          if (v > bs) {
            bs = v;
            choice = c;
          }
        }
      }
      if (L.blunder > 0 && this.rng() < L.blunder && !this.root.wouldWin(choice, this.me)) {
        choice = moves[Math.floor(this.rng() * moves.length)];
        this.blundered = choice !== this.best;
      }
      this.choice = choice;
    }
  };

  // arcade/games/four/read.js
  function explain(board, me, col, score, { blundered = false, done = false } = {}) {
    if (col == null || col < 0) return "";
    const you = 3 - me;
    const C3 = col + 1;
    if (blundered) return `Easy mode: playing a hunch in column ${C3}`;
    if (board.wouldWin(col, me)) return `Taking the win in column ${C3}`;
    if (board.wouldWin(col, you)) {
      let n = 0;
      for (let c = 0; c < COLS2; c++) if (board.wouldWin(c, you)) n++;
      return n >= 2 ? `You have two wins open. Blocking column ${C3}` : `Blocking your three in column ${C3}`;
    }
    if (score != null && score >= PROVEN) {
      const moves = Math.ceil((WIN - score - board.ply) / 2);
      return `Forced win found: ${moves} move${moves === 1 ? "" : "s"} away`;
    }
    if (score != null && score <= -PROVEN) {
      const moves = Math.ceil((WIN + score - board.ply) / 2);
      return `You can force a win in ${moves}. Making you find it`;
    }
    const mineBefore = board.threatCells(me).length;
    const yoursBefore = board.threatCells(you).length;
    const yourTwosBefore = board.openLines(you, 2);
    board.play(col, me);
    let immediate = 0;
    for (let c = 0; c < COLS2; c++) if (board.wouldWin(c, me)) immediate++;
    const mineAfter = board.threatCells(me).length;
    const yoursAfter = board.threatCells(you).length;
    const yourTwosAfter = board.openLines(you, 2);
    board.undo(col);
    if (immediate >= 2) return "Double threat: you can only block one";
    if (mineAfter > mineBefore && mineAfter >= 2) return "Setting up a double threat";
    if (yoursAfter < yoursBefore) return `Cutting off your three in column ${C3}`;
    if (mineAfter > mineBefore) return `Building a three in column ${C3}`;
    for (const c of [3, 2, 4, 1, 5, 0, 6]) {
      const r = board.h[c];
      if (c !== col && r + 1 < ROWS2 && board.isWinCell(c * ROWS2 + r + 1, you)) {
        return `Staying out of column ${c + 1}: it sets up your win`;
      }
    }
    if (yourTwosAfter <= yourTwosBefore - 2) return `Breaking up your twos in column ${C3}`;
    if (board.ply < 2 && col === 3) return "Center column: it reaches the most fours";
    if (score != null && score > 40) return `Pressing an edge in column ${C3}`;
    if (score != null && score < -40) return `Under pressure, holding column ${C3}`;
    return done ? `Even game. Column ${C3} keeps options open` : `Leaning toward column ${C3}`;
  }

  // arcade/games/four.js
  var HUMAN = 1;
  var AI = 2;
  var COLOR = { 1: "#ffb547", 2: "#ff5c93" };
  var BG = "#150f24";
  var SURFACE = "#211836";
  var BOARD = "#2a1f47";
  var HOLE = "#120c20";
  var INK = "#f5eef2";
  var INK2 = "#cdc1d3";
  var INK3 = "#a093ab";
  var LINE = "rgba(245, 238, 242, 0.12)";
  var ACCENT = "#ff7a45";
  var MONO = '"Martian Mono", ui-monospace, Menlo, Consolas, monospace';
  var SANS = 'Archivo, "Helvetica Neue", Arial, sans-serif';
  var CELL2 = 58;
  var R = 23;
  var BX = 28;
  var BY = 122;
  var BW = COLS2 * CELL2;
  var BH = ROWS2 * CELL2;
  var PREVIEW_Y = BY - 30;
  var PX = 462;
  var PY = 16;
  var PW = 322;
  var PH = 468;
  var SLICE_MS = 3;
  var MIN_THINK_TICKS = 48;
  var WALL_CAP_TICKS = 270;
  var OVER_TICKS = 200;
  var LEVEL_KEYS = ["easy", "normal", "hard"];
  var LEVEL_INFO = {
    easy: "Looks two turns ahead and sometimes plays a hunch",
    normal: "Looks six turns ahead",
    hard: "Searches deep, often all the way to the last disc"
  };
  var SCORE = {
    easy: { base: 100, per: 5, surv: 1 },
    normal: { base: 300, per: 15, surv: 2 },
    hard: { base: 1e3, per: 50, surv: 5 }
  };
  var lastLevel = 1;
  var fmt = (n) => Math.round(n).toLocaleString("en-US");
  var cx = (c) => BX + c * CELL2 + CELL2 / 2;
  var cy = (r) => BY + (ROWS2 - 1 - r) * CELL2 + CELL2 / 2;
  var four_default = {
    id: "FOUR",
    title: "Four in a Row",
    mode: "landscape",
    ownHud: true,
    start(env) {
      const { ctx, W: W4, H: H3, input: input2, fx: fx2, audio: audio2 } = env;
      const debug = !!env.debug;
      const params2 = new URLSearchParams(location.search);
      let seed = debug ? Number(params2.get("seed")) || 1 : Math.random() * 2147483647 | 0;
      let rng = makeRng(seed);
      const tt = new Table(19);
      let board = new Board();
      let levelKey = LEVEL_KEYS[lastLevel];
      let selIdx = lastLevel;
      let state = "select";
      let cursor = 3;
      let falling = null;
      let afterDrop = null;
      let search = null;
      let thinkTicks = 0;
      let lastDepthSound = 0;
      let winner = -1;
      let winLine = null;
      let overTicks = 0;
      let finalScore = 0;
      let gameOverSent = false;
      let playerMoves = 0;
      let score = 0;
      let moveLog = [];
      let turbo = false;
      let frame2 = 0;
      let maxTickMs = 0;
      let maxTickAt = "";
      let thinkMaxTickMs = 0;
      let ghostX = cx(3);
      const panel2 = {
        mode: "idle",
        // idle | thinking | played
        status: "",
        nodes: 0,
        shownNodes: 0,
        depth: 0,
        best: -1,
        scores: new Array(COLS2).fill(null),
        stale: new Array(COLS2).fill(false),
        examining: -1,
        read: "",
        readKey: ""
      };
      env.onScore(0);
      function clack(hit4, row) {
        const k = hit4 === 0 ? 1 : 0.45 / hit4;
        audio2.play("four-clack", (h) => {
          h.noise({ dur: 0.045, vol: 0.2 * k, filterFrom: 3800, filterTo: 600 });
          h.tone({ f: 150 + row * 14, dur: 0.07, type: "triangle", vol: 0.14 * k });
        });
      }
      function blip(f, vol = 0.04) {
        audio2.play("four-blip", (h) => h.tone({ f, dur: 0.035, type: "sine", vol }));
      }
      function resetPanel(status) {
        panel2.mode = "idle";
        panel2.status = status;
        panel2.nodes = panel2.shownNodes = panel2.depth = 0;
        panel2.best = -1;
        panel2.scores.fill(null);
        panel2.stale.fill(false);
        panel2.examining = -1;
        panel2.read = "";
        panel2.readKey = "";
      }
      function newGame(key, s) {
        if (!LEVEL_KEYS.includes(key)) return false;
        levelKey = key;
        lastLevel = selIdx = LEVEL_KEYS.indexOf(key);
        if (s != null) seed = s >>> 0;
        rng = makeRng(seed);
        board = new Board();
        tt.clear();
        search = null;
        falling = afterDrop = null;
        winner = -1;
        winLine = null;
        overTicks = 0;
        gameOverSent = false;
        playerMoves = 0;
        score = 0;
        moveLog = [];
        cursor = 3;
        fx2.clear();
        env.onScore(0);
        resetPanel("Waiting for you");
        state = "player";
        return true;
      }
      function choose(i) {
        blip(660, 0.06);
        newGame(LEVEL_KEYS[i]);
      }
      function drop(c, p) {
        if (c < 0 || c >= COLS2 || !board.canPlay(c)) return false;
        const r = board.h[c];
        const win = board.play(c, p);
        moveLog.push(c);
        falling = { c, r, p, y: PREVIEW_Y, vy: 2, ty: cy(r), hits: 0 };
        afterDrop = { win, p };
        if (p === HUMAN) {
          playerMoves++;
          score = playerMoves * SCORE[levelKey].surv;
          env.onScore(score);
        }
        state = "drop";
        if (turbo) land();
        return true;
      }
      function humanDrop(c) {
        if (state !== "player") return false;
        cursor = c;
        return drop(c, HUMAN);
      }
      function stepFalling() {
        const f = falling;
        f.vy += 0.9;
        f.y += f.vy;
        if (f.y >= f.ty) {
          f.y = f.ty;
          if (f.vy > 2.5 && f.hits < 3) {
            clack(f.hits, f.r);
            if (f.hits === 0) fx2.burst(cx(f.c), f.ty + R, 6, COLOR[f.p], [0.5, 1.6], [10, 18]);
            f.vy = -f.vy * 0.28;
            f.hits++;
          } else {
            land();
          }
        }
      }
      function land() {
        if (turbo && falling && falling.hits === 0) clack(0, falling.r);
        falling = null;
        const { win, p } = afterDrop;
        afterDrop = null;
        if (win) endGame(p);
        else if (board.full()) endGame(0);
        else if (p === HUMAN) startThink();
        else state = "player";
      }
      function startThink() {
        search = new Search(board, AI, LEVELS[levelKey], tt, rng);
        thinkTicks = 0;
        lastDepthSound = 0;
        panel2.mode = "thinking";
        panel2.status = "Thinking";
        panel2.nodes = panel2.shownNodes = 0;
        panel2.scores.fill(null);
        panel2.stale.fill(false);
        state = "think";
        syncPanel();
      }
      function syncPanel() {
        const s = search;
        panel2.nodes = s.nodes;
        panel2.depth = s.done ? s.partialDepth || s.completedDepth : s.depth;
        panel2.best = s.done ? s.choice : s.best;
        panel2.examining = s.done ? -1 : s.curRoot;
        for (let c = 0; c < COLS2; c++) {
          const fresh = !s.done && s.iterScores[c] != null;
          panel2.scores[c] = fresh ? s.iterScores[c] : s.scores[c];
          panel2.stale[c] = !s.done && !fresh && s.scores[c] != null;
        }
        const sc = s.done ? s.scores[s.choice] : s.bestScore;
        const key = `${panel2.best}:${sc}:${s.done}:${s.blundered}`;
        if (key !== panel2.readKey && (s.completedDepth > 0 || s.done)) {
          panel2.readKey = key;
          panel2.read = explain(board, AI, panel2.best, sc, { blundered: s.blundered, done: s.done });
        }
      }
      function stepThink() {
        const t0 = performance.now();
        if (turbo) search.run(null);
        else search.run(() => performance.now() - t0 > SLICE_MS);
        thinkTicks++;
        if (!debug && !search.done && thinkTicks > WALL_CAP_TICKS) search.stop();
        syncPanel();
        if (!turbo && search.completedDepth > lastDepthSound && thinkTicks % 3 === 0) {
          lastDepthSound = search.completedDepth;
          blip(280 + Math.min(lastDepthSound, 24) * 22, 0.025);
        }
        if (search.done && (turbo || thinkTicks >= MIN_THINK_TICKS)) {
          const c = search.choice;
          panel2.mode = "played";
          panel2.status = `Played column ${c + 1}`;
          panel2.shownNodes = panel2.nodes;
          drop(c, AI);
        }
      }
      function endGame(w) {
        winner = w;
        state = "over";
        overTicks = 0;
        winLine = board.winLine();
        const S = SCORE[levelKey];
        if (w === HUMAN) finalScore = S.base + Math.max(0, 21 - playerMoves) * S.per;
        else if (w === 0) finalScore = Math.round(S.base / 4);
        else finalScore = playerMoves * S.surv;
        score = finalScore;
        env.onScore(score);
        if (winLine) {
          for (const i of winLine) {
            fx2.burst(cx(Math.floor(i / ROWS2)), cy(i % ROWS2), 14, COLOR[w], [1, 3], [18, 34]);
          }
        }
        if (w === HUMAN) {
          fx2.shake(4, 12);
          audio2.play("four-win", (h) => h.seq([{ f: 523 }, { f: 659 }, { f: 784 }, { f: 1047, dur: 0.25 }], 0.1));
        } else if (w === AI) {
          audio2.play("four-lose", (h) => h.tone({ f: 330, slideTo: 90, dur: 0.5, type: "sawtooth", vol: 0.1 }));
        } else {
          audio2.play("four-draw", (h) => h.seq([{ f: 440 }, { f: 440 }], 0.14));
        }
      }
      function sendGameOver() {
        if (gameOverSent) return;
        gameOverSent = true;
        env.onGameOver(finalScore);
      }
      const colAt = (x) => x >= BX && x < BX + BW ? Math.floor((x - BX) / CELL2) : -1;
      const BTN_Y = [PY + 98, PY + 192, PY + 286];
      const BTN_H = 82;
      function buttonAt(x, y) {
        if (x < PX + 16 || x > PX + PW - 16) return -1;
        for (let i = 0; i < 3; i++) if (y >= BTN_Y[i] && y <= BTN_Y[i] + BTN_H) return i;
        return -1;
      }
      function pointer(x, y) {
        if (state === "select") {
          const i = buttonAt(x, y);
          if (i >= 0) choose(i);
        } else if (state === "over") {
          if (overTicks > 40) sendGameOver();
        } else {
          const c = colAt(x);
          if (c >= 0) {
            cursor = c;
            if (state === "player") humanDrop(c);
          }
        }
      }
      input2.onMouseMove((x, y) => {
        if (state === "select") {
          const i = buttonAt(x, y);
          if (i >= 0) selIdx = i;
        } else {
          const c = colAt(x);
          if (c >= 0) cursor = c;
        }
      });
      input2.onClick(pointer);
      input2.onTap(pointer);
      input2.onKeyDown((e) => {
        const k = e.key;
        const go = k === "Enter" || k === " " || k === "Spacebar";
        if (go) e.preventDefault();
        if (state === "select") {
          if (k === "ArrowUp" || k === "ArrowLeft") {
            selIdx = (selIdx + 2) % 3;
            blip(520);
          } else if (k === "ArrowDown" || k === "ArrowRight") {
            selIdx = (selIdx + 1) % 3;
            blip(520);
          } else if (go) choose(selIdx);
          else if (k >= "1" && k <= "3") choose(Number(k) - 1);
          return;
        }
        if (state === "over") {
          if (go && overTicks > 40) sendGameOver();
          return;
        }
        if (k === "ArrowLeft") {
          cursor = (cursor + COLS2 - 1) % COLS2;
          blip(520, 0.03);
        } else if (k === "ArrowRight") {
          cursor = (cursor + 1) % COLS2;
          blip(520, 0.03);
        } else if (state === "player" && go) humanDrop(cursor);
        else if (state === "player" && k >= "1" && k <= "7") humanDrop(Number(k) - 1);
      });
      env.expose({
        get state() {
          return state;
        },
        get level() {
          return levelKey;
        },
        get seed() {
          return seed;
        },
        get ply() {
          return board.ply;
        },
        get moves() {
          return moveLog.slice();
        },
        get grid() {
          const rows = [];
          for (let r = ROWS2 - 1; r >= 0; r--) {
            let s = "";
            for (let c = 0; c < COLS2; c++) s += ".XO"[board.cells[c * ROWS2 + r]];
            rows.push(s);
          }
          return rows;
        },
        get winner() {
          return winner;
        },
        get winLine() {
          return winLine ? winLine.slice() : null;
        },
        get score() {
          return score;
        },
        get playerMoves() {
          return playerMoves;
        },
        get turbo() {
          return turbo;
        },
        get maxTickMs() {
          return maxTickMs;
        },
        get maxTickAt() {
          return maxTickAt;
        },
        get thinkMaxTickMs() {
          return thinkMaxTickMs;
        },
        get thinkTicks() {
          return thinkTicks;
        },
        get search() {
          if (!search) return null;
          return {
            nodes: search.nodes,
            depth: search.depth,
            completedDepth: search.completedDepth,
            best: search.best,
            bestScore: search.bestScore,
            choice: search.choice,
            scores: search.scores.slice(),
            done: search.done,
            blundered: search.blundered
          };
        },
        get panel() {
          return {
            mode: panel2.mode,
            status: panel2.status,
            nodes: panel2.nodes,
            depth: panel2.depth,
            best: panel2.best,
            scores: panel2.scores.slice(),
            read: panel2.read
          };
        }
      });
      env.exposeActions({
        newGame: (key, s) => newGame(key, s),
        select: (i) => {
          if (state === "select") choose(i);
        },
        drop: (c) => humanDrop(c),
        setTurbo: (on) => {
          turbo = !!on;
        },
        resetTiming: () => {
          maxTickMs = 0;
          thinkMaxTickMs = 0;
        },
        // Set up a position from 1-based column digits, players alternating from
        // you. With an odd count the AI is to move and starts thinking.
        load: (digits) => {
          newGame(levelKey);
          for (const ch of String(digits)) {
            const c = Number(ch) - 1;
            const p = board.ply % 2 + 1;
            if (!(c >= 0 && c < COLS2) || !board.canPlay(c) || board.play(c, p)) return false;
            moveLog.push(c);
            if (p === HUMAN) playerMoves++;
          }
          if (board.ply % 2 === 1) startThink();
          return true;
        },
        // What the AI would play here, searched synchronously (does not move).
        aiPick: () => {
          const s = new Search(board, AI, LEVELS[levelKey], new Table(18), makeRng(seed));
          s.run(null);
          return { choice: s.choice, scores: s.scores.slice(), depth: s.completedDepth, nodes: s.nodes };
        }
      });
      function text4(str, x, y, { size = 14, font = SANS, weight = 500, color = INK, align = "left" } = {}) {
        ctx.font = `${weight} ${size}px ${font}`;
        ctx.fillStyle = color;
        ctx.textAlign = align;
        ctx.textBaseline = "alphabetic";
        ctx.fillText(str, x, y);
      }
      function label(str, x, y, align = "left", color = INK3) {
        text4(str.toUpperCase(), x, y, { size: 13, font: MONO, weight: 500, color, align });
      }
      function wrap(str, maxW, size, weight = 600) {
        ctx.font = `${weight} ${size}px ${SANS}`;
        const lines2 = [];
        let line = "";
        for (const w of str.split(" ")) {
          const t = line ? `${line} ${w}` : w;
          if (ctx.measureText(t).width > maxW && line) {
            lines2.push(line);
            line = w;
          } else line = t;
        }
        if (line) lines2.push(line);
        return lines2;
      }
      function disc2(x, y, p, alpha = 1, r = R) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = COLOR[p];
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        if (r > 12) {
          ctx.strokeStyle = "rgba(21, 15, 36, 0.28)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, r - 6, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      function roundRect2(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      }
      function drawHeader() {
        if (state === "over") {
          const msg2 = winner === HUMAN ? "You win" : winner === AI ? "The AI wins" : "Draw";
          text4(msg2, BX, 50, { size: 36, weight: 800, color: winner === 0 ? INK : COLOR[winner] });
          const sub = winner === HUMAN ? `+${fmt(finalScore)} points · four in ${playerMoves} moves` : winner === AI ? `${fmt(finalScore)} points for ${playerMoves} moves survived` : `${fmt(finalScore)} points · the board is full`;
          text4(sub, BX, 76, { size: 16, weight: 500, color: INK2 });
          if (overTicks > 40) text4("Click, tap or press Enter to continue", BX, 100, { size: 13, color: INK3 });
          return;
        }
        label("Four in a Row", BX, 30, "left", ACCENT);
        const lx = BX + BW;
        text4("AI", lx, 30, { size: 13, font: MONO, color: INK2, align: "right" });
        disc2(lx - 30, 25, AI, 1, 7);
        text4("You", lx - 46, 30, { size: 13, font: MONO, color: INK2, align: "right" });
        disc2(lx - 90, 25, HUMAN, 1, 7);
        let msg = "";
        if (state === "select") msg = "Pick an opponent";
        else if (state === "player") msg = "Your move";
        else if (state === "think") msg = "The AI is thinking";
        else if (state === "drop") msg = falling && falling.p === AI ? `The AI plays column ${falling.c + 1}` : "Your move";
        text4(msg, BX, 60, { size: 22, weight: 700, color: state === "think" ? COLOR[AI] : INK });
        if (state !== "select") {
          text4(`Score ${fmt(score)}`, lx, 60, { size: 14, font: MONO, color: INK2, align: "right" });
        }
      }
      function drawBoard() {
        if (state === "player") {
          ctx.fillStyle = "rgba(255, 181, 71, 0.08)";
          ctx.fillRect(BX + cursor * CELL2, PREVIEW_Y - R - 4, CELL2, BY + BH - PREVIEW_Y + R + 4);
        }
        ctx.fillStyle = BOARD;
        roundRect2(BX - 6, BY - 6, BW + 12, BH + 12, 12);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 122, 69, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (state === "player") {
          ctx.fillStyle = "rgba(255, 181, 71, 0.12)";
          ctx.fillRect(BX + cursor * CELL2 + 2, BY - 2, CELL2 - 4, BH + 4);
        }
        const fallIdx = falling ? falling.c * ROWS2 + falling.r : -1;
        for (let c = 0; c < COLS2; c++) {
          for (let r = 0; r < ROWS2; r++) {
            const i = c * ROWS2 + r;
            const v = board.cells[i];
            if (v === 0 || i === fallIdx) {
              ctx.fillStyle = HOLE;
              ctx.beginPath();
              ctx.arc(cx(c), cy(r), R, 0, Math.PI * 2);
              ctx.fill();
            } else {
              disc2(cx(c), cy(r), v, winLine && !winLine.includes(i) ? 0.32 : 1);
            }
          }
        }
        if (winLine) {
          const pulse = 3 + Math.sin(frame2 * 0.15) * 2;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3;
          for (const i of winLine) {
            ctx.beginPath();
            ctx.arc(cx(Math.floor(i / ROWS2)), cy(i % ROWS2), R + pulse, 0, Math.PI * 2);
            ctx.stroke();
          }
          const a = winLine[0], b = winLine[3];
          ctx.lineWidth = 4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(cx(Math.floor(a / ROWS2)), cy(a % ROWS2));
          ctx.lineTo(cx(Math.floor(b / ROWS2)), cy(b % ROWS2));
          ctx.stroke();
          ctx.lineCap = "butt";
        }
        if (falling) disc2(cx(falling.c), falling.y, falling.p);
        if (state === "player") {
          disc2(cx(cursor), PREVIEW_Y, HUMAN, 0.9);
        } else if (state === "think" && panel2.best >= 0) {
          ghostX += (cx(panel2.best) - ghostX) * 0.25;
          disc2(ghostX, PREVIEW_Y, AI, 0.45 + 0.15 * Math.sin(frame2 * 0.12));
        }
        if (state !== "think") ghostX = cx(cursor);
        for (let c = 0; c < COLS2; c++) {
          text4(String(c + 1), cx(c), BY + BH + 24, {
            size: 13,
            font: MONO,
            color: state === "player" && c === cursor ? COLOR[HUMAN] : INK3,
            align: "center"
          });
        }
      }
      function drawSelect(x0) {
        label("Choose your opponent", x0, PY + 32, "left", ACCENT);
        const intro = wrap("The AI searches ahead before every move, and this panel shows its work.", PW - 36, 15, 500);
        intro.forEach((ln, i) => text4(ln, x0, PY + 58 + i * 19, { size: 15, color: INK2 }));
        for (let i = 0; i < 3; i++) {
          const y = BTN_Y[i];
          const on = i === selIdx;
          ctx.fillStyle = on ? "rgba(255, 122, 69, 0.14)" : "rgba(245, 238, 242, 0.04)";
          roundRect2(x0 - 2, y, PW - 32, BTN_H, 10);
          ctx.fill();
          ctx.strokeStyle = on ? ACCENT : LINE;
          ctx.lineWidth = on ? 2 : 1;
          ctx.stroke();
          const key = LEVEL_KEYS[i];
          text4(`${i + 1}`, x0 + 12, y + 32, { size: 14, font: MONO, color: on ? ACCENT : INK3 });
          text4(LEVELS[key].name, x0 + 38, y + 33, { size: 22, weight: 700, color: INK });
          wrap(LEVEL_INFO[key], PW - 90, 14, 500).slice(0, 2).forEach((ln, k) => text4(ln, x0 + 38, y + 55 + k * 18, { size: 14, color: INK2 }));
        }
        wrap("Click or tap a level, or press 1, 2 or 3. You drop first.", PW - 36, 14, 500).forEach((ln, i) => text4(ln, x0, PY + 410 + i * 18, { size: 14, color: INK3 }));
      }
      function drawPanel() {
        ctx.fillStyle = SURFACE;
        roundRect2(PX, PY, PW, PH, 12);
        ctx.fill();
        ctx.strokeStyle = LINE;
        ctx.lineWidth = 1;
        ctx.stroke();
        const x0 = PX + 18, x1 = PX + PW - 18;
        if (state === "select") {
          drawSelect(x0);
          return;
        }
        label("The AI's search", x0, PY + 30, "left", ACCENT);
        label(LEVELS[levelKey].name, x1, PY + 30, "right", COLOR[HUMAN]);
        const thinking = panel2.mode === "thinking";
        const dots2 = thinking ? ".".repeat(1 + Math.floor(frame2 / 12) % 3) : "";
        text4(panel2.status + dots2, x0, PY + 58, { size: 19, weight: 700, color: thinking ? COLOR[AI] : INK });
        if (thinking) panel2.shownNodes += Math.ceil((panel2.nodes - panel2.shownNodes) * 0.35);
        else panel2.shownNodes = panel2.nodes;
        label("Positions", x0, PY + 88);
        text4(fmt(panel2.shownNodes), x0, PY + 116, { size: 26, font: MONO, weight: 600, color: INK });
        label("Depth", x1, PY + 88, "right");
        text4(panel2.depth ? String(panel2.depth) : "-", x1, PY + 116, { size: 26, font: MONO, weight: 600, color: INK, align: "right" });
        label(panel2.mode === "played" ? "Its move" : "Best move so far", x0, PY + 146);
        text4(panel2.best >= 0 ? `Column ${panel2.best + 1}` : "-", x0, PY + 172, {
          size: 20,
          weight: 700,
          color: panel2.best >= 0 ? COLOR[AI] : INK3
        });
        label("How it rates each column", x0, PY + 202);
        const bw = 30, gap = (PW - 36 - bw * COLS2) / (COLS2 - 1);
        const mid = PY + 266, half = 46;
        for (let c = 0; c < COLS2; c++) {
          const x = x0 + c * (bw + gap);
          ctx.fillStyle = "rgba(245, 238, 242, 0.05)";
          ctx.fillRect(x, mid - half, bw, half * 2);
          const s = panel2.scores[c];
          if (s != null) {
            const v = s >= PROVEN ? 1 : s <= -PROVEN ? -1 : Math.tanh(s / 90);
            const h = Math.max(2, Math.abs(v) * half);
            ctx.globalAlpha = panel2.stale[c] ? 0.35 : 1;
            ctx.fillStyle = v >= 0 ? COLOR[AI] : COLOR[HUMAN];
            if (v >= 0) ctx.fillRect(x, mid - h, bw, h);
            else ctx.fillRect(x, mid, bw, h);
            ctx.globalAlpha = 1;
            if (Math.abs(v) === 1) {
              text4(v > 0 ? "WIN" : "LOSS", x + bw / 2, v > 0 ? mid - half - 6 : mid + half + 13, {
                size: 10,
                font: MONO,
                weight: 700,
                color: v > 0 ? COLOR[AI] : COLOR[HUMAN],
                align: "center"
              });
            }
          } else if (!board.canPlay(c)) {
            text4("FULL", x + bw / 2, mid + 4, { size: 9, font: MONO, color: INK3, align: "center" });
          }
          if (c === panel2.best && s != null) {
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.strokeRect(x - 3, mid - half - 3, bw + 6, half * 2 + 6);
          }
          const numY = mid + half + 30;
          text4(String(c + 1), x + bw / 2, numY, { size: 13, font: MONO, color: c === panel2.best ? INK : INK3, align: "center" });
          if (c === panel2.examining) {
            ctx.fillStyle = INK;
            ctx.beginPath();
            ctx.moveTo(x + bw / 2, numY + 5);
            ctx.lineTo(x + bw / 2 - 5, numY + 12);
            ctx.lineTo(x + bw / 2 + 5, numY + 12);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.fillStyle = "rgba(245, 238, 242, 0.3)";
        ctx.fillRect(x0, mid, PW - 36, 1);
        text4("Up: good for the AI. Down: good for you.", x0, mid + half + 56, { size: 12, color: INK3 });
        label("Read", x0, PY + 404);
        const lines2 = panel2.read ? wrap(panel2.read, PW - 36, 17, 600) : [];
        if (!lines2.length) lines2.push(panel2.mode === "idle" ? "Its reasoning shows here once it moves" : "Reading the board");
        lines2.slice(0, 2).forEach((ln, i) => text4(ln, x0, PY + 428 + i * 21, {
          size: 17,
          weight: 600,
          color: panel2.read ? INK : INK3
        }));
      }
      function draw() {
        ctx.fillStyle = BG;
        ctx.fillRect(0, 0, W4, H3);
        const shake = fx2.shakeOffset();
        ctx.save();
        ctx.translate(shake.x, shake.y);
        drawHeader();
        drawBoard();
        ctx.restore();
        drawPanel();
        fx2.updateAndDraw();
      }
      return {
        tick() {
          const t0 = performance.now();
          const wasThinking = state === "think";
          frame2++;
          if (state === "drop" && falling) stepFalling();
          else if (state === "think") stepThink();
          else if (state === "over") {
            overTicks++;
            if (overTicks >= (turbo ? 2 : OVER_TICKS)) {
              draw();
              sendGameOver();
              return;
            }
          }
          draw();
          const dt = performance.now() - t0;
          if (dt > maxTickMs) {
            maxTickMs = dt;
            maxTickAt = `${wasThinking ? "think" : state} frame ${frame2}`;
          }
          if (wasThinking && dt > thinkMaxTickMs) thinkMaxTickMs = dt;
        }
      };
    }
  };

  // arcade/games/evolve/rng.js
  function mulberry322(seed) {
    let a = seed >>> 0;
    return function rng() {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hashSeed(a, b) {
    let h = (Math.imul(a >>> 0, 2654435761) ^ Math.imul((b >>> 0) + 2135587861, 2246822507)) >>> 0;
    h = Math.imul(h ^ h >>> 16, 2246822507) >>> 0;
    h = Math.imul(h ^ h >>> 13, 3266489909) >>> 0;
    return (h ^ h >>> 16) >>> 0;
  }
  function gaussian(rng) {
    let u = 0;
    while (u === 0) u = rng();
    const v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  // arcade/games/evolve/brain.js
  var INPUTS = 5;
  var HIDDEN = 8;
  var INPUT_LABELS = ["Y", "VY", "DX", "TOP", "BOT"];
  var W1 = 0;
  var B1 = W1 + HIDDEN * INPUTS;
  var W2 = B1 + HIDDEN;
  var B2 = W2 + HIDDEN;
  var GENES = B2 + 1;
  var layout = { W1, B1, W2, B2 };
  function randomGenome(rng) {
    const g = new Float64Array(GENES);
    for (let i = 0; i < GENES; i++) g[i] = gaussian(rng);
    return g;
  }
  function forward(g, inputs, hidden) {
    let out = g[B2];
    for (let h = 0; h < HIDDEN; h++) {
      let s = g[B1 + h];
      const row = W1 + h * INPUTS;
      for (let i = 0; i < INPUTS; i++) s += g[row + i] * inputs[i];
      const a = Math.tanh(s);
      hidden[h] = a;
      out += g[W2 + h] * a;
    }
    return 1 / (1 + Math.exp(-out));
  }
  function crossover(a, b, rng) {
    const c = new Float64Array(GENES);
    for (let h = 0; h < HIDDEN; h++) {
      const src = rng() < 0.5 ? a : b;
      const row = W1 + h * INPUTS;
      for (let i = 0; i < INPUTS; i++) c[row + i] = src[row + i];
      c[B1 + h] = src[B1 + h];
      c[W2 + h] = src[W2 + h];
    }
    c[B2] = rng() < 0.5 ? a[B2] : b[B2];
    return c;
  }
  function mutate(g, rng, rate, sigma, resetRate) {
    for (let i = 0; i < GENES; i++) {
      const r = rng();
      if (r < resetRate) g[i] = gaussian(rng);
      else if (r < resetRate + rate) g[i] += gaussian(rng) * sigma;
    }
    return g;
  }

  // arcade/games/evolve/sim.js
  var PHYS = {
    gravity: 0.15,
    thrust: -4.5,
    speed: 2,
    pipeWidth: 60,
    spacing: 250,
    gapStart: 200,
    gapStep: 2,
    gapMin: 120,
    ufoX: 100,
    radius: 12,
    startY: 200
  };
  var GA = {
    popSize: 60,
    elites: 4,
    tournament: 4,
    mutationRate: 0.12,
    mutationSigma: 0.5,
    resetRate: 0.01,
    pipeBonus: 100,
    // fitness = frames survived + 100 per pipe passed
    pipeCap: 100,
    // a generation that clears this many pipes ends as a win
    maxGenerations: 40
  };
  function gapFor(k) {
    return Math.max(PHYS.gapMin, PHYS.gapStart - PHYS.gapStep * k);
  }
  function createSim({ W: W4, H: H3, seed, hooks = {} }) {
    const P = PHYS;
    const sim = {
      W: W4,
      H: H3,
      seed: seed >>> 0,
      gen: 1,
      frame: 0,
      pipesPassed: 0,
      pipeCount: 0,
      pipes: [],
      ufos: [],
      alive: 0,
      history: [],
      // per finished generation
      record: 0,
      // best pipes by any UFO in this flock
      recordGen: 0,
      done: false
    };
    const gaRng = mulberry322(hashSeed(sim.seed, 659918));
    let courseRng = null;
    const inputs = new Float64Array(INPUTS);
    function makeUfo(genome, elite) {
      return {
        genome,
        elite,
        y: P.startY,
        v: 0,
        alive: true,
        frames: 0,
        pipes: 0,
        fitness: 0,
        flap: false,
        out: 0,
        inputs: new Float64Array(INPUTS),
        hidden: new Float64Array(HIDDEN)
      };
    }
    function spawnPipe(x) {
      const gap = gapFor(sim.pipeCount);
      const top = sim.pipeCount === 0 ? 200 : Math.floor(courseRng() * (H3 - gap - 100)) + 50;
      sim.pipes.push({ x, top, gap, scored: false, index: sim.pipeCount });
      sim.pipeCount++;
    }
    function beginGeneration(genomes, eliteCount) {
      courseRng = mulberry322(hashSeed(sim.seed, sim.gen));
      sim.frame = 0;
      sim.pipesPassed = 0;
      sim.pipeCount = 0;
      sim.pipes = [];
      spawnPipe(W4);
      sim.ufos = genomes.map((g, i) => makeUfo(g, i < eliteCount));
      sim.alive = sim.ufos.length;
    }
    function nextPipe() {
      for (let i = 0; i < sim.pipes.length; i++) {
        const p = sim.pipes[i];
        if (p.x + P.pipeWidth > P.ufoX - P.radius) return p;
      }
      return sim.pipes[sim.pipes.length - 1];
    }
    function kill(u) {
      u.alive = false;
      u.fitness = u.frames + GA.pipeBonus * u.pipes;
      sim.alive--;
      if (hooks.onDeath) hooks.onDeath(u);
    }
    function tournament(sorted) {
      let best = null;
      for (let i = 0; i < GA.tournament; i++) {
        const c = sorted[Math.floor(gaRng() * sorted.length)];
        if (!best || c.fitness > best.fitness) best = c;
      }
      return best;
    }
    function endGeneration() {
      for (const u of sim.ufos) {
        if (u.alive) u.fitness = u.frames + GA.pipeBonus * u.pipes;
      }
      const sorted = [...sim.ufos].sort((a, b) => b.fitness - a.fitness);
      let sum = 0;
      for (const u of sorted) sum += u.fitness;
      const stats = {
        gen: sim.gen,
        bestPipes: sorted[0].pipes,
        bestFitness: sorted[0].fitness,
        meanFitness: sum / sorted.length,
        survivors: sim.alive,
        frames: sim.frame,
        cleared10: sorted.filter((u) => u.pipes >= 10).length
      };
      sim.history.push(stats);
      if (hooks.onGenerationEnd) hooks.onGenerationEnd(stats);
      if (sim.history.length >= GA.maxGenerations) {
        sim.done = true;
        return;
      }
      const genomes = [];
      for (let i = 0; i < GA.elites; i++) genomes.push(Float64Array.from(sorted[i].genome));
      while (genomes.length < GA.popSize) {
        const a = tournament(sorted);
        const b = tournament(sorted);
        const child = crossover(a.genome, b.genome, gaRng);
        mutate(child, gaRng, GA.mutationRate, GA.mutationSigma, GA.resetRate);
        genomes.push(child);
      }
      sim.gen++;
      beginGeneration(genomes, GA.elites);
    }
    sim.step = function step() {
      if (sim.done) return;
      sim.frame++;
      const p = nextPipe();
      const dx = (p.x + P.pipeWidth - P.ufoX) / W4;
      const top = p.top / H3;
      const bottom = (p.top + p.gap) / H3;
      for (const u of sim.ufos) {
        if (!u.alive) continue;
        const inp = u.inputs;
        inp[0] = u.y / H3;
        inp[1] = u.v / 10;
        inp[2] = dx;
        inp[3] = top;
        inp[4] = bottom;
        u.out = forward(u.genome, inp, u.hidden);
        u.flap = u.out > 0.5;
        if (u.flap) u.v = P.thrust;
        u.v += P.gravity;
        u.y += u.v;
        u.frames++;
      }
      for (const pipe of sim.pipes) pipe.x -= P.speed;
      for (const u of sim.ufos) {
        if (!u.alive) continue;
        let dead = u.y > H3 || u.y < 0;
        if (!dead) {
          for (const pipe of sim.pipes) {
            if (P.ufoX + P.radius > pipe.x && P.ufoX - P.radius < pipe.x + P.pipeWidth) {
              if (u.y - P.radius < pipe.top || u.y + P.radius > pipe.top + pipe.gap) {
                dead = true;
                break;
              }
            }
          }
        }
        if (dead) kill(u);
      }
      for (const pipe of sim.pipes) {
        if (!pipe.scored && pipe.x + P.pipeWidth / 2 < P.ufoX) {
          pipe.scored = true;
          if (sim.alive > 0) {
            sim.pipesPassed++;
            for (const u of sim.ufos) if (u.alive) u.pipes = sim.pipesPassed;
            if (sim.pipesPassed > sim.record) {
              sim.record = sim.pipesPassed;
              sim.recordGen = sim.gen;
              if (hooks.onRecord) hooks.onRecord(sim.record);
            }
          }
        }
      }
      const last = sim.pipes[sim.pipes.length - 1];
      if (last && last.x < W4 - P.spacing) spawnPipe(W4);
      if (sim.pipes[0] && sim.pipes[0].x < -P.pipeWidth) sim.pipes.shift();
      if (sim.alive === 0 || sim.pipesPassed >= GA.pipeCap) endGeneration();
    };
    sim.leader = function leader() {
      for (const u of sim.ufos) if (u.alive) return u;
      return sim.ufos[0];
    };
    const first = [];
    for (let i = 0; i < GA.popSize; i++) first.push(randomGenome(gaRng));
    beginGeneration(first, 0);
    return sim;
  }

  // arcade/games/evolve/view.js
  var C = {
    bg: "#150f24",
    surface: "#211836",
    panel: "rgba(21, 15, 36, 0.84)",
    line: "rgba(245, 238, 242, 0.14)",
    lineStrong: "rgba(245, 238, 242, 0.28)",
    ink: "#f5eef2",
    ink2: "#cdc1d3",
    ink3: "#a093ab",
    amber: "#ffb547",
    ember: "#ff7a45",
    bloom: "#ff5c93",
    ufo: "#c084fc",
    // Flappy UFO's purple, so the flock reads as Flappy's kin
    ufoRing: "#e879f9",
    pipe: "#0f9e70",
    pipeLip: "#34d399"
  };
  var textCache = /* @__PURE__ */ new Map();
  function text(ctx, str, x, y, { color = C.ink, scale = 2, align = "left", alpha = 1 } = {}) {
    str = String(str);
    const key = `${str}|${color}|${scale}`;
    let spr = textCache.get(key);
    if (!spr) {
      if (textCache.size > 300) textCache.clear();
      const w = Math.max(1, str.length * 8 * scale);
      spr = makeSprite(w, 8 * scale, (g) => drawText(g, str, 0, 0, { color, scale }));
      textCache.set(key, spr);
    }
    let dx = x;
    if (align === "right") dx = x - spr.width;
    else if (align === "center") dx = x - spr.width / 2;
    if (alpha !== 1) ctx.globalAlpha = alpha;
    ctx.drawImage(spr, Math.round(dx), Math.round(y));
    if (alpha !== 1) ctx.globalAlpha = 1;
    return spr.width;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function panel(ctx, x, y, w, h, fill = C.panel) {
    roundRect(ctx, x, y, w, h, 6);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  var LAYOUT = {
    hud: { x: 136, y: 10, w: 414, h: 58 },
    brain: { x: 560, y: 10, w: 230, h: 190 },
    spark: { x: 560, y: 208, w: 230, h: 96 },
    speeds: [1, 2, 5, 10].map((m, i) => ({ mult: m, label: `${m}X`, x: 136 + i * 60, y: 452, w: 54, h: 38 })),
    reset: { label: "RESET", x: 612, y: 452, w: 100, h: 38 },
    end: { label: "END", x: 718, y: 452, w: 72, h: 38 }
  };
  function hit(btn, x, y) {
    return x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h;
  }
  function createView(ctx, W4, H3) {
    const R2 = PHYS.radius;
    const ufoSprite = makeSprite(R2 * 2 + 16, R2 * 2 + 4, (g, w, h) => {
      g.beginPath();
      g.arc(w / 2, h / 2, R2, 0, Math.PI * 2);
      g.fillStyle = C.ufo;
      g.fill();
      g.beginPath();
      g.ellipse(w / 2, h / 2 + 2, R2 + 6, R2 / 2, 0, 0, Math.PI * 2);
      g.strokeStyle = C.ufoRing;
      g.lineWidth = 2;
      g.stroke();
    });
    const glowPad = 16;
    const leaderSprite = makeGlowSprite(R2 * 2 + 16, R2 * 2 + 4, glowPad, C.amber, 14, (g, w, h) => {
      g.beginPath();
      g.arc(w / 2, h / 2, R2, 0, Math.PI * 2);
      g.fillStyle = C.amber;
      g.fill();
      g.beginPath();
      g.ellipse(w / 2, h / 2 + 2, R2 + 6, R2 / 2, 0, 0, Math.PI * 2);
      g.strokeStyle = C.ember;
      g.lineWidth = 2;
      g.stroke();
    });
    const stars = [
      { count: 40, speed: 0.3, size: 1, alpha: 0.3 },
      { count: 25, speed: 0.6, size: 1.5, alpha: 0.5 },
      { count: 12, speed: 1, size: 2, alpha: 0.8 }
    ].map((l) => ({ ...l, stars: Array.from({ length: l.count }, () => ({ x: Math.random() * W4, y: Math.random() * H3 })) }));
    function background(steps) {
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, W4, H3);
      ctx.fillStyle = "#ffffff";
      const drift = Math.min(steps, 3);
      for (const l of stars) {
        ctx.globalAlpha = l.alpha;
        for (const s of l.stars) {
          s.x -= l.speed * drift;
          if (s.x < 0) s.x += W4;
          ctx.fillRect(s.x, s.y, l.size, l.size);
        }
      }
      ctx.globalAlpha = 1;
    }
    function pipes(sim) {
      const pw = PHYS.pipeWidth;
      for (const p of sim.pipes) {
        const bottom = p.top + p.gap;
        ctx.fillStyle = C.pipe;
        ctx.fillRect(p.x, 0, pw, p.top);
        ctx.fillRect(p.x, bottom, pw, H3 - bottom);
        ctx.fillStyle = C.pipeLip;
        ctx.fillRect(p.x, p.top - 3, pw, 3);
        ctx.fillRect(p.x, bottom, pw, 3);
      }
    }
    function flock(sim, leader) {
      const x = PHYS.ufoX;
      const hw = ufoSprite.width / 2;
      const hh = ufoSprite.height / 2;
      ctx.globalAlpha = 0.34;
      for (const u of sim.ufos) {
        if (!u.alive || u === leader) continue;
        ctx.drawImage(ufoSprite, x - hw, u.y - hh);
      }
      ctx.globalAlpha = 1;
      if (!leader || !leader.alive) return;
      const lean = Math.max(-1, Math.min(1, leader.v / -PHYS.thrust));
      const sx = Math.max(0.9, Math.min(1.15, 1 + lean * 0.15));
      const sy = Math.max(0.9, Math.min(1.15, 1 - lean * 0.15));
      ctx.save();
      ctx.translate(x, leader.y);
      if (leader.flap) {
        ctx.fillStyle = C.ember;
        ctx.beginPath();
        ctx.moveTo(-6, 9);
        ctx.lineTo(6, 9);
        ctx.lineTo(0, 22);
        ctx.closePath();
        ctx.fill();
      }
      ctx.scale(sx, sy);
      ctx.drawImage(leaderSprite, -leaderSprite.width / 2, -leaderSprite.height / 2);
      ctx.restore();
    }
    function rings(list) {
      ctx.lineWidth = 2;
      for (let i = list.length - 1; i >= 0; i--) {
        const r = list[i];
        const t = r.life / r.max;
        ctx.globalAlpha = t * 0.7;
        ctx.strokeStyle = r.color;
        ctx.beginPath();
        ctx.arc(r.x, r.y, R2 + (1 - t) * 14, 0, Math.PI * 2);
        ctx.stroke();
        r.life--;
        if (r.life <= 0) list.splice(i, 1);
      }
      ctx.globalAlpha = 1;
    }
    function stat(x, y, label, value, color) {
      text(ctx, label, x, y, { color: C.ink3, scale: 2 });
      text(ctx, value, x, y + 22, { color, scale: 3 });
    }
    function hud(sim, sessionBest, recordFlash) {
      const b = LAYOUT.hud;
      panel(ctx, b.x, b.y, b.w, b.h);
      const x = b.x + 12;
      const y = b.y + 8;
      stat(x, y, "GEN", sim.gen, C.amber);
      stat(x + 64, y, "ALIVE", `${sim.alive}/${sim.ufos.length}`, C.ink);
      stat(x + 200, y, "BEST", sim.pipesPassed, C.ink);
      stat(x + 290, y, "RECORD", sessionBest, recordFlash > 0 && (recordFlash >> 2) % 2 === 0 ? C.bloom : C.amber);
    }
    function brain(u) {
      const b = LAYOUT.brain;
      panel(ctx, b.x, b.y, b.w, b.h);
      text(ctx, "BEST BRAIN", b.x + 10, b.y + 8, { color: C.ink, scale: 2 });
      if (!u) return;
      const g = u.genome;
      const top = b.y + 38;
      const bot = b.y + b.h - 14;
      const xi = b.x + 48;
      const xh = b.x + 126;
      const xo = b.x + 196;
      const yi = (i) => top + 4 + i * (bot - top - 8) / (INPUTS - 1);
      const yh = (h) => top + h * (bot - top) / (HIDDEN - 1);
      const yo = (top + bot) / 2;
      ctx.lineCap = "round";
      for (let h = 0; h < HIDDEN; h++) {
        for (let i = 0; i < INPUTS; i++) {
          edge(xi, yi(i), xh, yh(h), g[layout.W1 + h * INPUTS + i], u.inputs[i]);
        }
      }
      for (let h = 0; h < HIDDEN; h++) edge(xh, yh(h), xo, yo, g[layout.W2 + h], u.hidden[h]);
      ctx.globalAlpha = 1;
      ctx.lineCap = "butt";
      for (let i = 0; i < INPUTS; i++) {
        node(xi, yi(i), 7, Math.max(-1, Math.min(1, u.inputs[i])));
        text(ctx, INPUT_LABELS[i], xi - 12, yi(i) - 4, { color: C.ink3, scale: 1, align: "right" });
      }
      for (let h = 0; h < HIDDEN; h++) node(xh, yh(h), 6, u.hidden[h]);
      const o = u.out;
      ctx.beginPath();
      ctx.arc(xo, yo, 10, 0, Math.PI * 2);
      ctx.fillStyle = C.surface;
      ctx.fill();
      ctx.globalAlpha = 0.25 + 0.75 * o;
      ctx.beginPath();
      ctx.arc(xo, yo, 4 + 6 * o, 0, Math.PI * 2);
      ctx.fillStyle = u.flap ? C.amber : C.ink3;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(xo, yo, 10, 0, Math.PI * 2);
      ctx.strokeStyle = u.flap ? C.amber : C.lineStrong;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(ctx, "FLAP", xo, yo + 16, { color: u.flap ? C.amber : C.ink3, scale: 1, align: "center" });
    }
    function edge(x1, y1, x2, y2, w, a) {
      const mag = Math.min(1, Math.abs(w) / 3);
      const live = 0.35 + 0.65 * Math.min(1, Math.abs(a));
      ctx.globalAlpha = (0.12 + 0.7 * mag) * live;
      ctx.strokeStyle = w >= 0 ? C.amber : C.bloom;
      ctx.lineWidth = 0.6 + 3 * mag;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    function node(x, y, r, a) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = C.surface;
      ctx.fill();
      const m = Math.min(1, Math.abs(a));
      if (m > 0.02) {
        ctx.globalAlpha = 0.3 + 0.7 * m;
        ctx.beginPath();
        ctx.arc(x, y, r * (0.35 + 0.65 * m), 0, Math.PI * 2);
        ctx.fillStyle = a >= 0 ? C.amber : C.bloom;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.strokeStyle = C.lineStrong;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    function sparkline(history2, box = LAYOUT.spark, { title: title2 = "BEST FITNESS", scale = 2 } = {}) {
      const b = box;
      panel(ctx, b.x, b.y, b.w, b.h);
      text(ctx, title2, b.x + 10, b.y + 8, { color: C.ink, scale });
      const px = b.x + 12;
      const pw = b.w - 24;
      const py = b.y + 14 + 8 * scale;
      const ph = b.y + b.h - 10 - py;
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py + ph + 0.5);
      ctx.lineTo(px + pw, py + ph + 0.5);
      ctx.stroke();
      if (!history2.length) {
        text(ctx, "FIRST FLOCK FLYING", px + pw / 2, py + ph / 2 - 4, { color: C.ink3, scale: 1, align: "center" });
        return;
      }
      let max = 1e3;
      for (const s of history2) if (s.bestFitness > max) max = s.bestFitness;
      const slots = GA.maxGenerations - 1;
      const X = (i) => px + i / slots * pw;
      const Y = (f) => py + ph - f / max * ph;
      text(ctx, String(Math.round(max)), px, py - 2, { color: C.ink3, scale: 1 });
      ctx.strokeStyle = C.ink3;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1;
      ctx.beginPath();
      history2.forEach((s, i) => i ? ctx.lineTo(X(i), Y(s.meanFitness)) : ctx.moveTo(X(i), Y(s.meanFitness)));
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = C.amber;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.beginPath();
      history2.forEach((s, i) => i ? ctx.lineTo(X(i), Y(s.bestFitness)) : ctx.moveTo(X(i), Y(s.bestFitness)));
      ctx.stroke();
      const last = history2[history2.length - 1];
      ctx.fillStyle = C.amber;
      ctx.beginPath();
      ctx.arc(X(history2.length - 1), Y(last.bestFitness), 3, 0, Math.PI * 2);
      ctx.fill();
    }
    function button2(btn, active) {
      roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 6);
      ctx.fillStyle = active ? C.amber : C.panel;
      ctx.fill();
      ctx.strokeStyle = active ? C.amber : C.lineStrong;
      ctx.lineWidth = 1;
      ctx.stroke();
      text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 - 8, { color: active ? C.bg : C.ink, scale: 2, align: "center" });
    }
    function controls(speed) {
      for (const b of LAYOUT.speeds) button2(b, b.mult === speed);
      button2(LAYOUT.reset, false);
      button2(LAYOUT.end, false);
    }
    function banner2(str, alpha, sub) {
      if (alpha <= 0) return;
      text(ctx, str, W4 / 2 - 40, 200, { color: C.ink, scale: 4, align: "center", alpha });
      if (sub) text(ctx, sub, W4 / 2 - 40, 242, { color: C.amber, scale: 2, align: "center", alpha });
    }
    function summary(lines2, sim, blink) {
      ctx.fillStyle = "rgba(21, 15, 36, 0.72)";
      ctx.fillRect(0, 0, W4, H3);
      const w = 620;
      const h = 330;
      const x = (W4 - w) / 2;
      const y = (H3 - h) / 2 - 10;
      panel(ctx, x, y, w, h, "rgba(33, 24, 54, 0.97)");
      text(ctx, "EVOLUTION COMPLETE", W4 / 2, y + 22, { color: C.amber, scale: 3, align: "center" });
      lines2.forEach((l, i) => text(ctx, l, W4 / 2, y + 66 + i * 26, { color: i === 0 ? C.ink : C.ink2, scale: 2, align: "center" }));
      sparkline(sim.history, { x: x + 40, y: y + 66 + lines2.length * 26 + 4, w: w - 80, h: 92 }, { title: "BEST FITNESS PER GEN", scale: 1 });
      if (blink) text(ctx, "PRESS ANY KEY OR TAP", W4 / 2, y + h - 24, { color: C.ink3, scale: 2, align: "center" });
    }
    return { background, pipes, flock, rings, hud, brain, sparkline, controls, banner: banner2, summary };
  }

  // arcade/games/evolve.js
  var SPEEDS = [1, 2, 5, 10];
  var SUMMARY_TICKS = 600;
  var SUMMARY_LOCKOUT = 45;
  function pickSeed(debug) {
    if (debug) {
      const s = Number(new URLSearchParams(location.search).get("seed"));
      return Number.isFinite(s) && s > 0 ? s >>> 0 : 1;
    }
    return Math.random() * 4294967296 >>> 0;
  }
  var evolve_default = {
    id: "EVOLVE",
    title: "UFO Evolution",
    mode: "landscape",
    ownHud: true,
    start(env) {
      const { ctx, W: W4, H: H3 } = env;
      const view = createView(ctx, W4, H3);
      let speed = 1;
      let sim = null;
      let sessionBest = 0;
      let ended = false;
      let phase = "run";
      let summaryTicks = 0;
      let summaryLines = [];
      let fastForward = false;
      let tickCount = 0;
      let lastRecordSfx = -99;
      let recordFlash = 0;
      let bannerText = "";
      let bannerSub = "";
      let bannerTicks = 0;
      const rings = [];
      const perf = { worstMs: 0, totalMs: 0, ticks: 0, worstSpeed: 1 };
      env.onScore(0);
      const hooks = {
        onDeath(u) {
          if (fastForward || speed > 2 || rings.length > 60) return;
          rings.push({ x: PHYS.ufoX, y: u.y, life: 18, max: 18, color: C.ufo });
        },
        onRecord(record) {
          if (record > sessionBest) {
            sessionBest = record;
            env.onScore(sessionBest);
            if (!fastForward) {
              recordFlash = 32;
              if (tickCount - lastRecordSfx > 8) {
                lastRecordSfx = tickCount;
                env.audio.play("evolve-record", (h) => h.seq([
                  { f: 880, type: "triangle", vol: 0.07 },
                  { f: 1318, type: "triangle", vol: 0.07 }
                ], 0.06));
              }
            }
          }
        },
        onGenerationEnd(stats) {
          if (fastForward) return;
          const cleared = stats.bestPipes >= GA.pipeCap;
          bannerText = `GENERATION ${stats.gen + 1}`;
          bannerSub = cleared ? `COURSE CLEARED: ${stats.survivors} MADE IT` : `LAST BEST: ${stats.bestPipes} PIPES`;
          bannerTicks = 100;
          if (speed <= 2) {
            env.audio.play("evolve-gen", (h) => h.tone({ f: 220, slideTo: 330, dur: 0.18, type: "triangle", vol: 0.06 }));
          }
        }
      };
      function newFlock(seed) {
        sim = createSim({ W: W4, H: H3, seed: seed ?? pickSeed(env.debug), hooks });
        phase = "run";
        summaryTicks = 0;
        rings.length = 0;
        bannerText = "GENERATION 1";
        bannerSub = "RANDOM BRAINS";
        bannerTicks = 120;
      }
      function enterSummary() {
        phase = "complete";
        summaryTicks = 0;
        const h = sim.history;
        const first10 = h.find((s) => s.bestPipes >= 10);
        const last = h[h.length - 1];
        summaryLines = [
          `${h.length} GENERATIONS OF 60 UFOS`,
          `FLOCK RECORD: ${sim.record} PIPES, GEN ${sim.recordGen}`,
          first10 ? `FIRST 10-PIPE FLIER: GEN ${first10.gen}` : "NO UFO REACHED 10 PIPES",
          `FINAL GEN: ${last.cleared10} OF 60 PASSED 10 PIPES`
        ];
        env.fx.burst(W4 / 2, 120, 40, C.amber, [1, 4], [30, 60]);
        env.fx.burst(W4 / 2, 120, 30, C.bloom, [1, 4], [30, 60]);
        env.audio.play("evolve-complete", (h2) => h2.seq([
          { f: 523, type: "triangle", vol: 0.08 },
          { f: 659, type: "triangle", vol: 0.08 },
          { f: 784, type: "triangle", vol: 0.08 },
          { f: 1046, type: "triangle", vol: 0.09 }
        ], 0.1));
      }
      function end() {
        if (ended) return;
        ended = true;
        env.onGameOver(sessionBest);
      }
      function setSpeed(m) {
        if (SPEEDS.includes(m)) speed = m;
      }
      function reset(seed) {
        newFlock(seed);
        env.audio.play("evolve-reset", (h) => h.tone({ f: 330, slideTo: 165, dur: 0.15, type: "triangle", vol: 0.06 }));
      }
      env.input.onKeyDown((e) => {
        if (ended) return;
        if (phase === "complete") {
          if (summaryTicks > SUMMARY_LOCKOUT) end();
          return;
        }
        const k = e.key;
        if (k === "Escape" || k === "q" || k === "Q") end();
        else if (k === "r" || k === "R") reset();
        else if (k >= "1" && k <= "4") setSpeed(SPEEDS[Number(k) - 1]);
      });
      const press = (x, y) => {
        if (ended) return;
        if (phase === "complete") {
          if (summaryTicks > SUMMARY_LOCKOUT) end();
          return;
        }
        for (const b of LAYOUT.speeds) if (hit(b, x, y)) return setSpeed(b.mult);
        if (hit(LAYOUT.reset, x, y)) return reset();
        if (hit(LAYOUT.end, x, y)) return end();
      };
      env.input.onClick(press);
      env.input.onTap(press);
      newFlock();
      const state = {
        get gen() {
          return sim.gen;
        },
        get alive() {
          return sim.alive;
        },
        get total() {
          return sim.ufos.length;
        },
        get genBestPipes() {
          return sim.pipesPassed;
        },
        get flockRecord() {
          return sim.record;
        },
        get allTimeBest() {
          return sessionBest;
        },
        get speed() {
          return speed;
        },
        get seed() {
          return sim.seed;
        },
        get phase() {
          return phase;
        },
        get history() {
          return sim.history.map((s) => ({ ...s }));
        },
        get perf() {
          return { worstMs: perf.worstMs, avgMs: perf.ticks ? perf.totalMs / perf.ticks : 0, ticks: perf.ticks, worstSpeed: perf.worstSpeed };
        },
        get leader() {
          const u = sim.leader();
          return u ? { y: u.y, out: u.out, flap: u.flap, inputs: [...u.inputs], hidden: [...u.hidden] } : null;
        }
      };
      env.expose(state);
      env.exposeActions({
        setSpeed,
        reset,
        end,
        resetPerf() {
          perf.worstMs = 0;
          perf.totalMs = 0;
          perf.ticks = 0;
        },
        // Simulate n whole generations synchronously (no drawing), for tests.
        runGenerations(n = 1) {
          fastForward = true;
          try {
            const target = sim.history.length + n;
            while (!sim.done && sim.history.length < target) sim.step();
          } finally {
            fastForward = false;
          }
          if (sim.done && phase === "run") enterSummary();
          return state.history;
        }
      });
      return {
        tick() {
          if (ended) return;
          const t0 = performance.now();
          tickCount++;
          if (phase === "run") {
            for (let i = 0; i < speed && !sim.done; i++) sim.step();
            if (sim.done) enterSummary();
          } else {
            summaryTicks++;
          }
          view.background(phase === "run" ? speed : 0);
          view.pipes(sim);
          view.rings(rings);
          const leader = sim.leader();
          view.flock(sim, leader);
          view.hud(sim, sessionBest, recordFlash);
          view.brain(leader);
          view.sparkline(sim.history);
          view.controls(speed);
          if (bannerTicks > 0 && phase === "run") {
            view.banner(bannerText, Math.min(1, bannerTicks / 40), bannerSub);
            bannerTicks--;
          }
          if (recordFlash > 0) recordFlash--;
          if (phase === "complete") {
            view.summary(summaryLines, sim, (summaryTicks >> 5) % 2 === 0);
            env.fx.updateAndDraw();
            if (summaryTicks >= SUMMARY_TICKS) {
              end();
              return;
            }
          }
          const dt = performance.now() - t0;
          perf.ticks++;
          perf.totalMs += dt;
          if (dt > perf.worstMs) {
            perf.worstMs = dt;
            perf.worstSpeed = speed;
          }
        }
      };
    }
  };

  // arcade/games/crossing/art.js
  var import_meta = {};
  var TAU = Math.PI * 2;
  var W = 800;
  var H = 500;
  var TS = 36;
  var COLS3 = 22;
  var OX = (W - COLS3 * TS) / 2;
  var GH = 62;
  var HUD_Y = GH + 11 * TS;
  var ROWS3 = 12;
  var rowTop = (r) => r === 0 ? 0 : GH + (r - 1) * TS;
  var rowCenter = (r) => r === 0 ? 44 : rowTop(r) + TS / 2;
  var colX = (c) => OX + c * TS + TS / 2;
  var PAL = {
    ink: "#2b2118",
    ink2: "#4a3a30",
    paper: "#f1e4c4",
    sand: "#e8d5b0",
    sandDark: "#d6bf93",
    sandLine: "#c4a977",
    shoulder: "#e0c99b",
    sage: "#9fb08a",
    sageDark: "#6f8560",
    sageLight: "#c3d0aa",
    terracotta: "#c8693f",
    redrock: "#a8401d",
    mustard: "#dcae45",
    asphalt: "#6a5f57",
    asphaltDark: "#5a5049",
    water: "#7aa6a6",
    waterLight: "#bcd9d2",
    waterDeep: "#648f90",
    wood: "#b98a5e",
    woodLight: "#d9b88a",
    weed: "#d8c28e",
    glass: "#cfe0dc",
    hud: "#3b2f38",
    hudDeep: "#241c24",
    skyTop: "#c9928a",
    skyMid: "#dc9f89",
    skyLow: "#eeb99a",
    sun: "#f4d9a6",
    butte: "#cf8a63",
    fruit: "#b8246a"
  };
  function mulberry323(a) {
    return function() {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hex(c) {
    const n = parseInt(c.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function mix(a, b, t) {
    const A = hex(a), B = hex(b);
    const m = A.map((v, i) => Math.round(v + (B[i] - v) * t));
    return `#${m.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  }
  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.ceil(w);
    c.height = Math.ceil(h);
    return c;
  }
  function inkStyle(c, w = 1.5) {
    c.lineWidth = w;
    c.strokeStyle = PAL.ink;
    c.lineJoin = "round";
    c.lineCap = "round";
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function fillStroke(c, fill) {
    c.fillStyle = fill;
    c.fill();
    c.stroke();
  }
  function poly(c, pts, fill) {
    c.beginPath();
    pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.closePath();
    fillStroke(c, fill);
  }
  function circle(c, x, y, r, fill) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    fillStroke(c, fill);
  }
  function wheel(c, x, y, r) {
    circle(c, x, y, r, PAL.ink2);
    c.lineWidth = 1;
    circle(c, x, y, r * 0.42, PAL.paper);
    c.lineWidth = 1.5;
  }
  var VEHICLE_COLORS = ["#c8693f", "#8fa57b", "#efe3c6", "#a8401d", "#7a9bab", "#dcae45", "#b9a07a"];
  var DRAW = {
    pickup(c, col) {
      const shade = mix(col, PAL.ink, 0.25);
      rr(c, 1, 11, 74, 11, 3);
      fillStroke(c, col);
      rr(c, 2, 6, 36, 6, 1.5);
      fillStroke(c, shade);
      poly(c, [[40, 11], [43, 3], [58, 3], [67, 11]], col);
      poly(c, [[45, 10], [46.5, 5], [57, 5], [62, 10]], PAL.glass);
      circle(c, 73, 15, 2, PAL.mustard);
      circle(c, 3, 15, 1.4, "#d5603a");
      wheel(c, 16, 22, 5.5);
      wheel(c, 60, 22, 5.5);
    },
    car(c, col) {
      rr(c, 1, 10, 52, 10, 4);
      fillStroke(c, col);
      poly(c, [[12, 10], [17, 2], [35, 2], [43, 10]], col);
      poly(c, [[17, 9], [19, 4.5], [33, 4.5], [38, 9]], PAL.glass);
      c.beginPath();
      c.moveTo(27, 4.5);
      c.lineTo(27, 9);
      c.stroke();
      circle(c, 51.5, 14, 1.8, PAL.mustard);
      circle(c, 2.5, 14, 1.4, "#d5603a");
      wheel(c, 13, 20, 5);
      wheel(c, 41, 20, 5);
    },
    rv(c, col) {
      rr(c, 1, 2, 94, 24, 3);
      fillStroke(c, PAL.paper);
      c.fillStyle = col;
      c.fillRect(2, 15, 92, 4);
      c.beginPath();
      c.moveTo(2, 15);
      c.lineTo(94, 15);
      c.moveTo(2, 19);
      c.lineTo(94, 19);
      c.lineWidth = 1;
      c.stroke();
      c.lineWidth = 1.5;
      for (const x of [9, 29, 49]) {
        rr(c, x, 6, 14, 7, 1.5);
        fillStroke(c, PAL.glass);
      }
      rr(c, 70, 7, 12, 18, 1.5);
      fillStroke(c, mix(PAL.paper, PAL.ink, 0.12));
      poly(c, [[95, 26], [95, 9], [103, 3], [115, 10], [119, 26]], PAL.paper);
      poly(c, [[100, 10], [104, 6], [112, 10], [112, 14], [100, 14]], PAL.glass);
      c.fillStyle = col;
      c.fillRect(96, 18, 22, 4);
      circle(c, 118, 20, 1.8, PAL.mustard);
      wheel(c, 24, 27, 6);
      wheel(c, 102, 27, 6);
    },
    semi(c, col) {
      const shade = mix(col, PAL.ink, 0.22);
      rr(c, 1, 3, 124, 22, 2);
      fillStroke(c, col);
      c.lineWidth = 1;
      for (let x = 21; x < 124; x += 20) {
        c.beginPath();
        c.moveTo(x, 4);
        c.lineTo(x, 24);
        c.stroke();
      }
      c.lineWidth = 1.5;
      c.fillStyle = PAL.paper;
      c.fillRect(8, 11, 108, 5);
      c.strokeRect(8, 11, 108, 5);
      c.fillStyle = shade;
      c.fillRect(8, 16, 108, 2);
      c.fillStyle = PAL.ink2;
      c.fillRect(125, 19, 6, 5);
      rr(c, 130, 9, 44, 16, 3);
      fillStroke(c, PAL.terracotta);
      poly(c, [[134, 9], [138, 2], [160, 2], [166, 9]], PAL.terracotta);
      poly(c, [[140, 8], [142, 4], [158, 4], [162, 8]], PAL.glass);
      c.fillStyle = PAL.ink2;
      c.fillRect(131, 0, 3, 9);
      circle(c, 172, 18, 2, PAL.mustard);
      wheel(c, 14, 26, 5.5);
      wheel(c, 30, 26, 5.5);
      wheel(c, 144, 26, 5.5);
      wheel(c, 160, 26, 5.5);
    }
  };
  var SIZES = { pickup: [76, 30], car: [54, 26], rv: [120, 34], semi: [176, 33] };
  var vehicleCache = /* @__PURE__ */ new Map();
  function makeVehicle(kind, color, dir) {
    const key = `${kind}|${color}|${dir}`;
    if (vehicleCache.has(key)) return vehicleCache.get(key);
    const [w, h] = SIZES[kind];
    const c = makeCanvas(w + 4, h + 4);
    const g = c.getContext("2d");
    if (dir < 0) {
      g.translate(c.width, 0);
      g.scale(-1, 1);
    }
    g.translate(2, 2);
    inkStyle(g);
    DRAW[kind](g, color);
    const spr = { c, w, h };
    vehicleCache.set(key, spr);
    return spr;
  }
  var platCache = /* @__PURE__ */ new Map();
  function makeLog(w, rng) {
    const key = `log|${w}`;
    if (platCache.has(key)) return platCache.get(key);
    const h = 26;
    const c = makeCanvas(w + 4, h + 4);
    const g = c.getContext("2d");
    g.translate(2, 2);
    inkStyle(g);
    rr(g, 1, 3, w - 2, 20, 10);
    fillStroke(g, PAL.wood);
    g.lineWidth = 1;
    g.strokeStyle = PAL.ink2;
    for (let i = 0; i < Math.max(3, w / 22); i++) {
      const x = 16 + rng() * (w - 44), y = 7 + rng() * 12, l = 8 + rng() * 14;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + l, y);
      g.stroke();
    }
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(w * (0.35 + rng() * 0.3), 13, 3, 2.2, 0, 0, TAU);
    g.stroke();
    inkStyle(g);
    g.beginPath();
    g.ellipse(9, 13, 5, 9, 0, 0, TAU);
    g.fillStyle = PAL.woodLight;
    g.fill();
    g.stroke();
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(9, 13, 2, 4.5, 0, 0, TAU);
    g.stroke();
    inkStyle(g);
    g.beginPath();
    g.ellipse(w - 9, 13, 5, 9, 0, 0, TAU);
    g.fillStyle = PAL.woodLight;
    g.fill();
    g.stroke();
    const bx = 24 + rng() * (w - 56);
    poly(g, [[bx, 4], [bx + 3, -1], [bx + 7, 4]], PAL.wood);
    const spr = { c, w, h };
    platCache.set(key, spr);
    return spr;
  }
  function makeRaft(w, rng) {
    const key = `raft|${w}`;
    if (platCache.has(key)) return platCache.get(key);
    const h = 32;
    const c = makeCanvas(w + 4, h + 4);
    const g = c.getContext("2d");
    g.translate(2, 2);
    inkStyle(g);
    const n = Math.max(2, Math.round(w / 28));
    const r = 14.5;
    const span = w - 2 * r - 2;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(3, 24);
    g.lineTo(w - 3, 22);
    g.moveTo(5, 28);
    g.lineTo(w - 6, 27);
    g.stroke();
    for (let i = 0; i < n; i++) {
      const cx2 = r + 1 + (n === 1 ? 0 : span * i / (n - 1));
      const cy2 = 15 + (i % 2 ? 1.5 : -1);
      inkStyle(g);
      g.beginPath();
      g.arc(cx2, cy2, r, 0, TAU);
      g.fillStyle = PAL.weed;
      g.fill();
      g.stroke();
      g.lineWidth = 1;
      for (let k = 0; k < 5; k++) {
        const a0 = rng() * TAU, rr0 = r * (0.35 + rng() * 0.45);
        g.beginPath();
        g.arc(cx2 + (rng() - 0.5) * 5, cy2 + (rng() - 0.5) * 5, rr0, a0, a0 + 1.4 + rng());
        g.stroke();
      }
    }
    const spr = { c, w, h };
    platCache.set(key, spr);
    return spr;
  }
  function makeWaterTile(seed) {
    const rng = mulberry323(seed);
    const tw = 120, th = TS;
    const c = makeCanvas(tw, th);
    const g = c.getContext("2d");
    g.strokeStyle = PAL.waterLight;
    g.lineWidth = 1.5;
    g.lineCap = "round";
    const marks = [[8, 9], [60, 12], [30, 26], [88, 27]];
    for (const [mx, my] of marks) {
      const x = mx + (rng() - 0.5) * 6, w = 14 + rng() * 8;
      g.beginPath();
      g.moveTo(x, my);
      g.quadraticCurveTo(x + w * 0.25, my - 3.5, x + w * 0.5, my);
      g.quadraticCurveTo(x + w * 0.75, my + 3.5, x + w, my);
      g.stroke();
    }
    return c;
  }
  function drawFruit2(c, x, y, s = 1) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    inkStyle(c);
    c.beginPath();
    c.ellipse(0, 7, 8, 5, 0, 0, TAU);
    c.fillStyle = PAL.sageLight;
    c.fill();
    c.stroke();
    c.beginPath();
    c.ellipse(0, -1, 7, 9, 0, 0, TAU);
    c.fillStyle = PAL.fruit;
    c.fill();
    c.stroke();
    c.lineWidth = 1;
    c.strokeStyle = PAL.paper;
    for (const [dx, dy] of [[-2, -3], [2, 0], [-1, 3], [3, -4]]) {
      c.beginPath();
      c.moveTo(dx, dy);
      c.lineTo(dx + 0.01, dy + 1.6);
      c.stroke();
    }
    c.restore();
  }
  function drawBoulder(c, x, y, w, h) {
    inkStyle(c);
    c.beginPath();
    c.moveTo(x - w / 2, y);
    c.quadraticCurveTo(x - w / 2, y - h, x - w * 0.1, y - h);
    c.quadraticCurveTo(x + w / 2, y - h, x + w / 2, y);
    c.closePath();
    c.fillStyle = "#c9b48f";
    c.fill();
    c.stroke();
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x - w * 0.15, y - h * 0.55);
    c.lineTo(x + w * 0.05, y - h * 0.45);
    c.stroke();
  }
  var FAUNA_URL = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxzeW1ib2wgaWQ9InJvYWRydW5uZXIiIHZpZXdCb3g9IjAgMCAxNzYgMTE1Ij48ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSgwIDEzKSI+PGcgc3R5bGU9Im9wYWNpdHk6Y2xhbXAoMCxjYWxjKDYgLSB2YXIoLS1mcmFtZSw2KSksMSkiPjxnIHN0eWxlPSJvcGFjaXR5OmNhbGMoMSAtIG1heCh2YXIoLS1mcmFtZSw2KSAtIDAsMCAtIHZhcigtLWZyYW1lLDYpKSkiPjxwYXRoIGQ9Ik05NCA1Nkw3NS40IDY1LjdMNzcuNSA5NC42TTc3LjUgOTQuNmwtNS41IDIuMk03Ny41IDk0LjZsLTMgNE03Ny41IDk0LjZsMS41IDQuNSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtvcGFjaXR5OnZhcigtLWlsbG8tZmFyLC41KSIvPjwvZz48ZyBzdHlsZT0ib3BhY2l0eTpjYWxjKDEgLSBtYXgodmFyKC0tZnJhbWUsNikgLSAxLDEgLSB2YXIoLS1mcmFtZSw2KSkpIj48cGF0aCBkPSJNOTQgNTZMNzMuOSA2Mi4yTDg4LjEgODcuNU04OC4xIDg3LjVsLTUuNSAyLjJNODguMSA4Ny41bC0zIDRNODguMSA4Ny41bDEuNSA0LjUiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7b3BhY2l0eTp2YXIoLS1pbGxvLWZhciwuNSkiLz48L2c+PGcgc3R5bGU9Im9wYWNpdHk6Y2FsYygxIC0gbWF4KHZhcigtLWZyYW1lLDYpIC0gMiwyIC0gdmFyKC0tZnJhbWUsNikpKSI+PHBhdGggZD0iTTk0IDU2TDc5LjggNzEuNEwxMDMuMyA4OC40TTEwMy4zIDg4LjRsLTUuNSAyLjJNMTAzLjMgODguNGwtMyA0TTEwMy4zIDg4LjRsMS41IDQuNSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtvcGFjaXR5OnZhcigtLWlsbG8tZmFyLC41KSIvPjwvZz48ZyBzdHlsZT0ib3BhY2l0eTpjYWxjKDEgLSBtYXgodmFyKC0tZnJhbWUsNikgLSAzLDMgLSB2YXIoLS1mcmFtZSw2KSkpIj48cGF0aCBkPSJNOTQgNTZMOTMuMyA3N0wxMTEgMTAwTTExMSAxMDBsOSAwTTExMSAxMDBsNy41IC0xLjZNMTExIDEwMGwtNiAuMyIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtvcGFjaXR5OnZhcigtLWlsbG8tZmFyLC41KSIvPjwvZz48ZyBzdHlsZT0ib3BhY2l0eTpjYWxjKDEgLSBtYXgodmFyKC0tZnJhbWUsNikgLSA0LDQgLSB2YXIoLS1mcmFtZSw2KSkpIj48cGF0aCBkPSJNOTQgNTZMODQuNSA3NC43TDk4LjcgMTAwTTk4LjcgMTAwbDkgME05OC43IDEwMGw3LjUgLTEuNk05OC43IDEwMGwtNiAuMyIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtvcGFjaXR5OnZhcigtLWlsbG8tZmFyLC41KSIvPjwvZz48ZyBzdHlsZT0ib3BhY2l0eTpjYWxjKDEgLSBtYXgodmFyKC0tZnJhbWUsNikgLSA1LDUgLSB2YXIoLS1mcmFtZSw2KSkpIj48cGF0aCBkPSJNOTQgNTZMODAgNzEuN0w4Ni40IDEwME04Ni40IDEwMGw5IDBNODYuNCAxMDBsNy41IC0xLjZNODYuNCAxMDBsLTYgLjMiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7b3BhY2l0eTp2YXIoLS1pbGxvLWZhciwuNSkiLz48L2c+PHBhdGggZD0iTTQyLjggNDAuNUMzNC43IDM5LjggMjQuNSAzOC43IDE4LjYgMzguMkMxMi43IDM3LjcgMTAuMSAzNyA3LjUgMzcuNUM0LjkgMzggMy40IDM5LjkgMy4zIDQxLjNDMy4xIDQyLjcgMy45IDQ1IDYuNiA0Ni4xQzkuMyA0Ny4xIDEzLjEgNDcgMTkuMiA0Ny43QzI1LjQgNDguNCAzNS40IDQ5LjIgNDMuNSA1MEM1MS41IDUwLjkgNjMuOCA1NCA2Ny43IDUyLjhDNzEuNiA1MS42IDcxLjIgNDQuOSA2NyA0Mi45QzYyLjkgNDAuOCA1MC45IDQxLjMgNDIuOCA0MC41WiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNjEuMyA0Ny4yTDE5LjEgNDNNMTQuMSAzNy45TDE0LjIgNDciIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTE0NiAxMS44QzE0NC45IDEwLjcgMTQxLjQgOS41IDE0MC40IDkuN0MxMzkuMyA5LjggMTM5LjIgMTIuOSAxMzguMSAxMi42QzEzNi45IDEyLjQgMTMyLjcgNy44IDEzMS43IDcuOEMxMzAuNyA3LjcgMTMxLjcgMTIuMyAxMzAuNiAxMi41QzEyOS40IDEyLjggMTIzLjcgOS40IDEyMi44IDkuN0MxMjIgOS45IDEyNS4zIDEzLjggMTI0LjQgMTQuNkMxMjMuNCAxNS40IDExNi4xIDE1IDExNS44IDE1LjlDMTE1LjQgMTYuOCAxMTguNyAyMC44IDEyMS43IDIxLjVDMTI0LjYgMjIuMiAxMzQgMjEuNCAxMzcuNyAyMC45QzE0MS4zIDIwLjMgMTQ3LjggMTguOCAxNDkgMTcuNkMxNTAuMSAxNi40IDE0Ny4yIDEyLjggMTQ2IDExLjhaIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik03Ni43IDM4LjdDODMgMzYuNiA5MC41IDM1LjIgOTYuNSAzMy44QzEwMi40IDMyLjQgMTA3LjcgMzEuNSAxMTIuMiAzMC4yQzExNi44IDI4LjggMTIwLjYgMjcuNSAxMjQgMjUuOEMxMjcuNCAyNC4yIDEyOS45IDIxLjggMTMyLjYgMjAuMkMxMzUuMyAxOC42IDEzNy44IDE2LjkgMTQwLjMgMTYuMkMxNDIuOSAxNS40IDE0NS42IDE1LjIgMTQ3LjggMTUuNkMxNTAgMTYuMSAxNTIuMyAxNy4zIDE1My41IDE4LjhDMTU0LjggMjAuMiAxNTUuNyAyMi40IDE1NS40IDI0LjFDMTU1LjEgMjUuOSAxNTMuOCAyNy44IDE1MS44IDI5LjRDMTQ5LjggMzEgMTQ2LjUgMzIuMSAxNDMuNiAzMy41QzE0MC42IDM0LjkgMTM3LjIgMzYgMTMzLjggMzcuN0MxMzAuNCAzOS4zIDEyNy4yIDQxLjEgMTIzLjIgNDMuNEMxMTkuMiA0NS43IDExNC4yIDQ5LjIgMTA5LjcgNTEuNEMxMDUuMiA1My42IDEwMC43IDU1LjcgOTYuMSA1Ni45QzkxLjUgNTggODYuNSA1OC40IDgyLjEgNTguM0M3Ny44IDU4LjIgNzMuNSA1Ny4zIDcwIDU2LjJDNjYuNCA1NSA2Mi40IDUyLjkgNjAuNiA1MS4zQzU4LjggNDkuNyA1Ni42IDQ4LjUgNTkuMiA0Ni40QzYxLjkgNDQuMyA3MC41IDQwLjggNzYuNyAzOC43WiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNMTAyLjYgMzUuOEM5Ny42IDM2LjIgOTIgMzcuNiA4Ni44IDM5QzgxLjUgNDAuMyA3NS43IDQyLjMgNzEuMSA0NC4xQzY2LjYgNDUuOCA1OS4xIDQ4LjQgNTkuNSA0OS40QzU5LjkgNTAuNCA2OC4yIDUwIDczLjUgNDkuOUM3OC45IDQ5LjkgODUuOSA0OS45IDkxLjUgNDkuMkM5Ny4xIDQ4LjQgMTAzLjEgNDcuNiAxMDcuMyA0NS41QzExMS41IDQzLjUgMTE3LjUgMzguNSAxMTYuNyAzNi45QzExNS45IDM1LjMgMTA3LjYgMzUuNSAxMDIuNiAzNS44WiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNODUuNyA0MC41TDkyLjEgNDEuMk05OC42IDM4LjNMMTA1IDM4LjVNNzYgNDRMODIuMyA0NS4xTTExMC4zIDM0LjNMMTE2LjcgMzMuOU0xMjAuMiAzMUwxMjYuMyAyOC44TTEyOC43IDI3TDEzNC4yIDIzLjZNOTMgNDQuNkw5OS40IDQ1TTgyLjIgNDcuN0w4OC42IDQ4LjQiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDpjYWxjKHZhcigtLWlsbG8tdywxLjYpICogMS4xNSk7c3Ryb2tlLWxpbmVjYXA6cm91bmQiLz48cGF0aCBkPSJNMTM2LjQgMzEuNWgwTTEyOS4yIDM2aDBNMTIyIDQwLjVoME0xMzAuOCAzMC45aDBNMTE2LjMgNDUuNGgwIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6Y2FsYyh2YXIoLS1pbGxvLXcsMS42KSAqIDEuMzUpO3N0cm9rZS1saW5lY2FwOnJvdW5kO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAyIC0gLjYpLDEpIi8+PHBhdGggZD0iTTE2MC43IDIwLjFDMTYzLjEgMjAuNSAxNjUuOCAyMS4yIDE2Ny44IDIyQzE2OS44IDIyLjggMTcyLjMgMjQuMyAxNzIuNSAyNC44QzE3Mi44IDI1LjQgMTcxLjIgMjUuMyAxNjkuMyAyNS41QzE2Ny4zIDI1LjcgMTYzLjUgMjUuOCAxNjEuMSAyNi4xQzE1OC43IDI2LjUgMTU2IDI4LjkgMTU0LjcgMjcuN0MxNTMuMyAyNi41IDE1Mi4xIDIwLjQgMTUzLjEgMTkuMUMxNTQuMSAxNy44IDE1OC4yIDE5LjYgMTYwLjcgMjAuMVoiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTEzNy42IDIxLjZhMi42IDEuMiA0LjUgMSAwIDUuMiAwLjRhMi42IDEuMiA0LjUgMSAwIC01LjIgLTAuNFoiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tZW1iZXIsI2Q0NDUyYSk7c3Ryb2tlOm5vbmU7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDMgLSAyKSwxKSIvPjxwYXRoIGQ9Ik0xNDIgMjEuNmEyLjIgMS4yIDQuNSAxIDAgNC40IDAuM2EyLjIgMS4yIDQuNSAxIDAgLTQuNCAtMC4zWiIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1sdXBpbmUsIzZhNGZjNCk7c3Ryb2tlOm5vbmU7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDMgLSAyKSwxKSIvPjxwYXRoIGQ9Ik0xNDUuNCAyMS44YTIuMSAyLjEgMCAxIDAgNC4yIDBhMi4xIDIuMSAwIDEgMCAtNC4yIDBaIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWV5ZSx2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKSk7c3Ryb2tlOm5vbmUiLz48ZyBzdHlsZT0ib3BhY2l0eTpjYWxjKDEgLSBtYXgodmFyKC0tZnJhbWUsNikgLSAwLDAgLSB2YXIoLS1mcmFtZSw2KSkpIj48cGF0aCBkPSJNOTQgNTZMOTMuMyA3N0wxMTEgMTAwTTExMSAxMDBsOSAwTTExMSAxMDBsNy41IC0xLjZNMTExIDEwMGwtNiAuMyIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48L2c+PGcgc3R5bGU9Im9wYWNpdHk6Y2FsYygxIC0gbWF4KHZhcigtLWZyYW1lLDYpIC0gMSwxIC0gdmFyKC0tZnJhbWUsNikpKSI+PHBhdGggZD0iTTk0IDU2TDg0LjUgNzQuN0w5OC43IDEwME05OC43IDEwMGw5IDBNOTguNyAxMDBsNy41IC0xLjZNOTguNyAxMDBsLTYgLjMiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PC9nPjxnIHN0eWxlPSJvcGFjaXR5OmNhbGMoMSAtIG1heCh2YXIoLS1mcmFtZSw2KSAtIDIsMiAtIHZhcigtLWZyYW1lLDYpKSkiPjxwYXRoIGQ9Ik05NCA1Nkw4MCA3MS43TDg2LjQgMTAwTTg2LjQgMTAwbDkgME04Ni40IDEwMGw3LjUgLTEuNk04Ni40IDEwMGwtNiAuMyIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48L2c+PGcgc3R5bGU9Im9wYWNpdHk6Y2FsYygxIC0gbWF4KHZhcigtLWZyYW1lLDYpIC0gMywzIC0gdmFyKC0tZnJhbWUsNikpKSI+PHBhdGggZD0iTTk0IDU2TDc1LjQgNjUuN0w3Ny41IDk0LjZNNzcuNSA5NC42bC01LjUgMi4yTTc3LjUgOTQuNmwtMyA0TTc3LjUgOTQuNmwxLjUgNC41IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjwvZz48ZyBzdHlsZT0ib3BhY2l0eTpjYWxjKDEgLSBtYXgodmFyKC0tZnJhbWUsNikgLSA0LDQgLSB2YXIoLS1mcmFtZSw2KSkpIj48cGF0aCBkPSJNOTQgNTZMNzMuOSA2Mi4yTDg4LjEgODcuNU04OC4xIDg3LjVsLTUuNSAyLjJNODguMSA4Ny41bC0zIDRNODguMSA4Ny41bDEuNSA0LjUiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PC9nPjxnIHN0eWxlPSJvcGFjaXR5OmNhbGMoMSAtIG1heCh2YXIoLS1mcmFtZSw2KSAtIDUsNSAtIHZhcigtLWZyYW1lLDYpKSkiPjxwYXRoIGQ9Ik05NCA1Nkw3OS44IDcxLjRMMTAzLjMgODguNE0xMDMuMyA4OC40bC01LjUgMi4yTTEwMy4zIDg4LjRsLTMgNE0xMDMuMyA4OC40bDEuNSA0LjUiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PC9nPjwvZz48ZyBzdHlsZT0ib3BhY2l0eTpjYWxjKDEgLSBtYXgodmFyKC0tZnJhbWUsNikgLSA2LDYgLSB2YXIoLS1mcmFtZSw2KSkpIj48cGF0aCBkPSJNOTQgNTZMODAuNyA3Mi4yTDg5IDEwME04OSAxMDBsOSAwTTg5IDEwMGw3LjUgLTEuNk04OSAxMDBsLTYgLjMiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7b3BhY2l0eTp2YXIoLS1pbGxvLWZhciwuNSkiLz48cGF0aCBkPSJNNDcuNiAzNy43QzQwLjcgMzMuNCAzMiAyNy44IDI3IDI0LjdDMjIgMjEuNiAyMCAxOS43IDE3LjUgMTlDMTUgMTguMyAxMi44IDE5LjMgMTIgMjAuNUMxMS4yIDIxLjcgMTAuOSAyNC4xIDEyLjggMjYuMkMxNC43IDI4LjQgMTguMSAzMC4xIDIzLjMgMzMuNEMyOC41IDM2LjggMzcgNDIuMSA0My45IDQ2LjVDNTAuNyA1MC45IDYwLjEgNTkuMyA2NC4yIDYwQzY4LjIgNjAuNyA3MC45IDU0LjUgNjguMSA1MC44QzY1LjMgNDcuMSA1NC40IDQyLjEgNDcuNiAzNy43WiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNjEgNTIuMUwyNS4zIDI5LjJNMjMuMiAyMi40TDE5LjEgMzAuNiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNMTMxLjYgLTcuOEMxMzAgLTguOSAxMjIuOCAtOS44IDEyMC45IC05LjRDMTE5IC05IDExOSAtNS4yIDExNy42IC01LjFDMTE2LjMgLTUgMTExLjYgLTkgMTEwLjYgLTguOUMxMDkuNiAtOC43IDExMS4yIC00LjQgMTEwLjQgLTRDMTA5LjUgLTMuNiAxMDQuNSAtNi40IDEwNCAtNkMxMDMuNSAtNS43IDEwNi43IC0yLjEgMTA2LjQgLTEuNEMxMDYuMSAtMC43IDEwMS43IC0xLjYgMTAxLjcgLTAuN0MxMDEuNyAwLjIgMTA0LjEgNC44IDEwNi40IDUuM0MxMDguNiA1LjggMTE0LjkgNCAxMTguNSAzLjFDMTIyIDIuMyAxMzEuMiAwLjUgMTMzIC0xQzEzNC43IC0yLjQgMTMzLjMgLTYuNiAxMzEuNiAtNy44WiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNzMuMyA0M0M3OC45IDM5LjUgODYgMzYuNSA5MS40IDMzLjhDOTYuOCAzMS4xIDEwMi4xIDI5LjQgMTA1LjkgMjYuOUMxMDkuNyAyNC40IDExMi4zIDIxLjkgMTE0LjIgMTlDMTE2LjIgMTYuMSAxMTYuMiAxMi4zIDExNy4zIDkuNEMxMTguNSA2LjQgMTE4LjkgMy40IDEyMS4zIDEuM0MxMjMuNiAtMC44IDEyOC42IC0zIDEzMS4zIC0zLjFDMTM0LjEgLTMuMiAxMzYuMyAtMC45IDEzNy42IDAuNkMxMzguOSAyLjIgMTM5LjYgNC40IDEzOS4xIDYuMUMxMzguNyA3LjkgMTM3LjEgOS43IDEzNS4xIDExLjFDMTMzLjIgMTIuNiAxMjguNiAxMi43IDEyNy4zIDE0LjhDMTI1LjkgMTYuOCAxMjguMSAyMC4xIDEyNyAyMy41QzEyNS45IDI3IDEyMy45IDMxLjUgMTIwLjggMzUuNkMxMTcuNyAzOS43IDExMi40IDQ0LjUgMTA4LjMgNDhDMTA0LjMgNTEuNCAxMDAuNCA1NC4yIDk2LjIgNTYuNEM5MiA1OC41IDg3LjIgNjAuMSA4MyA2MC45Qzc4LjcgNjEuOCA3NC40IDYxLjkgNzAuNiA2MS42QzY2LjggNjEuMyA2Mi41IDYwLjEgNjAuNCA1OUM1OC4zIDU3LjggNTUuOCA1Ny4xIDU4IDU0LjVDNjAuMSA1MS44IDY3LjcgNDYuNCA3My4zIDQzWiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNOTcuOSAzNC40QzkzLjEgMzUuOSA4OCAzOC41IDgzLjEgNDFDNzguMyA0My41IDczLjEgNDYuOCA2OSA0OS41QzY1IDUyLjIgNTguMiA1Ni41IDU4LjkgNTcuM0M1OS41IDU4LjIgNjcuNSA1NS45IDcyLjcgNTQuN0M3Ny45IDUzLjQgODQuNyA1MS45IDkwIDQ5LjlDOTUuNCA0Ny45IDEwMSA0NS44IDEwNC42IDQyLjhDMTA4LjIgMzkuOSAxMTMgMzMuNiAxMTEuOCAzMi4yQzExMC43IDMwLjggMTAyLjYgMzMgOTcuOSAzNC40WiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNODIuNSA0Mi43TDg4LjggNDJNOTQuNSAzNy43TDEwMC44IDM2LjVNNzMuOCA0OC4zTDgwLjIgNDhNMTA1IDMxLjNMMTExLjIgMjkuNE0xMTIuNyAyNC44TDExOC4xIDIxLjNNMTE3IDE2LjdMMTIxLjUgMTIuMk05MC41IDQ1LjFMOTYuOCA0NC4xTTgwLjcgNTAuNkw4NyA0OS44IiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6Y2FsYyh2YXIoLS1pbGxvLXcsMS42KSAqIDEuMTUpO3N0cm9rZS1saW5lY2FwOnJvdW5kIi8+PHBhdGggZD0iTTEyNS41IDE2LjRoME0xMjMgMjUuMmgwTTExOC41IDMzLjVoME0xMjEuNyAxOS42aDBNMTE0LjEgNDAuNWgwIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6Y2FsYyh2YXIoLS1pbGxvLXcsMS42KSAqIDEuMzUpO3N0cm9rZS1saW5lY2FwOnJvdW5kO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAyIC0gLjYpLDEpIi8+PHBhdGggZD0iTTE0NC42IDIuNEMxNDcuMSAzLjEgMTQ5LjcgMy45IDE1MS42IDQuOEMxNTMuNiA1LjcgMTU1LjkgNy40IDE1Ni4xIDhDMTU2LjMgOC42IDE1NC44IDguMyAxNTIuOCA4LjRDMTUwLjkgOC41IDE0Ny4xIDguMyAxNDQuNiA4LjVDMTQyLjIgOC43IDEzOS40IDEwLjkgMTM4LjEgOS42QzEzNi45IDguMyAxMzYuMSAyLjEgMTM3LjEgMC45QzEzOC4yIC0wLjMgMTQyLjIgMS44IDE0NC42IDIuNFoiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTEyMS41IDIuM2EyLjYgMS4yIDguNSAxIDAgNS4xIDAuOGEyLjYgMS4yIDguNSAxIDAgLTUuMSAtMC44WiIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1lbWJlciwjZDQ0NTJhKTtzdHJva2U6bm9uZTtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMyAtIDIpLDEpIi8+PHBhdGggZD0iTTEyNS45IDIuNmEyLjIgMS4yIDguNSAxIDAgNC40IDAuNmEyLjIgMS4yIDguNSAxIDAgLTQuNCAtMC42WiIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1sdXBpbmUsIzZhNGZjNCk7c3Ryb2tlOm5vbmU7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDMgLSAyKSwxKSIvPjxwYXRoIGQ9Ik0xMjkuMyAzLjJhMi4xIDIuMSAwIDEgMCA0LjIgMGEyLjEgMi4xIDAgMSAwIC00LjIgMFoiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tZXllLHZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpKTtzdHJva2U6bm9uZSIvPjxwYXRoIGQ9Ik05NCA1Nkw4NC42IDc0LjhMOTkgMTAwTTk5IDEwMGw5IDBNOTkgMTAwbDcuNSAtMS42TTk5IDEwMGwtNiAuMyIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48L2c+PGcgc3R5bGU9Im9wYWNpdHk6Y2FsYygxIC0gbWF4KHZhcigtLWZyYW1lLDYpIC0gNyw3IC0gdmFyKC0tZnJhbWUsNikpKSI+PHBhdGggZD0iTTk0IDU2TDgwLjcgNzIuMkw4OSAxMDBNODkgMTAwbDkgME04OSAxMDBsNy41IC0xLjZNODkgMTAwbC02IC4zIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO29wYWNpdHk6dmFyKC0taWxsby1mYXIsLjUpIi8+PHBhdGggZD0iTTU1LjEgMzIuN0M1MC40IDI2LjEgNDQuNCAxNy43IDQxIDEyLjlDMzcuNSA4LjEgMzYuMyA1LjcgMzQuMiA0LjFDMzIuMiAyLjUgMjkuOCAyLjUgMjguNiAzLjRDMjcuNCA0LjIgMjYuMiA2LjMgMjcuMiA5QzI4LjEgMTEuNyAzMC43IDE0LjYgMzQuMiAxOS42QzM3LjggMjQuNyA0My43IDMyLjggNDguNCAzOS40QzUzIDQ2LjEgNTguNyA1Ny40IDYyLjIgNTkuNkM2NS43IDYxLjggNzAuNCA1NyA2OS4yIDUyLjVDNjguMSA0OCA1OS44IDM5LjMgNTUuMSAzMi43WiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNjIuMiA1MS4xTDM3LjcgMTYuNE0zOC4zIDkuNEwzMS40IDE1LjQiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTEzMS42IC03LjhDMTMwIC04LjkgMTIyLjggLTkuOCAxMjAuOSAtOS40QzExOSAtOSAxMTkgLTUuMiAxMTcuNiAtNS4xQzExNi4zIC01IDExMS42IC05IDExMC42IC04LjlDMTA5LjYgLTguNyAxMTEuMiAtNC40IDExMC40IC00QzEwOS41IC0zLjYgMTA0LjUgLTYuNCAxMDQgLTZDMTAzLjUgLTUuNyAxMDYuNyAtMi4xIDEwNi40IC0xLjRDMTA2LjEgLTAuNyAxMDEuNyAtMS42IDEwMS43IC0wLjdDMTAxLjcgMC4yIDEwNC4xIDQuOCAxMDYuNCA1LjNDMTA4LjYgNS44IDExNC45IDQgMTE4LjUgMy4xQzEyMiAyLjMgMTMxLjIgMC41IDEzMyAtMUMxMzQuNyAtMi40IDEzMy4zIC02LjYgMTMxLjYgLTcuOFoiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTczLjMgNDNDNzguOSAzOS41IDg2IDM2LjUgOTEuNCAzMy44Qzk2LjggMzEuMSAxMDIuMSAyOS40IDEwNS45IDI2LjlDMTA5LjcgMjQuNCAxMTIuMyAyMS45IDExNC4yIDE5QzExNi4yIDE2LjEgMTE2LjIgMTIuMyAxMTcuMyA5LjRDMTE4LjUgNi40IDExOC45IDMuNCAxMjEuMyAxLjNDMTIzLjYgLTAuOCAxMjguNiAtMyAxMzEuMyAtMy4xQzEzNC4xIC0zLjIgMTM2LjMgLTAuOSAxMzcuNiAwLjZDMTM4LjkgMi4yIDEzOS42IDQuNCAxMzkuMSA2LjFDMTM4LjcgNy45IDEzNy4xIDkuNyAxMzUuMSAxMS4xQzEzMy4yIDEyLjYgMTI4LjYgMTIuNyAxMjcuMyAxNC44QzEyNS45IDE2LjggMTI4LjEgMjAuMSAxMjcgMjMuNUMxMjUuOSAyNyAxMjMuOSAzMS41IDEyMC44IDM1LjZDMTE3LjcgMzkuNyAxMTIuNCA0NC41IDEwOC4zIDQ4QzEwNC4zIDUxLjQgMTAwLjQgNTQuMiA5Ni4yIDU2LjRDOTIgNTguNSA4Ny4yIDYwLjEgODMgNjAuOUM3OC43IDYxLjggNzQuNCA2MS45IDcwLjYgNjEuNkM2Ni44IDYxLjMgNjIuNSA2MC4xIDYwLjQgNTlDNTguMyA1Ny44IDU1LjggNTcuMSA1OCA1NC41QzYwLjEgNTEuOCA2Ny43IDQ2LjQgNzMuMyA0M1oiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTk3LjkgMzQuNEM5My4xIDM1LjkgODggMzguNSA4My4xIDQxQzc4LjMgNDMuNSA3My4xIDQ2LjggNjkgNDkuNUM2NSA1Mi4yIDU4LjIgNTYuNSA1OC45IDU3LjNDNTkuNSA1OC4yIDY3LjUgNTUuOSA3Mi43IDU0LjdDNzcuOSA1My40IDg0LjcgNTEuOSA5MCA0OS45Qzk1LjQgNDcuOSAxMDEgNDUuOCAxMDQuNiA0Mi44QzEwOC4yIDM5LjkgMTEzIDMzLjYgMTExLjggMzIuMkMxMTAuNyAzMC44IDEwMi42IDMzIDk3LjkgMzQuNFoiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTgyLjUgNDIuN0w4OC44IDQyTTk0LjUgMzcuN0wxMDAuOCAzNi41TTczLjggNDguM0w4MC4yIDQ4TTEwNSAzMS4zTDExMS4yIDI5LjRNMTEyLjcgMjQuOEwxMTguMSAyMS4zTTExNyAxNi43TDEyMS41IDEyLjJNOTAuNSA0NS4xTDk2LjggNDQuMU04MC43IDUwLjZMODcgNDkuOCIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOmNhbGModmFyKC0taWxsby13LDEuNikgKiAxLjE1KTtzdHJva2UtbGluZWNhcDpyb3VuZCIvPjxwYXRoIGQ9Ik0xMjUuNSAxNi40aDBNMTIzIDI1LjJoME0xMTguNSAzMy41aDBNMTIxLjcgMTkuNmgwTTExNC4xIDQwLjVoMCIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOmNhbGModmFyKC0taWxsby13LDEuNikgKiAxLjM1KTtzdHJva2UtbGluZWNhcDpyb3VuZDtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMiAtIC42KSwxKSIvPjxwYXRoIGQ9Ik0xNDQuNiAyLjRDMTQ3LjEgMy4xIDE0OS43IDMuOSAxNTEuNiA0LjhDMTUzLjYgNS43IDE1NS45IDcuNCAxNTYuMSA4QzE1Ni4zIDguNiAxNTQuOCA4LjMgMTUyLjggOC40QzE1MC45IDguNSAxNDcuMSA4LjMgMTQ0LjYgOC41QzE0Mi4yIDguNyAxMzkuNCAxMC45IDEzOC4xIDkuNkMxMzYuOSA4LjMgMTM2LjEgMi4xIDEzNy4xIDAuOUMxMzguMiAtMC4zIDE0Mi4yIDEuOCAxNDQuNiAyLjRaIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0xMjEuNSAyLjNhMi42IDEuMiA4LjUgMSAwIDUuMSAwLjhhMi42IDEuMiA4LjUgMSAwIC01LjEgLTAuOFoiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tZW1iZXIsI2Q0NDUyYSk7c3Ryb2tlOm5vbmU7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDMgLSAyKSwxKSIvPjxwYXRoIGQ9Ik0xMjUuOSAyLjZhMi4yIDEuMiA4LjUgMSAwIDQuNCAwLjZhMi4yIDEuMiA4LjUgMSAwIC00LjQgLTAuNloiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tbHVwaW5lLCM2YTRmYzQpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNMTI5LjMgMy4yYTIuMSAyLjEgMCAxIDAgNC4yIDBhMi4xIDIuMSAwIDEgMCAtNC4yIDBaIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWV5ZSx2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKSk7c3Ryb2tlOm5vbmUiLz48cGF0aCBkPSJNOTQgNTZMODQuNiA3NC44TDk5IDEwME05OSAxMDBsOSAwTTk5IDEwMGw3LjUgLTEuNk05OSAxMDBsLTYgLjMiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PC9nPjwvZz48L3N5bWJvbD48c3ltYm9sIGlkPSJiaXJkIiB2aWV3Qm94PSIwIDAgNDQgMTYiPjxwYXRoIGQ9Ik0xNiA1LjJDMTQuMiA0LjEgMTIuMyAyLjggMTAuNSAyLjJDOC43IDEuNiA2LjcgMS4yIDUgMS40QzMuMyAxLjYgMC41IDMuMyAwLjYgMy42QzAuNyAzLjkgMy44IDMuMSA1LjQgMy4zQzcuMSAzLjUgOC43IDMuOCAxMC41IDQuNkMxMi4zIDUuNCAxNC4yIDYuOSAxNiA4QzE3LjggOS4xIDIwLjIgMTAuOSAyMSAxMUMyMS44IDExLjEgMjEuOCA5LjggMjEgOC44QzIwLjIgNy44IDE3LjggNi4zIDE2IDUuMloiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZTpub25lIi8+PHBhdGggZD0iTTI4IDUuMkMyOS44IDQuMSAzMS43IDIuOCAzMy41IDIuMkMzNS4zIDEuNiAzNy40IDEuMiAzOSAxLjRDNDAuNiAxLjYgNDMuNSAzLjMgNDMuNCAzLjZDNDMuMyAzLjkgNDAuMiAzLjEgMzguNiAzLjNDMzcgMy41IDM1LjMgMy44IDMzLjUgNC42QzMxLjcgNS40IDI5LjggNi45IDI4IDhDMjYuMiA5LjEgMjMuOCAxMC45IDIzIDExQzIyLjIgMTEuMSAyMi4yIDkuOCAyMyA4LjhDMjMuOCA3LjggMjYuMiA2LjMgMjggNS4yWiIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlOm5vbmUiLz48cGF0aCBkPSJNMTguNCA5LjlhMy42IDEuOSAtNCAxIDAgNy4yIC0wLjVhMy42IDEuOSAtNCAxIDAgLTcuMiAwLjVaTTI0IDguOWExLjYgMS40IDAgMSAwIDMuMiAwYTEuNiAxLjQgMCAxIDAgLTMuMiAwWiIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlOm5vbmUiLz48L3N5bWJvbD48c3ltYm9sIGlkPSJoYXdrIiB2aWV3Qm94PSIwIDAgMTMyIDg0Ij48cGF0aCBkPSJNNTcgNjBDNTUuNyA2Mi44IDUzLjUgNjYuNiA1My41IDY5QzUzLjUgNzEuNCA1NC45IDczLjMgNTcgNzQuNUM1OS4xIDc1LjcgNjMgNzYgNjYgNzZDNjkgNzYgNzIuOSA3NS43IDc1IDc0LjVDNzcuMSA3My4zIDc4LjUgNzEuNCA3OC41IDY5Qzc4LjUgNjYuNiA3Ni4zIDYyLjggNzUgNjBDNzMuNyA1Ny4yIDcyLjggNTMuMyA3MC41IDUyQzY4LjIgNTAuNyA2My44IDUwLjcgNjEuNSA1MkM1OS4yIDUzLjMgNTguMyA1Ny4yIDU3IDYwWiIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1mcnVpdCwjYjgyNDZhKTtzdHJva2U6bm9uZTtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMyAtIDIpLDEpIi8+PHBhdGggZD0iTTU3IDYwQzU1LjcgNjIuOCA1My41IDY2LjYgNTMuNSA2OUM1My41IDcxLjQgNTQuOSA3My4zIDU3IDc0LjVDNTkuMSA3NS43IDYzIDc2IDY2IDc2QzY5IDc2IDcyLjkgNzUuNyA3NSA3NC41Qzc3LjEgNzMuMyA3OC41IDcxLjQgNzguNSA2OUM3OC41IDY2LjYgNzYuMyA2Mi44IDc1IDYwQzczLjcgNTcuMiA3Mi44IDUzLjMgNzAuNSA1MkM2OC4yIDUwLjcgNjMuOCA1MC43IDYxLjUgNTJDNTkuMiA1My4zIDU4LjMgNTcuMiA1NyA2MFoiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTQ4IDE5LjVDNDMuOSAxOC41IDM2LjIgMTggMzIgMThDMjcuOCAxOCAyMS40IDE4LjkgMTggMTkuNUMxNC42IDIwLjEgMTAuMiAyMS40IDggMjIuNUM1LjggMjMuNiAyLjggMjYuMSAyLjUgMjdDMi4yIDI3LjkgNi4xIDI4LjMgNiAyOUM1LjkgMjkuNyAxLjkgMzEuNSAyIDMyLjJDMi4xIDMyLjkgNi43IDMyLjkgNyAzMy42QzcuMyAzNC4zIDMuNiAzNi40IDQgMzdDNC40IDM3LjYgOC45IDM3LjIgOS41IDM3LjhDMTAuMSAzOC40IDcuNCA0MC44IDggNDEuNUM4LjYgNDIuMiAxMS43IDQyLjEgMTQgNDIuNUMxNi4zIDQyLjkgMjAuOSA0NC4xIDI0IDQ0LjVDMjcuMSA0NC45IDMyLjYgNDQuOSAzNiA0NUMzOS40IDQ1LjEgNDQuNiA0NS41IDQ4IDQ1LjVDNTEuNCA0NS41IDU4LjIgNDcuOSA2MCA0NUM2MS44IDQyLjEgNjIuNyAyOC42IDYxIDI1QzU5LjMgMjEuNCA1Mi4xIDIwLjUgNDggMTkuNVoiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTg0IDE5LjVDODguMSAxOC41IDk1LjggMTggMTAwIDE4QzEwNC4yIDE4IDExMC42IDE4LjkgMTE0IDE5LjVDMTE3LjQgMjAuMSAxMjEuOCAyMS40IDEyNCAyMi41QzEyNi4yIDIzLjYgMTI5LjIgMjYuMSAxMjkuNSAyN0MxMjkuOCAyNy45IDEyNS45IDI4LjMgMTI2IDI5QzEyNi4xIDI5LjcgMTMwLjEgMzEuNSAxMzAgMzIuMkMxMjkuOSAzMi45IDEyNS4zIDMyLjkgMTI1IDMzLjZDMTI0LjcgMzQuMyAxMjguNCAzNi40IDEyOCAzN0MxMjcuNiAzNy42IDEyMy4xIDM3LjIgMTIyLjUgMzcuOEMxMjEuOSAzOC40IDEyNC42IDQwLjggMTI0IDQxLjVDMTIzLjQgNDIuMiAxMjAuMyA0Mi4xIDExOCA0Mi41QzExNS43IDQyLjkgMTExLjEgNDQuMSAxMDggNDQuNUMxMDQuOSA0NC45IDk5LjQgNDQuOSA5NiA0NUM5Mi42IDQ1LjEgODcuNCA0NS41IDg0IDQ1LjVDODAuNiA0NS41IDczLjggNDcuOSA3MiA0NUM3MC4yIDQyLjEgNjkuMyAyOC42IDcxIDI1QzcyLjcgMjEuNCA3OS45IDIwLjUgODQgMTkuNVoiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTU4IDMyQzQ0IDI5IDI4IDI5IDE2IDMyTTE1IDMzLjVMNyAzMS41TTE2IDM1LjVMOCAzNS41TTE4IDM3LjVMMTIgMzkiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTc0IDMyQzg4IDI5IDEwNCAyOSAxMTYgMzJNMTE3IDMzLjVMMTI1IDMxLjVNMTE2IDM1LjVMMTI0IDM1LjVNMTE0IDM3LjVMMTIwIDM5IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik03MC4yIDE3QzcxLjMgMTkuNSA3Mi4xIDIzLjggNzIuNCAyOEM3Mi43IDMyLjIgNzIuNCAzNy43IDcyIDQyQzcxLjYgNDYuMyA3MSA1MS41IDcwIDU0QzY5IDU2LjUgNjcuMyA1NyA2NiA1N0M2NC43IDU3IDYzIDU2LjUgNjIgNTRDNjEgNTEuNSA2MC40IDQ2LjMgNjAgNDJDNTkuNiAzNy43IDU5LjMgMzIuMiA1OS42IDI4QzU5LjkgMjMuOCA2MC43IDE5LjUgNjEuOCAxN0M2Mi45IDE0LjUgNjQuNiAxMyA2NiAxM0M2Ny40IDEzIDY5LjEgMTQuNSA3MC4yIDE3WiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNjYgMTMuOGEzLjQgNC4yIDkwIDEgMCAwIDYuOGEzLjQgNC4yIDkwIDEgMCAwIC02LjhaIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjwvc3ltYm9sPjxzeW1ib2wgaWQ9Imh1bW1pbmdiaXJkIiB2aWV3Qm94PSIwIDAgNjIgNTQiPjxwYXRoIGQ9Ik0xMyA0NkMxMi4yIDQ3LjIgMTUuNiA0OC43IDE2LjQgNDlDMTcuMiA0OS4zIDE5LjUgNTAuMiAyMC42IDQ5LjRDMjEuNyA0OC42IDI3IDQxLjkgMjcuNCA0MC42QzI3LjggMzkuMyAyNS45IDM2IDI0LjUgMzYuNUMyMy4xIDM3IDEzLjggNDQuOCAxMyA0NloiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTE4IDQyLjRMMTUgNDcuNE0yMS40IDQyTDE5IDQ4LjgiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTQxIDE2LjRMNTguNSAxMy42IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik00MS4yIDE4LjZDNDEgMTkuOSA0MC4yIDIxLjMgMzkuNiAyM0MzOSAyNC43IDM4LjcgMjYuOSAzNy42IDI5QzM2LjUgMzEuMSAzNC44IDMzLjUgMzMgMzUuNEMzMS4yIDM3LjMgMjguNyAzOS44IDI3IDQwLjZDMjUuMyA0MS40IDIzLjUgNDAuOSAyMi42IDQwQzIxLjcgMzkuMSAyMS4yIDM3IDIxLjQgMzVDMjEuNiAzMyAyMi45IDMwLjMgMjQgMjhDMjUuMSAyNS43IDI2LjggMjMuMSAyOCAyMUMyOS4yIDE4LjkgMjkuOSAxNyAzMSAxNS42QzMyLjEgMTQuMiAzMy40IDEyLjkgMzQuNiAxMi40QzM1LjggMTEuOSAzNy4yIDEyIDM4LjIgMTIuNEMzOS4yIDEyLjggNDAuMSAxNCA0MC42IDE1QzQxLjEgMTYgNDEuNCAxNy4zIDQxLjIgMTguNloiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTQwLjIgMjIuNkMzOS42IDIzLjkgMzguMyAyNi4yIDM3LjYgMjYuMkMzNi45IDI2LjIgMzUuOCAyMy44IDM1LjggMjIuNkMzNS44IDIxLjQgMzYuNSAxOS41IDM3LjQgMTguOEMzOC4zIDE4LjEgNDAuNSAxNy42IDQxIDE4LjJDNDEuNSAxOC44IDQwLjggMjEuMyA0MC4yIDIyLjZaIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWZydWl0LCNiODI0NmEpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNMzYuNSAxNS44YTEuMSAxLjEgMCAxIDAgMi4yIDBhMS4xIDEuMSAwIDEgMCAtMi4yIDBaIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWV5ZSx2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKSk7c3Ryb2tlOm5vbmUiLz48L3N5bWJvbD48c3ltYm9sIGlkPSJodW1taW5nYmlyZC13aW5nIiB2aWV3Qm94PSIwIDAgNjIgNTQiPjxwYXRoIGQ9Ik0yNSAxNC41QzIzIDEyLjYgMTguNSA5LjQgMTYgOEMxMy41IDYuNiA3LjQgMy44IDYuNSA0LjJDNS42IDQuNiA4LjIgOS4yIDkuNSAxMUMxMC44IDEyLjggMTQuNCAxNi4zIDE2LjUgMThDMTguNiAxOS43IDIzLjEgMjMuNCAyNSAyNEMyNi45IDI0LjYgMzEgMjMuOCAzMSAyMi41QzMxIDIxLjIgMjcgMTYuNCAyNSAxNC41WiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNMjcgMjAuNUwxMyA5LjVNMjYgMjIuNUwxNS41IDE0LjUiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PC9zeW1ib2w+PC9zdmc+DQo=";
  var DESERT_URL = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxzeW1ib2wgaWQ9InNhZ3Vhcm8iIHZpZXdCb3g9IjAgMCAyMzIgNTM0Ij48cGF0aCBkPSJNOTQgNTIwTDkzLjkgNDc5LjZMOTMuOCA0MzkuMkw5My44IDM5OC44TDkzLjggMzU4LjRMOTMuOCAzMThDNzAuNyAzMjAgMzQuOCAzMTYuNCAzNC44IDI3OEwzNC44IDE5M0ExNyAxNyAwIDAgMSA2OC44IDE5M0w2OC44IDI2OC40QzY4LjggMjg0LjQgODEuMiAyODYgOTMuOSAyODZMOTQuMiAyNDJMOTQuNCAxOThMOTQuOCAxNTRMOTUuMyAxMTBMOTUuOCA2NkEyNi42IDI2IDAgMCAxIDE0OSA2NkwxNDkgMTA3LjVMMTQ5IDE0OUwxNDguOSAxOTAuNUwxNDguOCAyMzJDMTYwLjggMjMyIDE3Mi42IDIzMC41IDE3Mi42IDIxNS41TDE3Mi42IDE0MkExNiAxNiAwIDAgMSAyMDQuNiAxNDJMMjA0LjYgMjI0LjVDMjA0LjYgMjYwLjUgMTcwLjYgMjY0IDE0OC42IDI2MkwxNDguNCAzMDVMMTQ4IDM0OEwxNDcuNiAzOTFMMTQ3LjEgNDM0TDE0Ni41IDQ3N0wxNDYgNTIwIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik05NC43IDUxN0w5OC4yIDY2UTk4LjIgNTguNCAxMTcuNiA0Mi41TTEwMC41IDUxN0wxMDMuNyA2NlExMDMuNyA0OS41IDExOC43IDQyLjVNMTA5LjQgNTE3TDExMi4zIDY2UTExMi4zIDQzLjYgMTIwLjUgNDIuNU0xMjAgNTE3TDEyMi41IDY2UTEyMi41IDQxLjUgMTIyLjUgNDIuNU0xMzAuNiA1MTdMMTMyLjcgNjZRMTMyLjcgNDMuNiAxMjQuNSA0Mi41TTEzOS41IDUxN0wxNDEuMyA2NlExNDEuMyA0OS41IDEyNi4zIDQyLjVNMTQ1LjMgNTE3TDE0Ni44IDY2UTE0Ni44IDU4LjQgMTI3LjQgNDIuNU0zOC4xIDI3Ni40TDM4LjEgMTkzUTM4LjEgMTg0LjUgNDkuMSAxNzguNU01MS44IDI3Ni40TDUxLjggMTkzUTUxLjggMTc3LjUgNTEuOCAxNzguNU02NS42IDI3Ni40TDY1LjYgMTkzUTY1LjYgMTg0LjUgNTQuNiAxNzguNU0xNzUuNyAyMjNMMTc1LjcgMTQyUTE3NS43IDEzNC4xIDE4Ni4xIDEyOC41TTE4OC42IDIyM0wxODguNiAxNDJRMTg4LjYgMTI3LjUgMTg4LjYgMTI4LjVNMjAxLjYgMjIzTDIwMS42IDE0MlEyMDEuNiAxMzQuMSAxOTEuMiAxMjguNSIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNOTguMSA3MmgwTTk4IDkxaDBNOTcuOCAxMTBoME05Ny43IDEyOWgwTTk3LjUgMTQ4aDBNOTcuNCAxNjdoME05Ny4yIDE4NmgwTTk3LjEgMjA1aDBNOTYuOSAyMjRoME05Ni44IDI0M2gwTTk2LjYgMjYyaDBNOTYuNSAyODFoME05Ni40IDMwMGgwTTk2LjIgMzE5aDBNOTYuMSAzMzhoME05NS45IDM1N2gwTTk1LjggMzc2aDBNOTUuNiAzOTVoME05NS41IDQxNGgwTTk1LjMgNDMzaDBNOTUuMiA0NTJoME05NSA0NzFoME05NC45IDQ5MGgwTTk0LjcgNTA5aDBNMTAzLjcgNjkuNWgwTTEwMy42IDg2LjVoME0xMDMuNCAxMDMuNWgwTTEwMy4zIDEyMC41aDBNMTAzLjIgMTM3LjVoME0xMDMuMSAxNTQuNWgwTTEwMi45IDE3MS41aDBNMTAyLjggMTg4LjVoME0xMDIuNyAyMDUuNWgwTTEwMi42IDIyMi41aDBNMTAyLjUgMjM5LjVoME0xMDIuMyAyNTYuNWgwTTEwMi4yIDI3My41aDBNMTAyLjEgMjkwLjVoME0xMDIgMzA3LjVoME0xMDEuOCAzMjQuNWgwTTEwMS43IDM0MS41aDBNMTAxLjYgMzU4LjVoME0xMDEuNSAzNzUuNWgwTTEwMS40IDM5Mi41aDBNMTAxLjIgNDA5LjVoME0xMDEuMSA0MjYuNWgwTTEwMSA0NDMuNWgwTTEwMC45IDQ2MC41aDBNMTAwLjcgNDc3LjVoME0xMDAuNiA0OTQuNWgwTTEwMC41IDUxMS41aDBNMTEyLjIgNzMuMWgwTTExMi4xIDg4LjFoME0xMTIgMTAzLjFoME0xMTEuOSAxMTguMWgwTTExMS44IDEzMy4xaDBNMTExLjggMTQ4LjFoME0xMTEuNyAxNjMuMWgwTTExMS42IDE3OC4xaDBNMTExLjUgMTkzLjFoME0xMTEuNCAyMDguMWgwTTExMS4zIDIyMy4xaDBNMTExLjIgMjM4LjFoME0xMTEuMSAyNTMuMWgwTTExMSAyNjguMWgwTTExMC45IDI4My4xaDBNMTEwLjggMjk4LjFoME0xMTAuNyAzMTMuMWgwTTExMC42IDMyOC4xaDBNMTEwLjUgMzQzLjFoME0xMTAuNCAzNTguMWgwTTExMC4zIDM3My4xaDBNMTEwLjIgMzg4LjFoME0xMTAuMSA0MDMuMWgwTTExMCA0MTguMWgwTTEwOS45IDQzMy4xaDBNMTA5LjggNDQ4LjFoME0xMDkuNyA0NjMuMWgwTTEwOS42IDQ3OC4xaDBNMTA5LjUgNDkzLjFoME0xMDkuNCA1MDguMWgwTTEyMi41IDY5LjdoME0xMjIuNCA4Mi43aDBNMTIyLjMgOTUuN2gwTTEyMi4zIDEwOC43aDBNMTIyLjIgMTIxLjdoME0xMjIuMSAxMzQuN2gwTTEyMiAxNDcuN2gwTTEyMiAxNjAuN2gwTTEyMS45IDE3My43aDBNMTIxLjggMTg2LjdoME0xMjEuOCAxOTkuN2gwTTEyMS43IDIxMi43aDBNMTIxLjYgMjI1LjdoME0xMjEuNSAyMzguN2gwTTEyMS41IDI1MS43aDBNMTIxLjQgMjY0LjdoME0xMjEuMyAyNzcuN2gwTTEyMS4zIDI5MC43aDBNMTIxLjIgMzAzLjdoME0xMjEuMSAzMTYuN2gwTTEyMSAzMjkuN2gwTTEyMSAzNDIuN2gwTTEyMC45IDM1NS43aDBNMTIwLjggMzY4LjdoME0xMjAuNyAzODEuN2gwTTEyMC43IDM5NC43aDBNMTIwLjYgNDA3LjdoME0xMjAuNSA0MjAuN2gwTTEyMC41IDQzMy43aDBNMTIwLjQgNDQ2LjdoME0xMjAuMyA0NTkuN2gwTTEyMC4yIDQ3Mi43aDBNMTIwLjIgNDg1LjdoME0xMjAuMSA0OTguN2gwTTEyMCA1MTEuN2gwTTEzMi43IDY4LjloME0xMzIuNiA4My45aDBNMTMyLjYgOTguOWgwTTEzMi41IDExMy45aDBNMTMyLjQgMTI4LjloME0xMzIuNCAxNDMuOWgwTTEzMi4zIDE1OC45aDBNMTMyLjIgMTczLjloME0xMzIuMSAxODguOWgwTTEzMi4xIDIwMy45aDBNMTMyIDIxOC45aDBNMTMxLjkgMjMzLjloME0xMzEuOSAyNDguOWgwTTEzMS44IDI2My45aDBNMTMxLjcgMjc4LjloME0xMzEuNyAyOTMuOWgwTTEzMS42IDMwOC45aDBNMTMxLjUgMzIzLjloME0xMzEuNSAzMzguOWgwTTEzMS40IDM1My45aDBNMTMxLjMgMzY4LjloME0xMzEuMiAzODMuOWgwTTEzMS4yIDM5OC45aDBNMTMxLjEgNDEzLjloME0xMzEgNDI4LjloME0xMzEgNDQzLjloME0xMzAuOSA0NTguOWgwTTEzMC44IDQ3My45aDBNMTMwLjggNDg4LjloME0xMzAuNyA1MDMuOWgwTTE0MS4zIDc0aDBNMTQxLjIgOTFoME0xNDEuMSAxMDhoME0xNDEuMSAxMjVoME0xNDEgMTQyaDBNMTQwLjkgMTU5aDBNMTQwLjkgMTc2aDBNMTQwLjggMTkzaDBNMTQwLjcgMjEwaDBNMTQwLjcgMjI3aDBNMTQwLjYgMjQ0aDBNMTQwLjUgMjYxaDBNMTQwLjUgMjc4aDBNMTQwLjQgMjk1aDBNMTQwLjMgMzEyaDBNMTQwLjMgMzI5aDBNMTQwLjIgMzQ2aDBNMTQwLjEgMzYzaDBNMTQwLjEgMzgwaDBNMTQwIDM5N2gwTTEzOS45IDQxNGgwTTEzOS45IDQzMWgwTTEzOS44IDQ0OGgwTTEzOS43IDQ2NWgwTTEzOS43IDQ4MmgwTTEzOS42IDQ5OWgwTTE0Ni44IDgzLjZoME0xNDYuNyAxMDIuNmgwTTE0Ni43IDEyMS42aDBNMTQ2LjYgMTQwLjZoME0xNDYuNSAxNTkuNmgwTTE0Ni41IDE3OC42aDBNMTQ2LjQgMTk3LjZoME0xNDYuMyAyMTYuNmgwTTE0Ni4zIDIzNS42aDBNMTQ2LjIgMjU0LjZoME0xNDYuMSAyNzMuNmgwTTE0Ni4xIDI5Mi42aDBNMTQ2IDMxMS42aDBNMTQ1LjkgMzMwLjZoME0xNDUuOSAzNDkuNmgwTTE0NS44IDM2OC42aDBNMTQ1LjggMzg3LjZoME0xNDUuNyA0MDYuNmgwTTE0NS42IDQyNS42aDBNMTQ1LjYgNDQ0LjZoME0xNDUuNSA0NjMuNmgwTTE0NS40IDQ4Mi42aDBNMTQ1LjQgNTAxLjZoME0zOC4xIDIwNy41aDBNMzguMSAyMjUuMmgwTTM4LjEgMjQyLjloME0zOC4xIDI2MC41aDBNNTEuOCAyMDMuNGgwTTUxLjggMjE2LjRoME01MS44IDIyOS40aDBNNTEuOCAyNDIuNGgwTTUxLjggMjU1LjRoME01MS44IDI2OC40aDBNNjUuNiAxOTguNWgwTTY1LjYgMjE2LjFoME02NS42IDIzMy44aDBNNjUuNiAyNTEuNWgwTTY1LjYgMjY5LjFoME0xNzUuNyAxNTIuNGgwTTE3NS43IDE3MC4xaDBNMTc1LjcgMTg3LjdoME0xNzUuNyAyMDUuNGgwTTE4OC42IDE0N2gwTTE4OC42IDE2MGgwTTE4OC42IDE3M2gwTTE4OC42IDE4NmgwTTE4OC42IDE5OWgwTTE4OC42IDIxMmgwTTIwMS42IDE0Ni43aDBNMjAxLjYgMTY0LjRoME0yMDEuNiAxODJoME0yMDEuNiAxOTkuN2gwTTIwMS42IDIxNy40aDAiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDpjYWxjKHZhcigtLWlsbG8tdywxLjYpICogMS4zNSk7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDIgLSAuNiksMSkiLz48cGF0aCBkPSJNMTA1LjQgNDUuMmEyIDMuNiAtNjguNCAxIDAgMS41IC0zLjdhMiAzLjYgLTY4LjQgMSAwIC0xLjUgMy43Wk0xMDUuNiA0My4zYTIgMy42IC00NC40IDEgMCAyLjkgLTIuOGEyIDMuNiAtNDQuNCAxIDAgLTIuOSAyLjhaTTEwNi41IDQxLjdhMiAzLjYgLTIwLjMgMSAwIDMuOCAtMS40YTIgMy42IC0yMC4zIDEgMCAtMy44IDEuNFpNMTA4LjEgNDAuNmEyIDMuNiAzLjggMSAwIDQgMC4zYTIgMy42IDMuOCAxIDAgLTQgLTAuM1pNMTA5LjkgNDAuM2EyIDMuNiAyNy44IDEgMCAzLjUgMS45YTIgMy42IDI3LjggMSAwIC0zLjUgLTEuOVpNNDEuMSAxNzYuN2EyIDMuNiAtNjIuOSAxIDAgMS44IC0zLjZhMiAzLjYgLTYyLjkgMSAwIC0xLjggMy42Wk00MS41IDE3NC44YTIgMy42IC0zOC44IDEgMCAzLjEgLTIuNWEyIDMuNiAtMzguOCAxIDAgLTMuMSAyLjVaTTQyLjYgMTczLjNhMiAzLjYgLTE0LjcgMSAwIDMuOSAtMWEyIDMuNiAtMTQuNyAxIDAgLTMuOSAxWk00NC4zIDE3Mi40YTIgMy42IDkuMyAxIDAgMy45IDAuNmEyIDMuNiA5LjMgMSAwIC0zLjkgLTAuNlpNNDYuMSAxNzIuM2EyIDMuNiAzMy40IDEgMCAzLjMgMi4yYTIgMy42IDMzLjQgMSAwIC0zLjMgLTIuMlpNMTkzLjQgMTI2LjNhMiAzLjYgLTI2LjEgMSAwIDMuNiAtMS44YTIgMy42IC0yNi4xIDEgMCAtMy42IDEuOFpNMTk0LjkgMTI1LjFhMiAzLjYgLTIgMSAwIDQgLTAuMWEyIDMuNiAtMiAxIDAgLTQgMC4xWk0xOTYuNiAxMjQuNWEyIDMuNiAyMiAxIDAgMy43IDEuNWEyIDMuNiAyMiAxIDAgLTMuNyAtMS41Wk0xOTguNSAxMjQuOGEyIDMuNiA0Ni4xIDEgMCAyLjggMi45YTIgMy42IDQ2LjEgMSAwIC0yLjggLTIuOVpNMjAwLjEgMTI1LjhhMiAzLjYgNzAuMiAxIDAgMS40IDMuOGEyIDMuNiA3MC4yIDEgMCAtMS40IC0zLjhaTTEyOS42IDQwLjVhMiAzLjYgLTMxLjIgMSAwIDMuNCAtMi4xYTIgMy42IC0zMS4yIDEgMCAtMy40IDIuMVpNMTMwLjkgMzkuMmEyIDMuNiAtNy4xIDEgMCA0IC0wLjVhMiAzLjYgLTcuMSAxIDAgLTQgMC41Wk0xMzIuNiAzOC41YTIgMy42IDE3IDEgMCAzLjggMS4yYTIgMy42IDE3IDEgMCAtMy44IC0xLjJaTTEzNC41IDM4LjZhMiAzLjYgNDEgMSAwIDMgMi42YTIgMy42IDQxIDEgMCAtMyAtMi42Wk0xMzYuMiAzOS40YTIgMy42IDY1LjEgMSAwIDEuNyAzLjZhMiAzLjYgNjUuMSAxIDAgLTEuNyAtMy42Wk01NC43IDE3NC43YTIgMy42IC0zMi4zIDEgMCAzLjQgLTIuMWEyIDMuNiAtMzIuMyAxIDAgLTMuNCAyLjFaTTU2IDE3My40YTIgMy42IC04LjMgMSAwIDQgLTAuNmEyIDMuNiAtOC4zIDEgMCAtNCAwLjZaTTU3LjcgMTcyLjZhMiAzLjYgMTUuOCAxIDAgMy44IDEuMWEyIDMuNiAxNS44IDEgMCAtMy44IC0xLjFaTTU5LjYgMTcyLjdhMiAzLjYgMzkuOSAxIDAgMy4xIDIuNmEyIDMuNiAzOS45IDEgMCAtMy4xIC0yLjZaTTYxLjIgMTczLjVhMiAzLjYgNjMuOSAxIDAgMS44IDMuNmEyIDMuNiA2My45IDEgMCAtMS44IC0zLjZaIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWZsb3dlciwjZTliMjFhKTtzdHJva2U6bm9uZTtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMyAtIDIpLDEpIi8+PHBhdGggZD0iTTU0LjggMTc3LjdhMi44IDQuNCAtMTUuMyAxIDAgNS40IC0xLjVhMi44IDQuNCAtMTUuMyAxIDAgLTUuNCAxLjVaTTE4Mi41IDEyNi43YTIuOCA0LjQgNi4zIDEgMCA1LjYgMC42YTIuOCA0LjQgNi4zIDEgMCAtNS42IC0wLjZaIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWZydWl0LCNiODI0NmEpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNMTA5LjggNDUuM2gwTTQ1LjYgMTc3LjJoME0xOTcgMTI5LjVoME0xMzMuNCA0My40aDBNNTguNSAxNzcuNWgwIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWZydWl0LCNiODI0NmEpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNNDIgNTIwTDIwNS44IDUyME0xNTguMiA1MjBxMS41IC02IC41IC0xME0xNjEuMiA1MjBxMSAtNCA0IC03TTE3Ni4zIDUyMHExLjUgLTYgLjUgLTEwTTE3OS4zIDUyMHExIC00IDQgLTdNMTgwLjEgNTIwcTEuNSAtNiAuNSAtMTBNMTgzLjEgNTIwcTEgLTQgNCAtNyIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48L3N5bWJvbD48c3ltYm9sIGlkPSJzYWd1YXJvLXlvdW5nIiB2aWV3Qm94PSIwIDAgMTYwIDM0NCI+PHBhdGggZD0iTTUwIDMzMEw1MCAyODVMNTAgMjQwTDUwLjIgMTk1TDUwLjYgMTUwTDUxLjEgMTA1TDUxLjggNjBBMjAuNSAyMCAwIDAgMSA5Mi44IDYwTDkyLjggMTAyLjdMOTIuNiAxNDUuM0w5Mi4yIDE4OEMxMDAuNiAxODggMTA4IDE4Ni45IDEwOCAxNzUuOUwxMDggMTMyQTEyIDEyIDAgMCAxIDEzMiAxMzJMMTMyIDE4Mi41QzEzMiAyMDguOSAxMDcuNCAyMTIgOTIgMjEwTDkxLjQgMjUwTDkwLjcgMjkwTDkwIDMzMCIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNTEuMiAzMjdMNTQuNCA2MFE1NC40IDUzIDY4LjkgNDIuNU01OC45IDMyN0w2MS44IDYwUTYxLjggNDQuNiA3MC40IDQyLjVNNzAgMzI3TDcyLjUgNjBRNzIuNSA0MS41IDcyLjUgNDIuNU04MS4xIDMyN0w4My4yIDYwUTgzLjIgNDQuNiA3NC42IDQyLjVNODguOCAzMjdMOTAuNiA2MFE5MC42IDUzIDc2LjEgNDIuNU0xMTAuMiAxODEuNEwxMTAuMiAxMzJRMTEwLjIgMTI2LjQgMTE4IDEyMi41TTEyMCAxODEuNEwxMjAgMTMyUTEyMCAxMjEuNSAxMjAgMTIyLjVNMTI5LjcgMTgxLjRMMTI5LjcgMTMyUTEyOS43IDEyNi40IDEyMS45IDEyMi41IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik01NC4zIDY5LjdoME01NC4xIDg4LjNoME01My44IDEwNi45aDBNNTMuNiAxMjUuNWgwTTUzLjQgMTQ0LjFoME01My4yIDE2Mi43aDBNNTIuOSAxODEuM2gwTTUyLjcgMTk5LjloME01Mi41IDIxOC41aDBNNTIuMyAyMzcuMWgwTTUyIDI1NS43aDBNNTEuOCAyNzQuM2gwTTUxLjYgMjkyLjloME01MS40IDMxMS41aDBNNjEuNyA2Ny4yaDBNNjEuNSA4M2gwTTYxLjQgOTguOGgwTTYxLjIgMTE0LjZoME02MSAxMzAuNGgwTTYwLjggMTQ2LjJoME02MC43IDE2MmgwTTYwLjUgMTc3LjhoME02MC4zIDE5My42aDBNNjAuMSAyMDkuNGgwTTYwIDIyNS4yaDBNNTkuOCAyNDFoME01OS42IDI1Ni44aDBNNTkuNSAyNzIuNmgwTTU5LjMgMjg4LjRoME01OS4xIDMwNC4yaDBNNTguOSAzMjBoME03Mi41IDYzLjVoME03Mi4zIDc2LjVoME03Mi4yIDg5LjVoME03Mi4xIDEwMi41aDBNNzIgMTE1LjVoME03MS45IDEyOC41aDBNNzEuNyAxNDEuNWgwTTcxLjYgMTU0LjVoME03MS41IDE2Ny41aDBNNzEuNCAxODAuNWgwTTcxLjIgMTkzLjVoME03MS4xIDIwNi41aDBNNzEgMjE5LjVoME03MC45IDIzMi41aDBNNzAuOCAyNDUuNWgwTTcwLjYgMjU4LjVoME03MC41IDI3MS41aDBNNzAuNCAyODQuNWgwTTcwLjMgMjk3LjVoME03MC4yIDMxMC41aDBNODMuMSA3NGgwTTgzIDg5LjhoME04Mi45IDEwNS42aDBNODIuNyAxMjEuNGgwTTgyLjYgMTM3LjJoME04Mi41IDE1M2gwTTgyLjQgMTY4LjhoME04Mi4zIDE4NC42aDBNODIuMSAyMDAuNGgwTTgyIDIxNi4yaDBNODEuOSAyMzJoME04MS44IDI0Ny44aDBNODEuNiAyNjMuNmgwTTgxLjUgMjc5LjRoME04MS40IDI5NS4yaDBNODEuMyAzMTFoME05MC42IDYyLjFoME05MC41IDgwLjdoME05MC4zIDk5LjNoME05MC4yIDExNy45aDBNOTAuMSAxMzYuNWgwTTkwIDE1NS4xaDBNODkuOCAxNzMuN2gwTTg5LjcgMTkyLjNoME04OS42IDIxMC45aDBNODkuNSAyMjkuNWgwTTg5LjMgMjQ4LjFoME04OS4yIDI2Ni43aDBNODkuMSAyODUuM2gwTTg5IDMwMy45aDBNMTEwLjIgMTQxLjloME0xMTAuMiAxNTkuNWgwTTEyMCAxNDMuOWgwTTEyMCAxNTYuOWgwTTEyMCAxNjkuOWgwTTEyOS43IDEzNS4zaDBNMTI5LjcgMTUyLjloME0xMjkuNyAxNzAuNmgwIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6Y2FsYyh2YXIoLS1pbGxvLXcsMS42KSAqIDEuMzUpO3N0cm9rZS1saW5lY2FwOnJvdW5kO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAyIC0gLjYpLDEpIi8+PHBhdGggZD0iTTY5LjcgMzcuMmEyIDMuNiAtNDUuMyAxIDAgMi44IC0yLjhhMiAzLjYgLTQ1LjMgMSAwIC0yLjggMi44Wk03MC42IDM1LjZhMiAzLjYgLTIxLjMgMSAwIDMuNyAtMS41YTIgMy42IC0yMS4zIDEgMCAtMy43IDEuNVpNNzIuMiAzNC41YTIgMy42IDIuOCAxIDAgNCAwLjJhMiAzLjYgMi44IDEgMCAtNCAtMC4yWk03NCAzNC4xYTIgMy42IDI2LjkgMSAwIDMuNiAxLjhhMiAzLjYgMjYuOSAxIDAgLTMuNiAtMS44Wk03NS44IDM0LjVhMiAzLjYgNTAuOSAxIDAgMi41IDMuMWEyIDMuNiA1MC45IDEgMCAtMi41IC0zLjFaTTExNy43IDExNy4xYTIgMy42IC00Mi4xIDEgMCAzIC0yLjdhMiAzLjYgLTQyLjEgMSAwIC0zIDIuN1pNMTE4LjcgMTE1LjZhMiAzLjYgLTE4IDEgMCAzLjggLTEuMmEyIDMuNiAtMTggMSAwIC0zLjggMS4yWk0xMjAuMyAxMTQuNmEyIDMuNiA2IDEgMCA0IDAuNGEyIDMuNiA2IDEgMCAtNCAtMC40Wk0xMjIuMSAxMTQuM2EyIDMuNiAzMC4xIDEgMCAzLjUgMmEyIDMuNiAzMC4xIDEgMCAtMy41IC0yWk0xMjMuOSAxMTQuOGEyIDMuNiA1NC4xIDEgMCAyLjMgMy4yYTIgMy42IDU0LjEgMSAwIC0yLjMgLTMuMlpNNTcgNDUuNmEyIDMuNiAtNzEuOCAxIDAgMS4yIC0zLjhhMiAzLjYgLTcxLjggMSAwIC0xLjIgMy44Wk01Ny4yIDQzLjdhMiAzLjYgLTQ3LjcgMSAwIDIuNyAtM2EyIDMuNiAtNDcuNyAxIDAgLTIuNyAzWk01OCA0Mi4xYTIgMy42IC0yMy43IDEgMCAzLjcgLTEuNmEyIDMuNiAtMjMuNyAxIDAgLTMuNyAxLjZaTTU5LjUgNDAuOWEyIDMuNiAwLjQgMSAwIDQgMGEyIDMuNiAwLjQgMSAwIC00IDBaTTYxLjMgNDAuNWEyIDMuNiAyNC41IDEgMCAzLjYgMS43YTIgMy42IDI0LjUgMSAwIC0zLjYgLTEuN1oiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tZmxvd2VyLCNlOWIyMWEpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNNzQgMzkuMWgwTTEyMS44IDExOS4zaDBNNjEuNSA0NS40aDAiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tZnJ1aXQsI2I4MjQ2YSk7c3Ryb2tlOm5vbmU7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDMgLSAyKSwxKSIvPjxwYXRoIGQ9Ik0xMCAzMzBMMTM2IDMzME01OS43IDMzMHExLjUgLTYgLjUgLTEwTTYyLjcgMzMwcTEgLTQgNCAtN005NS40IDMzMHExLjUgLTYgLjUgLTEwTTk4LjQgMzMwcTEgLTQgNCAtN002Ny43IDMzMHExLjUgLTYgLjUgLTEwTTcwLjcgMzMwcTEgLTQgNCAtNyIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48L3N5bWJvbD48c3ltYm9sIGlkPSJwcmlja2x5LXBlYXIiIHZpZXdCb3g9IjAgMCAzNjAgMzAwIj48cGF0aCBkPSJNNjMuMiAyMzcuNWE0MiA1NiAtMzQgMSAwIDY5LjYgLTQ3YTQyIDU2IC0zNCAxIDAgLTY5LjYgNDdaIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik02MC42IDE5Ni4xaDBNNjEuNSAyMDkuOWgwTTczLjkgMjE1LjloME03NC44IDIyOS43aDBNODcuMiAyMzUuNmgwTTg4LjEgMjQ5LjRoME0xMDAuNiAyNTUuM2gwTTcyLjIgMTg4LjNoME03My4xIDIwMi4xaDBNODUuNSAyMDhoME04Ni40IDIyMS44aDBNOTguOSAyMjcuOGgwTTk5LjcgMjQxLjZoME0xMTIuMiAyNDcuNWgwTTcxLjQgMTc0LjVoME04My44IDE4MC41aDBNODQuNyAxOTQuM2gwTTk3LjEgMjAwLjJoME05OCAyMTRoME0xMTAuNSAyMjBoME0xMTEuMyAyMzMuN2gwTTEyMy44IDIzOS43aDBNMTI0LjYgMjUzLjVoME05NS40IDE3Mi43aDBNOTYuMyAxODYuNGgwTTEwOC44IDE5Mi40aDBNMTA5LjYgMjA2LjJoME0xMjIuMSAyMTIuMWgwTTEyMi45IDIyNS45aDBNMTM1LjQgMjMxLjloME0xMDcuOSAxNzguNmgwTTEyMS4yIDE5OC4zaDBNMTM0LjUgMjE4LjFoMCIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOmNhbGModmFyKC0taWxsby13LDEuNikgKiAxLjM1KTtzdHJva2UtbGluZWNhcDpyb3VuZDtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMiAtIC42KSwxKSIvPjxwYXRoIGQ9Ik04OC4xIDI0OS40bDQuNSAwLjRNNzEuNCAxNzQuNWwtMyAtMy40TTExMC41IDIyMGwwLjIgLTQuNU0xMjQuNiAyNTMuNWwzIC0zLjQiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTQ4LjEgMTc4LjNhNSA4IC01NCAxIDAgNS45IC04LjFhNSA4IC01NCAxIDAgLTUuOSA4LjFaIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWZydWl0LCNiODI0NmEpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNMjI3LjQgMTkwYTQwIDU0IDMwIDEgMCA2OS4zIDQwYTQwIDU0IDMwIDEgMCAtNjkuMyAtNDBaIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0yNjEuNyAxNzAuNmgwTTI1MC4yIDE3N2gwTTI1MC4zIDE5MC4yaDBNMjM4LjkgMTk2LjdoME0yMzkgMjA5LjhoME0yMjcuNiAyMTYuM2gwTTIyNy43IDIyOS40aDBNMjczLjIgMTc3LjJoME0yNjEuOCAxODMuN2gwTTI2MS45IDE5Ni45aDBNMjUwLjUgMjAzLjNoME0yNTAuNiAyMTYuNWgwTTIzOS4xIDIyM2gwTTIzOS4yIDIzNi4xaDBNMjg0LjcgMTcwLjdoME0yODQuOCAxODMuOWgwTTI3My4zIDE5MC40aDBNMjczLjQgMjAzLjVoME0yNjIgMjEwaDBNMjYyLjEgMjIzLjFoME0yNTAuNyAyMjkuNmgwTTI1MC44IDI0Mi44aDBNMjM5LjMgMjQ5LjNoME0yOTYuMyAxOTAuNmgwTTI4NC45IDE5N2gwTTI4NSAyMTAuMmgwTTI3My41IDIxNi43aDBNMjczLjcgMjI5LjhoME0yNjIuMiAyMzYuM2gwTTI2Mi4zIDI0OS40aDBNMjk2LjQgMjAzLjdoME0yODUuMSAyMjMuM2gwTTI3My44IDI0M2gwIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6Y2FsYyh2YXIoLS1pbGxvLXcsMS42KSAqIDEuMzUpO3N0cm9rZS1saW5lY2FwOnJvdW5kO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAyIC0gLjYpLDEpIi8+PHBhdGggZD0iTTI2MS43IDE3MC42bDMgMy40TTI1MC4yIDE3N2w0LjQgLTFNMjczLjMgMTkwLjRsMi45IC0zLjVNMjUwLjggMjQyLjhsMi4yIC0zLjlNMjg0LjkgMTk3bDIuNyAtMy42TTI3My41IDIxNi43bDEuNCAtNC4zTTI2Mi4yIDIzNi4zbC0xLjIgNC4zTTI4NS4xIDIyMy4zbC0zLjQgLTNNMjczLjggMjQzbC0wLjkgLTQuNCIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNMjkzLjkgMTU3LjlhNSA4IDM4IDEgMCA3LjkgNi4yYTUgOCAzOCAxIDAgLTcuOSAtNi4yWk0zMDcuMSAxNzMuMmE1IDggNjIgMSAwIDQuNyA4LjhhNSA4IDYyIDEgMCAtNC43IC04LjhaIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWZydWl0LCNiODI0NmEpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNMjY2LjIgMTUzYTMuMSA2LjYgLTU0IDEgMCAzLjcgLTUuMWEzLjEgNi42IC01NCAxIDAgLTMuNyA1LjFaTTI2Ny4yIDE1MC4zYTMuMSA2LjYgLTMwIDEgMCA1LjUgLTMuMWEzLjEgNi42IC0zMCAxIDAgLTUuNSAzLjFaTTI2OS4zIDE0OC4yYTMuMSA2LjYgLTYgMSAwIDYuMyAtMC43YTMuMSA2LjYgLTYgMSAwIC02LjMgMC43Wk0yNzIgMTQ3LjJhMy4xIDYuNiAxOCAxIDAgNiAxLjlhMy4xIDYuNiAxOCAxIDAgLTYgLTEuOVpNMjc1IDE0Ny40YTMuMSA2LjYgNDIgMSAwIDQuNyA0LjJhMy4xIDYuNiA0MiAxIDAgLTQuNyAtNC4yWk0yNzcuNiAxNDguN2EzLjEgNi42IDY2IDEgMCAyLjYgNS44YTMuMSA2LjYgNjYgMSAwIC0yLjYgLTUuOFoiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tZmxvd2VyLCNlOWIyMWEpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNMjczLjEgMTU0LjJoMCIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1mcnVpdCwjYjgyNDZhKTtzdHJva2U6bm9uZTtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMyAtIDIpLDEpIi8+PHBhdGggZD0iTTEyOC4xIDIzMy41YTUwIDY0IC00IDEgMCA5OS44IC03YTUwIDY0IC00IDEgMCAtOTkuOCA3WiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNMTM1LjQgMjE4LjhoME0xMzcuNCAyNDdoME0xNTAuMSAxODkuM2gwTTE0Mi44IDIwNC4xaDBNMTUyLjEgMjE3LjZoME0xNDQuNyAyMzIuM2gwTTE1NCAyNDUuOWgwTTE0Ni43IDI2MC42aDBNMTU2IDI3NC4xaDBNMTY2LjcgMTg4LjJoME0xNTkuNCAyMDIuOWgwTTE2OC43IDIxNi40aDBNMTYxLjQgMjMxLjJoME0xNzAuNyAyNDQuN2gwTTE2My40IDI1OS40aDBNMTcyLjcgMjczaDBNMTc0IDE3My41aDBNMTgzLjMgMTg3aDBNMTc2IDIwMS43aDBNMTg1LjMgMjE1LjNoME0xNzggMjMwaDBNMTg3LjMgMjQzLjZoME0xODAgMjU4LjNoME0xODkuMyAyNzEuOGgwTTE4MiAyODYuNWgwTTIwMCAxODUuOWgwTTE5Mi42IDIwMC42aDBNMjAyIDIxNC4xaDBNMTk0LjYgMjI4LjhoME0yMDMuOSAyNDIuNGgwTTE5Ni42IDI1Ny4xaDBNMjA1LjkgMjcwLjdoME0yMDkuMyAxOTkuNGgwTTIxOC42IDIxM2gwTTIxMS4zIDIyNy43aDBNMjIwLjYgMjQxLjJoME0yMTMuMiAyNTUuOWgwIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6Y2FsYyh2YXIoLS1pbGxvLXcsMS42KSAqIDEuMzUpO3N0cm9rZS1saW5lY2FwOnJvdW5kO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAyIC0gLjYpLDEpIi8+PHBhdGggZD0iTTE1NCAyNDUuOWwtMy42IC0yLjZNMTQ2LjcgMjYwLjZsMS41IDQuM00xNTkuNCAyMDIuOWw0LjMgMS4yTTIwNS45IDI3MC43bC0zLjkgMi4zTTIxOC42IDIxM2wtMy40IC0zTTIyMC42IDI0MS4ybC0zLjEgLTMuMiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNOTAuOCAxNDYuMmEzOCA1MiAtMjIgMSAwIDcwLjUgLTI4LjVhMzggNTIgLTIyIDEgMCAtNzAuNSAyOC41WiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNOTYuMyAxMDkuMmgwTTk0LjQgMTIxLjVoME0xMDQuNCAxMjkuMWgwTTEwMi41IDE0MS41aDBNMTEyLjQgMTQ5LjFoME0xMTAuNiAxNjEuNWgwTTEyMC41IDE2OS4xaDBNMTA4IDEwNC40aDBNMTA2LjIgMTE2LjhoME0xMTYuMSAxMjQuNGgwTTExNC4zIDEzNi43aDBNMTI0LjIgMTQ0LjRoME0xMjIuMyAxNTYuN2gwTTEzMi4yIDE2NC4zaDBNMTA5LjkgOTIuMWgwTTExOS44IDk5LjdoME0xMTcuOSAxMTJoME0xMjcuOCAxMTkuNmgwTTEyNiAxMzJoME0xMzUuOSAxMzkuNmgwTTEzNC4xIDE1MmgwTTE0NCAxNTkuNmgwTTE0Mi4xIDE3MS45aDBNMTMxLjUgOTQuOWgwTTEyOS43IDEwNy4zaDBNMTM5LjYgMTE0LjloME0xMzcuNyAxMjcuM2gwTTE0Ny42IDEzNC45aDBNMTQ1LjggMTQ3LjJoME0xNTUuNyAxNTQuOGgwTTE0MS40IDEwMi41aDBNMTQ5LjUgMTIyLjVoME0xNTcuNiAxNDIuNWgwIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6Y2FsYyh2YXIoLS1pbGxvLXcsMS42KSAqIDEuMzUpO3N0cm9rZS1saW5lY2FwOnJvdW5kO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAyIC0gLjYpLDEpIi8+PHBhdGggZD0iTTExMi40IDE0OS4xbDQuMiAxLjdNMTI2IDEzMmwtNC4xIC0xLjlNMTI5LjcgMTA3LjNsLTQuMSAxLjhNMTM3LjcgMTI3LjNsLTIgNE0xNDkuNSAxMjIuNWwtMi4zIDMuOCIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNOTIuNyA4My43YTUgOCAtMzIgMSAwIDguNSAtNS4zYTUgOCAtMzIgMSAwIC04LjUgNS4zWk0xMTIuOSA3NS4xYTUgOCAtNCAxIDAgMTAgLTAuN2E1IDggLTQgMSAwIC0xMCAwLjdaIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWZydWl0LCNiODI0NmEpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNMTI4LjcgNzguNmEzLjEgNi42IC00MiAxIDAgNC43IC00LjJhMy4xIDYuNiAtNDIgMSAwIC00LjcgNC4yWk0xMzAuMyA3Ni4xYTMuMSA2LjYgLTE4IDEgMCA2IC0xLjlhMy4xIDYuNiAtMTggMSAwIC02IDEuOVpNMTMyLjggNzQuNmEzLjEgNi42IDYgMSAwIDYuMyAwLjdhMy4xIDYuNiA2IDEgMCAtNi4zIC0wLjdaTTEzNS43IDc0LjFhMy4xIDYuNiAzMCAxIDAgNS41IDMuMmEzLjEgNi42IDMwIDEgMCAtNS41IC0zLjJaTTEzOC41IDc0LjlhMy4xIDYuNiA1NCAxIDAgMy43IDUuMWEzLjEgNi42IDU0IDEgMCAtMy43IC01LjFaTTE0MC44IDc2LjhhMy4xIDYuNiA3OCAxIDAgMS4zIDYuMmEzLjEgNi42IDc4IDEgMCAtMS4zIC02LjJaIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWZsb3dlciwjZTliMjFhKTtzdHJva2U6bm9uZTtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMyAtIDIpLDEpIi8+PHBhdGggZD0iTTEzNS4zIDgxLjJoMCIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1mcnVpdCwjYjgyNDZhKTtzdHJva2U6bm9uZTtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMyAtIDIpLDEpIi8+PHBhdGggZD0iTTE4My41IDExN2E0MCA1NCAxNiAxIDAgNzYuOSAyMi4xYTQwIDU0IDE2IDEgMCAtNzYuOSAtMjIuMVoiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTIxMi4xIDg5LjhoME0yMDIuNiA5OC45aDBNMjA1LjkgMTExLjZoME0xOTYuNCAxMjAuNmgwTTE5OS43IDEzMy40aDBNMTkwLjEgMTQyLjRoME0xOTMuNCAxNTUuMmgwTTIyNSA5My41aDBNMjE1LjQgMTAyLjVoME0yMTguNyAxMTUuM2gwTTIwOS4yIDEyNC4zaDBNMjEyLjUgMTM3LjFoME0yMDIuOSAxNDYuMWgwTTIwNi4yIDE1OC44aDBNMjM0LjUgODQuNGgwTTIzNy44IDk3LjJoME0yMjguMiAxMDYuMmgwTTIzMS41IDExOC45aDBNMjIyIDEyOGgwTTIyNS4zIDE0MC43aDBNMjE1LjggMTQ5LjhoME0yMTkgMTYyLjVoME0yMDkuNSAxNzEuNmgwTTI1MC42IDEwMC44aDBNMjQxLjEgMTA5LjloME0yNDQuMyAxMjIuNmgwTTIzNC44IDEzMS43aDBNMjM4LjEgMTQ0LjRoME0yMjguNiAxNTMuNWgwTTIzMS45IDE2Ni4yaDBNMjUzLjkgMTEzLjZoME0yNDcuNiAxMzUuNGgwTTI0MS40IDE1Ny4xaDAiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDpjYWxjKHZhcigtLWlsbG8tdywxLjYpICogMS4zNSk7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDIgLSAuNiksMSkiLz48cGF0aCBkPSJNMTk2LjQgMTIwLjZsLTQuNCAtMC44TTE5OS43IDEzMy40bDEuNiAtNC4yTTE5My40IDE1NS4ybC0wLjggNC40TTIxMi41IDEzNy4xbC0xLjIgNC4zTTIyNS4zIDE0MC43bDQuNSAwLjEiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTIxMC43IDcxLjJhNSA4IC0xMiAxIDAgOS44IC0yLjFhNSA4IC0xMiAxIDAgLTkuOCAyLjFaTTIzNy4yIDY4LjdhNSA4IDIwIDEgMCA5LjQgMy40YTUgOCAyMCAxIDAgLTkuNCAtMy40Wk0yNTUuNyA4MC4xYTUgOCA0NiAxIDAgNi45IDcuMmE1IDggNDYgMSAwIC02LjkgLTcuMloiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tZnJ1aXQsI2I4MjQ2YSk7c3Ryb2tlOm5vbmU7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDMgLSAyKSwxKSIvPjxwYXRoIGQ9Ik0yMS42IDI5MkwzNDIgMjkyTTk4LjggMjkycTEuNSAtNiAuNSAtMTBNMTAxLjggMjkycTEgLTQgNCAtN001MC4zIDI5MnExLjUgLTYgLjUgLTEwTTUzLjMgMjkycTEgLTQgNCAtNyIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48L3N5bWJvbD48c3ltYm9sIGlkPSJiYXJyZWwiIHZpZXdCb3g9IjAgMCAxNDAgMTYyIj48cGF0aCBkPSJNMjcuNyAxNTBDMjcuMSAxNDMuMSAyMy4yIDEyMS41IDI0IDEwOC42QzI0LjggOTUuNyAyNy44IDgwLjggMzIuMyA3Mi43QzM2LjcgNjQuNiA0NC40IDYyLjggNTAuNyA2MEM1NyA1Ny4yIDYzLjYgNTYgNzAgNTZDNzYuNCA1NiA4MyA1Ny4yIDg5LjMgNjBDOTUuNiA2Mi44IDEwMy4zIDY0LjYgMTA3LjcgNzIuN0MxMTIuMiA4MC44IDExNS4yIDk1LjcgMTE2IDEwOC42QzExNi44IDEyMS41IDExMi45IDE0My4xIDExMi4zIDE1MCIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNMzAuMyAxNDhDMjkuOCAxNDEuNCAyNS45IDEyMC44IDI3LjIgMTA4LjZDMjguNSA5Ni40IDMyLjQgODIuNSAzOC4yIDc0LjZDNDQgNjYuNiA1OC4xIDYzLjMgNjIuMSA2MU0zNiAxNDhDMzUuNiAxNDEuNCAzMi4yIDEyMC44IDMzLjQgMTA4LjZDMzQuNSA5Ni40IDM3LjggODIuNSA0Mi44IDc0LjZDNDcuOCA2Ni42IDU5LjggNjMuMyA2My4yIDYxTTQ1LjIgMTQ4QzQ0LjkgMTQxLjQgNDIuNCAxMjAuOCA0My4zIDEwOC42QzQ0LjEgOTYuNCA0Ni41IDgyLjUgNTAuMiA3NC42QzUzLjggNjYuNiA2Mi42IDYzLjMgNjUgNjFNNTYuOSAxNDhDNTYuOCAxNDEuNCA1NS41IDEyMC44IDU1LjkgMTA4LjZDNTYuNCA5Ni40IDU3LjYgODIuNSA1OS41IDc0LjZDNjEuNSA2Ni42IDY2LjEgNjMuMyA2Ny40IDYxTTcwIDE0OEM3MCAxNDEuNCA3MCAxMjAuOCA3MCAxMDguNkM3MCA5Ni40IDcwIDgyLjUgNzAgNzQuNkM3MCA2Ni42IDcwIDYzLjMgNzAgNjFNODMuMSAxNDhDODMuMiAxNDEuNCA4NC41IDEyMC44IDg0LjEgMTA4LjZDODMuNiA5Ni40IDgyLjQgODIuNSA4MC41IDc0LjZDNzguNSA2Ni42IDczLjkgNjMuMyA3Mi42IDYxTTk0LjggMTQ4Qzk1LjEgMTQxLjQgOTcuNiAxMjAuOCA5Ni43IDEwOC42Qzk1LjkgOTYuNCA5My41IDgyLjUgODkuOCA3NC42Qzg2LjIgNjYuNiA3Ny40IDYzLjMgNzUgNjFNMTA0IDE0OEMxMDQuNCAxNDEuNCAxMDcuOCAxMjAuOCAxMDYuNiAxMDguNkMxMDUuNSA5Ni40IDEwMi4yIDgyLjUgOTcuMiA3NC42QzkyLjIgNjYuNiA4MC4yIDYzLjMgNzYuOCA2MU0xMDkuNyAxNDhDMTEwLjIgMTQxLjQgMTE0LjEgMTIwLjggMTEyLjggMTA4LjZDMTExLjUgOTYuNCAxMDcuNiA4Mi41IDEwMS44IDc0LjZDOTYgNjYuNiA4MS45IDYzLjMgNzcuOSA2MSIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNMjguOSAxMzAuM2gwTTI3LjUgMTEyLjVoME0zMS4xIDk2LjdoME0zNiA4MS40aDBNNDQuMiA3MS4yaDBNMzQuOCAxMzAuM2gwTTMzLjYgMTEyLjVoME0zNi43IDk2LjdoME00MC45IDgxLjRoME00Ny45IDcxLjJoME00NC4zIDEzMC4zaDBNNDMuNSAxMTIuNWgwTTQ1LjcgOTYuN2gwTTQ4LjggODEuNGgwTTUzLjkgNzEuMmgwTTU2LjUgMTMwLjNoME01NiAxMTIuNWgwTTU3LjIgOTYuN2gwTTU4LjggODEuNGgwTTYxLjUgNzEuMmgwTTcwIDEzMC4zaDBNNzAgMTEyLjVoME03MCA5Ni43aDBNNzAgODEuNGgwTTcwIDcxLjJoME04My41IDEzMC4zaDBNODQgMTEyLjVoME04Mi44IDk2LjdoME04MS4yIDgxLjRoME03OC41IDcxLjJoME05NS43IDEzMC4zaDBNOTYuNSAxMTIuNWgwTTk0LjMgOTYuN2gwTTkxLjIgODEuNGgwTTg2LjEgNzEuMmgwTTEwNS4yIDEzMC4zaDBNMTA2LjQgMTEyLjVoME0xMDMuMyA5Ni43aDBNOTkuMSA4MS40aDBNOTIuMSA3MS4yaDBNMTExLjEgMTMwLjNoME0xMTIuNSAxMTIuNWgwTTEwOC45IDk2LjdoME0xMDQgODEuNGgwTTk1LjggNzEuMmgwIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6Y2FsYyh2YXIoLS1pbGxvLXcsMS42KSAqIDEuMzUpO3N0cm9rZS1saW5lY2FwOnJvdW5kO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAyIC0gLjYpLDEpIi8+PHBhdGggZD0iTTQ0LjEgNjIuNGEyLjIgNC44IC0xMzIgMSAwIC0zIC0zLjNhMi4yIDQuOCAtMTMyIDEgMCAzIDMuM1pNNDIuNCA2MS4zYTIuMiA0LjggLTEwOCAxIDAgLTEuNCAtNC4zYTIuMiA0LjggLTEwOCAxIDAgMS40IDQuM1pNNDEuMiA1OS41YTIuMiA0LjggLTg0IDEgMCAwLjUgLTQuNWEyLjIgNC44IC04NCAxIDAgLTAuNSA0LjVaTTQwLjkgNTcuNWEyLjIgNC44IC02MCAxIDAgMi4zIC0zLjlhMi4yIDQuOCAtNjAgMSAwIC0yLjMgMy45Wk00MS41IDU1LjRhMi4yIDQuOCAtMzYgMSAwIDMuNiAtMi42YTIuMiA0LjggLTM2IDEgMCAtMy42IDIuNlpNNDIuOCA1My44YTIuMiA0LjggLTEyIDEgMCA0LjQgLTAuOWEyLjIgNC44IC0xMiAxIDAgLTQuNCAwLjlaTTY1IDU0LjdhMi4yIDQuOCAtNjAgMSAwIDIuMyAtMy45YTIuMiA0LjggLTYwIDEgMCAtMi4zIDMuOVpNNjUuNSA1Mi43YTIuMiA0LjggLTM2IDEgMCAzLjYgLTIuNmEyLjIgNC44IC0zNiAxIDAgLTMuNiAyLjZaTTY2LjkgNTEuMWEyLjIgNC44IC0xMiAxIDAgNC40IC0wLjlhMi4yIDQuOCAtMTIgMSAwIC00LjQgMC45Wk02OC43IDUwLjFhMi4yIDQuOCAxMiAxIDAgNC40IDAuOWEyLjIgNC44IDEyIDEgMCAtNC40IC0wLjlaTTcwLjggNTBhMi4yIDQuOCAzNiAxIDAgMy42IDIuNmEyLjIgNC44IDM2IDEgMCAtMy42IC0yLjZaTTcyLjggNTAuOGEyLjIgNC44IDYwIDEgMCAyLjMgMy45YTIuMiA0LjggNjAgMSAwIC0yLjMgLTMuOVpNOTIuOCA1Mi45YTIuMiA0LjggMTIgMSAwIDQuNCAwLjlhMi4yIDQuOCAxMiAxIDAgLTQuNCAtMC45Wk05NC45IDUyLjhhMi4yIDQuOCAzNiAxIDAgMy42IDIuNmEyLjIgNC44IDM2IDEgMCAtMy42IC0yLjZaTTk2LjggNTMuNmEyLjIgNC44IDYwIDEgMCAyLjMgMy45YTIuMiA0LjggNjAgMSAwIC0yLjMgLTMuOVpNOTguMyA1NS4xYTIuMiA0LjggODQgMSAwIDAuNSA0LjVhMi4yIDQuOCA4NCAxIDAgLTAuNSAtNC41Wk05OSA1N2EyLjIgNC44IDEwOCAxIDAgLTEuNCA0LjNhMi4yIDQuOCAxMDggMSAwIDEuNCAtNC4zWk05OC45IDU5LjFhMi4yIDQuOCAxMzIgMSAwIC0zIDMuM2EyLjIgNC44IDEzMiAxIDAgMyAtMy4zWiIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1mbG93ZXIsI2U5YjIxYSk7c3Ryb2tlOm5vbmU7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDMgLSAyKSwxKSIvPjxwYXRoIGQ9Ik01Mi41IDU2LjZhMy4yIDUgLTM2IDEgMCA1LjIgLTMuOGEzLjIgNSAtMzYgMSAwIC01LjIgMy44Wk04Mi4zIDUyLjlhMy4yIDUgMzYgMSAwIDUuMiAzLjhhMy4yIDUgMzYgMSAwIC01LjIgLTMuOFoiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tZmxvd2VyLCNlOWIyMWEpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNLTMuNiAxNTBMMTQ4LjIgMTUwTTg5IDE1MHExLjUgLTYgLjUgLTEwTTkyIDE1MHExIC00IDQgLTdNMTA1LjEgMTUwcTEuNSAtNiAuNSAtMTBNMTA4LjEgMTUwcTEgLTQgNCAtNyIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48L3N5bWJvbD48c3ltYm9sIGlkPSJvY290aWxsbyIgdmlld0JveD0iMCAwIDMwMCAzNDIiPjxwYXRoIGQ9Ik0xNDMgMzMwUTkyLjMgMjUzLjYgMzQuNCAxNzcuMk0xNDQuNCAzMzBROTMuOCAyNDcuNyA0Ni44IDE2NS4zTTE0NS44IDMzMFExMjYuNCAyMzYgODkuOCAxNDJNMTQ3LjIgMzMwUTEyMy41IDIxOCA5Ny42IDEwNk0xNDguNiAzMzBRMTQxLjEgMjE0LjcgMTE5LjYgOTkuM00xNTAgMzMwUTE1NS42IDIxNy4zIDE2NS4xIDEwNC42TTE1MS40IDMzMFExNzYgMjE0LjkgMTkxLjIgOTkuOE0xNTIuOCAzMzBRMTc4LjcgMjA0LjQgMTk3LjUgNzguOE0xNTQuMiAzMzBRMTc0LjMgMjM0LjEgMjE1LjYgMTM4LjFNMTU1LjYgMzMwUTIyMC44IDIxOS45IDI3MC43IDEwOS44TTE1NyAzMzBRMjAwLjkgMjQ3LjYgMjU3LjYgMTY1LjIiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTEyMC4xIDI5Nmw1IC00TTEwOC40IDI3OS4xbC01IC00TTk2LjUgMjYyLjFsNSAtNE04NC40IDI0NS4xbDUgLTRNNzIuMiAyMjguMWwtNSAtNE01OS43IDIxMS4xbDUgLTRNNDcuMSAxOTQuMmw1IC00TTEyMi4xIDI5My40bC01IC00TTExMS4xIDI3NS4xbDUgLTRNMTAwLjEgMjU2LjhsNSAtNE04OS4zIDIzOC41bC01IC00TTc4LjYgMjIwLjJsLTUgLTRNNjcuOSAyMDEuOWwtNSAtNE01Ny4zIDE4My42bDUgLTRNMTM2LjMgMjg4LjJsNSAtNE0xMzEgMjY3LjNsNSAtNE0xMjUuMiAyNDYuNGw1IC00TTExOC45IDIyNS42bDUgLTRNMTEyLjMgMjA0LjdsLTUgLTRNMTA1LjIgMTgzLjhsNSAtNE05Ny43IDE2Mi45bC01IC00TTEzNi42IDI4MC4ybDUgLTRNMTMxLjIgMjU1LjNsNSAtNE0xMjUuNyAyMzAuNGw1IC00TTEyMC4yIDIwNS41bC01IC00TTExNC42IDE4MC42bDUgLTRNMTA5IDE1NS43bDUgLTRNMTAzLjMgMTMwLjhsLTUgLTRNMTQ0LjYgMjc4LjdsLTUgLTRNMTQyLjEgMjUzLjFsNSAtNE0xMzkuMiAyMjcuNWwtNSAtNE0xMzYgMjAxLjhsLTUgLTRNMTMyLjQgMTc2LjJsLTUgLTRNMTI4LjUgMTUwLjZsLTUgLTRNMTI0LjIgMTI1bDUgLTRNMTUyLjcgMjc5LjlsLTUgLTRNMTU0LjIgMjU0LjlsNSAtNE0xNTUuOCAyMjkuOGw1IC00TTE1Ny40IDIwNC44bDUgLTRNMTU5LjIgMTc5LjdsLTUgLTRNMTYxLjEgMTU0LjdsLTUgLTRNMTYzLjEgMTI5LjZsLTUgLTRNMTYxLjkgMjc4LjhsLTUgLTRNMTY2LjcgMjUzLjNsLTUgLTRNMTcxLjQgMjI3LjdsNSAtNE0xNzUuOCAyMDIuMWwtNSAtNE0xODAgMTc2LjVsLTUgLTRNMTg0IDE1MC45bDUgLTRNMTg3LjcgMTI1LjRsLTUgLTRNMTYzLjkgMjc0LjJsLTUgLTRNMTY5LjMgMjQ2LjNsLTUgLTRNMTc0LjQgMjE4LjRsNSAtNE0xNzkuNCAxOTAuNWw1IC00TTE4NC4yIDE2Mi41bC01IC00TTE4OC44IDEzNC42bDUgLTRNMTkzLjIgMTA2LjdsNSAtNE0xNjQuMiAyODcuNGwtNSAtNE0xNzAgMjY2bDUgLTRNMTc2LjMgMjQ0LjdsNSAtNE0xODMuMSAyMjMuNGw1IC00TTE5MC40IDIwMi4xbC01IC00TTE5OC4zIDE4MC44bDUgLTRNMjA2LjcgMTU5LjVsNSAtNE0xODMuOCAyODEuMWwtNSAtNE0xOTcuNCAyNTYuNmw1IC00TTIxMC41IDIzMi4ybDUgLTRNMjIzLjMgMjA3LjdsNSAtNE0yMzUuNyAxODMuMmwtNSAtNE0yNDcuNyAxNTguOGwtNSAtNE0yNTkuNCAxMzQuM2w1IC00TTE3Ny4yIDI5My40bDUgLTRNMTg3LjcgMjc1LjFsLTUgLTRNMTk4LjYgMjU2LjhsNSAtNE0yMDkuNyAyMzguNGw1IC00TTIyMS4yIDIyMC4xbDUgLTRNMjMzLjEgMjAxLjhsNSAtNE0yNDUuMiAxODMuNWwtNSAtNCIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNMzIuMiAxNzEuN2EyLjYgOCAtMzUuNCAxIDAgNC4yIC0zYTIuNiA4IC0zNS40IDEgMCAtNC4yIDNaTTQ0LjYgMTU5LjZhMi42IDggLTMwLjYgMSAwIDQuNSAtMi43YTIuNiA4IC0zMC42IDEgMCAtNC41IDIuN1pNODcuMyAxMzUuN2EyLjYgOCAtMTYuNiAxIDAgNSAtMS41YTIuNiA4IC0xNi42IDEgMCAtNSAxLjVaTTk1IDk5LjVhMi42IDggLTEyLjUgMSAwIDUuMSAtMS4xYTIuNiA4IC0xMi41IDEgMCAtNS4xIDEuMVpNMTE3IDkyLjZhMi42IDggLTcuMiAxIDAgNS4yIC0wLjZhMi42IDggLTcuMiAxIDAgLTUuMiAwLjZaTTE2Mi41IDk3LjRhMi42IDggMy44IDEgMCA1LjIgMC4zYTIuNiA4IDMuOCAxIDAgLTUuMiAtMC4zWk0xODguNiA5Mi4zYTIuNiA4IDkuOCAxIDAgNS4xIDAuOWEyLjYgOCA5LjggMSAwIC01LjEgLTAuOVpNMTk0LjkgNzEuNGEyLjYgOCAxMC4xIDEgMCA1LjEgMC45YTIuNiA4IDEwLjEgMSAwIC01LjEgLTAuOVpNMjEzLjEgMTMwLjNhMi42IDggMTcuNyAxIDAgNSAxLjZhMi42IDggMTcuNyAxIDAgLTUgLTEuNlpNMjY4LjQgMTAxLjZhMi42IDggMjcuNiAxIDAgNC42IDIuNGEyLjYgOCAyNy42IDEgMCAtNC42IC0yLjRaTTI1NS40IDE1Ni44YTIuNiA4IDMxLjQgMSAwIDQuNCAyLjdhMi42IDggMzEuNCAxIDAgLTQuNCAtMi43WiIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1lbWJlciwjZDQ0NTJhKTtzdHJva2U6bm9uZTtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMyAtIDIpLDEpIi8+PHBhdGggZD0iTTkwIDMzMEwyMTQgMzMwTTIwMC45IDMzMHExLjUgLTYgLjUgLTEwTTIwMy45IDMzMHExIC00IDQgLTdNMTcyLjYgMzMwcTEuNSAtNiAuNSAtMTBNMTc1LjYgMzMwcTEgLTQgNCAtNyIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48L3N5bWJvbD48c3ltYm9sIGlkPSJwYWxvLXZlcmRlIiB2aWV3Qm94PSIwIDAgNDAwIDM0MiI+PHBhdGggZD0iTTE5MiAzMzBRMTk1IDMwMCAxOTMgMjcyTTIwOCAzMzBRMjA2IDMwMCAyMDUgMjcyTTE5NCAyNzJRMTY2LjUgMjU1LjUgMTQwLjEgMjM3LjRNMTQwLjEgMjM3LjRRMTE0LjcgMjMyLjMgODkuNSAyMjYuMU04OS41IDIyNi4xUTcxLjMgMjIxLjggNTIuOSAyMTcuOE04OS41IDIyNi4xUTczLjcgMjE2LjggNTYuOCAyMDkuN00xNDAuMSAyMzcuNFExMjYuNiAyMTguOCAxMDguMiAyMDQuOU0xMDguMiAyMDQuOVE5MS4yIDIwNC40IDc1LjcgMTk3LjZNMTA4LjIgMjA0LjlROTIuMyAxOTguMyA4Mi4zIDE4NC4zTTEwOC4yIDIwNC45UTEwMS45IDE4OC4yIDEwMS44IDE3MC4zTTE5Ny41IDI3MlExNzkuNiAyNDQuOSAxNzEuNCAyMTMuNk0xNzEuNCAyMTMuNlExNDkuNCAyMDIuNiAxMzYuMyAxODEuOE0xMzYuMyAxODEuOFExMTguOCAxNzkuMSAxMDIgMTczLjNNMTM2LjMgMTgxLjhRMTI1LjQgMTY4LjUgMTE3LjMgMTUzLjJNMTcxLjQgMjEzLjZRMTcwLjggMTg5LjEgMTYxIDE2Ni43TTE2MSAxNjYuN1ExNDguNCAxNTMuMiAxMzMuMyAxNDIuNk0xNjEgMTY2LjdRMTUxIDE1MSAxNDkgMTMyLjVNMTYxIDE2Ni43UTE2NS4yIDE0OS43IDE3Mi42IDEzMy45TTIwMS4xIDI3MlEyMDYgMjQwLjQgMjEyLjUgMjA5TTIxMi41IDIwOVEyMTAuOSAxODMuNCAyMTAuNSAxNTcuOE0yMTAuNSAxNTcuOFExODkuNyAxNTAuNiAxNzYuNSAxMzMuMk0yMTAuNSAxNTcuOFEyMTMuNSAxMzcuNCAyMDQuMiAxMTlNMjEwLjUgMTU3LjhRMjIxLjEgMTQyIDIzMi44IDEyN00yMTIuNSAyMDlRMjMwLjEgMTkxLjcgMjQxIDE2OS42TTI0MSAxNjkuNlEyNTEuMSAxNTUgMjU2LjYgMTM4LjFNMjQxIDE2OS42UTI1OC40IDE2MCAyNzYuOCAxNTIuNU0yMDQuNyAyNzJRMjI4LjcgMjUwLjcgMjQ5LjcgMjI2LjVNMjQ5LjcgMjI2LjVRMjU3LjUgMjAxLjEgMjc0LjkgMTgxTTI3NC45IDE4MVEyNzcuMiAxNTkuOCAyODkgMTQyTTI3NC45IDE4MVEyODguNCAxNjcuNiAzMDQuOCAxNThNMjQ5LjcgMjI2LjVRMjcyLjYgMjE4LjcgMjk1LjkgMjEyLjZNMjk1LjkgMjEyLjZRMzA2LjUgMTk3LjIgMzE4LjcgMTgzLjNNMjk1LjkgMjEyLjZRMzE0LjUgMjA3LjcgMzMzLjMgMjA0LjJNMjk1LjkgMjEyLjZRMzExLjggMjA0LjEgMzI5LjggMjA1IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik01MyAyMThRNDAgMjE3IDI3IDIxMk0yNyAyMTJRMTggMjEwIDkgMjA4TTkgMjA4UTIgMjA2IC01IDIwNU05IDIwOFEzIDIwMyAtNCAyMDFNMjcgMjEyUTE4IDIwNiA3IDIwNE03IDIwNFEtMiAyMDQgLTEwIDIwME03IDIwNFEyIDE5NyAtNiAxOTRNNTMgMjE4UTQxIDIxMSAyOCAyMDRNMjggMjA0UTE5IDE5OSA4IDIwME04IDIwMFEwIDE5OCAtOCAxOTZNOCAyMDBRMCAxOTkgLTYgMTk0TTI4IDIwNFExOSAxOTYgOSAxOTFNOSAxOTFRMSAxODcgLTggMTg3TTkgMTkxUTQgMTg0IC0yIDE3OE01NyAyMTBRNDMgMjA3IDI5IDIwM00yOSAyMDNRMTggMjAxIDcgMTk5TTcgMTk5US0xIDE5OCAtMTAgMTk1TTcgMTk5US0xIDE5NiAtOCAxOTFNMjkgMjAzUTE4IDIwMyA5IDE5Nk05IDE5NlEwIDE5MyAtOCAxOTJNOSAxOTZRMyAxOTAgLTQgMTg2TTU3IDIxMFE0OCAxOTkgMzYgMTkxTTM2IDE5MVEyNyAxODcgMTYgMTg3TTE2IDE4N1E5IDE4NCAxIDE4M00xNiAxODdRNyAxODUgMCAxODBNMzYgMTkxUTMyIDE4MSAyMyAxNzRNMjMgMTc0UTE2IDE2OSA4IDE2N00yMyAxNzRRMTkgMTY2IDE1IDE1OE03NiAxOThRNjMgMTk2IDUxIDE5Mk01MSAxOTJRNDMgMTg5IDM0IDE4OE0zNCAxODhRMjggMTg2IDIxIDE4NU0zNCAxODhRMjggMTg1IDIzIDE4Mk01MSAxOTJRNDMgMTg2IDMzIDE4NU0zMyAxODVRMjYgMTgzIDE4IDE4Mk0zMyAxODVRMjggMTc5IDIwIDE3Nk03NiAxOThRNjUgMTkwIDUyIDE4NU01MiAxODVRNDIgMTgyIDMyIDE4MU0zMiAxODFRMjQgMTc4IDE2IDE3N00zMiAxODFRMjUgMTc3IDE4IDE3M001MiAxODVRNDQgMTc4IDM2IDE3M00zNiAxNzNRMjkgMTcwIDIxIDE3ME0zNiAxNzNRMzAgMTY3IDI0IDE2MU04MiAxODRRNzEgMTgwIDU4IDE3N001OCAxNzdRNDkgMTc3IDQxIDE3M000MSAxNzNRMzMgMTczIDI3IDE3ME00MSAxNzNRMzQgMTcxIDI4IDE2OE01OCAxNzdRNDkgMTc1IDQyIDE2OU00MiAxNjlRMzQgMTY5IDI4IDE2Nk00MiAxNjlRMzYgMTY0IDMwIDE2MU04MiAxODRRNzQgMTc1IDY4IDE2NU02OCAxNjVRNjAgMTYwIDUyIDE1Nk01MiAxNTZRNDYgMTU1IDM5IDE1NE01MiAxNTZRNDggMTUyIDQzIDE0OE02OCAxNjVRNjYgMTU1IDYwIDE0N002MCAxNDdRNTUgMTQyIDQ5IDEzOE02MCAxNDdRNTcgMTQxIDU2IDEzNE0xMDIgMTcwUTkzIDE2MSA4MiAxNTRNODIgMTU0UTcyIDE1MiA2MiAxNTBNNjIgMTUwUTU0IDE0OSA0NiAxNDZNNjIgMTUwUTU0IDE0NyA0NyAxNDJNODIgMTU0UTc2IDE0NiA2OSAxMzhNNjkgMTM4UTYxIDEzNyA1NSAxMzJNNjkgMTM4UTY3IDEzMCA2MiAxMjNNMTAyIDE3MFE5NiAxNTggOTQgMTQ1TTk0IDE0NVE4NiAxMzggNzkgMTI5TTc5IDEyOVE3MSAxMjkgNjQgMTI0TTc5IDEyOVE3MyAxMjQgNzEgMTE2TTk0IDE0NVE5NSAxMzQgOTIgMTIzTTkyIDEyM1E4NyAxMTYgODIgMTA5TTkyIDEyM1E5MSAxMTUgOTMgMTA3TTEwMiAxNzBRMTEwIDE2MCAxMTMgMTQ3TTExMyAxNDdRMTE2IDEzNyAxMTYgMTI2TTExNiAxMjZRMTE2IDExOSAxMTYgMTExTTExNiAxMjZRMTIxIDEyMCAxMjUgMTEzTTExMyAxNDdRMTIyIDE0MyAxMjggMTM1TTEyOCAxMzVRMTMxIDEyOCAxMzcgMTI0TTEyOCAxMzVRMTM2IDEzNSAxNDMgMTMyTTEwMiAxNzNROTEgMTY3IDc4IDE2OE03OCAxNjhRNjkgMTY0IDYwIDE2NE02MCAxNjRRNTQgMTY0IDQ4IDE2MU02MCAxNjRRNTQgMTYyIDQ4IDE1OE03OCAxNjhRNzEgMTYyIDYyIDE2ME02MiAxNjBRNTYgMTU4IDQ5IDE1N002MiAxNjBRNTcgMTU2IDUxIDE1Mk0xMDIgMTczUTkwIDE2OCA3OSAxNjJNNzkgMTYyUTcwIDE1OCA2MCAxNTdNNjAgMTU3UTUxIDE1OCA0NCAxNTRNNjAgMTU3UTU0IDE1MyA0NyAxNTFNNzkgMTYyUTczIDE1MyA2MyAxNDlNNjMgMTQ5UTU1IDE0OSA0OCAxNDVNNjMgMTQ5UTU3IDE0NCA1NCAxMzZNMTE3IDE1M1ExMDUgMTUzIDkzIDE0OE05MyAxNDhRODUgMTQ1IDc2IDE0NE03NiAxNDRRNjkgMTQ0IDYzIDE0MU03NiAxNDRRNzAgMTQyIDY1IDEzOU05MyAxNDhRODQgMTQ1IDc3IDE0ME03NyAxNDBRNzEgMTQxIDY1IDEzN003NyAxNDBRNzEgMTM4IDY2IDEzMk0xMTcgMTUzUTEwOCAxNDUgMTAxIDEzNU0xMDEgMTM1UTkzIDEzMiA4NiAxMjdNODYgMTI3UTc5IDEyNyA3MyAxMjRNODYgMTI3UTgxIDEyMyA3NiAxMjBNMTAxIDEzNVE5NSAxMjggOTMgMTE5TTkzIDExOVE4NyAxMTUgODEgMTExTTkzIDExOVE5MiAxMTIgOTAgMTA2TTExNyAxNTNRMTE2IDE0MCAxMTUgMTI2TTExNSAxMjZRMTExIDExNyAxMDUgMTA5TTEwNSAxMDlROTkgMTA0IDkxIDEwMU0xMDUgMTA5UTEwNSAxMDEgMTAwIDk1TTExNSAxMjZRMTE1IDExNiAxMTggMTA2TTExOCAxMDZRMTE5IDk4IDExNiA5MU0xMTggMTA2UTEyMiAxMDAgMTI2IDkzTTEzMyAxNDNRMTIwIDEzNSAxMDUgMTM0TTEwNSAxMzRROTQgMTI5IDgzIDEyOU04MyAxMjlRNzQgMTI3IDY2IDEyNU04MyAxMjlRNzUgMTI2IDY4IDEyM00xMDUgMTM0UTk2IDEyNyA4NSAxMjJNODUgMTIyUTc3IDExNyA2OCAxMThNODUgMTIyUTgwIDExNCA3MiAxMTBNMTMzIDE0M1ExMjYgMTMxIDExNyAxMjBNMTE3IDEyMFExMDcgMTE1IDk4IDExME05OCAxMTBRODkgMTA5IDgxIDEwNk05OCAxMTBROTMgMTAzIDg2IDk5TTExNyAxMjBRMTEyIDExMCAxMDggMTAwTTEwOCAxMDBRMTAwIDk2IDk2IDg5TTEwOCAxMDBRMTA3IDkxIDEwNCA4Mk0xNDkgMTMyUTEzNSAxMjkgMTIzIDEyM00xMjMgMTIzUTExMyAxMTkgMTAyIDExOU0xMDIgMTE5UTkzIDExOCA4NSAxMTVNMTAyIDExOVE5NiAxMTQgODggMTExTTEyMyAxMjNRMTExIDEyMSAxMDIgMTEzTTEwMiAxMTNROTQgMTEyIDg2IDEwOU0xMDIgMTEzUTk1IDEwOCA4OCAxMDNNMTQ5IDEzMlExNDYgMTE5IDEzNyAxMDlNMTM3IDEwOVExMzAgMTAyIDEyMyA5NU0xMjMgOTVRMTE1IDk0IDEwOSA5ME0xMjMgOTVRMTE4IDg5IDExNSA4M00xMzcgMTA5UTEzNyA5OSAxMzEgOTBNMTMxIDkwUTEyNyA4NCAxMjEgNzlNMTMxIDkwUTEzMCA4MyAxMzAgNzZNMTQ5IDEzMlExNDggMTE4IDE1NiAxMDZNMTU2IDEwNlExNTggOTUgMTU4IDg1TTE1OCA4NVExNTkgNzcgMTU2IDY5TTE1OCA4NVExNjMgNzkgMTY2IDcyTTE1NiAxMDZRMTY0IDEwMCAxNzAgOTJNMTcwIDkyUTE3NSA4NyAxNzggODFNMTcwIDkyUTE3NyA4OSAxODQgODZNMTczIDEzNFExNzEgMTIxIDE2OSAxMDdNMTY5IDEwN1ExNjIgMTAwIDE1NyA5Mk0xNTcgOTJRMTUyIDg2IDE0NCA4NU0xNTcgOTJRMTU2IDg0IDE1MSA3OU0xNjkgMTA3UTE2OSA5NyAxNzEgODdNMTcxIDg3UTE3MCA3OSAxNzAgNzFNMTcxIDg3UTE3NiA4MCAxODAgNzNNMTczIDEzNFExNzkgMTIyIDE4NCAxMTBNMTg0IDExMFExODUgMTAwIDE5MSA5MU0xOTEgOTFRMTkzIDgzIDE5MSA3NU0xOTEgOTFRMTk2IDg1IDIwMCA3OU0xODQgMTEwUTE5MiAxMDQgMTk5IDk3TTE5OSA5N1EyMDYgOTIgMjA5IDg0TTE5OSA5N1EyMDYgOTQgMjE0IDkzTTE3MyAxMzRRMTgzIDEyNyAxOTQgMTIwTTE5NCAxMjBRMjAwIDExMyAyMDggMTA4TTIwOCAxMDhRMjE0IDEwNCAyMTcgOTdNMjA4IDEwOFEyMTUgMTA2IDIyMiAxMDRNMTk0IDEyMFEyMDMgMTIwIDIxMiAxMTZNMjEyIDExNlEyMTcgMTEzIDIyNCAxMTFNMjEyIDExNlEyMTkgMTEzIDIyNiAxMTNNMTc3IDEzM1ExNjEgMTMzIDE0OCAxMjdNMTQ4IDEyN1ExMzYgMTI4IDEyNyAxMjJNMTI3IDEyMlExMTggMTIwIDExMCAxMThNMTI3IDEyMlExMjAgMTE4IDExMyAxMTZNMTQ4IDEyN1ExMzggMTIzIDEyOSAxMThNMTI5IDExOFExMjEgMTE3IDExNCAxMTVNMTI5IDExOFExMjMgMTEzIDExNiAxMTBNMTc3IDEzM1ExNjkgMTIwIDE1NyAxMTBNMTU3IDExMFExNDYgMTA0IDEzNCAxMDFNMTM0IDEwMVExMjUgOTggMTE1IDk3TTEzNCAxMDFRMTI2IDk4IDEyMCA5Mk0xNTcgMTEwUTE1NCA5OCAxNDUgODlNMTQ1IDg5UTEzOSA4MiAxMzEgNzlNMTQ1IDg5UTE0MiA3OSAxNDEgNzBNMjA0IDExOVExOTIgMTA4IDE4OCA5M00xODggOTNRMTc3IDg3IDE2OCA4MU0xNjggODFRMTU5IDc5IDE1MSA3N00xNjggODFRMTYxIDc1IDE1NCA3ME0xODggOTNRMTg2IDgxIDE3OSA3MU0xNzkgNzFRMTcyIDY2IDE2NyA1OU0xNzkgNzFRMTgwIDYyIDE3NiA1M00yMDQgMTE5UTIwNiAxMDUgMjA3IDkwTTIwNyA5MFEyMDUgODAgMjAzIDY5TTIwMyA2OVExOTkgNjMgMTkzIDU3TTIwMyA2OVEyMDIgNjEgMjA0IDUzTTIwNyA5MFEyMTEgODEgMjE4IDczTTIxOCA3M1EyMTkgNjUgMjIzIDU4TTIxOCA3M1EyMjYgNzAgMjMyIDY1TTIzMyAxMjdRMjQwIDExMyAyNDQgOThNMjQ0IDk4UTI0MyA4NiAyNDkgNzVNMjQ5IDc1UTI1MSA2NSAyNDggNTZNMjQ5IDc1UTI1MyA2NyAyNjAgNjBNMjQ0IDk4UTI1NCA5MiAyNjIgODNNMjYyIDgzUTI2NiA3NCAyNzMgNjdNMjYyIDgzUTI3MSA4MSAyNzkgNzhNMjMzIDEyN1EyNDcgMTI1IDI1NyAxMTZNMjU3IDExNlEyNjYgMTEwIDI3NCAxMDNNMjc0IDEwM1EyNzcgOTUgMjg0IDkxTTI3NCAxMDNRMjgxIDk5IDI5MCA5OU0yNTcgMTE2UTI2OCAxMTcgMjc4IDExMU0yNzggMTExUTI4NCAxMDcgMjkxIDEwNE0yNzggMTExUTI4NSAxMDcgMjkzIDEwOE0yNTcgMTM4UTI1MiAxMjYgMjUyIDExNE0yNTIgMTE0UTI0NSAxMDggMjQyIDk5TTI0MiA5OVEyMzcgOTYgMjMyIDkxTTI0MiA5OVEyNDEgOTMgMjM4IDg3TTI1MiAxMTRRMjUwIDEwNCAyNTMgOTRNMjUzIDk0UTI1MCA4NiAyNTAgNzhNMjUzIDk0UTI1NyA4NyAyNjEgODJNMjU3IDEzOFEyNjUgMTI4IDI3MSAxMTZNMjcxIDExNlEyNzcgMTA5IDI3OCA5OU0yNzggOTlRMjc5IDkyIDI4MSA4NU0yNzggOTlRMjg0IDk0IDI4OSA4OE0yNzEgMTE2UTI3OCAxMTAgMjg3IDEwN00yODcgMTA3UTI5MyAxMDMgMjk4IDk4TTI4NyAxMDdRMjk0IDEwNSAzMDEgMTA0TTI1NyAxMzhRMjY5IDEzNCAyODMgMTMyTTI4MyAxMzJRMjkyIDEyOSAzMDEgMTI1TTMwMSAxMjVRMzA2IDEyMCAzMTMgMTE3TTMwMSAxMjVRMzA4IDEyNCAzMTUgMTIyTTI4MyAxMzJRMjkzIDEzMSAzMDQgMTI3TTMwNCAxMjdRMzExIDEyMiAzMTkgMTE5TTMwNCAxMjdRMzEyIDEyNiAzMjEgMTI0TTI3NyAxNTNRMjg4IDE0MyAzMDEgMTM1TTMwMSAxMzVRMzA3IDEyNiAzMTUgMTE5TTMxNSAxMTlRMzE3IDExMSAzMjIgMTA1TTMxNSAxMTlRMzIyIDExNCAzMzAgMTEzTTMwMSAxMzVRMzEzIDEzNSAzMjQgMTMwTTMyNCAxMzBRMzM0IDEyNyAzNDMgMTIyTTMyNCAxMzBRMzM0IDEyOSAzNDIgMTI2TTI3NyAxNTNRMjkzIDE1MiAzMDggMTQ2TTMwOCAxNDZRMzE5IDE0MSAzMjkgMTM1TTMyOSAxMzVRMzM4IDEzMiAzNDIgMTI1TTMyOSAxMzVRMzM5IDEzNiAzNDggMTMxTTMwOCAxNDZRMzIwIDE0MSAzMzIgMTQwTTMzMiAxNDBRMzQwIDEzMyAzNTAgMTMxTTMzMiAxNDBRMzQxIDEzNSAzNTIgMTM2TTI4OSAxNDJRMjg4IDEyNSAyODMgMTA5TTI4MyAxMDlRMjc3IDk4IDI2NyA4OU0yNjcgODlRMjU5IDg1IDI1MCA4MU0yNjcgODlRMjY1IDgwIDI1OSA3M00yODMgMTA5UTI4NyA5NiAyODYgODNNMjg2IDgzUTI4NSA3MiAyODMgNjJNMjg2IDgzUTI5MCA3NCAyOTYgNjdNMjg5IDE0MlEyOTkgMTMxIDMwMiAxMTZNMzAyIDExNlEzMDYgMTA1IDMwOCA5NE0zMDggOTRRMzExIDg2IDMwOSA3OE0zMDggOTRRMzE2IDg5IDMxOSA4ME0zMDIgMTE2UTMxMiAxMTEgMzE5IDEwMk0zMTkgMTAyUTMyMSA5MyAzMjggODhNMzE5IDEwMlEzMjcgMTAyIDMzNSA5OE0yODkgMTQyUTMwNSAxMzcgMzIwIDEyOU0zMjAgMTI5UTMzMCAxMjMgMzM5IDExNU0zMzkgMTE1UTM0NiAxMTAgMzUyIDEwM00zMzkgMTE1UTM0NyAxMTEgMzU2IDExMU0zMjAgMTI5UTMzMyAxMzAgMzQ0IDEyNE0zNDQgMTI0UTM1MiAxMjAgMzYxIDExNk0zNDQgMTI0UTM1NCAxMjMgMzY0IDExOU0zMDUgMTU4UTMxOCAxNTAgMzI1IDEzNk0zMjUgMTM2UTMyOSAxMjUgMzM4IDExNk0zMzggMTE2UTM0MiAxMDkgMzQ0IDEwMU0zMzggMTE2UTM0NyAxMTMgMzUzIDEwN00zMjUgMTM2UTMzNiAxMzUgMzQ2IDEyOE0zNDYgMTI4UTM1NCAxMjQgMzU5IDExOE0zNDYgMTI4UTM1NiAxMjggMzY0IDEyNE0zMDUgMTU4UTMxOSAxNTUgMzMyIDE1MU0zMzIgMTUxUTM0MyAxNDggMzUyIDE0Mk0zNTIgMTQyUTM1OCAxMzggMzY0IDEzM00zNTIgMTQyUTM1OSAxMzggMzY3IDEzOU0zMzIgMTUxUTM0MiAxNDcgMzUyIDE0Nk0zNTIgMTQ2UTM2MCAxNDQgMzY3IDEzOU0zNTIgMTQ2UTM2MCAxNDUgMzY3IDE0M00zMTkgMTgzUTMxNyAxNzAgMzIzIDE1N00zMjMgMTU3UTMyMyAxNDcgMzIyIDEzNk0zMjIgMTM2UTMxOSAxMjkgMzE2IDEyM00zMjIgMTM2UTMyNSAxMjggMzI1IDEyME0zMjMgMTU3UTMyNiAxNDggMzM0IDE0MU0zMzQgMTQxUTMzOCAxMzUgMzQwIDEyN00zMzQgMTQxUTMzOSAxMzYgMzQ2IDEzNU0zMTkgMTgzUTMzMiAxNzYgMzQwIDE2Mk0zNDAgMTYyUTM0NCAxNTIgMzUyIDE0NE0zNTIgMTQ0UTM1NyAxMzcgMzU5IDEyOU0zNTIgMTQ0UTM2MSAxNDIgMzY3IDEzNU0zNDAgMTYyUTM1MSAxNTkgMzYyIDE1NU0zNjIgMTU1UTM2OSAxNTAgMzc3IDE0Nk0zNjIgMTU1UTM3MSAxNTIgMzc5IDE1MU0zMTkgMTgzUTMzMiAxODEgMzQ1IDE3N00zNDUgMTc3UTM1NCAxNzIgMzY1IDE2OU0zNjUgMTY5UTM3MSAxNjQgMzc4IDE2ME0zNjUgMTY5UTM3MiAxNjkgMzc5IDE2Nk0zNDUgMTc3UTM1NiAxNzggMzY1IDE3M00zNjUgMTczUTM3MyAxNzAgMzgxIDE2N00zNjUgMTczUTM3NCAxNzQgMzgxIDE2OU0zMzMgMjA0UTM0NSAxOTQgMzU1IDE4Mk0zNTUgMTgyUTM2MCAxNzAgMzY5IDE2Mk0zNjkgMTYyUTM3MCAxNTMgMzc2IDE0Nk0zNjkgMTYyUTM3NiAxNTggMzg0IDE1NE0zNTUgMTgyUTM2NiAxNzUgMzc4IDE3M00zNzggMTczUTM4NyAxNjkgMzk1IDE2NE0zNzggMTczUTM4NyAxNzEgMzk2IDE2OU0zMzMgMjA0UTM0NyAxOTkgMzYyIDE5OE0zNjIgMTk4UTM3NCAxOTYgMzgzIDE4OU0zODMgMTg5UTM5MCAxODMgMzk4IDE3OE0zODMgMTg5UTM5MyAxOTAgNDAxIDE4NU0zNjIgMTk4UTM3MyAxOTUgMzgzIDE5M00zODMgMTkzUTM5MiAxOTEgMzk4IDE4Nk0zODMgMTkzUTM5MiAxOTIgNDAwIDE4OU0zMzMgMjA0UTM0OCAyMDUgMzYxIDE5OE0zNjEgMTk4UTM3MSAxOTUgMzgwIDE4OU0zODAgMTg5UTM4NiAxODUgMzkyIDE3OU0zODAgMTg5UTM4NyAxODggMzk0IDE4Nk0zNjEgMTk4UTM3MiAxOTkgMzgyIDE5M00zODIgMTkzUTM5MCAxOTEgMzk3IDE4Nk0zODIgMTkzUTM4OSAxOTAgMzk2IDE5ME0zMzAgMjA1UTM0MyAxOTkgMzU1IDE5Mk0zNTUgMTkyUTM2NCAxODcgMzcxIDE3OU0zNzEgMTc5UTM3OCAxNzQgMzgyIDE2N00zNzEgMTc5UTM3OCAxNzcgMzg2IDE3Nk0zNTUgMTkyUTM2NSAxODkgMzc0IDE4N00zNzQgMTg3UTM4MSAxODMgMzg4IDE4ME0zNzQgMTg3UTM4MiAxODUgMzg5IDE4NE0zMzAgMjA1UTM0MyAyMDQgMzU1IDE5OU0zNTUgMTk5UTM2NSAxOTYgMzc1IDE5Mk0zNzUgMTkyUTM4MCAxODYgMzg3IDE4M00zNzUgMTkyUTM4MiAxODggMzkwIDE4OE0zNTUgMTk5UTM2NiAxOTkgMzc1IDE5NU0zNzUgMTk1UTM4MyAxOTEgMzkwIDE4OE0zNzUgMTk1UTM4NCAxOTUgMzkxIDE5MSIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNMzMuOCAyMTIuNmgwTS0zIDIxMGgwTS05LjQgMTk4LjNoME0tMTIuNSAxOThoME0tNS40IDE5My44aDBNMjUuOCAyMDEuMmgwTTI3LjYgMjAyaDBNMjcuOSAxOTkuM2gwTTEuMyAyMDAuN2gwTTUuNCAyMDAuNGgwTS0yLjMgMTg5LjZoME0yLjMgMTkxLjdoME0tNC44IDE4MS45aDBNMi4yIDE3Ni45aDBNMjAuMSAyMDMuN2gwTTAuNSAxOTkuNWgwTTcuNSAxOTAuN2gwTTEzLjMgMTk4aDBNMi4yIDE5Mi43aDBNLTkuMyAxOTAuM2gwTTMgMTkyLjNoME0yLjMgMTkzLjJoME01MC45IDIwMy43aDBNMzYuNCAxOTcuOWgwTTI4LjIgMTg5LjFoME04LjkgMTg0LjloME05LjEgMTgwLjNoME02IDE4NS40aDBNMjguOCAxNzQuMmgwTTExLjIgMTcyLjdoME0xNC40IDE2NS42aDBNNTQuNyAxOTBoME01OCAxOTYuMWgwTTMwLjkgMTkyLjRoME0xNy43IDE4My44aDBNMjUuNyAxODguMWgwTTI4LjMgMTc5LjhoME0yNy4yIDE3Ny42aDBNMjQuOSAxNzIuM2gwTTU5LjUgMTg1LjJoME0yNS4yIDE3MS44aDBNMTguOCAxNzcuMmgwTTEzLjUgMTc0aDBNMzguMyAxNzMuMmgwTTMzLjIgMTY5LjVoME0xNy4zIDE3NC4xaDBNMjcuNiAxNjAuNWgwTTI2LjkgMTU4aDBNNjIuNiAxODIuNGgwTTUyLjQgMTc1aDBNNDAuOSAxNzVoME00MCAxNzEuNmgwTTQyIDE3MC44aDBNNTAuMyAxNzQuNWgwTTM1LjUgMTY0LjNoME0zMC43IDE2Mi41aDBNNDkuNiAxNTVoME00MS41IDE0Ni40aDBNNjcuOCAxNTUuMmgwTTY1LjggMTUyLjZoME01NC4xIDE0MC4xaDBNNjYuNyAxNTUuNmgwTTU2LjggMTQ2LjFoME02My45IDEyMS45aDBNMTAxLjUgMTU2LjNoME03Ny4xIDEyNS4zaDBNODcuNSAxMzAuOGgwTTg4LjkgMTA3LjVoME04Ny45IDExMC4zaDBNOTMuNiAxMDguOGgwTTExMS4xIDExOC4zaDBNMTE0LjcgMTQxLjloME0xMjkuNCAxMjMuM2gwTTE0MS4yIDEyOS4xaDBNMTQ0IDEyNy41aDBNODkuNSAxNzMuOGgwTTgyLjYgMTY2LjhoME02Ny43IDE2MS40aDBNNDcuNSAxNjQuNmgwTTQ1LjEgMTYyLjZoME02My4yIDE1OC44aDBNNDYuMSAxNTMuNmgwTTUwLjggMTUwLjVoME02NS4xIDE0OS41aDBNNjAuOCAxMzloME04My40IDE0OS4yaDBNNjIgMTQyLjloME03Ni45IDE0MC4yaDBNNjQuNCAxMzcuMWgwTTc0LjYgMTM4LjZoME02OS4xIDE0MC4yaDBNNzAgMTQxLjVoME03MC40IDEzMS4yaDBNMTAzIDE0MmgwTTcxLjUgMTIzLjhoME03MS4zIDEyNC4zaDBNOTIuMiAxMTEuNmgwTTg2LjUgMTE2LjFoME0xMDcuNSAxMTguN2gwTTEwNy4xIDEwOS40aDBNOTIuNCAxMDUuNGgwTTEwMC40IDEwNS44aDBNMTEyLjggOTQuOWgwTTExOC40IDk2LjZoME0xMjkuOCA5NGgwTTEwNC4xIDEzNmgwTTc2LjkgMTI4LjJoME03MyAxMjcuMWgwTTgzLjEgMTI1LjRoME03NS44IDEyMS43aDBNODMgMTE3LjNoME04NS43IDExOC42aDBNNzMuOCAxMTMuMWgwTTgxLjcgMTE0LjhoME04MC45IDExOS40aDBNMTEyLjUgMTE1LjNoME05MS4xIDEwNS4xaDBNODUuMiAxMTAuMWgwTTg2LjYgMTAwaDBNMTE2LjggMTEzaDBNMTAxLjIgOTcuN2gwTTE0NC40IDEyOS40aDBNMTA5LjkgMTE5LjdoME04OS42IDExNGgwTTEwOS42IDExOC44aDBNODkuMyAxMTEuM2gwTTg5LjggMTEwLjdoME04OS42IDEwNS40aDBNOTIuNyAxMDkuOWgwTTE1MC40IDEyOC41aDBNMTE1LjUgOTMuN2gwTTEzMS45IDk3LjJoME0xMjAuNyA3Ni44aDBNMTU5LjggMTExaDBNMTU3LjMgOTQuMWgwTTE2My44IDc1LjNoME0xNTkuMiA5NC43aDBNMTgwLjYgODUuOGgwTTE3Mi41IDg2LjNoME0xNzMuNiA4Ny44aDBNMTQwLjggODIuOGgwTTE1Ni42IDc2aDBNMTUwLjQgODUuMmgwTTE1OC43IDg2LjVoME0xNzQuMiA4NC4yaDBNMTY3LjQgNzguMWgwTTE3NS43IDgyLjloME0xODAuNCA3OS41aDBNMTc0LjcgNzcuOWgwTTE4NiAxMDUuOWgwTTE5OC42IDg4aDBNMjA2IDgyLjFoME0xOTcuNCA5OS44aDBNMTk1LjggOTVoME0yMDcgOTBoME0xOTYuMSA5NC45aDBNMjA5LjggOTEuNWgwTTE4OC40IDExOC43aDBNMTgzLjIgMTIzLjloME0yMDQuNSAxMTQuNWgwTTIxMC43IDEwNS4xaDBNMjA3LjcgMTAzLjhoME0yMDYuOCAxMTEuOGgwTTIyMC4zIDExMi41aDBNMjEyLjQgMTExLjloME0yMTguOSAxMTZoME0xNjcuNiAxMjkuMmgwTTEzMC41IDEyMC45aDBNMTA3LjIgMTIxLjhoME0xMDYuNiAxMTcuNmgwTTEyMS4zIDExNC44aDBNMTQwLjcgMTIyLjVoME0xMjcuNSAxMTMuNmgwTTEyMS44IDExNC41aDBNMTIzIDExMi44aDBNMTYxLjYgMTE5LjhoME0xNTEuNiAxMDEuOWgwTTEzMy43IDk3LjdoME0xMjkuOSA5My45aDBNMTE3LjkgOTMuOGgwTTEzMCA5OGgwTTE1Ny40IDk5LjRoME0xMzguOCA3Ni41aDBNMTQyLjQgODIuM2gwTTE0NCA3OS4yaDBNMTk4LjIgMTA1LjFoME0xODguMyA5OS40aDBNMTc5LjggOTEuOGgwTTE3NC45IDg1LjNoME0xNTkuNSA3Ni4yaDBNMTU2LjUgNzIuM2gwTTE2Ny45IDU5LjloME0xNjkuNyA2Ni43aDBNMTY3LjEgNjEuN2gwTTE3OS4xIDU1LjdoME0xODEuNSA2Mi4yaDBNMjAwLjMgOTJoME0yMDMuMyA1N2gwTTIxMC4yIDU1LjdoME0yMDAuNiA2NC42aDBNMjEwLjYgNzRoME0yMTQuMyA2OC44aDBNMjI3LjUgNTUuN2gwTTIzMS4zIDY1LjhoME0yNDMuMSA2Mi41aDBNMjQ1LjQgNjcuNWgwTTI1My41IDU5LjVoME0yNTYgNjIuN2gwTTI2Mi44IDcyLjFoME0yNjcuMiA2Ny4xaDBNMjc0LjQgNjkuN2gwTTI4NC43IDgxLjVoME0yMzUuNSAxMjEuNWgwTTI2My44IDExMy41aDBNMjc5LjQgOTUuMWgwTTI3NC4xIDEwMC43aDBNMjY1IDExMi4zaDBNMjgxIDExMC41aDBNMjU4LjYgMTIzaDBNMjU2IDExMi4zaDBNMjUzLjggMTA4LjhoME0yMzIuNiA5MS42aDBNMjM4LjIgODcuOGgwTTIzNy44IDg5LjloME0yNDkuOCAxMDUuM2gwTTI1Ny4zIDgxLjhoME0yNTUuOSA4MmgwTTI1NS45IDkxLjFoME0yNzguOCAxMDcuNWgwTTI4My4yIDkwaDBNMjgxLjMgOTcuNGgwTTI5Ny45IDk4LjZoME0zMDIuMSA5Ni45aDBNMjg5LjcgMTAwLjJoME0yOTUuNyAxMTkuNmgwTTMxNS44IDExMi40aDBNMzEwLjQgMTEyLjloME0yOTYuOCAxMzIuOGgwTTMxMS43IDExNy41aDBNMzE0LjIgMTE4LjhoME0zMjEuOCAxMTkuMWgwTTMxNy41IDEyNi41aDBNMjkyLjkgMTM2LjhoME0zMDMuNiAxMjEuMWgwTTMyMS42IDEwNmgwTTMxNC45IDExOC4zaDBNMzE4LjkgMTE0LjJoME0zNDcuOSAxMjQuNmgwTTMzNS41IDEyNGgwTTMzNi42IDEyNGgwTTI4Ni45IDE0NS40aDBNMjg0LjQgMTUxLjhoME0zMTYuOSAxMzcuNWgwTTMzOS4zIDEyMS42aDBNMzM3LjggMTI2LjVoME0zMzguMSAxMzkuOWgwTTM0NS41IDEzOC41aDBNMjY2LjUgNzkuOGgwTTMxMy44IDk4LjJoME0zMDEuMyAxMDQuNGgwTTMxNi40IDg0LjJoME0zMTIgODRoME0zMTUuOCA4Mi4xaDBNMzI0IDEwNC43aDBNMzE3LjUgOTguM2gwTTMyNS4yIDk1LjloME0zMjcuNyA4OC42aDBNMzI0LjcgOThoME0zMDMuOCAxMzguMWgwTTM0MC4yIDExNi4yaDBNMzUyLjYgMTA4aDBNMzQ3LjcgMTE3LjloME0zNjAuOCAxMTcuM2gwTTM1MS40IDExMi44aDBNMzUzLjIgMTIyLjFoME0zNjIuMSAxMTRoME0zMzUuNyAxMTQuM2gwTTM0MC41IDExNC41aDBNMzQ5IDExNWgwTTM0OS40IDExNS40aDBNMzI1LjkgMTUwLjNoME0zMzguOSAxNDcuNmgwTTM2Mi42IDE0MS4xaDBNMzY1LjcgMTMyLjZoME0zNTEuNyAxNDIuOWgwTTM1OC45IDE0MS4yaDBNMzQwLjEgMTQzLjNoME0zNTIuMSAxNDYuMmgwTTM1Ni41IDEzNy42aDBNMzcxLjggMTQxLjJoME0zNTYuMiAxNDcuNGgwTTMxOSAxNjkuNGgwTTMyNyAxNDhoME0zMTMuNCAxMzQuMWgwTTMyNSAxMjQuOWgwTTMyOC43IDEyOWgwTTM0Ni4xIDEyOC44aDBNMzM0LjYgMTMxLjhoME0zNDMuNCAxMzYuNmgwTTM0NC42IDE1MS40aDBNMzUwLjUgMTQ4aDBNMzU4LjYgMTM3LjRoME0zNTUuMiAxMzcuMmgwTTM1MC45IDE0MC43aDBNMzY3LjEgMTM1LjdoME0zNTcuNSAxNTEuMmgwTTM3My44IDE0Ni45aDBNMzY5IDE1MC45aDBNMzY3LjEgMTUxLjNoME0zNzguMiAxNDguNGgwTTM1OSAxNzMuMWgwTTM3NC4zIDE2Mi40aDBNMzY0LjYgMTY2LjhoME0zNjUuNCAxNzMuOGgwTTM3OC4zIDE2NS4xaDBNMzQ3LjEgMTkxLjRoME0zNzMuMyAxNjMuMmgwTTM3MS42IDE0OS4xaDBNMzc3LjUgMTU2LjdoME0zNzUuNCAxNTRoME00MDAuOSAxNzEuNWgwTTM0Ni4yIDE5OC4zaDBNMzgxLjIgMTkyLjhoME0zOTQuNSAxNzkuMmgwTTM4NC42IDE4NC4yaDBNMzk1LjUgMTc5LjZoME0zODYuNiAxOTAuOWgwTTM2NS45IDE5NS4zaDBNMzkxLjQgMTg5LjNoME0zNTUuOCAxOTYuNWgwTTM1My4zIDE5Ny4yaDBNMzkzLjUgMTg1LjdoME0zODMuNyAxODYuNmgwTTM2OC44IDE5NC43aDBNMzc1LjEgMTkwLjhoME0zODkuOCAxODUuNGgwTTM4NC45IDE3MC4zaDBNMzg3LjIgMTc2LjloME0zNjUuMyAxOTAuN2gwTTM3MC40IDE4My40aDBNMzg2LjQgMTc1LjNoME0zODguNiAxNzYuNWgwTTM4Ny43IDE4Mi41aDBNMzQ4LjEgMTk1aDBNMzUyLjMgMTk1LjRoME0zNjQgMTkxLjFoME0zNTYuMyAxOTQuNGgwTTM4MC41IDE3OC44aDBNMzgzLjYgMTkwLjhoME0zNzUuNyAxOTIuN2gwTTM3MS41IDE4OS40aDBNMzkxIDE4NC43aDBNMzc4LjcgMTg2LjloMCIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOmNhbGModmFyKC0taWxsby13LDEuNikgKiAxLjM1KTtzdHJva2UtbGluZWNhcDpyb3VuZDtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMiAtIC42KSwxKSIvPjxwYXRoIGQ9Ik00Ny44IDIxNi43aDBNMTYuNCAyMDdoME0xNC43IDIxMS45aDBNLTAuNyAyMDIuM2gwTS00LjMgMjA4aDBNNy42IDIwMS44aDBNMy40IDE5OS45aDBNMTUuNyAyMDMuOGgwTTUuMiAyMDQuM2gwTS0xMSAxOTguOWgwTTUuMyAyMDMuN2gwTS0yLjEgMjAxLjJoME0yLjQgMTk3aDBNMTEgMTk4LjRoME0tNC44IDE5OS4yaDBNNS44IDE5NC4xaDBNMCAxOTcuMWgwTS0yLjIgMTkwLjZoME0zLjEgMTkxLjZoME0xMC4zIDE5Ny40aDBNMi45IDE5MS4xaDBNMC41IDE4NC4xaDBNNDIuMyAyMDEuN2gwTTQ1LjEgMjAyLjZoME02LjQgMTk5LjZoME0wLjEgMTkyLjRoME0tNi4zIDE5Mi40aDBNMC4zIDE5MC42aDBNLTYuMiAxOTUuNGgwTTcuNSAxOTJoME0wLjkgMTg5LjdoME0xIDE4OWgwTTMxLjMgMTkxLjRoME0xNSAxODEuMmgwTS0xLjYgMTc5LjNoME00LjQgMTgzLjhoME0yOC4yIDE3NS43aDBNMTIuMSAxNjkuOWgwTTE0LjkgMTY1LjdoME0yMy42IDE2MS44aDBNMjEuOCAxNjMuN2gwTTQxLjggMTg1LjloME0yMiAxODkuMmgwTTI0LjUgMTg0aDBNMjQuNCAxODAuNWgwTTI3LjMgMTc5LjZoME00My43IDE4NC44aDBNMzEuMyAxODYuMmgwTTI3LjQgMTgwLjhoME0yMi40IDE3OGgwTTI2LjYgMTc5LjRoME02NS4yIDE5MS45aDBNNDguOCAxODMuN2gwTTM3LjQgMTgxaDBNMTUuMyAxNzUuN2gwTTIzIDE3NGgwTTMzIDE3My43aDBNNTIuNiAxNzkuMmgwTTIxLjQgMTY3LjdoME0zNC44IDE2MmgwTTY0LjIgMTc5LjhoME00Ni4xIDE3My45aDBNMzAuMSAxNjloME0yNC45IDE3MC40aDBNMjkuMiAxNjguNGgwTTM3LjEgMTczaDBNMjMuMyAxNjEuM2gwTTMyLjggMTY4LjhoME0yOS42IDE2NS41aDBNMzYuNSAxNjQuM2gwTTc5LjkgMTc2aDBNNzIuNCAxNzEuMmgwTTU1IDE2MGgwTTY0LjggMTY0LjFoME00OC4zIDE1Ny40aDBNNTAuOSAxNTguNGgwTTQ5LjYgMTQ4LjloME00NS4zIDE0Ny4zaDBNNDkuNCAxMzcuNWgwTTU3LjggMTM3LjRoME02MS4xIDEzMi45aDBNNTkgMTQyaDBNNTQuMyAxMzguNGgwTTkyLjMgMTY0LjJoME05Ny44IDE2NS43aDBNNzEuMSAxNTAuN2gwTTUxIDE0Mi4zaDBNNTAuNCAxNTAuNGgwTTQ2LjkgMTQ2LjJoME01My42IDE0NS4yaDBNNTcuNyAxNDAuOGgwTTY3LjYgMTQxLjhoME02NC4xIDE0MS41aDBNNTMuOCAxMjkuNmgwTTYxLjMgMTM2aDBNNTIuNCAxMzEuMWgwTTY1LjMgMTM0LjdoME01OS4zIDEyNS40aDBNOTYgMTU3LjJoME03NS4zIDEyNi41aDBNODUuNSAxMjguNWgwTTY3LjQgMTIyLjFoME03OS43IDEyNS43aDBNNzEuMyAxMjcuNmgwTTc0LjIgMTEzLjNoME03Ni43IDExNy4xaDBNOTAuNCAxMjkuMWgwTTgwLjUgMTA3LjNoME04OC4xIDExMC42aDBNOTcuNiAxMDcuNGgwTTEwOC4xIDE2MS43aDBNMTAzLjUgMTQ4LjdoME0xMTcuMSAxMzcuN2gwTTExOS43IDEyNi40aDBNMTExLjUgMTE1aDBNMTEzLjggMTE2LjJoME0xMjcuMSAxMTcuN2gwTTEzMC4xIDExNmgwTTEyMi44IDEyMS41aDBNMTI2LjYgMTM4LjZoME0xMzMuNCAxMjYuMmgwTTEzNS4yIDEyMi44aDBNMTM0LjMgMTM3aDBNNTYgMTY0LjJoME00Ni43IDE1OC40aDBNNTcgMTYzLjFoME01Ni42IDE1OS40aDBNNjAuMiAxNjEuNmgwTTY4LjQgMTYyLjVoME01Mi43IDE1OC4zaDBNNTYuOCAxNTEuOWgwTTQ5LjcgMTYxLjFoME01Ny44IDE1Ny44aDBNNTkuMyAxNTZoME00Ni40IDE1NC42aDBNODYuNyAxNjUuNWgwTTgzLjMgMTY1LjdoME03MC42IDE1NC41aDBNNzIuOSAxNTguN2gwTTQ3LjUgMTUyLjloME01My4zIDE1NC44aDBNNTIuNCAxNDYuN2gwTTQ4LjUgMTU3LjhoME03MS45IDE1OC4xaDBNNzcgMTUxLjJoME01Mi43IDE0Ni45aDBNNTkuOCAxNDQuNGgwTTU5LjcgMTM2LjNoME01NS43IDE0My42aDBNMTA2IDE0Ny45aDBNOTUuOCAxNTAuNWgwTTgwLjYgMTM5LjloME01Ny41IDEzOC42aDBNNjkuOSAxNDAuNmgwTTg4LjIgMTQyLjFoME03NC45IDEzNy44aDBNNzMuNCAxNDEuOWgwTTY5IDEzMGgwTTcxLjIgMTMyLjdoME0xMDkuMiAxMzQuN2gwTTk2LjEgMTMyLjFoME04OS43IDEyNS4xaDBNNzYuNyAxMjUuMWgwTTc0LjggMTIzLjZoME04MS44IDEyMS41aDBNNzAuOCAxMTUuOWgwTTk0LjQgMTIwLjNoME05NiAxMjNoME05MC4xIDExNC40aDBNODcuMSAxMDdoME05MS45IDEwOC44aDBNODYuNCAxMTUuNmgwTTEyMS42IDE0NC43aDBNMTE2LjUgMTQyLjJoME05OCAxMDYuNmgwTTg2LjYgMTAxLjhoME05My45IDk2LjNoME0xMDAuOCA5OGgwTTEyMi4zIDEwNS43aDBNMTIxIDExNS4yaDBNMTE3IDkzLjloME0xMTguOCA5My41aDBNMTIyLjMgODkuMWgwTTExNC42IDEzNC41aDBNOTMuOCAxMjUuMmgwTTgwLjggMTIxLjJoME03MS42IDEyOC40aDBNNzUuMiAxMjcuOWgwTTkxIDEyNGgwTTg2LjIgMTI1LjVoME03Ni4yIDEyMS4xaDBNMTMxLjggMTM0LjloME0xMTkuNiAxMjMuMWgwTTEwOS4yIDEwOC40aDBNOTguMiAxMDcuNWgwTTk4LjcgMTA3LjRoME04OS40IDEwNS43aDBNMTE2LjMgMTA4LjFoME0xMDYuNSA5Ni4zaDBNOTAuOCA5My44aDBNMTA4LjcgOTAuM2gwTTEwMy40IDkwLjVoME0xMDguMSA4Mi44aDBNMTMxLjcgMTI1LjVoME0xMTQuMiAxMTcuMmgwTTk1LjkgMTE2LjZoME05NS4xIDExNC4zaDBNODcuOSAxMTEuMmgwTTg1LjggMTEwLjFoME05NC45IDExMi4yaDBNMTE3LjIgMTIxLjJoME05Mi43IDExMy4yaDBNODcuOCAxMDkuNGgwTTE0My40IDEwOC40aDBNMTIyLjEgMTAxLjdoME0xMjIuNiA5OS43aDBNMTA3LjQgODkuMmgwTTExNS44IDkyLjdoME0xMDQuNyA5My4zaDBNMTIyLjEgODkuOGgwTTExMS43IDg0LjZoME0xMzcuNyA4OS4yaDBNMTI4LjUgNzkuN2gwTTEyNC44IDgzLjFoME0xMzUuNCA3OS45aDBNMTI4LjcgNzYuNGgwTTEyNy43IDgwLjhoME0xNTQuMiAxMDYuN2gwTTE1MS4zIDk1LjNoME0xNTMuOCA3Ni40aDBNMTYwLjQgNjYuNGgwTTE2MC4xIDcxLjRoME0xNjkuOSA3Ni41aDBNMTY5LjYgNzIuNmgwTTE2OC4xIDk1LjJoME0xNzYuOSA3OC41aDBNMTgzLjYgODdoME0xNzYuNiA4OC4yaDBNMTcxLjQgMTIxLjJoME0xNjkuNSAxMTguOWgwTTE2MC41IDkxLjFoME0xNTcgOTQuN2gwTTE0NC4zIDgzLjloME0xNTUuOCA4OWgwTTE2Ny40IDg3LjFoME0xNjUuNCA3OC4yaDBNMTgzLjkgNzcuOGgwTTE3NS4yIDEyNC41aDBNMTg3LjggOTMuOGgwTTE4MyA4OS43aDBNMTkxLjMgNzIuMmgwTTE5MS4xIDgxLjZoME0xOTMuNiA4Mi4xaDBNMjAxIDc0LjdoME0xODkuOSAxMDguOWgwTTIwMC4yIDk2LjRoME0yMDQuNCA5Ny4zaDBNMTk3LjUgMTEzLjZoME0yMTYuNiAxMDAuMWgwTTIxMy4zIDEwMy43aDBNMjE4LjUgMTAyLjFoME0yMjcuMSAxMDcuOGgwTTIxMy40IDEyMC4xaDBNMjE3LjIgMTA3LjJoME0yMTMgMTEwLjRoME0yMjUuNSAxMDguOGgwTTE2Ny43IDEyNi42aDBNMTM1LjYgMTI0LjNoME0xMTcuNCAxMTguNGgwTTExNCAxMTkuOWgwTTExNi45IDEyMS4xaDBNMTM5LjQgMTIzaDBNMTEyLjQgMTE4LjZoME0xMjAuNSAxMTkuOWgwTTExOC4yIDEwOC43aDBNMTYzIDEyNC41aDBNMTIxLjkgMTAwLjFoME0xMTcuNCA5NS43aDBNMTIzIDkxLjFoME0xNDQuNyA4OC43aDBNMTM1LjIgODMuM2gwTTE0MC4xIDgwLjZoME0xMzMuOSA4Mi42aDBNMTU0LjkgNzhoME0xNjguOCA3OS4xaDBNMTU1LjMgNzYuN2gwTTE1Ni42IDc3LjdoME0xODcuOCA4My40aDBNMTgyLjIgNzkuMmgwTTE4MC40IDU1LjVoME0yMDMuOSAxMTBoME0yMDcuNCA3NS4xaDBNMjA3LjggODBoME0yMDEgNjYuNmgwTTE5Ni42IDYwaDBNMjAxLjMgNjEuMmgwTTIxMy42IDc0LjhoME0yMjAuNSA2Ni4zaDBNMjI0LjIgNjYuMWgwTTIyMC43IDY5LjJoME0yMzUuNSAxMTYuMWgwTTI0OC40IDk3aDBNMjQxLjkgODIuMmgwTTI0MiA3Ni4xaDBNMjQ4IDYxLjhoME0yNTEuMiA2MS42aDBNMjU4LjIgODQuM2gwTTI1NS40IDg3LjVoME0yNjQuNiA4NC44aDBNMjcwLjggODIuMmgwTTI0MyAxMjYuM2gwTTI2NCAxMDkuNmgwTTI4MC41IDkzLjZoME0yNzkuOSA5Ni4zaDBNMjgzLjEgOTcuM2gwTTI3OC44IDEwMy41aDBNMjcwLjEgMTA5LjZoME0yOTIuOCA5OS4yaDBNMjkzLjMgMTA0LjVoME0yODYuMSAxMDguNWgwTTI4OS40IDEwOGgwTTI4NS4zIDExMy4xaDBNMjU0LjMgMTA2LjhoME0yMzMuNSA5NWgwTTIzOS4zIDk0LjhoME0yMzkuMSA5NS4zaDBNMjU5IDkzLjhoME0yNTMuNSA4MS4xaDBNMjU3LjQgODUuNWgwTTI1My41IDg3LjFoME0yNjcuNyAxMjQuNmgwTTI1Ny4zIDEyMC4zaDBNMjcwLjQgMTA0LjJoME0yODMuNSA5Ni42aDBNMjc1LjggODIuOGgwTTI5My4yIDg1aDBNMjkwLjcgODkuMWgwTTI3MS4zIDEwNy45aDBNMjc4LjUgMTE0LjhoME0yOTQuNyA5NC40aDBNMzA0LjQgMTA2LjVoME0yOTUuNSAxMDcuMWgwTTI3MS4xIDEzOC40aDBNMjY1LjggMTM1LjVoME0yOTcuNCAxMjMuMWgwTTMwNS45IDEyMS41aDBNMzE1LjUgMTI0LjloME0zMDcuMiAxMjIuNmgwTTMxMC4xIDEyMi41aDBNMjg5LjYgMTI2LjFoME0zMTUuNyAxMTZoME0zMTQuNSAxMjIuM2gwTTMwMCAxMzkuOWgwTTMxMC4zIDEzMi4xaDBNMzE2LjggMTA5LjhoME0zMTUuMiAxMDYuN2gwTTMxOS4xIDExNi44aDBNMzEyLjIgMTMzLjRoME0zMTEuNSAxMjYuM2gwTTMzOS45IDEyNS44aDBNMzM0LjYgMTIxLjZoME0zMzguMyAxMjUuMWgwTTMxMC45IDEzNy42aDBNMzM3LjggMTIwLjVoME0zMzYgMTMwaDBNMzQ2LjYgMTMzLjdoME0zNDAuNiAxMzAuMmgwTTMxOS45IDEzNi4yaDBNMzE0LjggMTM3LjNoME0zMzkuNiAxMzIuM2gwTTM0OS42IDEzMS4yaDBNMzMyLjEgMTM4LjJoME0zNDEuNSAxMzUuNGgwTTI5Mi4xIDEzMC4yaDBNMjg0LjEgMTI4aDBNMjc0LjMgMTAzLjdoME0yNzAgOTQuN2gwTTI1MS45IDg2aDBNMjU0LjUgODAuOWgwTTI1NS44IDgwLjRoME0yNjIuMSA3OS44aDBNMjY4LjMgODMuMWgwTTI4NC43IDg4LjFoME0yODkuNSA5NC4xaDBNMjc2LjUgNjIuM2gwTTI3OC4xIDYyLjZoME0yODMgNjcuMWgwTTI5OS42IDcxLjhoME0yOTIuNSA3OC40aDBNMjk2LjIgNjIuMWgwTTI5Ni4zIDExNS4zaDBNMjkzLjcgMTE5LjFoME0zMDEuNyA4MC42aDBNMzEzLjQgNzUuM2gwTTMxMi40IDg5LjVoME0zMjQuNSA5MS4yaDBNMzI0LjQgOTMuM2gwTTMyMi41IDk2LjNoME0zMDkuNSAxMzBoME0zNDIuOSAxMTkuNWgwTTM1Mi43IDEwMS41aDBNMzU0LjggMTA3LjhoME0zNDYuMSAxMTcuMWgwTTM1MC4zIDEwOC4zaDBNMzQzLjggMTEzaDBNMzMwLjkgMTIzaDBNMzM3LjggMTIzLjJoME0zNTguNSAxMjFoME0zMjkuOSAxMzkuNWgwTTMxNi40IDEzOC43aDBNMzM0LjYgMTMxLjZoME0zNDMuNiAxMTEuNGgwTTM0NC42IDEwMS40aDBNMzQ5LjkgMTA4LjhoME0zNDIuNSAxMDUuMmgwTTMzMS43IDEyOC4yaDBNMzMxLjMgMTMxLjdoME0zNTEuOCAxMTkuN2gwTTM2MSAxMjEuM2gwTTM2My42IDExOC42aDBNMzU2LjggMTIxaDBNMzYwLjUgMTE5aDBNMzIwLjEgMTUxLjloME0zNTMuNyAxMzguN2gwTTM1OSAxMzdoME0zNTUuOCAxNDAuNGgwTTM2OC4xIDEzOC42aDBNMzU5LjYgMTQ4LjhoME0zNTkgMTM5LjdoME0zMjYuNiAxNjMuOWgwTTMyMy45IDEzNS45aDBNMzI0LjMgMTI0LjRoME0zMTIuNiAxMzAuNWgwTTMzMC4xIDEyN2gwTTMyNy43IDE0OC41aDBNMzI2LjkgMTQ1LjRoME0zMzkuNSAxMjguMWgwTTMzOS42IDE0MC4yaDBNMzQzIDEzMy4zaDBNMzMwLjQgMTcxLjdoME0zMzEuNyAxNjkuMWgwTTM1OCAxMzVoME0zNjguOCAxMzguM2gwTTM1Ni4yIDE1OS44aDBNMzY4LjYgMTU1aDBNMzY5IDE1MS43aDBNMzM2LjUgMTc4LjNoME0zMjcuMyAxNzYuNmgwTTM2MC45IDE3Mi44aDBNMzcxLjggMTY0LjRoME0zNzYuMiAxNTguNmgwTTM2Mi44IDE3MGgwTTM2NC40IDE2MmgwTTM1Ny4yIDE3MS41aDBNMzcyLjIgMTcyLjJoME0zNzAuOCAxNjQuOWgwTTM4MC45IDE2OS40aDBNMzY2LjQgMTcxLjdoME0zNjQuOCAxNzEuMWgwTTM0OC4yIDE4Ni44aDBNMzYxLjYgMTcxLjVoME0zODAuMiAxNTAuNmgwTTM3MC44IDE1Ni4zaDBNMzgyLjEgMTU2LjloME0zNjYuOCAxNzEuM2gwTTM2OC4xIDE4Mi40aDBNMzg3LjYgMTY0LjRoME0zOTYuNCAxNjEuM2gwTTM5NC40IDE2NC4xaDBNMzkwLjEgMTcwLjRoME0zOTAgMTcyLjNoME0zNTQuNCAxOTguMWgwTTM3MC40IDE5MS42aDBNMzkyLjggMTgxLjVoME00MDMuNiAxODEuMWgwTTM3Ny41IDE5NC4yaDBNMzk2IDE4OS45aDBNMzg4LjMgMTkwLjhoME0zOTkuMSAxODYuMWgwTTM5MS43IDE5MC40aDBNMzg1LjkgMTg1LjRoME0zNjcuMiAxOTJoME0zNjYuNyAxOTAuOWgwTTM5NiAxODMuNGgwTTM4Mi4xIDE3OS40aDBNMzg1LjQgMTg3LjJoME0zODguOSAxOTAuMWgwTTM4MSAxODYuNmgwTTM4NS4zIDE4NS41aDBNMzk1LjUgMTg0LjNoME0zODguNCAxOTNoME0zOTQuOCAxODYuNWgwTTM1MS42IDE5Mi44aDBNMzQ3LjggMTk1LjdoME0zNjIuMSAxODUuNGgwTTM2MS41IDE3OS4yaDBNMzc0LjMgMTc0LjZoME0zNzcuNCAxNzAuNWgwTTM3Mi4zIDE3OWgwTTM4OS45IDE3NGgwTTM4Mi4yIDE3OC4xaDBNMzc3LjQgMTgxLjZoME0zODEuNCAxODYuN2gwTTM5MC43IDE4NC45aDBNMzc4LjMgMTgwLjFoME0zOTQuOCAxOTEuNmgwTTM4Ny4zIDE5Mi41aDBNMzgwLjQgMTg3LjJoME0zODguMiAxODYuMWgwTTM4Mi42IDE4OC42aDBNMzg3LjggMTg5aDAiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tZmxvd2VyLCNlOWIyMWEpO3N0cm9rZS13aWR0aDpjYWxjKHZhcigtLWlsbG8tdywxLjYpICogMi42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMyAtIDIpLDEpIi8+PHBhdGggZD0iTTUwIDMzMEwzNjAgMzMwTTIzNS43IDMzMHExLjUgLTYgLjUgLTEwTTIzOC43IDMzMHExIC00IDQgLTdNMjE3LjQgMzMwcTEuNSAtNiAuNSAtMTBNMjIwLjQgMzMwcTEgLTQgNCAtN003OC43IDMzMHExLjUgLTYgLjUgLTEwTTgxLjcgMzMwcTEgLTQgNCAtNyIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48L3N5bWJvbD48c3ltYm9sIGlkPSJzZWRvbmEiIHZpZXdCb3g9IjAgMCA2MjAgMzAyIj48cGF0aCBkPSJNNDAgMjkwQzQyLjggMjg0LjUgNjUuMiAyMzYuNCA3MCAyMzBDNzQuOCAyMjMuNiA4OC45IDIyNS4zIDkyIDIyMEM5NS4xIDIxNC43IDEwMC45IDE3Ny4zIDEwNCAxNzJDMTA3LjEgMTY2LjcgMTIyLjkgMTY3LjMgMTI2IDE2MkMxMjkuMSAxNTYuNyAxMzUuOCAxMTkgMTM4IDExNEMxNDAuMiAxMDkgMTQ4LjIgMTEzLjcgMTUwIDEwOEMxNTEuOCAxMDIuMyAxNTYuMiA1Ny43IDE1OCA1MkMxNTkuOCA0Ni4zIDE2Ny44IDQzLjEgMTcwIDQ2QzE3Mi4yIDQ4LjkgMTc5LjYgODEuMSAxODIgODRDMTg0LjQgODYuOSAxOTMuOCA4My4xIDE5NiA3OEMxOTguMiA3Mi45IDIwNCAzMy4zIDIwNiAyOEMyMDggMjIuNyAyMTUuOCAxNi4zIDIxOCAyMEMyMjAuMiAyMy43IDIyNy4xIDYzIDIzMCA2OEMyMzIuOSA3MyAyNDcuMSA2OS4yIDI1MCA3NEMyNTIuOSA3OC44IDI1OC43IDExNC45IDI2MiAxMjBDMjY1LjMgMTI1LjEgMjgyLjUgMTI0LjUgMjg2IDEzMEMyODkuNSAxMzUuNSAyOTYgMTc0LjEgMzAwIDE4MEMzMDQgMTg1LjkgMzI1LjIgMTg4LjUgMzMwIDE5NEMzMzQuOCAxOTkuNSAzNDYuNSAyMzMuOSAzNTIgMjQwQzM1Ny41IDI0Ni4xIDM4My44IDI1NS40IDM5MCAyNjBDMzk2LjIgMjY0LjYgNDE3LjIgMjg3LjIgNDIwIDI5MCIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNTQgMjc0QzY3LjggMjczLjkgMTA4LjMgMjczLjEgMTM3IDI3My4yQzE2NS43IDI3My4zIDE5Ni4zIDI3NC40IDIyNiAyNzQuNkMyNTUuNyAyNzQuOCAyODYuMyAyNzQuNyAzMTUgMjc0LjZDMzQzLjcgMjc0LjUgMzg0LjIgMjc0LjEgMzk4IDI3NE02Mi41IDI1N0M3NS4yIDI1Ny4yIDExMi4xIDI1OC4zIDEzOC40IDI1OC4xQzE2NC44IDI1OCAxOTMuMSAyNTYuMyAyMjAuNCAyNTZDMjQ3LjcgMjU1LjcgMjc2IDI1NiAzMDIuNCAyNTYuMUMzMjguNyAyNTYuMyAzNjUuNiAyNTYuOSAzNzguMyAyNTdNOTEuNCAyMjNDMTAxLjIgMjIyLjggMTI5LjUgMjIyIDE1MCAyMjEuOUMxNzAuNiAyMjEuNyAxOTMuMSAyMjEuOCAyMTQuNiAyMjIuMUMyMzYuMiAyMjIuNCAyNTguNyAyMjMuNiAyNzkuMyAyMjMuN0MyOTkuOCAyMjMuOSAzMjguMSAyMjMuMSAzMzcuOSAyMjNNMTAxLjUgMjA2QzExMC41IDIwNS44IDEzNi41IDIwNC44IDE1NS42IDIwNC44QzE3NC42IDIwNC44IDE5NS42IDIwNi4xIDIxNS42IDIwNi4xQzIzNS42IDIwNi4xIDI1Ni43IDIwNS4xIDI3NS43IDIwNS4xQzI5NC43IDIwNS4xIDMyMC43IDIwNS44IDMyOS43IDIwNk0xMDUuOCAxODlDMTEzLjkgMTg4LjkgMTM3LjMgMTg4LjQgMTU0LjYgMTg4LjNDMTcxLjkgMTg4LjMgMTkxLjIgMTg4LjUgMjA5LjUgMTg4LjhDMjI3LjggMTg5LjEgMjQ3LjEgMTkwIDI2NC40IDE5MC4xQzI4MS43IDE5MC4xIDMwNS4xIDE4OS4yIDMxMy4zIDE4OU0xMzMuOCAxNTVDMTM5LjYgMTU1LjEgMTU2LjMgMTU1LjYgMTY5LjEgMTU1LjNDMTgxLjggMTU1LjEgMTk2LjYgMTUzLjYgMjEwLjQgMTUzLjRDMjI0LjEgMTUzLjMgMjM4LjkgMTU0IDI1MS43IDE1NC4zQzI2NC41IDE1NC41IDI4MS4xIDE1NC45IDI4NyAxNTVNMTM4IDEzOEMxNDMuNSAxMzcuOCAxNTkgMTM2LjcgMTcxLjEgMTM2LjlDMTgzLjEgMTM3LjEgMTk3LjEgMTM4LjggMjEwLjEgMTM5LjJDMjIzLjEgMTM5LjUgMjM3LjIgMTM5LjIgMjQ5LjIgMTM5QzI2MS4yIDEzOC44IDI3Ni43IDEzOC4yIDI4Mi4yIDEzOE0xNDIuMiAxMjFDMTQ2LjYgMTIxLjIgMTU4LjYgMTIxLjggMTY4LjMgMTIyQzE3OCAxMjIuMiAxODkuNiAxMjIuMSAyMDAuMyAxMjJDMjExIDEyMiAyMjIuNyAxMjIgMjMyLjQgMTIxLjhDMjQyIDEyMS42IDI1NC4xIDEyMS4xIDI1OC40IDEyMU0xNTYuNiAxMDRDMTYwIDEwNC4yIDE2OS40IDEwNS4zIDE3Ny40IDEwNS40QzE4NS4zIDEwNS42IDE5NS4zIDEwNS4zIDIwNC4yIDEwNC45QzIxMy4xIDEwNC42IDIyMy4xIDEwMy40IDIzMSAxMDMuMkMyMzkgMTAzLjEgMjQ4LjQgMTAzLjkgMjUxLjggMTA0TTE1OSA4N0MxNjIuMiA4Ny4yIDE3MC43IDg4LjEgMTc4LjEgODguMUMxODUuNSA4OC4xIDE5NC44IDg3IDIwMy4yIDg3QzIxMS42IDg2LjkgMjIwLjkgODcuOCAyMjguMyA4Ny44QzIzNS43IDg3LjggMjQ0LjIgODcuMSAyNDcuNCA4N00xNjEuNCA3MEMxNjEuNCA3MCAxNjAuMSA3MC4yIDE2MSA3MC4yQzE2MS44IDcwLjIgMTY0LjcgNjkuOSAxNjYuNSA2OS44QzE2OC4zIDY5LjcgMTcxLjIgNjkuNSAxNzIgNjkuNkMxNzIuOSA2OS42IDE3MS43IDY5LjkgMTcxLjYgNzBNMjAzLjYgNzBDMjA0LjIgNzAgMjA1LjEgNjkuOSAyMDcuNCA2OS44QzIwOS42IDY5LjcgMjEzLjkgNjkuNiAyMTcuMSA2OS40QzIyMC40IDY5LjIgMjI0LjYgNjguNyAyMjYuOSA2OC44QzIyOS4yIDY4LjkgMjMwIDY5LjggMjMwLjcgNzBNMjA3IDUzQzIwNy4xIDUzLjIgMjA2LjIgNTMuOSAyMDcuMyA1NEMyMDguNCA1NC4yIDIxMS41IDUzLjkgMjEzLjYgNTRDMjE1LjcgNTQgMjE4LjggNTQuNyAyMTkuOSA1NC42QzIyMSA1NC40IDIyMC4yIDUzLjMgMjIwLjIgNTMiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTQzMCAyOTBDNDMyIDI4Ni4zIDQ0OC4zIDI1Ni44IDQ1MiAyNTBDNDU1LjcgMjQzLjIgNDY2LjkgMjI0LjEgNDcwIDIxNkM0NzMuMSAyMDcuOSA0ODMuMiAxNjkuOSA0ODYgMTYyQzQ4OC44IDE1NC4xIDQ5Ny42IDEzMy41IDUwMCAxMzBDNTAyLjQgMTI2LjUgNTA5LjggMTIzLjggNTEyIDEyNEM1MTQuMiAxMjQuMiA1MjEuNiAxMjguMiA1MjQgMTMyQzUyNi40IDEzNS44IDUzNS40IDE1OC41IDUzOCAxNjZDNTQwLjYgMTczLjUgNTQ4LjkgMjA2LjMgNTUyIDIxNEM1NTUuMSAyMjEuNyA1NjcuNiAyNDMgNTcyIDI1MEM1NzYuNCAyNTcgNTk3LjQgMjg2LjMgNjAwIDI5MCIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNDQ0LjggMjc0QzQ1MC4xIDI3NC4xIDQ2NC44IDI3NC42IDQ3Ni4zIDI3NC42QzQ4Ny44IDI3NC42IDUwMS4zIDI3NC4xIDUxMy44IDI3NC4yQzUyNi4zIDI3NC4yIDUzOS44IDI3NC44IDU1MS4zIDI3NC44QzU2Mi44IDI3NC44IDU3Ny41IDI3NC4xIDU4Mi44IDI3NE00NTQuMSAyNTdDNDU4LjUgMjU2LjggNDcwLjYgMjU1LjcgNDgwLjMgMjU1LjhDNDkwLjEgMjU1LjkgNTAxLjggMjU3LjQgNTEyLjUgMjU3LjZDNTIzLjMgMjU3LjcgNTM1IDI1Ni45IDU0NC43IDI1Ni44QzU1NC40IDI1Ni43IDU2Ni41IDI1NyA1NzAuOSAyNTdNNDYzLjMgMjQwQzQ2Ni44IDIzOS44IDQ3Ni41IDIzOS4xIDQ4NC42IDIzOUM0OTIuNyAyMzguOCA1MDIuOCAyMzguOSA1MTEuOSAyMzlDNTIxIDIzOS4yIDUzMS4xIDIzOS45IDUzOS4yIDI0MC4xQzU0Ny4zIDI0MC4yIDU1Ni45IDI0MCA1NjAuNCAyNDBNNDcyLjMgMjIzQzQ3NS4xIDIyMi45IDQ4Mi40IDIyMi4yIDQ4OSAyMjIuMkM0OTUuNSAyMjIuMiA1MDQuMSAyMjIuNyA1MTEuNiAyMjIuOUM1MTkuMiAyMjMuMSA1MjcuOCAyMjMuMyA1MzQuMyAyMjMuM0M1NDAuOSAyMjMuNCA1NDguMiAyMjMuMSA1NTEgMjIzTTQ3OSAyMDZDNDgxLjIgMjA1LjkgNDg2LjcgMjA1LjkgNDkyLjEgMjA1LjdDNDk3LjUgMjA1LjUgNTA0LjkgMjA0LjggNTExLjMgMjA0LjhDNTE3LjcgMjA0LjkgNTI1LjEgMjA1LjggNTMwLjUgMjA2QzUzNS45IDIwNi4yIDU0MS41IDIwNiA1NDMuNyAyMDZNNDg0IDE4OUM0ODUuOCAxODguOSA0OTAuMSAxODguMyA0OTQuNyAxODguMkM0OTkuMiAxODggNTA1LjggMTg4LjIgNTExLjQgMTg4LjJDNTE2LjkgMTg4LjEgNTIzLjUgMTg3LjkgNTI4IDE4OEM1MzIuNiAxODguMiA1MzYuOSAxODguOCA1MzguNyAxODlNNDg5IDE3MkM0OTAuNCAxNzEuOSA0OTMuNSAxNzEuOCA0OTcuMiAxNzEuNkM1MDAuOSAxNzEuMyA1MDYuNyAxNzAuNSA1MTEuNCAxNzAuNkM1MTYuMSAxNzAuOCA1MjEuOCAxNzIuMyA1MjUuNiAxNzIuNUM1MjkuMyAxNzIuNyA1MzIuNCAxNzIuMSA1MzMuOCAxNzJNNDk1LjEgMTU1QzQ5NS45IDE1NS4yIDQ5Ny41IDE1Ni41IDUwMC4yIDE1Ni41QzUwMi45IDE1Ni40IDUwNy42IDE1NC44IDUxMS4zIDE1NC42QzUxNSAxNTQuNSA1MTkuNyAxNTUuNiA1MjIuNCAxNTUuN0M1MjUuMSAxNTUuOCA1MjYuNiAxNTUuMSA1MjcuNSAxNTVNNTAyLjUgMTM4QzUwMi43IDEzOC4yIDUwMi41IDEzOS42IDUwNCAxMzkuNEM1MDUuNSAxMzkuMSA1MDkgMTM3IDUxMS41IDEzNi41QzUxNCAxMzYuMSA1MTcuNSAxMzYuNiA1MTkgMTM2LjlDNTIwLjUgMTM3LjEgNTIwLjIgMTM3LjggNTIwLjUgMTM4IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0xMDIuOCAyOTBDMTAyLjcgMjg5LjcgMTAyIDI4OC45IDEwMi40IDI4OEMxMDIuOCAyODcuMSAxMDQuNSAyODUuOSAxMDUuMyAyODQuNkMxMDYuMSAyODMuNCAxMDUuOSAyODEuMiAxMDcuMiAyODAuNUMxMDguNCAyNzkuNyAxMTAuOSAyODAuMSAxMTIuNyAyODAuMkMxMTQuNCAyODAuMiAxMTYuNSAyODAuMiAxMTcuOCAyODFDMTE5LjEgMjgxLjcgMTE5LjQgMjgzLjQgMTIwLjIgMjg0LjVDMTIxIDI4NS43IDEyMi4yIDI4Ny4xIDEyMi42IDI4OEMxMjMgMjg4LjkgMTIyLjYgMjg5LjcgMTIyLjYgMjkwIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0xMjYuNCAyOTBDMTI2LjQgMjg5LjcgMTI2IDI4OSAxMjYuNCAyODhDMTI2LjggMjg3IDEyNy43IDI4NS4yIDEyOC42IDI4My44QzEyOS41IDI4Mi41IDEzMC4zIDI4MC42IDEzMS45IDI3OS45QzEzMy40IDI3OS4yIDEzNS45IDI3OS41IDEzNy44IDI3OS43QzEzOS42IDI3OS45IDE0MS41IDI4MC4yIDE0Mi45IDI4MC45QzE0NC40IDI4MS42IDE0NS4zIDI4Mi45IDE0Ni4zIDI4NC4xQzE0Ny40IDI4NS4zIDE0OSAyODcgMTQ5LjQgMjg4QzE0OS45IDI4OSAxNDkuMiAyODkuNyAxNDkuMiAyOTAiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTI1MS44IDI5MEMyNTIgMjg5LjcgMjUyLjQgMjg4LjggMjUyLjcgMjg4QzI1My4xIDI4Ny4yIDI1My41IDI4Ni4zIDI1NCAyODUuM0MyNTQuNSAyODQuNCAyNTQuOCAyODMgMjU1LjggMjgyLjRDMjU2LjcgMjgxLjggMjU4LjUgMjgxLjcgMjU5LjggMjgxLjdDMjYxLjIgMjgxLjggMjYyLjggMjgyIDI2My44IDI4Mi42QzI2NC43IDI4My4yIDI2NSAyODQuNSAyNjUuNiAyODUuNEMyNjYuMiAyODYuMyAyNjcuMSAyODcuMiAyNjcuNCAyODhDMjY3LjggMjg4LjggMjY3LjggMjg5LjcgMjY3LjggMjkwIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0zODEgMjkwQzM4MS4yIDI4OS43IDM4MiAyODguOSAzODIuNSAyODhDMzgyLjkgMjg3LjEgMzgzLjMgMjg2LjEgMzgzLjggMjg0LjlDMzg0LjIgMjgzLjYgMzg0LjEgMjgxLjEgMzg1LjIgMjgwLjZDMzg2LjQgMjgwIDM4OSAyODEuMiAzOTAuNyAyODEuNEMzOTIuMyAyODEuNyAzOTMuOCAyODEuNCAzOTUuMSAyODJDMzk2LjMgMjgyLjUgMzk3LjMgMjgzLjUgMzk4LjIgMjg0LjZDMzk5LjEgMjg1LjYgNDAwIDI4Ny4xIDQwMC4zIDI4OEM0MDAuNyAyODguOSA0MDAuMyAyODkuNyA0MDAuMyAyOTAiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTQ3OC4xIDI5MEM0NzguMSAyODkuNyA0NzguMSAyODguOCA0NzguNCAyODhDNDc4LjYgMjg3LjIgNDc5IDI4Ni4xIDQ3OS42IDI4NS4xQzQ4MC4xIDI4NC4yIDQ4MC42IDI4Mi43IDQ4MS43IDI4Mi4zQzQ4Mi43IDI4MS45IDQ4NC42IDI4Mi44IDQ4NS44IDI4M0M0ODcuMSAyODMuMSA0ODguMyAyODIuOCA0ODkuNCAyODMuMUM0OTAuNSAyODMuNCA0OTEuNSAyODQuMiA0OTIuMyAyODVDNDkzLjIgMjg1LjggNDk0LjIgMjg3LjIgNDk0LjUgMjg4QzQ5NC43IDI4OC44IDQ5My43IDI4OS43IDQ5My42IDI5MCIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNDc2LjYgMjkwQzQ3Ni43IDI4OS43IDQ3Ni44IDI4OS4xIDQ3NyAyODhDNDc3LjIgMjg2LjkgNDc3IDI4NC43IDQ3Ny45IDI4My42QzQ3OC44IDI4Mi41IDQ4MSAyODEuNyA0ODIuNiAyODEuMkM0ODQuMiAyODAuNyA0ODUuOCAyODAuOSA0ODcuNSAyODAuOEM0ODkuMiAyODAuOCA0OTEuMSAyODAuMyA0OTIuOCAyODAuN0M0OTQuNiAyODEuMSA0OTYuOSAyODIuMSA0OTcuOSAyODMuM0M0OTguOSAyODQuNSA0OTguOCAyODYuOSA0OTguOSAyODhDNDk5IDI4OS4xIDQ5OC41IDI4OS43IDQ5OC41IDI5MCIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNDk3LjEgMjkwQzQ5NyAyODkuNyA0OTYuNyAyODkgNDk2LjggMjg4QzQ5Ni45IDI4NyA0OTYuOCAyODUuMSA0OTcuNyAyODQuMUM0OTguNiAyODMuMiA1MDAuNyAyODMgNTAyLjEgMjgyLjRDNTAzLjUgMjgxLjkgNTA0LjcgMjgwLjkgNTA2LjEgMjgwLjlDNTA3LjUgMjgwLjggNTA5LjIgMjgxLjYgNTEwLjMgMjgyLjJDNTExLjUgMjgyLjkgNTEyLjUgMjgzLjggNTEzLjEgMjg0LjhDNTEzLjggMjg1LjggNTE0IDI4Ny4xIDUxNC4zIDI4OEM1MTQuNyAyODguOSA1MTUgMjg5LjcgNTE1LjIgMjkwIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik01MDYuNSAyOTBDNTA2LjYgMjg5LjcgNTA2LjcgMjg4LjggNTA3LjEgMjg4QzUwNy41IDI4Ny4yIDUwOC4yIDI4Ni4xIDUwOC45IDI4NS4xQzUwOS41IDI4NC4yIDUxMCAyODIuOSA1MTEgMjgyLjRDNTEyLjEgMjgxLjkgNTEzLjcgMjgyLjMgNTE1LjEgMjgyLjJDNTE2LjYgMjgyLjEgNTE4LjQgMjgxLjQgNTE5LjcgMjgxLjhDNTIwLjkgMjgyLjIgNTIyLjIgMjgzLjUgNTIyLjYgMjg0LjZDNTIzLjEgMjg1LjYgNTIyIDI4Ny4xIDUyMi4yIDI4OEM1MjIuNCAyODguOSA1MjMuNSAyODkuNyA1MjMuOCAyOTAiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTUxMC44IDI5MEM1MTEuMSAyODkuNyA1MTIgMjg5LjEgNTEyLjQgMjg4QzUxMi43IDI4Ni45IDUxMi4xIDI4NC42IDUxMi45IDI4My4xQzUxMy43IDI4MS43IDUxNS41IDI4MC4xIDUxNy4zIDI3OS40QzUxOS4xIDI3OC42IDUyMS42IDI3OC42IDUyMy42IDI3OC43QzUyNS42IDI3OC44IDUyNy42IDI3OS4zIDUyOS40IDI4MC4xQzUzMS4xIDI4MC44IDUzMy4yIDI4MS45IDUzNC4xIDI4My4yQzUzNSAyODQuNSA1MzQuMiAyODYuOSA1MzQuNiAyODhDNTM1IDI4OS4xIDUzNi4xIDI4OS43IDUzNi40IDI5MCIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNTIwLjYgMjkwQzUyMC45IDI4OS43IDUyMi40IDI4OS4zIDUyMi41IDI4OEM1MjIuNyAyODYuNyA1MjAuNyAyODMuNyA1MjEuNiAyODIuM0M1MjIuNSAyODEgNTI2IDI4MC41IDUyOC4xIDI3OS45QzUzMC4xIDI3OS4yIDUzMiAyNzguNCA1MzQgMjc4LjNDNTM2IDI3OC4yIDUzOC43IDI3OC41IDU0MC4zIDI3OS40QzU0MS45IDI4MC4zIDU0Mi44IDI4Mi4yIDU0My42IDI4My42QzU0NC41IDI4NSA1NDQuOSAyODYuOSA1NDUuNSAyODhDNTQ2LjEgMjg5LjEgNTQ3LjEgMjg5LjcgNTQ3LjQgMjkwIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0wIDI5MEw2MjAgMjkwIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjwvc3ltYm9sPjxzeW1ib2wgaWQ9ImFnYXZlIiB2aWV3Qm94PSIwIDAgMjAwIDMwNiI+PHBhdGggZD0iTTk2IDI5NS42QzkzLjUgMjk0LjggNzguOCAyOTAgNzQuNSAyODguNEM3MC4yIDI4Ni44IDU4LjQgMjgyLjIgNTkuMSAyODIuMkM1OS44IDI4Mi4yIDc1LjMgMjg2LjMgODAuNSAyODguNEM4NS44IDI5MC41IDEwMS4zIDI5OSAxMDQgMzAwLjQiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTk2LjQgMzAwLjRDOTkuMiAyOTkuMSAxMTUuMSAyOTEgMTIwLjQgMjg5QzEyNS43IDI4NyAxNDEuNCAyODMuMiAxNDIgMjgzLjJDMTQyLjYgMjgzLjIgMTMwLjMgMjg3LjUgMTI1LjggMjg5QzEyMS40IDI5MC40IDEwNi4yIDI5NC44IDEwMy42IDI5NS42IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik05Mi43IDI5NkM5MC42IDI5NC4zIDc3LjcgMjg0LjUgNzQuMiAyODEuNUM3MC43IDI3OC40IDYxLjcgMjY5LjYgNjMgMjY5LjZDNjQuMyAyNjkuNiA3OS45IDI3Ny45IDg1LjEgMjgxLjVDOTAuMyAyODUgMTA0LjcgMjk3LjkgMTA3LjMgMzAwIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik05My4zIDMwMC4xQzk1LjkgMjk4LjEgMTEwLjEgMjg2LjMgMTE1LjIgMjgzLjFDMTIwLjMgMjc5LjkgMTM1LjYgMjcyLjYgMTM2LjggMjcyLjZDMTM4IDI3Mi42IDEyOC44IDI4MC40IDEyNS4zIDI4My4xQzEyMS44IDI4NS45IDEwOC45IDI5NC40IDEwNi43IDI5NS45IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik05MC42IDI5OS42QzkzIDI5Ni44IDEwNi4zIDI3OS45IDExMS4zIDI3NUMxMTYuMyAyNzAuMSAxMzEuOCAyNTcuOCAxMzMuNCAyNTcuOEMxMzUuMSAyNTcuOCAxMjguMiAyNzAuNSAxMjUuNCAyNzVDMTIyLjYgMjc5LjUgMTExLjMgMjkzLjkgMTA5LjQgMjk2LjQiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTkwLjcgMjk2LjNDODguNSAyOTMuNiA3NS43IDI3Ny45IDcyLjUgMjcyLjlDNjkuMiAyNjggNjEgMjU0LjEgNjIuNyAyNTQuMUM2NC4zIDI1NC4xIDgxIDI2Ny42IDg2LjUgMjcyLjlDOTEuOSAyNzguMyAxMDYuNyAyOTYuNSAxMDkuMyAyOTkuNyIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNODguNiAyOTdDODcuNSAyOTMuNyA4MC4zIDI3NC43IDc5IDI2OC44Qzc3LjYgMjYyLjkgNzUuMiAyNDYuNSA3Ny4yIDI0Ni41Qzc5LjIgMjQ2LjUgOTIgMjYyLjcgOTYgMjY4LjhDMTAwIDI3NC45IDEwOS42IDI5NS41IDExMS40IDI5OSIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNODkuNSAyOTkuNEM5MS45IDI5NS44IDEwNSAyNzUgMTEwIDI2OC44QzExNSAyNjIuNyAxMzAuNSAyNDYuNiAxMzIuNCAyNDYuNkMxMzQuMiAyNDYuNiAxMjguMiAyNjMgMTI1LjYgMjY4LjhDMTIzLjEgMjc0LjcgMTEyLjIgMjkzLjQgMTEwLjUgMjk2LjYiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTg3LjggMjk3LjRDODcuMyAyOTMuMyA4My4yIDI2OS4xIDgzIDI2MS42QzgyLjggMjU0LjIgODMuNiAyMzMuNSA4NS43IDIzMy41Qzg3LjggMjMzLjUgOTguMiAyNTQgMTAxLjMgMjYxLjZDMTA0LjQgMjY5LjIgMTEwLjkgMjk0LjIgMTEyLjIgMjk4LjYiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTg3LjkgMjk4LjZDODkuMyAyOTQuNSA5Ni40IDI3MC4yIDk5LjYgMjYyLjlDMTAyLjkgMjU1LjYgMTEzLjcgMjM1LjggMTE1LjggMjM1LjhDMTE3LjkgMjM1LjggMTE4LjIgMjU1LjcgMTE3LjcgMjYyLjlDMTE3LjMgMjcwLjEgMTEyLjggMjkzLjMgMTEyLjEgMjk3LjQiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTg3LjUgMjk4Qzg3LjkgMjkzIDg5LjIgMjY0LjMgOTAuNiAyNTUuNUM5Mi4xIDI0Ni43IDk3LjkgMjIyLjQgMTAwIDIyMi40QzEwMi4yIDIyMi40IDEwNy45IDI0Ni43IDEwOS40IDI1NS41QzExMC45IDI2NC4zIDExMi4xIDI5MyAxMTIuNSAyOTgiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTU5LjEgMjgyLjJsLTMuOCAtMS4zTTE0MiAyODMuMmwzLjggLTEuMk02MyAyNjkuNmwtMy4zIC0yLjNNMTM2LjggMjcyLjZsMy40IC0yLjFNMTMzLjQgMjU3LjhsMi42IC0zTTYyLjcgMjU0LjFsLTIuNyAtM003Ny4yIDI0Ni41bC0xLjcgLTMuNk0xMzIuNCAyNDYuNmwyLjIgLTMuM004NS43IDIzMy41bC0wLjkgLTMuOU0xMTUuOCAyMzUuOGwxIC0zLjlNMTAwIDIyMi40bDAgLTQiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTEwMCAyNzBRMTA0IDE1OSAxMDIgMThNMTAxLjggMzBROTIuNCAzMiA4NiAyMS4zTTEwMS44IDMwUTExMS42IDMyIDExOCAyMS43TTEwMS41IDQzUTkwLjMgNDUgODIuNSAzNS41TTEwMS41IDQzUTExMy43IDQ1IDEyMS41IDMyLjlNMTAxLjIgNTZRODguMiA1OCA3OSA0Ni4yTTEwMS4yIDU2UTExNS44IDU4IDEyNSA0NS4yTTEwMSA2OVE4Ni4xIDcxIDc1LjUgNTguMU0xMDEgNjlRMTE3LjkgNzEgMTI4LjUgNjEuNk0xMDAuNyA4MlE4NCA4NCA3MiA3NU0xMDAuNyA4MlExMjAgODQgMTMyIDcxLjhNMTAwLjUgOTVRODEuOSA5NyA2OC41IDg2LjZNMTAwLjUgOTVRMTIyLjEgOTcgMTM1LjUgODUuNE0xMDAuMiAxMDhRNzkuOCAxMTAgNjUgOTguMU0xMDAuMiAxMDhRMTI0LjIgMTEwIDEzOSAxMDAiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTg5LjEgMjIuOGgwTTg2LjUgMjEuMmgwTTgyLjYgMTcuMmgwTTkwLjMgMTguNmgwTTgzLjQgMjIuNmgwTTg4LjIgMTcuNmgwTTExNS43IDE5aDBNMTEzLjYgMjAuNmgwTTExNi4yIDE5LjhoME0xMTUuMiAxNy45aDBNMTEzLjggMjIuOWgwTTEyMC4yIDIwLjloME03OS4zIDMxLjhoME04MC44IDMxLjRoME04MC41IDMyLjNoME03OS43IDM1LjNoME04Mi4xIDM0LjFoME04MS4yIDM0LjVoME0xMTkuOCAyOC44aDBNMTIxLjMgMzAuOGgwTTEyNCAyOS4xaDBNMTI0LjkgMjguNWgwTTEyMS45IDMxLjJoME0xMTkuOCAzNC4xaDBNNzYgNDQuOWgwTTgwIDQxLjloME03NS4zIDQ1LjZoME04MS4xIDQ0LjdoME03OC4zIDQ1aDBNNzYuOCA0Ny40aDBNMTI0LjggNDAuOGgwTTEyNC4xIDQ1LjloME0xMjMuNCA0MS4zaDBNMTIyLjIgNDUuM2gwTTEyNi4xIDQyLjVoME0xMjYuMSA0NS42aDBNNzguNSA1Ni41aDBNNzguMyA1OS43aDBNNzguOCA1OC41aDBNNzYuMyA1N2gwTTc4LjcgNTcuN2gwTTc3LjUgNTUuMWgwTTEyNi40IDYwLjloME0xMjkuMiA1OC40aDBNMTI1LjcgNjMuM2gwTTEyNC42IDYzLjJoME0xMzAuOSA2MC45aDBNMTMzIDYxLjVoME03NiA3My4yaDBNNzUuNyA3NS44aDBNNjguNyA3MC43aDBNNjcuNyA3NS41aDBNNzQuNiA3MmgwTTY4LjUgNzIuOWgwTTEzNC4yIDcyLjloME0xMzYuMiA3Mi4yaDBNMTM1IDY3LjRoME0xMjcuNiA3Mi45aDBNMTMzLjEgNjkuNGgwTTEyOC43IDY5LjVoME02OC41IDg1LjFoME02NS44IDgyLjdoME02NS44IDgzaDBNNjQuOSA4NC44aDBNNjUuMiA4Ny4zaDBNNjguOSA4NS4xaDBNMTMzLjEgODEuMWgwTTEzMS43IDgzLjFoME0xMzQuMyA4Mi42aDBNMTMzLjggODYuNGgwTTEzMS4xIDgzLjloME0xMzQuNCA4Mi44aDBNNjIuNSA5My45aDBNNjEuOSAxMDBoME02My42IDk0LjRoME02OS4yIDk3LjhoME02OS4xIDk1LjhoME02Ny44IDkzLjloME0xNDEuNyA5OC45aDBNMTQxLjYgOTguMWgwTTE0Mi40IDk2LjFoME0xNDAuMSA5Ni44aDBNMTM2LjMgMTAxLjNoME0xMzguNCAxMDAuOGgwIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWZsb3dlciwjZTliMjFhKTtzdHJva2Utd2lkdGg6Y2FsYyh2YXIoLS1pbGxvLXcsMS42KSAqIDIuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDMgLSAyKSwxKSIvPjxwYXRoIGQ9Ik0yMCAzMDBMMTgwIDMwME02OC45IDMwMHExLjUgLTYgLjUgLTEwTTcxLjkgMzAwcTEgLTQgNCAtN00xMzMuMiAzMDBxMS41IC02IC41IC0xME0xMzYuMiAzMDBxMSAtNCA0IC03IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjwvc3ltYm9sPjxzeW1ib2wgaWQ9InBvcHBpZXMiIHZpZXdCb3g9IjAgMCAxMTAgNzYiPjxwYXRoIGQ9Ik0yOS4yIDcwTDE3LjQgNjYuNU0yMy45IDY4LjRsMS4yIC0yLjRNMjMuOSA2OC40bC0xLjIgLTIuNE0yMC40IDY3LjRsMS4yIC0yLjRNMjAuNCA2Ny40bC0xLjIgLTIuNE0yOS4yIDcwTDIzLjIgNjQuMU0yNi41IDY3LjRsMi40IC0yLjRNMjYuNSA2Ny40bC0yLjQgLTIuNE0yNC43IDY1LjZsMi40IC0yLjRNMjQuNyA2NS42bC0yLjQgLTIuNE0yOS4yIDcwTDMwLjMgNjAuM00yOS43IDY1LjdsMyAtMi40TTI5LjcgNjUuN2wtMyAtMi40TTMwIDYyLjhsMyAtMi40TTMwIDYyLjhsLTMgLTIuNE0yOS4yIDcwTDM2LjEgNjMuMU0zMi4zIDY2LjlsMi41IC0yLjRNMzIuMyA2Ni45bC0yLjUgLTIuNE0zNC40IDY0LjhsMi41IC0yLjRNMzQuNCA2NC44bC0yLjUgLTIuNE0yOS4yIDcwTDM3LjQgNjcuNE0zMi45IDY4LjhsMS4yIC0yLjRNMzIuOSA2OC44bC0xLjIgLTIuNE0zNS40IDY4LjFsMS4yIC0yLjRNMzUuNCA2OC4xbC0xLjIgLTIuNE00NS4xIDcwTDM2LjMgNjcuNk00MS4xIDY4LjlsMS4xIC0yLjRNNDEuMSA2OC45bC0xLjEgLTIuNE0zOC41IDY4LjJsMS4xIC0yLjRNMzguNSA2OC4ybC0xLjEgLTIuNE00NS4xIDcwTDM5LjggNjMuN000Mi43IDY3LjJsMi42IC0yLjRNNDIuNyA2Ny4ybC0yLjYgLTIuNE00MS4xIDY1LjNsMi42IC0yLjRNNDEuMSA2NS4zbC0yLjYgLTIuNE00NS4xIDcwTDQ0LjQgNjMuNU00NC44IDY3LjFsMyAtMi40TTQ0LjggNjcuMWwtMyAtMi40TTQ0LjYgNjUuMmwzIC0yLjRNNDQuNiA2NS4ybC0zIC0yLjRNNDUuMSA3MEw1NC4yIDYzLjFNNDkuMiA2Ni45bDIuMiAtMi40TTQ5LjIgNjYuOWwtMi4yIC0yLjRNNTEuOSA2NC44bDIuMiAtMi40TTUxLjkgNjQuOGwtMi4yIC0yLjRNNDUuMSA3MEw1Ny40IDY3LjlNNTAuNiA2OWwwLjcgLTIuNE01MC42IDY5bC0wLjcgLTIuNE01NC4zIDY4LjRsMC43IC0yLjRNNTQuMyA2OC40bC0wLjcgLTIuNE0xOS4xIDcwTDcuNyA2Ny41TTE0IDY4LjlsMC45IC0yLjRNMTQgNjguOWwtMC45IC0yLjRNMTAuNSA2OC4xbDAuOSAtMi40TTEwLjUgNjguMWwtMC45IC0yLjRNMTkuMSA3MEw5LjQgNjIuMk0xNC44IDY2LjVsMi4zIC0yLjRNMTQuOCA2Ni41bC0yLjMgLTIuNE0xMS45IDY0LjJsMi4zIC0yLjRNMTEuOSA2NC4ybC0yLjMgLTIuNE0xOS4xIDcwTDE4LjggNjMuMU0xOSA2Ni45bDMgLTIuNE0xOSA2Ni45bC0zIC0yLjRNMTguOCA2NC44bDMgLTIuNE0xOC44IDY0LjhsLTMgLTIuNE0xOS4xIDcwTDI1LjQgNjQuOE0yMS45IDY3LjdsMi4zIC0yLjRNMjEuOSA2Ny43bC0yLjMgLTIuNE0yMy44IDY2LjFsMi4zIC0yLjRNMjMuOCA2Ni4xbC0yLjMgLTIuNE0xOS4xIDcwTDMwLjUgNjguMU0yNC4zIDY5LjJsMC43IC0yLjRNMjQuMyA2OS4ybC0wLjcgLTIuNE0yNy43IDY4LjZsMC43IC0yLjRNMjcuNyA2OC42bC0wLjcgLTIuNE01OSA3MEw0Ny42IDY3LjVNNTMuOSA2OC45bDAuOSAtMi40TTUzLjkgNjguOWwtMC45IC0yLjRNNTAuNSA2OC4xbDAuOSAtMi40TTUwLjUgNjguMWwtMC45IC0yLjRNNTkgNzBMNTMuMSA2NS4xTTU2LjMgNjcuOGwyLjMgLTIuNE01Ni4zIDY3LjhsLTIuMyAtMi40TTU0LjYgNjYuM2wyLjMgLTIuNE01NC42IDY2LjNsLTIuMyAtMi40TTU5IDcwTDYwLjEgNjIuOE01OS41IDY2LjdsMyAtMi40TTU5LjUgNjYuN2wtMyAtMi40TTU5LjggNjQuNmwzIC0yLjRNNTkuOCA2NC42bC0zIC0yLjRNNTkgNzBMNjUuNSA2NC41TTYxLjkgNjcuNWwyLjMgLTIuNE02MS45IDY3LjVsLTIuMyAtMi40TTYzLjkgNjUuOGwyLjMgLTIuNE02My45IDY1LjhsLTIuMyAtMi40TTU5IDcwTDczIDY3LjhNNjUuMyA2OWwwLjYgLTIuNE02NS4zIDY5bC0wLjYgLTIuNE02OS41IDY4LjRsMC42IC0yLjRNNjkuNSA2OC40bC0wLjYgLTIuNE03NC42IDcwTDYzLjIgNjYuNE02OS41IDY4LjRsMS4yIC0yLjRNNjkuNSA2OC40bC0xLjIgLTIuNE02Ni4xIDY3LjNsMS4yIC0yLjRNNjYuMSA2Ny4zbC0xLjIgLTIuNE03NC42IDcwTDY5LjYgNjQuMk03Mi4zIDY3LjRsMi42IC0yLjRNNzIuMyA2Ny40bC0yLjYgLTIuNE03MC44IDY1LjZsMi42IC0yLjRNNzAuOCA2NS42bC0yLjYgLTIuNE03NC42IDcwTDc0LjUgNjAuMk03NC42IDY1LjZsMyAtMi40TTc0LjYgNjUuNmwtMyAtMi40TTc0LjUgNjIuN2wzIC0yLjRNNzQuNSA2Mi43bC0zIC0yLjRNNzQuNiA3MEw4MS45IDYxLjJNNzcuOSA2NmwyLjYgLTIuNE03Ny45IDY2bC0yLjYgLTIuNE04MC4xIDYzLjRsMi42IC0yLjRNODAuMSA2My40bC0yLjYgLTIuNE03NC42IDcwTDg1LjcgNjguMU03OS42IDY5LjFsMC43IC0yLjRNNzkuNiA2OS4xbC0wLjcgLTIuNE04MyA2OC42bDAuNyAtMi40TTgzIDY4LjZsLTAuNyAtMi40IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0xOSA3MFEyNS40IDUxLjQgMTUuOCAzMi44TTM1LjkgNzBRMzUuNyA0NS4yIDM1LjggMjAuNU00OS4xIDcwUTQyIDU0LjUgMzkuOCAzOC45TTYwLjMgNzBRNTkuMyA1NS4zIDQ4LjIgNDAuN003NC45IDcwUTgzLjcgNDguOCA3OS44IDI3LjVNOTMgNzBRODcuMiA1MC45IDg5LjYgMzEuOSIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNy41IDMyLjFDOC43IDMzLjMgMTEuNiAzMy44IDEyLjkgMzRDMTQuMSAzNC4zIDE1IDM0IDE1LjggMzMuOEMxNi43IDMzLjYgMTcuNiAzMy41IDE4LjYgMzIuN0MxOS43IDMxLjkgMjIgMzAuMiAyMi42IDI4LjZDMjMuMiAyNyAyMy40IDIyLjYgMjIuNiAyMS45QzIxLjkgMjEuMSAxOSAyMy4yIDE3LjcgMjMuNUMxNi4zIDIzLjkgMTQuOCAyMy44IDEzLjYgMjQuMUMxMi40IDI0LjMgMTEuMSAyNS4xIDkuNyAyNS40QzguNCAyNS43IDQuOSAyNS4xIDQuNSAyNi4xQzQuMiAyNy4xIDYuMiAzMC45IDcuNSAzMi4xWk0zNS41IDEzLjhhNS4zIDQuMiA2Ny4zIDEgMCA0LjEgOS43YTUuMyA0LjIgNjcuMyAxIDAgLTQuMSAtOS43Wk0zNi4xIDEzLjhhNS4zIDQuMiAxMTAgMSAwIC0zLjYgOS45YTUuMyA0LjIgMTEwIDEgMCAzLjYgLTkuOVpNMzYuMiAxNS4xYTUuMyA0LjIgMjM0LjggMSAwIC02LjEgLTguNmE1LjMgNC4yIDIzNC44IDEgMCA2LjEgOC42Wk0zNS4yIDE1YTUuMyA0LjIgMzIwLjEgMSAwIDguMSAtNi44YTUuMyA0LjIgMzIwLjEgMSAwIC04LjEgNi44Wk0zMS4zIDM1LjdDMzIuMyAzNy4zIDM1LjMgMzguNyAzNi41IDM5LjNDMzcuOCAzOS45IDM4LjggMzkuOCAzOS44IDM5LjlDNDAuOCA0MCA0MS44IDQwLjEgNDMuMiAzOS43QzQ0LjUgMzkuMiA0Ny42IDM4LjEgNDguNyAzNi42QzQ5LjggMzUuMiA1MS4zIDMwLjggNTAuNyAyOS44QzUwLjIgMjguOCA0Ni41IDMwLjEgNDQuOSAzMEM0My40IDI5LjkgNDEuOCAyOS40IDQwLjQgMjkuM0MzOSAyOS4zIDM3LjQgMjkuNiAzNS44IDI5LjVDMzQuMyAyOS40IDMwLjcgMjcuNyAzMC4xIDI4LjdDMjkuNCAyOS42IDMwLjQgMzQuMSAzMS4zIDM1LjdaTTQ1LjIgMzUuMmEzIDYgOC4zIDEgMCA1LjkgMC45YTMgNiA4LjMgMSAwIC01LjkgLTAuOVpNNzkuMSAyMWE1LjcgNC42IDM2LjYgMSAwIDkuMiA2LjhhNS43IDQuNiAzNi42IDEgMCAtOS4yIC02LjhaTTgwLjYgMjEuNWE1LjcgNC42IDE3OSAxIDAgLTExLjQgMC4yYTUuNyA0LjYgMTc5IDEgMCAxMS40IC0wLjJaTTc5LjggMjIuM2E1LjcgNC42IDI2Ni41IDEgMCAtMC43IC0xMS40YTUuNyA0LjYgMjY2LjUgMSAwIDAuNyAxMS40Wk03OS4xIDIyYTUuNyA0LjYgMzIzLjEgMSAwIDkuMSAtNi45YTUuNyA0LjYgMzIzLjEgMSAwIC05LjEgNi45Wk04MC4zIDMxLjRDODEuNyAzMi42IDg0LjkgMzMgODYuMyAzMy4yQzg3LjcgMzMuNSA4OC42IDMzLjEgODkuNiAzMi45QzkwLjUgMzIuNiA5MS41IDMyLjUgOTIuNiAzMS43QzkzLjggMzAuOCA5Ni40IDI5IDk3LjEgMjcuM0M5Ny43IDI1LjYgOTcuOSAyMS4yIDk3IDIwLjRDOTYuMiAxOS42IDkzLjEgMjEuOSA5MS42IDIyLjNDOTAuMSAyMi42IDg4LjQgMjIuNiA4Ny4xIDIyLjlDODUuOCAyMy4zIDg0LjMgMjQuMSA4Mi44IDI0LjRDODEuMyAyNC44IDc3LjUgMjQuMiA3Ny4xIDI1LjNDNzYuOCAyNi4zIDc5IDMwLjIgODAuMyAzMS40WiIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wb3BweSwjZWU5YTE0KTtzdHJva2U6bm9uZTtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMyAtIDIpLDEpIi8+PHBhdGggZD0iTTUuOCAyNi41YTguMiAyLjYgLTEzIDEgMCAxNS45IC0zLjdhOC4yIDIuNiAtMTMgMSAwIC0xNS45IDMuN1pNMzEuMyAyOS41YTkuMSAyLjggMy4xIDEgMCAxOC4yIDFhOS4xIDIuOCAzLjEgMSAwIC0xOC4yIC0xWk03OC41IDI1LjdhOSAyLjcgLTEzLjggMSAwIDE3LjUgLTQuM2E5IDIuNyAtMTMuOCAxIDAgLTE3LjUgNC4zWiIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1mbG93ZXIsI2U5YjIxYSk7c3Ryb2tlOm5vbmU7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDMgLSAyKSwxKSIvPjxwYXRoIGQ9Ik0zNS44IDE0LjVoME03OS44IDIxLjVoMCIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlOm5vbmU7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDMgLSAyKSwxKSIvPjwvc3ltYm9sPjxzeW1ib2wgaWQ9Imx1cGluZSIgdmlld0JveD0iMCAwIDgwIDExNiI+PHBhdGggZD0iTTI5LjEgMTA4UTI0LjQgMTAwLjkgMTkuNyA5Ni45TTE5LjcgOTYuOWwtMi4yIC02LjFNMTkuNyA5Ni45bDEuNSAtNi4zTTE5LjcgOTYuOWw0LjcgLTQuNU0xOS43IDk2LjlsNi40IC0xLjJNMTkuNyA5Ni45bDYgMi40TTE5LjcgOTYuOWwzLjcgNS4zTTE5LjcgOTYuOWwwLjIgNi41TTI5LjEgMTA4UTM0LjcgMTAxLjMgNDAuMiA5Ny4zTTQwLjIgOTcuM2wwIC02LjVNNDAuMiA5Ny4zbDMuNSAtNS41TTQwLjIgOTcuM2w1LjkgLTIuNk00MC4yIDk3LjNsNi40IDFNNDAuMiA5Ny4zbDQuOCA0LjNNNDAuMiA5Ny4zbDEuNyA2LjNNNDAuMiA5Ny4zbC0yIDYuMk0zNS42IDEwOFEzMC41IDEwMS44IDI1LjUgOTcuOE0yNS41IDk3LjhsLTIuMiAtNi4xTTI1LjUgOTcuOGwxLjUgLTYuM00yNS41IDk3LjhsNC43IC00LjVNMjUuNSA5Ny44bDYuNCAtMS4yTTI1LjUgOTcuOGw2IDIuNE0yNS41IDk3LjhsMy43IDUuM00yNS41IDk3LjhsMC4yIDYuNU0zNS42IDEwOFE0MC4xIDEwNC40IDQ0LjcgMTAwLjRNNDQuNyAxMDAuNGwwIC02LjVNNDQuNyAxMDAuNGwzLjUgLTUuNU00NC43IDEwMC40bDUuOSAtMi42TTQ0LjcgMTAwLjRsNi40IDFNNDQuNyAxMDAuNGw0LjggNC4zTTQ0LjcgMTAwLjRsMS43IDYuM000NC43IDEwMC40bC0yIDYuMk01OC41IDEwOFE1Mi4yIDEwMi41IDQ1LjggOTguNU00NS44IDk4LjVsLTIuMiAtNi4xTTQ1LjggOTguNWwxLjUgLTYuM000NS44IDk4LjVsNC43IC00LjVNNDUuOCA5OC41bDYuNCAtMS4yTTQ1LjggOTguNWw2IDIuNE00NS44IDk4LjVsMy43IDUuM000NS44IDk4LjVsMC4yIDYuNU01OC41IDEwOFE2My4yIDk5LjUgNjcuOCA5NS41TTY3LjggOTUuNWwwIC02LjVNNjcuOCA5NS41bDMuNSAtNS41TTY3LjggOTUuNWw1LjkgLTIuNk02Ny44IDk1LjVsNi40IDFNNjcuOCA5NS41bDQuOCA0LjNNNjcuOCA5NS41bDEuNyA2LjNNNjcuOCA5NS41bC0yIDYuMiIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNMjkuMSAxMTBRMzMuOCA2Mi40IDMyLjkgMTQuOE0zNS42IDExMFEzNC45IDc1LjEgMzUgNDAuM001OC41IDExMFE1OC43IDcxLjMgNTguNiAzMi42IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0yMy45IDczLjNhNC42IDIuOSAtMjggMSAwIDguMSAtNC4zYTQuNiAyLjkgLTI4IDEgMCAtOC4xIDQuM1pNMzIuMSA2OWE0LjYgMi45IDI4IDEgMCA4LjEgNC4zYTQuNiAyLjkgMjggMSAwIC04LjEgLTQuM1pNMjQuNSA2Ny42YTQuNCAyLjcgLTI4IDEgMCA3LjcgLTQuMWE0LjQgMi43IC0yOCAxIDAgLTcuNyA0LjFaTTMyLjQgNjMuNmE0LjQgMi43IDI4IDEgMCA3LjcgNC4xYTQuNCAyLjcgMjggMSAwIC03LjcgLTQuMVpNMjUuMiA2MmE0LjEgMi42IC0yOCAxIDAgNy4zIC0zLjlhNC4xIDIuNiAtMjggMSAwIC03LjMgMy45Wk0zMi42IDU4LjFhNC4xIDIuNiAyOCAxIDAgNy4zIDMuOWE0LjEgMi42IDI4IDEgMCAtNy4zIC0zLjlaTTI1LjggNTYuM2EzLjkgMi40IC0yOCAxIDAgNi45IC0zLjdhMy45IDIuNCAtMjggMSAwIC02LjkgMy43Wk0zMi44IDUyLjZhMy45IDIuNCAyOCAxIDAgNi45IDMuN2EzLjkgMi40IDI4IDEgMCAtNi45IC0zLjdaTTI2LjMgNTAuNmEzLjcgMi4zIC0yOCAxIDAgNi41IC0zLjRhMy43IDIuMyAtMjggMSAwIC02LjUgMy40Wk0zMi45IDQ3LjFhMy43IDIuMyAyOCAxIDAgNi41IDMuNGEzLjcgMi4zIDI4IDEgMCAtNi41IC0zLjRaTTI2LjggNDQuOWEzLjQgMi4xIC0yOCAxIDAgNiAtMy4yYTMuNCAyLjEgLTI4IDEgMCAtNiAzLjJaTTMzIDQxLjdhMy40IDIuMSAyOCAxIDAgNiAzLjJhMy40IDIuMSAyOCAxIDAgLTYgLTMuMlpNMjcuMyAzOS4yYTMuMiAyIC0yOCAxIDAgNS42IC0zYTMuMiAyIC0yOCAxIDAgLTUuNiAzWk0zMy4xIDM2LjJhMy4yIDIgMjggMSAwIDUuNiAzYTMuMiAyIDI4IDEgMCAtNS42IC0zWk0yNy44IDMzLjVhMi45IDEuOCAtMjggMSAwIDUuMiAtMi44YTIuOSAxLjggLTI4IDEgMCAtNS4yIDIuOFpNMzMuMSAzMC43YTIuOSAxLjggMjggMSAwIDUuMiAyLjhhMi45IDEuOCAyOCAxIDAgLTUuMiAtMi44Wk0yOC4yIDI3LjhhMi43IDEuNyAtMjggMSAwIDQuOCAtMi41YTIuNyAxLjcgLTI4IDEgMCAtNC44IDIuNVpNMzMuMSAyNS4zYTIuNyAxLjcgMjggMSAwIDQuOCAyLjVhMi43IDEuNyAyOCAxIDAgLTQuOCAtMi41Wk0yOC41IDIyLjFhMi41IDEuNSAtMjggMSAwIDQuNCAtMi4zYTIuNSAxLjUgLTI4IDEgMCAtNC40IDIuM1pNMzMgMTkuOGEyLjUgMS41IDI4IDEgMCA0LjQgMi4zYTIuNSAxLjUgMjggMSAwIC00LjQgLTIuM1pNMjguOSAxNi40YTIuMiAxLjQgLTI4IDEgMCAzLjkgLTIuMWEyLjIgMS40IC0yOCAxIDAgLTMuOSAyLjFaTTMyLjkgMTQuM2EyLjIgMS40IDI4IDEgMCAzLjkgMi4xYTIuMiAxLjQgMjggMSAwIC0zLjkgLTIuMVpNMjYuOSA4NGE0LjYgMi45IC0yOCAxIDAgOC4xIC00LjNhNC42IDIuOSAtMjggMSAwIC04LjEgNC4zWk0zNS4yIDc5LjdhNC42IDIuOSAyOCAxIDAgOC4xIDQuM2E0LjYgMi45IDI4IDEgMCAtOC4xIC00LjNaTTI3LjUgNzhhNC4zIDIuNyAtMjggMSAwIDcuNSAtNGE0LjMgMi43IC0yOCAxIDAgLTcuNSA0Wk0zNS4yIDc0YTQuMyAyLjcgMjggMSAwIDcuNSA0YTQuMyAyLjcgMjggMSAwIC03LjUgLTRaTTI4IDcyYTMuOSAyLjQgLTI4IDEgMCA3IC0zLjdhMy45IDIuNCAtMjggMSAwIC03IDMuN1pNMzUuMSA2OC4zYTMuOSAyLjQgMjggMSAwIDcgMy43YTMuOSAyLjQgMjggMSAwIC03IC0zLjdaTTI4LjYgNjZhMy42IDIuMiAtMjggMSAwIDYuNCAtMy40YTMuNiAyLjIgLTI4IDEgMCAtNi40IDMuNFpNMzUuMSA2Mi42YTMuNiAyLjIgMjggMSAwIDYuNCAzLjRhMy42IDIuMiAyOCAxIDAgLTYuNCAtMy40Wk0yOS4xIDYwYTMuMyAyIC0yOCAxIDAgNS44IC0zLjFhMy4zIDIgLTI4IDEgMCAtNS44IDMuMVpNMzUuMSA1Ni45YTMuMyAyIDI4IDEgMCA1LjggMy4xYTMuMyAyIDI4IDEgMCAtNS44IC0zLjFaTTI5LjcgNTRhMyAxLjggLTI4IDEgMCA1LjMgLTIuOGEzIDEuOCAtMjggMSAwIC01LjMgMi44Wk0zNS4xIDUxLjJhMyAxLjggMjggMSAwIDUuMyAyLjhhMyAxLjggMjggMSAwIC01LjMgLTIuOFpNMzAuMyA0OGEyLjYgMS42IC0yOCAxIDAgNC43IC0yLjVhMi42IDEuNiAtMjggMSAwIC00LjcgMi41Wk0zNS4xIDQ1LjVhMi42IDEuNiAyOCAxIDAgNC43IDIuNWEyLjYgMS42IDI4IDEgMCAtNC43IC0yLjVaTTMwLjkgNDJhMi4zIDEuNCAtMjggMSAwIDQuMSAtMi4yYTIuMyAxLjQgLTI4IDEgMCAtNC4xIDIuMlpNMzUuMSAzOS44YTIuMyAxLjQgMjggMSAwIDQuMSAyLjJhMi4zIDEuNCAyOCAxIDAgLTQuMSAtMi4yWk01MC40IDgwLjhhNC42IDIuOSAtMjggMSAwIDguMSAtNC4zYTQuNiAyLjkgLTI4IDEgMCAtOC4xIDQuM1pNNTguNyA3Ni41YTQuNiAyLjkgMjggMSAwIDguMSA0LjNhNC42IDIuOSAyOCAxIDAgLTguMSAtNC4zWk01MC45IDc1YTQuMyAyLjcgLTI4IDEgMCA3LjYgLTRhNC4zIDIuNyAtMjggMSAwIC03LjYgNFpNNTguNyA3MC45YTQuMyAyLjcgMjggMSAwIDcuNiA0YTQuMyAyLjcgMjggMSAwIC03LjYgLTRaTTUxLjUgNjkuMmE0IDIuNSAtMjggMSAwIDcuMSAtMy44YTQgMi41IC0yOCAxIDAgLTcuMSAzLjhaTTU4LjcgNjUuNGE0IDIuNSAyOCAxIDAgNy4xIDMuOGE0IDIuNSAyOCAxIDAgLTcuMSAtMy44Wk01MiA2My4zYTMuNyAyLjMgLTI4IDEgMCA2LjYgLTMuNWEzLjcgMi4zIC0yOCAxIDAgLTYuNiAzLjVaTTU4LjcgNTkuOGEzLjcgMi4zIDI4IDEgMCA2LjYgMy41YTMuNyAyLjMgMjggMSAwIC02LjYgLTMuNVpNNTIuNSA1Ny41YTMuNCAyLjEgLTI4IDEgMCA2LjEgLTMuMmEzLjQgMi4xIC0yOCAxIDAgLTYuMSAzLjJaTTU4LjcgNTQuM2EzLjQgMi4xIDI4IDEgMCA2LjEgMy4yYTMuNCAyLjEgMjggMSAwIC02LjEgLTMuMlpNNTMgNTEuN2EzLjIgMiAtMjggMSAwIDUuNiAtM2EzLjIgMiAtMjggMSAwIC01LjYgM1pNNTguNyA0OC43YTMuMiAyIDI4IDEgMCA1LjYgM2EzLjIgMiAyOCAxIDAgLTUuNiAtM1pNNTMuNSA0NS45YTIuOSAxLjggLTI4IDEgMCA1LjEgLTIuN2EyLjkgMS44IC0yOCAxIDAgLTUuMSAyLjdaTTU4LjcgNDMuMmEyLjkgMS44IDI4IDEgMCA1LjEgMi43YTIuOSAxLjggMjggMSAwIC01LjEgLTIuN1pNNTQgNDBhMi42IDEuNiAtMjggMSAwIDQuNiAtMi40YTIuNiAxLjYgLTI4IDEgMCAtNC42IDIuNFpNNTguNyAzNy42YTIuNiAxLjYgMjggMSAwIDQuNiAyLjRhMi42IDEuNiAyOCAxIDAgLTQuNiAtMi40Wk01NC42IDM0LjJhMi4zIDEuNCAtMjggMSAwIDQgLTIuMWEyLjMgMS40IC0yOCAxIDAgLTQgMi4xWk01OC43IDMyLjFhMi4zIDEuNCAyOCAxIDAgNCAyLjFhMi4zIDEuNCAyOCAxIDAgLTQgLTIuMVoiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tbHVwaW5lLCM2YTRmYzQpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48L3N5bWJvbD48c3ltYm9sIGlkPSJnbG9iZW1hbGxvdyIgdmlld0JveD0iMCAwIDkwIDEyNiI+PHBhdGggZD0iTTMwLjkgMTAyLjJsLTYgLTNsLTIgLTNNMjQuOSA5OS4ybC0zIDEuNU0yNy45IDkwLjRsLTYgLTNsLTIgLTNNMjEuOSA4Ny40bC0zIDEuNU0yNS4xIDc4LjVsNiAtM2wyIC0zTTMxLjEgNzUuNWwzIDEuNU0zOC43IDEwNC43bC02IC0zbC0yIC0zTTMyLjcgMTAxLjdsLTMgMS41TTM3LjEgOTQuNWw2IC0zbDIgLTNNNDMuMSA5MS41bDMgMS41TTM1LjYgODQuM2wtNiAtM2wtMiAtM00yOS42IDgxLjNsLTMgMS41TTUwLjkgMTAyLjFsLTYgLTNsLTIgLTNNNDQuOSA5OS4xbC0zIDEuNU01Mi4zIDkwLjJsNiAtM2wyIC0zTTU4LjMgODcuMmwzIDEuNU01My42IDc4LjNsNiAtM2wyIC0zTTU5LjYgNzUuM2wzIDEuNU01OS4yIDEwMS42bDYgLTNsMiAtM002NS4yIDk4LjZsMyAxLjVNNjIuMSA4OS4zbC02IC0zbC0yIC0zTTU2LjEgODYuM2wtMyAxLjVNNjUgNzdsNiAtM2wyIC0zTTcxIDc0bDMgMS41IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0zNS44IDEyMFEyMS43IDcwLjYgMTQuNCAyMS4yTTQxLjEgMTIwUTM0LjIgNzcuNSAyOS4yIDM1LjFNNDguNyAxMjBRNTUuMSA3MC40IDU4LjUgMjAuOE01NC42IDEyMFE2Ny42IDY4LjggNzcuNCAxNy43IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0yNy4zIDYyLjNoME0yOS41IDYzLjloME0yOC43IDY2LjVoME0yNiA2Ni41aDBNMjUuMSA2My45aDBNMTUuMSA1MS4yaDBNMTcuMyA1Mi44aDBNMTYuNCA1NS40aDBNMTMuNyA1NS40aDBNMTIuOSA1Mi44aDBNMjMgNDAuMWgwTTI1LjIgNDEuN2gwTTI0LjQgNDQuM2gwTTIxLjcgNDQuM2gwTTIwLjggNDEuN2gwTTExLjEgMjloME0xMy4zIDMwLjZoME0xMi41IDMzLjJoME05LjggMzMuMmgwTTguOSAzMC42aDBNMTkuNCAxNy45aDBNMjEuNiAxOS41aDBNMjAuNyAyMmgwTTE4IDIyaDBNMTcuMiAxOS41aDBNMzkuMSA3MGgwTTQxLjMgNzEuNmgwTTQwLjUgNzQuMmgwTTM3LjggNzQuMmgwTTM2LjkgNzEuNmgwTTI3LjggNjAuNGgwTTMwIDYyaDBNMjkuMiA2NC42aDBNMjYuNSA2NC42aDBNMjUuNiA2MmgwTTM2LjYgNTAuOWgwTTM4LjggNTIuNWgwTTM3LjkgNTVoME0zNS4yIDU1aDBNMzQuNCA1Mi41aDBNMjUuNCA0MS4zaDBNMjcuNiA0Mi45aDBNMjYuNyA0NS41aDBNMjQgNDUuNWgwTTIzLjIgNDIuOWgwTTM0LjIgMzEuOGgwTTM2LjQgMzMuNGgwTTM1LjYgMzUuOWgwTTMyLjkgMzUuOWgwTTMyIDMzLjRoME01OS45IDYyLjFoME02Mi4xIDYzLjdoME02MS4yIDY2LjNoME01OC41IDY2LjNoME01Ny43IDYzLjdoME01MC45IDUxaDBNNTMuMSA1Mi41aDBNNTIuMiA1NS4xaDBNNDkuNSA1NS4xaDBNNDguNyA1Mi41aDBNNjEuOCAzOS44aDBNNjQgNDEuNGgwTTYzLjIgNDMuOWgwTTYwLjUgNDMuOWgwTTU5LjcgNDEuNGgwTTUyLjcgMjguNmgwTTU0LjkgMzAuMmgwTTU0LjEgMzIuOGgwTTUxLjQgMzIuOGgwTTUwLjUgMzAuMmgwTTYzLjUgMTcuNWgwTTY1LjcgMTloME02NC45IDIxLjZoME02Mi4yIDIxLjZoME02MS4zIDE5aDBNNzIuOSA2MC40aDBNNzUuMSA2MmgwTTc0LjMgNjQuNmgwTTcxLjYgNjQuNmgwTTcwLjggNjJoME02NS40IDQ4LjloME02Ny42IDUwLjVoME02Ni44IDUzLjFoME02NC4xIDUzLjFoME02My4yIDUwLjVoME03Ny44IDM3LjRoME04MCAzOWgwTTc5LjIgNDEuNmgwTTc2LjUgNDEuNmgwTTc1LjYgMzloME03MC4xIDI1LjloME03Mi4zIDI3LjVoME03MS41IDMwaDBNNjguOCAzMGgwTTY4IDI3LjVoME04Mi40IDE0LjRoME04NC42IDE2aDBNODMuNyAxOC41aDBNODEgMTguNWgwTTgwLjIgMTZoMCIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1tYWxsb3csI2U1NzAzYSk7c3Ryb2tlLXdpZHRoOmNhbGModmFyKC0taWxsby13LDEuNikgKiAyLjIpO3N0cm9rZS1saW5lY2FwOnJvdW5kO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNMjcuMyA2NC42aDBNMTUuMSA1My41aDBNMjMgNDIuNGgwTTExLjEgMzEuM2gwTTE5LjQgMjAuMmgwTTM5LjEgNzIuM2gwTTI3LjggNjIuN2gwTTM2LjYgNTMuMmgwTTI1LjQgNDMuNmgwTTM0LjIgMzQuMWgwTTU5LjkgNjQuNGgwTTUwLjkgNTMuM2gwTTYxLjggNDIuMWgwTTUyLjcgMzAuOWgwTTYzLjUgMTkuOGgwTTcyLjkgNjIuN2gwTTY1LjQgNTEuMmgwTTc3LjggMzkuN2gwTTcwLjEgMjguMmgwTTgyLjQgMTYuN2gwIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2U6bm9uZTtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMyAtIDIpLDEpIi8+PC9zeW1ib2w+PHN5bWJvbCBpZD0iYnJpdHRsZWJ1c2giIHZpZXdCb3g9IjAgMCAxMzAgOTYiPjxwYXRoIGQ9Ik0xOC4yIDkwQzE4LjIgODkuOCAxNy41IDkxLjEgMTggODlDMTguNSA4Ni45IDE5LjIgODAuOSAyMS4yIDc3LjFDMjMuMyA3My4zIDI1LjYgNjguNiAzMC4xIDY2LjJDMzQuNyA2My44IDQyLjUgNjMuNSA0OC4zIDYyLjdDNTQuMSA2MS44IDU5LjEgNjEuNiA2NSA2MS4xQzcwLjkgNjAuNyA3OC4yIDU4LjYgODMuNSA1OS44Qzg4LjcgNjEgOTIuNyA2NS40IDk2LjUgNjguNEMxMDAuNCA3MS40IDEwMy43IDc0LjMgMTA2LjUgNzcuOEMxMDkuMyA4MS4yIDExMi4zIDg3IDExMy4yIDg5QzExNC4xIDkxIDExMiA4OS44IDExMS44IDkwIiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik05My4yIDczLjRxMi41IC0yLjUgNSAtMC41TTY1LjMgNzkuMXEyLjUgLTIuNSA1IC0wLjVNNDAgODEuNHEyLjUgLTIuNSA1IC0wLjVNOTYuNyA3OS45cTIuNSAtMi41IDUgLTAuNU00Mi45IDczLjRxMi41IC0yLjUgNSAtMC41TTQ4LjUgNjUuNXEyLjUgLTIuNSA1IC0wLjVNMTAyLjEgODMuNXEyLjUgLTIuNSA1IC0wLjVNNTcuNyA3Ni45cTIuNSAtMi41IDUgLTAuNU01OC41IDc1LjFxMi41IC0yLjUgNSAtMC41TTUyLjQgNjkuOXEyLjUgLTIuNSA1IC0wLjVNNjQgNzguN3EyLjUgLTIuNSA1IC0wLjVNNzEgNzUuN3EyLjUgLTIuNSA1IC0wLjVNNDEuMiA2OS45cTIuNSAtMi41IDUgLTAuNU00Ni44IDc2cTIuNSAtMi41IDUgLTAuNU04OS42IDc2LjJxMi41IC0yLjUgNSAtMC41TTg4LjcgNjguM3EyLjUgLTIuNSA1IC0wLjVNOTUuMSA3My4zcTIuNSAtMi41IDUgLTAuNU05Ni45IDgzLjlxMi41IC0yLjUgNSAtMC41TTc2LjQgNzJxMi41IC0yLjUgNSAtMC41TTY5LjcgNzUuNHEyLjUgLTIuNSA1IC0wLjVNNzAuOSA2Ni41cTIuNSAtMi41IDUgLTAuNU03My43IDc1LjNxMi41IC0yLjUgNSAtMC41TTUzLjIgODAuNXEyLjUgLTIuNSA1IC0wLjVNNzUgNzIuN3EyLjUgLTIuNSA1IC0wLjVNNjQuMiA3Ny40cTIuNSAtMi41IDUgLTAuNU00OC4xIDc2LjJxMi41IC0yLjUgNSAtMC41IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik05NiA4My4xUTk4LjMgNjQuMyAxMDMgNDUuNE05MS4xIDc3LjFROTMuMyA1MCA5OC43IDIzTTgzLjEgNzIuMVE4My41IDQzLjcgODguNSAxNS4zTTc0LjIgNjkuNFE3MiA0Ni4zIDc3LjggMjMuMU02My4zIDY4LjZRNTkuOSA0Ny4xIDYyLjkgMjUuN001NiA2OS40UTU4IDU4LjMgNTMuNyA0Ny4zTTQ1LjcgNzIuN1E0MC4zIDU2IDM5LjcgMzkuNE00MC40IDc1LjlRMzYuMiA0Ni4xIDM0LjUgMTYuMk0zNS42IDgwLjZRMjcgNTguOCAyNC4zIDM3IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0xMDQuOSA0NS44bDQuMyAwLjlNMTA0LjEgNDdsMi40IDMuNk0xMDIuNiA0Ny4zbC0wLjkgNC4zTTEwMS40IDQ2LjVsLTMuNiAyLjRNMTAxLjEgNDVsLTQuMyAtMC45TTEwMiA0My43bC0yLjQgLTMuNk0xMDMuNCA0My41bDAuOSAtNC4zTTEwNC43IDQ0LjNsMy42IC0yLjRNMTAwLjggMjMuNGw0LjcgMC45TTk5LjkgMjQuOGwyLjYgNE05OC4zIDI1LjFsLTAuOSA0LjdNOTcgMjQuMmwtNCAyLjZNOTYuNiAyMi42bC00LjcgLTAuOU05Ny42IDIxLjJsLTIuNiAtNE05OS4yIDIwLjlsMC45IC00LjdNMTAwLjUgMjEuOGw0IC0yLjZNOTAuOCAxNS44bDUgMU04OS44IDE3LjJsMi44IDQuM004OCAxNy42bC0xIDVNODYuNiAxNi42bC00LjMgMi44TTg2LjIgMTQuOGwtNSAtMU04Ny4yIDEzLjRsLTIuOCAtNC4zTTg5IDEzbDEgLTVNOTAuNCAxNGw0LjMgLTIuOE03OS43IDIzLjVsNC4yIDAuOE03OC45IDI0LjdsMi40IDMuNk03Ny40IDI1bC0wLjggNC4yTTc2LjIgMjQuMmwtMy42IDIuNE03NS45IDIyLjhsLTQuMiAtMC44TTc2LjcgMjEuNWwtMi40IC0zLjZNNzguMiAyMS4zbDAuOCAtNC4yTTc5LjQgMjIuMWwzLjYgLTIuNE02NS4xIDI2LjFsNC44IDFNNjQuMSAyNy41bDIuNyA0LjFNNjIuNSAyNy44bC0xIDQuOE02MS4xIDI2LjlsLTQuMSAyLjdNNjAuOCAyNS4ybC00LjggLTFNNjEuNyAyMy44bC0yLjcgLTQuMU02My40IDIzLjVsMSAtNC44TTY0LjggMjQuNGw0LjEgLTIuN001NiA0Ny43bDUuMSAxTTU1IDQ5LjJsMi45IDQuM001My4yIDQ5LjZsLTEgNS4xTTUxLjcgNDguNmwtNC4zIDIuOU01MS40IDQ2LjhsLTUuMSAtMU01Mi40IDQ1LjNsLTIuOSAtNC4zTTU0LjEgNDVsMSAtNS4xTTU1LjYgNDZsNC4zIC0yLjlNNDIgMzkuOGw1LjEgMU00MSA0MS4zbDIuOSA0LjNNMzkuMyA0MS43bC0xIDUuMU0zNy44IDQwLjdsLTQuMyAyLjlNMzcuNCAzOC45bC01LjEgLTFNMzguNCAzNy40bC0yLjkgLTQuM000MC4yIDM3LjFsMSAtNS4xTTQxLjcgMzguMWw0LjMgLTIuOU0zNi45IDE2LjdsNS4zIDEuMU0zNS45IDE4LjNsMyA0LjVNMzQgMTguNmwtMS4xIDUuM00zMi41IDE3LjZsLTQuNSAzTTMyLjEgMTUuOGwtNS4zIC0xLjFNMzMuMiAxNC4ybC0zIC00LjVNMzUgMTMuOWwxLjEgLTUuM00zNi41IDE0LjlsNC41IC0zTTI2LjQgMzcuNGw0LjcgMC45TTI1LjUgMzguOGwyLjYgNE0yMy45IDM5LjFsLTAuOSA0LjdNMjIuNSAzOC4ybC00IDIuNk0yMi4yIDM2LjZsLTQuNyAtMC45TTIzLjEgMzUuMmwtMi42IC00TTI0LjcgMzQuOWwwLjkgLTQuN00yNi4xIDM1LjhsNCAtMi42IiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWZsb3dlciwjZTliMjFhKTtzdHJva2Utd2lkdGg6Y2FsYyh2YXIoLS1pbGxvLXcsMS42KSAqIDEuMzUpO3N0cm9rZS1saW5lY2FwOnJvdW5kO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNMTAzIDQ1LjRoME05OC43IDIzaDBNODguNSAxNS4zaDBNNzcuOCAyMy4xaDBNNjIuOSAyNS43aDBNNTMuNyA0Ny4zaDBNMzkuNyAzOS40aDBNMzQuNSAxNi4yaDBNMjQuMyAzN2gwIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2U6bm9uZTtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMyAtIDIpLDEpIi8+PC9zeW1ib2w+PHN5bWJvbCBpZD0icGVuc3RlbW9uIiB2aWV3Qm94PSIwIDAgNzAgMTM2Ij48cGF0aCBkPSJNMjYuMSAxMjlDMjQuOSAxMjkuMSAxOS4yIDEzMC4xIDE3LjEgMTI5LjVDMTUgMTI4LjggOS45IDEyNC42IDEwLjEgMTIzLjhDMTAuNCAxMjMgMTcgMTIyLjcgMTkuMSAxMjMuNEMyMS4yIDEyNC4xIDI1LjEgMTI4LjIgMjYuMSAxMjlNMjYuMSAxMjlDMjYuOSAxMjguMiAzMC40IDEyMy42IDMyLjQgMTIyLjdDMzQuNCAxMjEuOSA0MSAxMjEuNiA0MS4zIDEyMi40QzQxLjcgMTIzLjEgMzcgMTI3LjcgMzUgMTI4LjZDMzIuOSAxMjkuNSAyNy4yIDEyOC45IDI2LjEgMTI5TTM0LjQgMTI5QzMzLjEgMTI4LjggMjcuMiAxMjguNyAyNS4xIDEyNy42QzIzLjEgMTI2LjQgMTguNiAxMjEuMyAxOSAxMjAuNUMxOS40IDExOS44IDI2LjIgMTIwLjggMjguMiAxMjJDMzAuMyAxMjMuMSAzMy41IDEyOC4xIDM0LjQgMTI5TTM0LjQgMTI5QzM1LjMgMTI4LjIgMzkgMTIzLjggNDEuMiAxMjNDNDMuMyAxMjIuMSA1MCAxMjIuMSA1MC4zIDEyMi45QzUwLjYgMTIzLjcgNDUuNiAxMjguMSA0My41IDEyOC45QzQxLjMgMTI5LjcgMzUuNiAxMjkgMzQuNCAxMjlNNDQuNSAxMjlDNDMuMyAxMjguOCAzNy45IDEyOC45IDM2LjEgMTI3LjlDMzQuMiAxMjYuOCAzMC40IDEyMS45IDMwLjkgMTIxLjJDMzEuMyAxMjAuNCAzNy40IDEyMS4zIDM5LjMgMTIyLjNDNDEuMSAxMjMuNCA0My44IDEyOC4xIDQ0LjUgMTI5TTQ0LjUgMTI5QzQ1LjIgMTI4LjEgNDguMSAxMjMuMSA1MCAxMjJDNTEuOSAxMjAuOCA1OC4zIDExOS43IDU4LjggMTIwLjRDNTkuMiAxMjEuMSA1NS4yIDEyNi4zIDUzLjMgMTI3LjRDNTEuNCAxMjguNiA0NS42IDEyOC44IDQ0LjUgMTI5IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBhcGVyLG5vbmUpO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0yNi4xIDEzMFEzMi45IDgwIDMwLjkgMzBNMzQuNCAxMzBRMzMuMyA3NCAzMy42IDE4LjFNNDQuNSAxMzBRNDkuNiA3My43IDQ4LjEgMTcuNCIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNMjYuNCA4MS42QzI1LjUgODAuOSAyNC4zIDc5LjUgMjMuOSA3OS40QzIzLjUgNzkuNCAyMy41IDgxIDIzLjMgODEuNUMyMyA4MiAyMS44IDgyLjkgMjIgODMuMkMyMi4zIDgzLjUgMjQuMiA4My42IDI1LjMgODMuOUMyNi40IDg0LjIgMjkuNSA4NS40IDMwLjIgODUuNEMzMC45IDg1LjUgMzEuMiA4NS4xIDMwLjcgODQuNkMzMC4yIDg0IDI3LjMgODIuMyAyNi40IDgxLjZaTTM1LjggNzYuNUMzNi44IDc2LjMgMzguNyA3Ni40IDM4LjkgNzYuMUMzOS4yIDc1LjggMzguMSA3NC44IDM3LjkgNzQuM0MzNy43IDczLjggMzcuOCA3Mi4zIDM3LjQgNzIuM0MzNyA3Mi4zIDM1LjggNzMuNiAzNC45IDc0LjJDMzQgNzQuOCAzMS4yIDc2LjIgMzAuNyA3Ni43QzMwLjEgNzcuMSAzMC4zIDc3LjYgMzEgNzcuNkMzMS43IDc3LjYgMzQuNyA3Ni43IDM1LjggNzYuNVpNMjcuNSA2Ni4zQzI2LjYgNjUuNyAyNS41IDY0LjQgMjUuMiA2NC40QzI0LjggNjQuNCAyNC44IDY1LjggMjQuNiA2Ni4yQzI0LjQgNjYuNyAyMy4zIDY3LjYgMjMuNSA2Ny45QzIzLjggNjguMSAyNS41IDY4LjEgMjYuNSA2OC40QzI3LjUgNjguNiAzMC4zIDY5LjcgMzAuOSA2OS43QzMxLjYgNjkuOCAzMS44IDY5LjMgMzEuMyA2OC44QzMwLjkgNjguNCAyOC4zIDY2LjkgMjcuNSA2Ni4zWk0zNS43IDYwLjdDMzYuNiA2MC41IDM4LjMgNjAuNSAzOC41IDYwLjNDMzguNyA2MCAzNy43IDU5LjIgMzcuNSA1OC43QzM3LjMgNTguMyAzNy40IDU2LjkgMzcgNTYuOUMzNi43IDU2LjkgMzUuNiA1OC4xIDM0LjggNTguN0MzNCA1OS4yIDMxLjUgNjAuNSAzMS4xIDYxQzMwLjcgNjEuNCAzMC45IDYxLjkgMzEuNSA2MS45QzMyLjEgNjEuOSAzNC44IDYwLjkgMzUuNyA2MC43Wk0yNy42IDUxLjdDMjYuOCA1MS4zIDI1LjYgNTAuMyAyNS4yIDUwLjRDMjQuOSA1MC41IDI1LjIgNTEuNyAyNS4xIDUyLjJDMjUgNTIuNiAyNC4yIDUzLjYgMjQuNSA1My44QzI0LjggNTQgMjYuMyA1My43IDI3LjIgNTMuN0MyOC4xIDUzLjcgMzAuNyA1NC4xIDMxLjIgNTQuMUMzMS44IDU0IDMyIDUzLjQgMzEuNSA1My4xQzMxIDUyLjggMjguNCA1MiAyNy42IDUxLjdaTTM1LjEgNDQuN0MzNS45IDQ0LjQgMzcuNCA0NC4zIDM3LjUgNDQuMUMzNy43IDQzLjggMzYuNyA0My4xIDM2LjUgNDIuN0MzNi4zIDQyLjMgMzYuMiA0MS4xIDM1LjkgNDEuMkMzNS42IDQxLjIgMzQuOCA0Mi40IDM0LjEgNDIuOUMzMy41IDQzLjUgMzEuNCA0NC45IDMxLjEgNDUuM0MzMC43IDQ1LjcgMzEgNDYuMiAzMS42IDQ2LjFDMzIuMSA0Ni4xIDM0LjMgNDUgMzUuMSA0NC43Wk0yOC4zIDM1LjZDMjcuNiAzNS4xIDI2LjcgMzQuMSAyNi40IDM0LjFDMjYuMSAzNC4xIDI2LjIgMzUuMyAyNiAzNS43QzI1LjkgMzYuMSAyNSAzNi44IDI1LjIgMzdDMjUuNCAzNy4zIDI2LjcgMzcuMiAyNy41IDM3LjNDMjguMyAzNy41IDMwLjQgMzguMyAzMSAzOC4zQzMxLjUgMzguMyAzMS43IDM3LjggMzEuMyAzNy40QzMxIDM3IDI4LjkgMzYgMjguMyAzNS42Wk0zNC4yIDI5LjNDMzQuOSAyOS4xIDM2LjIgMjkuMSAzNi40IDI4LjhDMzYuNSAyOC42IDM1LjYgMjggMzUuNSAyNy42QzM1LjMgMjcuMyAzNS4yIDI2LjIgMzUgMjYuMkMzNC43IDI2LjIgMzQgMjcuMiAzMy40IDI3LjdDMzIuOCAyOC4xIDMxIDI5LjIgMzAuNiAyOS42QzMwLjMgMjkuOSAzMC42IDMwLjUgMzEuMSAzMC40QzMxLjYgMzAuNCAzMy41IDI5LjUgMzQuMiAyOS4zWk0yOS44IDc2LjFDMjguOSA3NS40IDI3LjggNzMuOCAyNy40IDczLjhDMjcgNzMuOCAyNi45IDc1LjMgMjYuNyA3NS44QzI2LjQgNzYuMyAyNS4xIDc3LjIgMjUuNCA3Ny41QzI1LjYgNzcuOCAyNy41IDc4IDI4LjYgNzguM0MyOS43IDc4LjYgMzIuNyA4MCAzMy40IDgwLjFDMzQuMiA4MC4yIDM0LjQgNzkuNyAzMy45IDc5LjJDMzMuNCA3OC43IDMwLjcgNzYuOCAyOS44IDc2LjFaTTM4LjUgNzBDMzkuNiA2OS44IDQxLjQgNjkuOSA0MS43IDY5LjZDNDIgNjkuMyA0MC44IDY4LjMgNDAuNiA2Ny44QzQwLjQgNjcuMyA0MC41IDY1LjkgNDAuMSA2NS45QzM5LjcgNjUuOSAzOC41IDY3LjIgMzcuNiA2Ny44QzM2LjcgNjguNCAzMy45IDY5LjkgMzMuNCA3MC40QzMyLjkgNzAuOCAzMy4xIDcxLjMgMzMuOCA3MS4zQzM0LjUgNzEuMyAzNy41IDcwLjMgMzguNSA3MFpNMjkuOSA1OS4xQzI5IDU4LjYgMjcuOSA1Ny4zIDI3LjUgNTcuM0MyNy4xIDU3LjMgMjcuMiA1OC43IDI3IDU5LjFDMjYuOCA1OS42IDI1LjcgNjAuNSAyNiA2MC44QzI2LjIgNjEuMSAyNy45IDYxIDI4LjkgNjEuM0MyOS45IDYxLjUgMzIuNyA2Mi41IDMzLjQgNjIuNUMzNCA2Mi41IDM0LjMgNjIgMzMuOCA2MS42QzMzLjMgNjEuMSAzMC43IDU5LjcgMjkuOSA1OS4xWk0zOCA1My4xQzM5IDUzIDQwLjYgNTMuMyA0MC45IDUzLjFDNDEuMSA1Mi44IDQwLjIgNTEuOCA0MC4xIDUxLjRDMzkuOSA1MC45IDQwLjIgNDkuNiAzOS44IDQ5LjVDMzkuNSA0OS41IDM4LjMgNTAuNiAzNy40IDUxQzM2LjUgNTEuNCAzMy45IDUyLjQgMzMuNCA1Mi44QzMyLjkgNTMuMSAzMy4xIDUzLjcgMzMuNyA1My43QzM0LjMgNTMuOCAzNy4xIDUzLjIgMzggNTMuMVpNMzAuMSA0MkMyOS4zIDQxLjYgMjguMyA0MC40IDI3LjkgNDAuNUMyNy42IDQwLjUgMjcuNyA0MS44IDI3LjYgNDIuMkMyNy40IDQyLjYgMjYuNSA0My41IDI2LjcgNDMuN0MyNi45IDQ0IDI4LjUgNDMuOCAyOS40IDQ0QzMwLjMgNDQuMiAzMi44IDQ0LjkgMzMuNCA0NC45QzMzLjkgNDQuOSAzNC4yIDQ0LjQgMzMuNyA0NEMzMy4zIDQzLjYgMzAuOSA0Mi41IDMwLjEgNDJaTTM3LjQgMzQuOEMzOC4yIDM0LjUgMzkuNiAzNC41IDM5LjggMzQuMkM0MCAzNCAzOSAzMy4yIDM4LjggMzIuOUMzOC42IDMyLjUgMzguNiAzMS4yIDM4LjMgMzEuM0MzNy45IDMxLjMgMzcuMSAzMi41IDM2LjQgMzNDMzUuOCAzMy41IDMzLjcgMzQuOCAzMy4zIDM1LjJDMzMgMzUuNiAzMy4yIDM2LjIgMzMuOCAzNi4xQzM0LjMgMzYgMzYuNiAzNSAzNy40IDM0LjhaTTMwLjUgMjQuOEMyOS44IDI0LjUgMjguOSAyMy41IDI4LjYgMjMuNUMyOC4zIDIzLjYgMjguNCAyNC43IDI4LjMgMjUuMUMyOC4yIDI1LjUgMjcuMyAyNi4zIDI3LjYgMjYuNUMyNy44IDI2LjcgMjkuMSAyNi41IDI5LjkgMjYuNkMzMC43IDI2LjggMzIuOSAyNy40IDMzLjQgMjcuM0MzMy45IDI3LjMgMzQuMSAyNi43IDMzLjcgMjYuNEMzMy4zIDI2LjEgMzEuMiAyNS4yIDMwLjUgMjQuOFpNMzcgMTcuNEMzNy43IDE3LjIgMzguOSAxNy4zIDM5LjEgMTcuMUMzOS4zIDE2LjggMzguNCAxNi4yIDM4LjMgMTUuOEMzOC4xIDE1LjQgMzguMSAxNC40IDM3LjggMTQuNEMzNy41IDE0LjQgMzYuOCAxNS40IDM2LjIgMTUuOEMzNS42IDE2LjMgMzMuNyAxNy4zIDMzLjQgMTcuNkMzMy4xIDE4IDMzLjQgMTguNiAzMy44IDE4LjVDMzQuMyAxOC41IDM2LjMgMTcuNiAzNyAxNy40Wk00My40IDc2LjRDNDIuNCA3NS44IDQxLjEgNzQuNSA0MC42IDc0LjVDNDAuMiA3NC41IDQwLjQgNzYgNDAuMiA3Ni42QzQwIDc3LjEgMzguOSA3OC4xIDM5LjIgNzguNEMzOS41IDc4LjcgNDEuNCA3OC42IDQyLjUgNzguN0M0My42IDc4LjkgNDYuOCA3OS44IDQ3LjYgNzkuOEM0OC4zIDc5LjggNDguNSA3OS4zIDQ3LjkgNzguOUM0Ny4zIDc4LjQgNDQuMyA3NyA0My40IDc2LjRaTTUzIDcwQzU0LjEgNjkuOSA1NS45IDcwLjEgNTYuMiA2OS44QzU2LjQgNjkuNSA1NS40IDY4LjUgNTUuMiA2OEM1NSA2Ny41IDU1LjIgNjYgNTQuOCA2NkM1NC40IDY2IDUzLjEgNjcuMiA1Mi4yIDY3LjhDNTEuMyA2OC4zIDQ4LjQgNjkuNiA0Ny45IDcwQzQ3LjMgNzAuNCA0Ny41IDcxIDQ4LjIgNzFDNDguOSA3MSA1MS45IDcwLjIgNTMgNzBaTTQ0LjUgNTguN0M0My43IDU4LjEgNDIuNiA1Ni44IDQyLjIgNTYuOEM0MS44IDU2LjggNDEuOSA1OC4yIDQxLjcgNTguN0M0MS41IDU5LjIgNDAuNCA2MC4xIDQwLjYgNjAuM0M0MC45IDYwLjYgNDIuNiA2MC42IDQzLjYgNjAuOEM0NC42IDYxLjEgNDcuNCA2MiA0OCA2Mi4xQzQ4LjcgNjIuMSA0OC45IDYxLjYgNDguNCA2MS4yQzQ4IDYwLjcgNDUuNCA1OS4zIDQ0LjUgNTguN1pNNTIuOCA1Mi40QzUzLjggNTIuMiA1NS40IDUyLjQgNTUuNiA1Mi4xQzU1LjkgNTEuOSA1NC45IDUxIDU0LjcgNTAuNUM1NC42IDUwIDU0LjggNDguNyA1NC40IDQ4LjdDNTQgNDguNiA1Mi45IDQ5LjggNTIuMSA1MC4zQzUxLjIgNTAuOCA0OC43IDUxLjkgNDguMiA1Mi4zQzQ3LjcgNTIuNyA0Ny45IDUzLjMgNDguNSA1My4zQzQ5LjEgNTMuMyA1MS45IDUyLjUgNTIuOCA1Mi40Wk00NC44IDQxLjhDNDQgNDEuNCA0Mi45IDQwLjMgNDIuNSA0MC40QzQyLjIgNDAuNCA0Mi40IDQxLjcgNDIuMyA0Mi4xQzQyLjIgNDIuNiA0MS4zIDQzLjUgNDEuNSA0My43QzQxLjggNDQgNDMuMyA0My43IDQ0LjIgNDMuOEM0NS4xIDQzLjkgNDcuNyA0NC41IDQ4LjMgNDQuNEM0OC44IDQ0LjQgNDkgNDMuOCA0OC42IDQzLjVDNDguMSA0My4xIDQ1LjYgNDIuMiA0NC44IDQxLjhaTTUyLjIgMzQuMUM1MyAzMy44IDU0LjQgMzMuNyA1NC42IDMzLjRDNTQuOCAzMy4yIDUzLjggMzIuNSA1My41IDMyLjFDNTMuMyAzMS43IDUzLjIgMzAuNSA1Mi45IDMwLjVDNTIuNiAzMC42IDUxLjggMzEuOCA1MS4yIDMyLjNDNTAuNSAzMi45IDQ4LjUgMzQuMiA0OC4xIDM0LjdDNDcuOCAzNS4xIDQ4LjEgMzUuNiA0OC42IDM1LjVDNDkuMiAzNS40IDUxLjQgMzQuMyA1Mi4yIDM0LjFaTTQ1IDI0LjVDNDQuMyAyNC4yIDQzLjMgMjMuMyA0MyAyMy40QzQyLjcgMjMuNCA0Mi45IDI0LjYgNDIuOCAyNUM0Mi43IDI1LjQgNDIgMjYuMyA0Mi4yIDI2LjVDNDIuNSAyNi42IDQzLjggMjYuMyA0NC42IDI2LjRDNDUuNCAyNi40IDQ3LjYgMjYuOCA0OC4xIDI2LjdDNDguNiAyNi43IDQ4LjggMjYuMSA0OC40IDI1LjhDNDggMjUuNSA0NS43IDI0LjggNDUgMjQuNVpNNTEuNCAxNi44QzUyLjEgMTYuNyA1My40IDE2LjcgNTMuNiAxNi41QzUzLjggMTYuMyA1Mi45IDE1LjYgNTIuOCAxNS4yQzUyLjYgMTQuOSA1Mi42IDEzLjggNTIuMyAxMy44QzUyIDEzLjggNTEuMyAxNC44IDUwLjcgMTUuMkM1MC4xIDE1LjYgNDguMiAxNi42IDQ3LjggMTYuOUM0Ny41IDE3LjMgNDcuOCAxNy45IDQ4LjMgMTcuOUM0OC43IDE3LjggNTAuNyAxNyA1MS40IDE2LjhaIiBzdHlsZT0iZmlsbDp2YXIoLS1pbGxvLXBpbmssI2M0MmM2Yyk7c3Ryb2tlOm5vbmU7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDMgLSAyKSwxKSIvPjwvc3ltYm9sPjxzeW1ib2wgaWQ9ImhlZGdlaG9nIiB2aWV3Qm94PSIwIDAgMTEwIDg2Ij48cGF0aCBkPSJNMjIuMiA4MEwyMi4yIDU3QTEzIDEzIDAgMCAxIDQ4LjIgNTdMNDguMiA4MCIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1wYXBlcixub25lKTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNDAgODBMNDAgNDdBMTUgMTUgMCAwIDEgNzAgNDdMNzAgODAiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTYyLjggODBMNjIuOCA2MEExMiAxMiAwIDAgMSA4Ni44IDYwTDg2LjggODAiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTM2LjMgODBMMzYuMyA2N0ExMSAxMSAwIDAgMSA1OC4zIDY3TDU4LjMgODAiIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tcGFwZXIsbm9uZSk7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PHBhdGggZD0iTTI0LjMgNzlMMjQuMyA1N1EyNC4zIDQ3IDMxLjkgNDZNMzAuOSA3OUwzMC45IDU3UTMwLjkgNDcgMzMuOSA0Nk0zOS41IDc5TDM5LjUgNTdRMzkuNSA0NyAzNi41IDQ2TTQ2LjEgNzlMNDYuMSA1N1E0Ni4xIDQ3IDM4LjUgNDZNNDIuNCA3OUw0Mi40IDQ3UTQyLjQgMzUgNTEuMiAzNE01MC4xIDc5TDUwLjEgNDdRNTAuMSAzNSA1My41IDM0TTU5LjkgNzlMNTkuOSA0N1E1OS45IDM1IDU2LjUgMzRNNjcuNiA3OUw2Ny42IDQ3UTY3LjYgMzUgNTguOCAzNE02NC43IDc5TDY0LjcgNjBRNjQuNyA1MSA3MS44IDUwTTcwLjkgNzlMNzAuOSA2MFE3MC45IDUxIDczLjYgNTBNNzguNyA3OUw3OC43IDYwUTc4LjcgNTEgNzYgNTBNODQuOSA3OUw4NC45IDYwUTg0LjkgNTEgNzcuOCA1ME0zOCA3OUwzOCA2N1EzOCA1OSA0NC41IDU4TTQzLjcgNzlMNDMuNyA2N1E0My43IDU5IDQ2LjIgNThNNTAuOSA3OUw1MC45IDY3UTUwLjkgNTkgNDguNCA1OE01Ni42IDc5TDU2LjYgNjdRNTYuNiA1OSA1MC4xIDU4IiBwYXRoTGVuZ3RoPSIxIiBzdHlsZT0iZmlsbDpub25lO3N0cm9rZTp2YXIoLS1pbGxvLWxpbmUsY3VycmVudENvbG9yKTtzdHJva2Utd2lkdGg6dmFyKC0taWxsby13LDEuNik7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO3N0cm9rZS1kYXNoYXJyYXk6MTtzdHJva2UtZGFzaG9mZnNldDpjYWxjKDEgLSB2YXIoLS1kcmF3LDEpKSIvPjxwYXRoIGQ9Ik0yNC4zIDU5aDBNMjQuMyA2NS41aDBNMjQuMyA3MmgwTTMwLjkgNTloME0zMC45IDY1LjVoME0zMC45IDcyaDBNMzkuNSA1OWgwTTM5LjUgNjUuNWgwTTM5LjUgNzJoME00Ni4xIDU5aDBNNDYuMSA2NS41aDBNNDYuMSA3MmgwTTQyLjQgNDloME00Mi40IDU1LjVoME00Mi40IDYyaDBNNDIuNCA2OC41aDBNNDIuNCA3NWgwTTUwLjEgNDloME01MC4xIDU1LjVoME01MC4xIDYyaDBNNTAuMSA2OC41aDBNNTAuMSA3NWgwTTU5LjkgNDloME01OS45IDU1LjVoME01OS45IDYyaDBNNTkuOSA2OC41aDBNNTkuOSA3NWgwTTY3LjYgNDloME02Ny42IDU1LjVoME02Ny42IDYyaDBNNjcuNiA2OC41aDBNNjcuNiA3NWgwTTY0LjcgNjJoME02NC43IDY4LjVoME02NC43IDc1aDBNNzAuOSA2MmgwTTcwLjkgNjguNWgwTTcwLjkgNzVoME03OC43IDYyaDBNNzguNyA2OC41aDBNNzguNyA3NWgwTTg0LjkgNjJoME04NC45IDY4LjVoME04NC45IDc1aDBNMzggNjloME0zOCA3NS41aDBNNDMuNyA2OWgwTTQzLjcgNzUuNWgwTTUwLjkgNjloME01MC45IDc1LjVoME01Ni42IDY5aDBNNTYuNiA3NS41aDAiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDpjYWxjKHZhcigtLWlsbG8tdywxLjYpICogMS4zNSk7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7b3BhY2l0eTpjbGFtcCgwLGNhbGModmFyKC0tZHJhdywxKSAqIDIgLSAuNiksMSkiLz48cGF0aCBkPSJNMjIuMiA0MS4yQzIzLjcgNDMuNSAyNy4yIDQ1LjEgMjguNyA0NS44QzMwLjIgNDYuNSAzMS4yIDQ2LjEgMzIuMyA0NkMzMy4zIDQ1LjkgMzQuNCA0NS45IDM1LjcgNDQuOEMzNi45IDQzLjcgMzkuOSA0MS4zIDQwLjYgMzguN0M0MS40IDM2IDQxLjcgMjguMiA0MC45IDI3LjFDNDAgMjYgMzYuOCAzMS4xIDM1LjIgMzEuNEMzMy42IDMxLjggMzEuNCAyOS4xIDMwIDI5LjNDMjguNiAyOS41IDI3LjIgMzIuNiAyNS42IDMyLjdDMjMuOSAzMi45IDE5LjUgMjguOCAxOSAzMC4xQzE4LjUgMzEuNCAyMC44IDM4LjggMjIuMiA0MS4yWk00NC4xIDI2LjJDNDUuMiAyOS4yIDQ4LjggMzEuOCA1MC4zIDMyLjlDNTEuOSAzNC4xIDUzLjEgMzMuOSA1NC40IDM0QzU1LjYgMzQuMSA1Ni44IDM0LjQgNTguNSAzMy41QzYwLjIgMzIuNSA2NCAzMC40IDY1LjUgMjcuNkM2NyAyNC44IDY5LjEgMTYgNjguNCAxNC42QzY3LjcgMTMuMiA2Mi45IDE4LjIgNjEgMTguMkM1OS4xIDE4LjIgNTcuMyAxNC43IDU1LjYgMTQuNkM1My45IDE0LjUgNTEuNyAxNy43IDQ5LjggMTcuNUM0Ny45IDE3LjIgNDMuOCAxMS43IDQyLjkgMTNDNDIuMSAxNC4zIDQzIDIzLjIgNDQuMSAyNi4yWiIgc3R5bGU9ImZpbGw6dmFyKC0taWxsby1waW5rLCNjNDJjNmMpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNMzIuMyAzNS41aDBNNTQuNCAyMi41aDAiIHN0eWxlPSJmaWxsOnZhcigtLWlsbG8tZmxvd2VyLCNlOWIyMWEpO3N0cm9rZTpub25lO29wYWNpdHk6Y2xhbXAoMCxjYWxjKHZhcigtLWRyYXcsMSkgKiAzIC0gMiksMSkiLz48cGF0aCBkPSJNMTEgODBMOTkgODBNMjkgODBxMS41IC02IC41IC0xME0zMiA4MHExIC00IDQgLTciIHBhdGhMZW5ndGg9IjEiIHN0eWxlPSJmaWxsOm5vbmU7c3Ryb2tlOnZhcigtLWlsbG8tbGluZSxjdXJyZW50Q29sb3IpO3N0cm9rZS13aWR0aDp2YXIoLS1pbGxvLXcsMS42KTtzdHJva2UtbGluZWNhcDpyb3VuZDtzdHJva2UtbGluZWpvaW46cm91bmQ7c3Ryb2tlLWRhc2hhcnJheToxO3N0cm9rZS1kYXNob2Zmc2V0OmNhbGMoMSAtIHZhcigtLWRyYXcsMSkpIi8+PC9zeW1ib2w+PHN5bWJvbCBpZD0iZ3Jhc3MiIHZpZXdCb3g9IjAgMCA2MCA0OCI+PHBhdGggZD0iTTI2LjggNDRRNi41IDMyLjUgLTAuMiAyMC45TTI3LjYgNDRRMTEuNCAyOC42IDYgMTMuMk0yOC40IDQ0UTE0LjkgMjYuNSAxMC40IDlNMjkuMiA0NFEyMy43IDI2LjcgMjEuOSA5LjNNMzAgNDRRMzEuMyAyNC43IDMxLjcgNS4zTTMwLjggNDRRMzQuNiAyOS45IDM1LjkgMTUuOU0zMS42IDQ0UTQyLjcgMjkuNSA0Ni41IDE1LjFNMzIuNCA0NFE0Ni4yIDMzLjEgNTAuOCAyMi4xTTMzLjIgNDRRNDYuOCAzNy42IDUxLjMgMzEuMSIgcGF0aExlbmd0aD0iMSIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOnZhcigtLWlsbG8tdywxLjYpO3N0cm9rZS1saW5lY2FwOnJvdW5kO3N0cm9rZS1saW5lam9pbjpyb3VuZDtzdHJva2UtZGFzaGFycmF5OjE7c3Ryb2tlLWRhc2hvZmZzZXQ6Y2FsYygxIC0gdmFyKC0tZHJhdywxKSkiLz48cGF0aCBkPSJNNiAxMy4yaDBNMzEuNyA1LjNoME01MC44IDIyLjFoMCIgc3R5bGU9ImZpbGw6bm9uZTtzdHJva2U6dmFyKC0taWxsby1saW5lLGN1cnJlbnRDb2xvcik7c3Ryb2tlLXdpZHRoOmNhbGModmFyKC0taWxsby13LDEuNikgKiAxLjM1KTtzdHJva2UtbGluZWNhcDpyb3VuZDtvcGFjaXR5OmNsYW1wKDAsY2FsYyh2YXIoLS1kcmF3LDEpICogMiAtIC42KSwxKSIvPjwvc3ltYm9sPjwvc3ZnPg0K";
  function symbolParts(text4, id) {
    const a = text4.indexOf(`<symbol id="${id}"`);
    if (a < 0) return null;
    const open = text4.indexOf(">", a);
    const b = text4.indexOf("</symbol>", a);
    const head = text4.slice(a, open);
    const vb = /viewBox="([^"]+)"/.exec(head)[1].split(/\s+/).map(Number);
    return { vb, inner: text4.slice(open + 1, b) };
  }
  function svgImage(sym, drawW, drawH, vars, frame2, lw = 1.1) {
    const scale = drawH / sym.vb[3];
    const v = { "--illo-line": PAL.ink, "--illo-paper": PAL.sageLight, "--illo-w": (lw / scale).toFixed(2), "--draw": 1, ...vars };
    const style = Object.entries(v).map(([k, val]) => `${k}:${val}`).join(";");
    let inner = sym.inner;
    if (frame2 != null) inner = inner.split("var(--frame,6)").join(String(frame2));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${sym.vb.join(" ")}" width="${drawW * 2}" height="${drawH * 2}" style="${style}">${inner}</svg>`;
    return new Promise((resolve2) => {
      const img = new Image();
      img.onload = () => resolve2({ img, w: drawW, h: drawH });
      img.onerror = () => resolve2(null);
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    });
  }
  var RUNNER = { w: 66, h: 43, pivot: 0.5341, runFrames: 6, stand: 6, flick: 7 };
  var PLANT_SPECS = [
    ["saguaro", "saguaro", 60, "#bccaa0"],
    ["saguaroYoung", "saguaro-young", 52, "#bccaa0"],
    ["pear", "prickly-pear", 32, "#b7c995"],
    ["pearSmall", "prickly-pear", 24, "#b7c995"],
    ["barrel", "barrel", 28, "#c5cf9d"],
    ["agave", "agave", 46, "#aebf9a"],
    ["ocotillo", "ocotillo", 33, "none"],
    ["palo", "palo-verde", 30, "none"],
    ["brittle", "brittlebush", 18, "#c9d3a4"],
    ["grass", "grass", 12, "none"],
    ["butteA", "sedona", 42, "#d99870"],
    ["butteB", "sedona", 30, "#cf8a63"]
  ];
  async function loadSprites() {
    try {
      const [fa, de] = await Promise.all([
        fetch(FAUNA_URL).then((r) => r.text()),
        fetch(DESERT_URL).then((r) => r.text())
      ]);
      const rr0 = symbolParts(fa, "roadrunner");
      const jobs = [];
      const runnerVars = { "--illo-paper": "#d9a574", "--illo-far": "0.75", "--illo-eye": PAL.ink };
      for (let f = 0; f < 8; f++) jobs.push(svgImage(rr0, RUNNER.w, RUNNER.h, runnerVars, f, 1.3));
      const plantKeys = [];
      for (const [key, id, h, paper] of PLANT_SPECS) {
        const sym = symbolParts(de, id);
        if (!sym) continue;
        const w = Math.round(h * sym.vb[2] / sym.vb[3]);
        plantKeys.push(key);
        jobs.push(svgImage(sym, w, h, { "--illo-paper": paper, "--illo-line": PAL.ink2 }, null));
      }
      const out = await Promise.all(jobs);
      const runner = out.slice(0, 8);
      if (runner.some((r) => !r)) return null;
      const plants = {};
      plantKeys.forEach((k, i) => {
        plants[k] = out[8 + i];
      });
      return { runner, plants };
    } catch {
      return null;
    }
  }
  function slotXs() {
    return [0, 1, 2, 3, 4].map((i) => W * (i + 0.5) / 5);
  }
  function plantAt(g, sprites, key, x, baseY) {
    const p = sprites && sprites.plants[key];
    if (p) g.drawImage(p.img, Math.round(x - p.w / 2), Math.round(baseY - p.h), p.w, p.h);
  }
  function buildBackground(sprites, seed) {
    const rng = mulberry323(seed);
    const c = makeCanvas(W, H);
    const g = c.getContext("2d");
    inkStyle(g);
    g.fillStyle = PAL.skyTop;
    g.fillRect(0, 0, W, 10);
    g.fillStyle = PAL.skyMid;
    g.fillRect(0, 10, W, 10);
    g.fillStyle = PAL.skyLow;
    g.fillRect(0, 20, W, 14);
    g.beginPath();
    g.arc(612, 30, 13, 0, TAU);
    g.fillStyle = PAL.sun;
    g.fill();
    g.lineWidth = 1.5;
    g.stroke();
    if (sprites) {
      const b = sprites.plants;
      for (const [k, x] of [["butteA", 70], ["butteB", 300], ["butteA", 470], ["butteB", 700]]) {
        if (b[k]) g.drawImage(b[k].img, x - b[k].w / 2, 34 - b[k].h + 2, b[k].w, b[k].h);
      }
    }
    g.fillStyle = PAL.sand;
    g.fillRect(0, 34, W, GH - 34);
    g.fillStyle = PAL.sandDark;
    g.fillRect(0, 34, W, 3);
    g.strokeStyle = PAL.ink;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, 34.5);
    g.lineTo(W, 34.5);
    g.stroke();
    const xs = slotXs();
    xs.forEach((sx, i) => {
      g.beginPath();
      g.ellipse(sx + 6, 50, 34, 9, 0, 0, TAU);
      g.fillStyle = PAL.sandLine;
      g.fill();
      plantAt(g, sprites, i % 2 ? "saguaroYoung" : "saguaro", sx + 28, 55);
    });
    const fillers = ["palo", "agave", "ocotillo", "pear", "barrel", "agave"];
    for (let i = 0; i < 4; i++) {
      const mid = (xs[i] + xs[i + 1]) / 2 + 12;
      drawBoulder(g, mid - 22, 58, 26, 14);
      plantAt(g, sprites, fillers[(i * 2 + 1) % fillers.length], mid + 6, 57);
      drawBoulder(g, mid + 26, 58, 22, 11);
    }
    for (const x of [8, 792]) drawBoulder(g, x, 58, 24, 13);
    const washTop = rowTop(1), washBot = rowTop(5);
    g.fillStyle = PAL.water;
    g.fillRect(0, washTop, W, washBot - washTop);
    g.fillStyle = PAL.waterDeep;
    for (const r of [2, 4]) g.fillRect(0, rowTop(r), W, TS);
    g.strokeStyle = PAL.ink;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, washTop + 0.5);
    g.lineTo(W, washTop + 0.5);
    g.moveTo(0, washBot - 0.5);
    g.lineTo(W, washBot - 0.5);
    g.stroke();
    g.fillStyle = PAL.sand;
    g.fillRect(0, rowTop(5), W, TS);
    g.fillStyle = PAL.sandDark;
    g.fillRect(0, rowTop(5), W, 3);
    const medPlants = ["pear", "barrel", "ocotillo", "palo", "pear", "barrel", "ocotillo", "palo"];
    let mx = 30 + rng() * 40;
    for (let i = 0; mx < W - 30; i++) {
      plantAt(g, sprites, medPlants[i % medPlants.length], mx, rowTop(5) + TS - 3);
      mx += 80 + rng() * 60;
    }
    for (let i = 0; i < 14; i++) plantAt(g, sprites, "grass", 10 + rng() * (W - 20), rowTop(5) + 10 + rng() * 22);
    const hwTop = rowTop(6), hwBot = rowTop(11);
    g.fillStyle = PAL.asphalt;
    g.fillRect(0, hwTop, W, hwBot - hwTop);
    g.fillStyle = PAL.asphaltDark;
    for (const r of [7, 9]) g.fillRect(0, rowTop(r), W, TS);
    g.strokeStyle = PAL.ink;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, hwTop + 0.5);
    g.lineTo(W, hwTop + 0.5);
    g.moveTo(0, hwBot - 0.5);
    g.lineTo(W, hwBot - 0.5);
    g.stroke();
    g.strokeStyle = PAL.sand;
    g.lineWidth = 2;
    g.setLineDash([18, 16]);
    for (const r of [7, 8, 9, 10]) {
      g.beginPath();
      g.moveTo(0, rowTop(r));
      g.lineTo(W, rowTop(r));
      g.stroke();
    }
    g.setLineDash([]);
    g.strokeStyle = PAL.mustard;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, hwTop + 3);
    g.lineTo(W, hwTop + 3);
    g.moveTo(0, hwBot - 3);
    g.lineTo(W, hwBot - 3);
    g.stroke();
    g.fillStyle = PAL.shoulder;
    g.fillRect(0, rowTop(11), W, TS);
    for (let i = 0; i < 10; i++) plantAt(g, sprites, "grass", 8 + rng() * (W - 16), rowTop(11) + 14 + rng() * 20);
    for (const [k, x] of [["pear", 40], ["barrel", 120], ["barrel", 690], ["pearSmall", 760]]) plantAt(g, sprites, k, x, rowTop(11) + TS - 4);
    return c;
  }
  function drawHudBase(g) {
    g.fillStyle = PAL.hud;
    g.fillRect(0, HUD_Y, W, H - HUD_Y);
    g.fillStyle = PAL.ink;
    g.fillRect(0, HUD_Y, W, 2);
  }

  // arcade/games/crossing.js
  var HOP_TICKS = 8;
  var START_ROW = ROWS3 - 1;
  var WASH = [1, 2, 3, 4];
  var isWash = (r) => r >= 1 && r <= 4;
  var SLOT_TOL = 28;
  var ROAD_LANES = [
    { row: 6, dir: -1, v: 1.7, kinds: ["car", "pickup", "pickup"], gap: [120, 250] },
    { row: 7, dir: 1, v: 1, kinds: ["semi", "pickup"], gap: [140, 270] },
    { row: 8, dir: -1, v: 1.35, kinds: ["rv", "pickup", "car"], gap: [130, 260] },
    { row: 9, dir: 1, v: 2.1, kinds: ["car", "car", "pickup"], gap: [140, 290] },
    { row: 10, dir: -1, v: 1.5, kinds: ["pickup", "car", "semi"], gap: [120, 240] }
  ];
  var WASH_LANES = [
    { row: 1, dir: -1, v: 0.9, kind: "log", width: [120, 170], gap: [70, 120] },
    { row: 2, dir: 1, v: 1.25, kind: "raft", width: [60, 90], gap: [70, 115] },
    { row: 3, dir: -1, v: 1.6, kind: "log", width: [96, 132], gap: [80, 130] },
    { row: 4, dir: 1, v: 0.8, kind: "log", width: [130, 190], gap: [60, 110] }
  ];
  var crossing_default = {
    id: "CROSSING",
    title: "Roadrunner Crossing",
    mode: "landscape",
    ownHud: true,
    start(env) {
      const { ctx } = env;
      const rng = env.debug ? mulberry323(24301) : Math.random;
      const rand = (a, b) => a + rng() * (b - a);
      const slotX = slotXs();
      const touchDevice = typeof window !== "undefined" && "ontouchstart" in window;
      let sprites = null;
      let bg = buildBackground(null, 7);
      loadSprites().then((s) => {
        if (!s) return;
        sprites = s;
        bg = buildBackground(s, 7);
      });
      const waterPats = WASH.map((r) => ctx.createPattern(makeWaterTile(100 + r), "repeat"));
      let level = 1;
      let score = 0;
      let lives = 3;
      let nextLifeAt = 1e4;
      let phase = "play";
      let phaseT = 0;
      let deathCause = "";
      let paused = false;
      let frozen = false;
      let tickN = 0;
      let bannerT = 130;
      let timerMax = 30 * 60;
      let timer = timerMax;
      let bestRow = START_ROW;
      let slots = slotX.map((x) => ({ x, filled: false }));
      let fruit = null;
      let fruitIn = 420;
      let lanes = [];
      let laneByRow = {};
      let buffer = null;
      let flick = 0;
      let deferred = null;
      let fling = null;
      const parts = [];
      const pops = [];
      const perf = { last: 0, max: 0, sum: 0, n: 0 };
      const P = { x: colX(10), row: START_ROW, face: 1, hop: null, land: 0, lastFill: -1 };
      function timeFor(lv) {
        return Math.max(20, 32 - 1.5 * (lv - 1)) * 60;
      }
      function buildLanes(lv) {
        const L = lv - 1;
        const speedMul = Math.min(2.2, 1 + 0.11 * L);
        const roadGap = Math.max(0.62, 1 - 0.07 * L);
        const washGap = Math.min(1.4, 1 + 0.06 * L);
        const washWide = Math.max(0.68, 1 - 0.05 * L);
        lanes = [];
        laneByRow = {};
        for (const def of ROAD_LANES) {
          const objs = [];
          let x = 0;
          while (x < W + 320) {
            const kind = def.kinds[Math.floor(rng() * def.kinds.length)];
            const color = VEHICLE_COLORS[Math.floor(rng() * VEHICLE_COLORS.length)];
            const spr = makeVehicle(kind, color, def.dir);
            objs.push({ x, w: spr.w, spr, kind });
            x += spr.w + Math.max(88, rand(def.gap[0], def.gap[1]) * roadGap);
          }
          lanes.push(finishLane(def, "road", objs, x, def.v * speedMul));
        }
        for (const def of WASH_LANES) {
          const objs = [];
          let x = 0;
          while (x < W + 320) {
            const w = Math.max(54, Math.round(rand(def.width[0], def.width[1]) * washWide / 12) * 12);
            const spr = def.kind === "log" ? makeLog(w, rng) : makeRaft(w, rng);
            objs.push({ x, w: spr.w, spr, kind: def.kind });
            x += spr.w + Math.min(150, Math.max(50, rand(def.gap[0], def.gap[1]) * washGap));
          }
          lanes.push(finishLane(def, "wash", objs, x, def.v * (1 + 0.08 * L)));
        }
        for (const lane of lanes) laneByRow[lane.row] = lane;
      }
      function finishLane(def, type, objs, total, v) {
        const shift = rng() * total;
        for (const o of objs) o.x = (o.x + shift) % total - 220;
        return { row: def.row, dir: def.dir, v, type, objs, total };
      }
      function updateLanes() {
        for (const lane of lanes) {
          const dx = lane.v * lane.dir;
          for (const o of lane.objs) {
            o.x += dx;
            if (lane.dir > 0 && o.x > lane.total - 220) o.x -= lane.total;
            else if (lane.dir < 0 && o.x < -220) o.x += lane.total;
          }
        }
      }
      function platformAt(row, x) {
        const lane = laneByRow[row];
        if (!lane) return null;
        for (const o of lane.objs) if (x > o.x + 7 && x < o.x + o.w - 7) return o;
        return null;
      }
      function hopRow() {
        if (!P.hop) return P.row;
        return P.hop.t / HOP_TICKS < 0.5 ? P.hop.fromRow : P.hop.toRow;
      }
      function hitByTraffic() {
        const lane = laneByRow[hopRow()];
        if (!lane || lane.type !== "road") return false;
        const x = P.hop ? P.hop.fromX + (P.hop.toX - P.hop.fromX) * (P.hop.t / HOP_TICKS) : P.x;
        for (const o of lane.objs) {
          if (x + 11 > o.x + 3 && x - 11 < o.x + o.w - 3) return true;
        }
        return false;
      }
      const sfx = {
        hop(row, up) {
          env.audio.play("cross-hop", (h) => h.tone({ f: (up ? 300 : 230) + (START_ROW - row) * 26, dur: 0.05, type: "square", vol: 0.07 }));
        },
        bonk() {
          env.audio.play("cross-bonk", (h) => h.tone({ f: 120, slideTo: 90, dur: 0.07, type: "square", vol: 0.08 }));
        },
        splat() {
          env.audio.play("cross-splat", (h) => {
            h.noise({ dur: 0.22, vol: 0.18 });
            h.tone({ f: 240, slideTo: 50, dur: 0.3, type: "sawtooth", vol: 0.1 });
          });
        },
        splash() {
          env.audio.play("cross-splash", (h) => {
            h.noise({ dur: 0.4, vol: 0.16, filterFrom: 3200, filterTo: 300 });
            h.tone({ f: 520, slideTo: 180, dur: 0.25, type: "triangle", vol: 0.09 });
          });
        },
        meep() {
          env.audio.play("cross-meep", (h) => {
            h.tone({ f: 1100, slideTo: 1750, dur: 0.09, type: "square", vol: 0.08 });
            h.tone({ f: 1250, slideTo: 1900, dur: 0.1, type: "square", vol: 0.08, at: 0.13 });
          });
        },
        bonus() {
          env.audio.play("cross-bonus", (h) => h.seq([
            { f: 660, type: "triangle", vol: 0.09 },
            { f: 880, type: "triangle", vol: 0.09 },
            { f: 1320, type: "triangle", vol: 0.09 }
          ], 0.07));
        },
        clear() {
          env.audio.play("cross-clear", (h) => h.seq([
            { f: 523, type: "square", vol: 0.08 },
            { f: 659, type: "square", vol: 0.08 },
            { f: 784, type: "square", vol: 0.08 },
            { f: 1047, type: "square", vol: 0.09 },
            null,
            { f: 784, type: "square", vol: 0.07 },
            { f: 1047, type: "square", vol: 0.1 }
          ], 0.1));
        },
        warn() {
          env.audio.play("cross-warn", (h) => h.tone({ f: 880, dur: 0.04, type: "square", vol: 0.06 }));
        },
        life() {
          env.audio.play("cross-life", (h) => h.seq([
            { f: 784, type: "triangle", vol: 0.09 },
            { f: 988, type: "triangle", vol: 0.09 },
            { f: 1568, type: "triangle", vol: 0.09 }
          ], 0.08));
        },
        over() {
          env.audio.play("cross-over", (h) => h.seq([
            { f: 392, type: "sawtooth", vol: 0.08 },
            { f: 330, type: "sawtooth", vol: 0.08 },
            { f: 262, type: "sawtooth", vol: 0.08 },
            { f: 196, type: "sawtooth", vol: 0.09 }
          ], 0.14));
        }
      };
      function addScore(n) {
        score += n;
        env.onScore(score);
        while (score >= nextLifeAt) {
          nextLifeAt += 1e4;
          lives++;
          sfx.life();
          pops.push({ x: W / 2, y: HUD_Y - 40, text: "1UP", life: 70 });
        }
      }
      function dust(x, y, n, spread = 1) {
        for (let i = 0; i < n; i++) {
          parts.push({ k: "dust", x: x + (rng() - 0.5) * 10, y, vx: (rng() - 0.5) * 1.2 * spread, vy: -0.15 - rng() * 0.35, r: 2 + rng() * 2.2, life: 20 + rng() * 10, max: 30 });
        }
        if (parts.length > 160) parts.splice(0, parts.length - 160);
      }
      function feathers(x, y, n) {
        for (let i = 0; i < n; i++) {
          const a = rng() * TAU, s = 1.2 + rng() * 2.6;
          parts.push({ k: "feather", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.2, rot: rng() * TAU, vr: (rng() - 0.5) * 0.4, life: 50 + rng() * 20, max: 70 });
        }
      }
      function rings(x, y) {
        for (let i = 0; i < 3; i++) parts.push({ k: "ring", x, y, r: 1 + i * 4, vr: 0.7, life: 38 + i * 5, max: 38 + i * 5 });
        for (let i = 0; i < 5; i++) parts.push({ k: "bub", x: x + (rng() - 0.5) * 20, y, vx: (rng() - 0.5) * 0.8, vy: -1.2 - rng() * 1.6, r: 1.6 + rng() * 2, life: 26 + rng() * 14, max: 40 });
      }
      function updateParts() {
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i];
          p.life--;
          if (p.life <= 0) {
            parts.splice(i, 1);
            continue;
          }
          if (p.k === "ring") {
            p.r += p.vr;
            continue;
          }
          p.x += p.vx;
          p.y += p.vy;
          if (p.k === "feather") {
            p.vy += 0.07;
            p.vx *= 0.97;
            p.rot += p.vr;
          } else if (p.k === "dust") {
            p.r += 0.12;
          }
        }
        for (let i = pops.length - 1; i >= 0; i--) {
          pops[i].life--;
          pops[i].y -= 0.1;
          if (pops[i].life <= 0) pops.splice(i, 1);
        }
      }
      function snapX(x) {
        const c = Math.min(COLS3 - 1, Math.max(0, Math.round((x - OX - TS / 2) / TS)));
        return colX(c);
      }
      function bonk() {
        sfx.bonk();
        env.fx.shake(2, 6);
        dust(P.x, rowCenter(P.row) - 8, 2, 0.6);
      }
      function tryHop(dx, dy) {
        if (paused || phase !== "play") return;
        if (P.hop) {
          buffer = { dx, dy, age: 0 };
          return;
        }
        const toRow = P.row + dy;
        if (toRow < 0 || toRow > START_ROW) return;
        let toX = P.x + dx * TS;
        if (dx) {
          const wash = isWash(P.row);
          const lo = wash ? 14 : OX + TS / 2, hi = wash ? W - 14 : OX + COLS3 * TS - TS / 2;
          if (toX < lo - 1 || toX > hi + 1) return;
          P.face = dx;
        }
        let slot = -1;
        if (toRow === 0) {
          let best = 1e9;
          slotX.forEach((sx, i) => {
            const d = Math.abs(sx - toX);
            if (d < best) {
              best = d;
              slot = i;
            }
          });
          if (best > SLOT_TOL || slots[slot].filled) {
            bonk();
            return;
          }
          toX = slotX[slot];
        } else if (!isWash(toRow)) {
          toX = snapX(toX);
        }
        const fromY = rowCenter(P.row);
        P.hop = { t: 0, fromX: P.x, fromY, toX, toY: rowCenter(toRow), fromRow: P.row, toRow, slot, dy };
        sfx.hop(toRow, dy <= 0);
        if (!isWash(P.row)) dust(P.x, fromY + 14, 3, 1);
      }
      function land() {
        const h = P.hop;
        P.hop = null;
        P.row = h.toRow;
        P.x = h.toX;
        P.land = 6;
        if (h.toRow < bestRow && h.toRow > 0) {
          bestRow = h.toRow;
          addScore(10);
        }
        if (h.toRow === 0) {
          fillSlot(h.slot);
          return;
        }
        if (isWash(P.row)) {
          if (!platformAt(P.row, P.x)) {
            kill("water");
            return;
          }
          rings(P.x, rowCenter(P.row) + 12);
        } else {
          dust(P.x, rowCenter(P.row) + 14, 4, 1.4);
        }
      }
      function kill(cause) {
        if (phase !== "play") return;
        phase = "dying";
        phaseT = 0;
        deathCause = cause;
        lives--;
        P.hop = null;
        buffer = null;
        const y = rowCenter(P.row);
        if (cause === "water") {
          sfx.splash();
          rings(P.x, y + 12);
          env.fx.shake(2, 8);
        } else if (cause === "car") {
          const dir = laneByRow[P.row] ? laneByRow[P.row].dir : 1;
          fling = { x: P.x, y, vx: dir * 2.6, vy: -4.2, rot: 0, vr: dir * 0.32 };
          sfx.splat();
          feathers(P.x, y, 11);
          dust(P.x, y + 12, 6, 2);
          env.fx.shake(5, 14);
          env.fx.hitPause(5);
        } else {
          sfx.splat();
          feathers(P.x, y, 7);
          env.fx.shake(2, 8);
        }
      }
      function fillSlot(i) {
        const s = slots[i];
        s.filled = true;
        P.lastFill = i;
        phase = "filled";
        phaseT = 0;
        const secs = Math.ceil(timer / 60);
        let pts = 50 + secs * 10;
        let bonus = false;
        if (fruit && fruit.slot === i) {
          pts += 200;
          fruit = null;
          bonus = true;
        }
        addScore(pts);
        pops.push({ x: s.x, y: 66, text: `+${pts}`, life: 70 });
        sfx.meep();
        if (bonus) deferred = { t: 22, fn: sfx.bonus };
        dust(s.x, 56, 8, 2.2);
        env.fx.shake(1.5, 5);
      }
      function respawn() {
        phase = "play";
        phaseT = 0;
        P.x = colX(10);
        P.row = START_ROW;
        P.hop = null;
        P.land = 0;
        P.face = 1;
        buffer = null;
        bestRow = START_ROW;
        timer = timerMax;
      }
      function newLevel() {
        slots = slotX.map((x) => ({ x, filled: false }));
        fruit = null;
        fruitIn = 360 + Math.floor(rand(0, 240));
        timerMax = timeFor(level);
        buildLanes(level);
        bannerT = 110;
        respawn();
      }
      function updatePlayer() {
        if (P.hop) {
          P.hop.t++;
          if (P.hop.t >= HOP_TICKS) land();
        }
        if (phase !== "play") return;
        if (!P.hop) {
          if (isWash(P.row)) {
            if (!platformAt(P.row, P.x)) {
              kill("water");
              return;
            }
            const lane = laneByRow[P.row];
            if (!frozen) P.x += lane.v * lane.dir;
            if (P.x < 6 || P.x > W - 6) {
              kill("swept");
              return;
            }
          }
          if (buffer) {
            const b = buffer;
            buffer = null;
            if (b.age <= 8) tryHop(b.dx, b.dy);
          }
        }
        if (buffer) buffer.age++;
        if (hitByTraffic()) {
          kill("car");
          return;
        }
        if (!P.hop && ++flick > 260) flick = 0;
      }
      const DIRS2 = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      const hopDir = (d) => {
        const v = DIRS2[d];
        tryHop(v[0], v[1]);
      };
      const KEYMAP = {
        ArrowUp: "up",
        w: "up",
        W: "up",
        ArrowDown: "down",
        s: "down",
        S: "down",
        ArrowLeft: "left",
        a: "left",
        A: "left",
        ArrowRight: "right",
        d: "right",
        D: "right"
      };
      env.input.onKeyDown((e) => {
        if (e.repeat) return;
        if (e.key === "p" || e.key === "P") {
          paused = !paused;
          return;
        }
        const d = KEYMAP[e.key];
        if (d) hopDir(d);
      });
      const touches = env.input.trackTouches();
      let tap = null;
      env.input.onTap(() => {
        tap = { age: 0 };
      });
      env.input.onSwipe((dir) => {
        tap = null;
        hopDir(dir);
      });
      function pollTouch() {
        if (!tap) return;
        if (touches.size === 0 || ++tap.age > 12) {
          tap = null;
          tryHop(0, -1);
        }
      }
      function updatePhase() {
        phaseT++;
        if (phase === "play") {
          if (!frozen) timer--;
          if (timer > 0 && timer % 60 === 0 && timer <= 300) sfx.warn();
          if (timer <= 0) kill("time");
          if (fruit) {
            if (--fruit.life <= 0) {
              fruit = null;
              fruitIn = 400 + Math.floor(rand(0, 400));
            }
          } else if (--fruitIn <= 0) {
            const open = slots.map((s, i) => s.filled ? -1 : i).filter((i) => i >= 0);
            if (open.length) fruit = { slot: open[Math.floor(rng() * open.length)], life: 420 };
            fruitIn = 400;
          }
        } else if (phase === "dying") {
          if (fling) {
            fling.x += fling.vx;
            fling.y += fling.vy;
            fling.vy += 0.4;
            fling.rot += fling.vr;
          }
          if (phaseT >= 62) {
            fling = null;
            if (lives <= 0) {
              phase = "over";
              phaseT = 0;
              sfx.over();
            } else respawn();
          }
        } else if (phase === "over") {
          if (phaseT >= 26) {
            phase = "ended";
            env.onGameOver(score);
          }
        } else if (phase === "filled") {
          if (phaseT >= 46) {
            if (slots.every((s) => s.filled)) {
              phase = "levelclear";
              phaseT = 0;
              sfx.clear();
              addScore(1e3);
              pops.push({ x: W / 2, y: 140, text: "+1000", life: 110 });
            } else respawn();
          }
        } else if (phase === "levelclear") {
          if (phaseT >= 130) {
            level++;
            newLevel();
          }
        }
        if (deferred && --deferred.t <= 0) {
          deferred.fn();
          deferred = null;
        }
      }
      function drawBird(x, yc, o = {}) {
        const { frame: frame2 = RUNNER.stand, face = 1, sx = 1, sy = 1, rot = 0, up = 0, alpha = 1, flipV = false } = o;
        const spr = sprites && sprites.runner[frame2];
        ctx.save();
        if (alpha < 1) ctx.globalAlpha = alpha;
        ctx.translate(x, yc + 14 - up);
        if (rot) ctx.rotate(rot);
        ctx.scale(face * sx, (flipV ? -1 : 1) * sy);
        if (spr) {
          ctx.drawImage(spr.img, -RUNNER.pivot * RUNNER.w, -RUNNER.h, RUNNER.w, RUNNER.h);
        } else {
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = PAL.ink;
          ctx.fillStyle = "#ecdccf";
          ctx.beginPath();
          ctx.ellipse(0, -14, 14, 7, 0, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
      function shadow(x, y, s = 1) {
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = PAL.ink;
        ctx.beginPath();
        ctx.ellipse(x, y, 13 * s, 3.4 * s, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      function drawDeath() {
        const t = phaseT;
        const yc = rowCenter(P.row);
        if (deathCause === "water") {
          ctx.save();
          ctx.beginPath();
          ctx.rect(P.x - 40, yc - 40, 80, 40 + 4);
          ctx.clip();
          drawBird(P.x, yc, { frame: 2, face: P.face, up: -Math.min(26, t * 0.9), rot: t * 0.02 * P.face });
          ctx.restore();
        } else if (deathCause === "time") {
          const a = t < 38 ? 1 : Math.max(0, 1 - (t - 38) / 18);
          drawBird(P.x, yc + 4, { frame: RUNNER.stand, face: P.face, sy: 0.3, sx: 1.12, alpha: a, flipV: true });
        }
      }
      function drawPlayer() {
        if (phase === "dying" || phase === "over") {
          drawDeath();
          return;
        }
        if (phase === "filled" || phase === "levelclear") return;
        const yc = rowCenter(P.row);
        if (P.hop) {
          const h = P.hop, p = h.t / HOP_TICKS;
          const x = h.fromX + (h.toX - h.fromX) * p;
          const y = h.fromY + (h.toY - h.fromY) * p;
          const arc = Math.sin(p * Math.PI) * 9;
          shadow(x, y + 14, 1 - arc / 30);
          const frame3 = Math.floor(p * RUNNER.runFrames) % RUNNER.runFrames;
          const stretch = 1 + Math.sin(p * Math.PI) * 0.08;
          drawBird(x, y, { frame: frame3, face: P.face, sy: stretch, sx: 1 / Math.sqrt(stretch), up: arc, rot: (h.dy < 0 ? -0.1 : h.dy > 0 ? 0.1 : 0) * P.face });
          return;
        }
        shadow(P.x, yc + 14, 1);
        const sq = P.land > 0 ? P.land / 6 : 0;
        const frame2 = flick > 242 && flick % 8 < 4 ? RUNNER.flick : RUNNER.stand;
        drawBird(P.x, yc, { frame: frame2, face: P.face, sx: 1 + sq * 0.14, sy: 1 - sq * 0.16 });
      }
      function drawLane(lane) {
        const cy2 = rowCenter(lane.row);
        for (const o of lane.objs) {
          if (o.x > W + 4 || o.x + o.w < -4) continue;
          ctx.drawImage(o.spr.c, Math.round(o.x) - 2, Math.round(cy2 - o.spr.c.height / 2));
        }
      }
      function drawWater() {
        WASH.forEach((r, i) => {
          const lane = laneByRow[r];
          const off = tickN * lane.v * lane.dir * 0.6 % 120;
          ctx.save();
          ctx.translate(off, rowTop(r));
          ctx.fillStyle = waterPats[i];
          ctx.fillRect(-off, 0, W, TS);
          ctx.restore();
        });
      }
      function drawSlots() {
        slots.forEach((s, i) => {
          if (s.filled) {
            const f = i === P.lastFill && phase === "filled" && phaseT % 16 > 9 ? RUNNER.flick : RUNNER.stand;
            drawBird(s.x, 44, { frame: f, face: i % 2 ? -1 : 1 });
          } else {
            ctx.save();
            ctx.strokeStyle = PAL.ink;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.ellipse(s.x, 47, 21, 12, 0, 0, TAU);
            ctx.stroke();
            ctx.restore();
          }
        });
        if (fruit) {
          const blink = fruit.life < 100 && Math.floor(fruit.life / 6) % 2 === 0;
          if (!blink) drawFruit2(ctx, slots[fruit.slot].x, 42 + Math.sin(tickN * 0.1) * 1.5, 1.1);
        }
      }
      function drawPops() {
        for (const p of pops) {
          const w = p.text.length * 24 + 12;
          const x = Math.round(p.x - w / 2), y = Math.round(p.y);
          ctx.fillStyle = PAL.paper;
          ctx.fillRect(x, y, w, 30);
          ctx.strokeStyle = PAL.ink;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 29);
          drawText(ctx, p.text, p.x, y + 3, { color: PAL.redrock, scale: 3, align: "center" });
        }
      }
      function drawParts() {
        for (const p of parts) {
          ctx.globalAlpha = Math.min(1, p.life / (p.max * 0.6));
          ctx.lineWidth = 1;
          ctx.strokeStyle = PAL.ink;
          if (p.k === "dust") {
            ctx.fillStyle = "#f1e4c4";
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, TAU);
            ctx.fill();
            ctx.stroke();
          } else if (p.k === "feather") {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = "#ecdccf";
            ctx.beginPath();
            ctx.ellipse(0, 0, 6.5, 2.4, 0, 0, TAU);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-6, 0);
            ctx.lineTo(6, 0);
            ctx.stroke();
            ctx.restore();
          } else if (p.k === "ring") {
            ctx.strokeStyle = "#eef6f0";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, p.r * 1.6, p.r * 0.7, 0, 0, TAU);
            ctx.stroke();
          } else {
            ctx.strokeStyle = "#eef6f0";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, TAU);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
      }
      function chip2(text4, y, scale, color, sub) {
        const w = Math.max(text4.length * 8 * scale, sub ? sub.length * 24 : 0) + 36;
        const h = 8 * scale + 20 + (sub ? 36 : 0);
        const x = Math.round((W - w) / 2), yy = Math.round(y);
        ctx.fillStyle = PAL.paper;
        ctx.fillRect(x, yy, w, h);
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, yy + 1, w - 2, h - 2);
        drawText(ctx, text4, W / 2, yy + 10, { color, scale, align: "center" });
        if (sub) drawText(ctx, sub, W / 2, yy + 8 * scale + 18, { color: PAL.ink2, scale: 3, align: "center" });
      }
      function drawHud() {
        drawHudBase(ctx);
        const shown = Math.min(lives, 4);
        const stand = sprites && sprites.runner[RUNNER.stand];
        for (let i = 0; i < shown; i++) {
          if (stand) ctx.drawImage(stand.img, 8 + i * 56, HUD_Y + 5, 52, 34);
        }
        if (lives > 4) drawText(ctx, `+${lives - 4}`, 8 + 4 * 56, HUD_Y + 9, { color: PAL.paper, scale: 3 });
        drawText(ctx, String(score), 258, HUD_Y + 9, { color: PAL.paper, scale: 3, align: "right" });
        const bx = 280, by = HUD_Y + 11, bw = 360, bh = 20;
        ctx.fillStyle = PAL.hudDeep;
        ctx.fillRect(bx, by, bw, bh);
        const frac = Math.max(0, timer / timerMax);
        const col = frac > 0.5 ? PAL.sage : frac > 0.25 ? PAL.mustard : timer % 30 < 15 ? PAL.terracotta : PAL.redrock;
        ctx.fillStyle = col;
        ctx.fillRect(bx + 2, by + 2, Math.round((bw - 4) * frac), bh - 4);
        ctx.strokeStyle = PAL.paper;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
        drawText(ctx, `L${level}`, W - 10, HUD_Y + 9, { color: PAL.paper, scale: 3, align: "right" });
      }
      function draw() {
        ctx.fillStyle = PAL.ink;
        ctx.fillRect(0, 0, W, H);
        const o = env.fx.shakeOffset();
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.drawImage(bg, 0, 0);
        drawWater();
        for (const lane of lanes) if (lane.type === "wash") drawLane(lane);
        drawSlots();
        drawPlayerLayer();
        drawParts();
        drawPops();
        ctx.restore();
        drawHud();
        if (phase === "over" || phase === "ended") {
          ctx.fillStyle = `rgba(36, 28, 36, ${Math.min(0.7, phaseT * 0.05).toFixed(2)})`;
          ctx.fillRect(0, 0, W, H);
        }
        if (bannerT > 0 && phase === "play") {
          const sub = level === 1 ? touchDevice ? "SWIPE TO HOP, TAP TO GO UP" : "ARROWS OR WASD TO HOP" : null;
          chip2(`LEVEL ${level}`, 200, 5, PAL.redrock, sub);
        }
        if (phase === "levelclear") chip2("LEVEL CLEAR", 200, 5, PAL.sageDark);
        if (paused) chip2("PAUSED", 200, 5, PAL.ink, "PRESS P TO RESUME");
      }
      function drawPlayerLayer() {
        drawPlayer();
        for (const lane of lanes) if (lane.type === "road") drawLane(lane);
        if (fling) {
          const a = phaseT < 40 ? 1 : Math.max(0, 1 - (phaseT - 40) / 22);
          drawBird(fling.x, fling.y, { frame: 2, face: P.face, rot: fling.rot, alpha: a });
        }
      }
      const exposed = {};
      function expose() {
        if (!env.debug) return;
        Object.assign(exposed, {
          phase,
          level,
          score,
          lives,
          timer,
          timerMax,
          paused,
          frozen,
          row: P.row,
          x: P.x,
          hopping: !!P.hop,
          bestRow,
          slots: slots.map((s) => s.filled),
          fruit: fruit && { ...fruit },
          deathCause,
          tickMs: perf.last,
          tickMsMax: perf.max,
          tickMsAvg: perf.n ? perf.sum / perf.n : 0,
          spritesReady: !!sprites,
          lanes: lanes.map((l) => ({ row: l.row, dir: l.dir, v: l.v, objs: l.objs.length }))
        });
        env.expose(exposed);
      }
      if (env.debug && env.exposeActions) {
        env.exposeActions({
          teleport(col, row) {
            P.hop = null;
            P.row = row;
            P.x = colX(col);
          },
          teleportX(x, row) {
            P.hop = null;
            P.row = row;
            P.x = x;
          },
          hop(dir) {
            hopDir(dir);
          },
          freeze(on = true) {
            frozen = on;
          },
          clearTraffic() {
            for (const l of lanes) if (l.type === "road") l.objs.length = 0;
          },
          // put a vehicle right on top of the bird
          ram(kind = "pickup") {
            const lane = laneByRow[P.row];
            if (!lane || lane.type !== "road") return false;
            const spr = makeVehicle(kind, "#c8693f", lane.dir);
            lane.objs.push({ x: P.x - spr.w / 2, w: spr.w, spr, kind });
            return true;
          },
          // a single log/raft centered under the bird on its wash row
          platformUnder(width = 120) {
            const lane = laneByRow[P.row];
            if (!lane || lane.type !== "wash") return false;
            const w = Math.round(width / 12) * 12;
            const spr = lane.row === 2 ? makeRaft(w, rng) : makeLog(w, rng);
            lane.objs.length = 0;
            lane.objs.push({ x: P.x - w / 2, w: spr.w, spr, kind: "log" });
            return true;
          },
          clearLane(row) {
            const l = laneByRow[row];
            if (l) l.objs.length = 0;
          },
          setTimer(sec) {
            timer = Math.round(sec * 60);
          },
          setLives(n) {
            lives = n;
          },
          setScore(n) {
            score = n;
            env.onScore(score);
          },
          setLevel(n) {
            level = n;
            newLevel();
          },
          spawnFruit(i = 2) {
            fruit = { slot: i, life: 420 };
          },
          fillSlots(idx) {
            for (const i of idx) slots[i].filled = true;
          },
          // stand on a log in the top wash row directly below slot i
          stageSlot(i) {
            P.hop = null;
            P.row = 1;
            P.x = slotX[i];
            P.face = 1;
            const w = 144, spr = makeLog(w, rng);
            laneByRow[1].objs.length = 0;
            laneByRow[1].objs.push({ x: P.x - w / 2, w: spr.w, spr, kind: "log" });
          }
        });
      }
      env.onScore(0);
      buildLanes(1);
      timerMax = timeFor(1);
      timer = timerMax;
      expose();
      return {
        tick() {
          if (env.fx.consumePause()) return;
          const t0 = performance.now();
          if (phase === "ended") return;
          if (!paused) {
            tickN++;
            pollTouch();
            if (!frozen) updateLanes();
            if (P.land > 0) P.land--;
            updatePlayer();
            updatePhase();
            updateParts();
            if (bannerT > 0) bannerT--;
          }
          draw();
          const dt = performance.now() - t0;
          perf.last = dt;
          perf.sum += dt;
          perf.n++;
          if (tickN > 30 && dt > perf.max) perf.max = dt;
          expose();
        }
      };
    }
  };

  // arcade/games/swarm/paths.js
  var CX = 400;
  var STEPS = 18;
  function buildPath(pts) {
    const xs = [pts[0]];
    const ys = [pts[1]];
    const len = [0];
    let total = 0;
    for (let i = 2; i + 5 < pts.length; i += 6) {
      const x0 = pts[i - 2], y0 = pts[i - 1];
      const ax = pts[i], ay = pts[i + 1];
      const bx = pts[i + 2], by = pts[i + 3];
      const x1 = pts[i + 4], y1 = pts[i + 5];
      let px = x0, py = y0;
      for (let k = 1; k <= STEPS; k++) {
        const t = k / STEPS;
        const u = 1 - t;
        const w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
        const x = w0 * x0 + w1 * ax + w2 * bx + w3 * x1;
        const y = w0 * y0 + w1 * ay + w2 * by + w3 * y1;
        total += Math.hypot(x - px, y - py);
        xs.push(x);
        ys.push(y);
        len.push(total);
        px = x;
        py = y;
      }
    }
    return { xs, ys, len, total };
  }
  function mirror(pts) {
    return pts.map((v, i) => i % 2 === 0 ? 2 * CX - v : v);
  }
  function translate(pts, dx, dy) {
    return pts.map((v, i) => v + (i % 2 === 0 ? dx : dy));
  }
  function advance(m, path, dist) {
    const { xs, ys, len, total } = path;
    m.s += dist;
    const last = xs.length - 1;
    if (m.s >= total) {
      m.x = xs[last];
      m.y = ys[last];
      m.ang = Math.atan2(ys[last] - ys[last - 1], xs[last] - xs[last - 1]);
      return true;
    }
    while (m.ci < last - 1 && len[m.ci + 1] < m.s) m.ci++;
    const i = m.ci;
    const seg2 = len[i + 1] - len[i] || 1;
    const f = (m.s - len[i]) / seg2;
    const dx = xs[i + 1] - xs[i];
    const dy = ys[i + 1] - ys[i];
    m.x = xs[i] + dx * f;
    m.y = ys[i] + dy * f;
    if (dx !== 0 || dy !== 0) m.ang = Math.atan2(dy, dx);
    return false;
  }
  var ENTRY_A = [
    412,
    -24,
    412,
    96,
    470,
    200,
    540,
    230,
    612,
    262,
    642,
    168,
    588,
    136,
    548,
    112,
    500,
    128,
    476,
    150
  ];
  var ENTRY_B = [
    128,
    420,
    250,
    432,
    340,
    372,
    340,
    282,
    340,
    192,
    236,
    168,
    228,
    238,
    220,
    300,
    318,
    318,
    378,
    246
  ];
  var ENTRY_C = [
    672,
    72,
    560,
    50,
    440,
    112,
    402,
    202,
    370,
    282,
    250,
    302,
    220,
    242,
    194,
    190,
    252,
    140,
    312,
    152
  ];
  var PRACTICE_A = [
    300,
    -24,
    300,
    160,
    580,
    200,
    570,
    306,
    560,
    420,
    360,
    440,
    340,
    350,
    320,
    250,
    520,
    168,
    690,
    136
  ];
  var PRACTICE_B = [
    128,
    128,
    300,
    118,
    420,
    240,
    410,
    330,
    400,
    430,
    252,
    430,
    252,
    340,
    252,
    250,
    420,
    206,
    430,
    -30
  ];
  function divePoints(kind, x0, y0, side, tx, by, H3) {
    const lx = x0 + side * 50;
    const ly = y0 + 6;
    const loop2 = [x0, y0, x0, y0 - 38, x0 + side * 46, y0 - 44, lx, ly];
    if (kind === "drone") {
      return loop2.concat([
        lx,
        ly + 70,
        tx - side * 70,
        by - 150,
        tx,
        by - 70,
        tx + side * 40,
        by - 18,
        tx + side * 62,
        by + 12,
        tx + side * 72,
        H3 + 40
      ]);
    }
    if (kind === "stinger") {
      const u = tx < CX ? 1 : -1;
      return loop2.concat([
        lx,
        ly + 80,
        tx - u * 50,
        by - 160,
        tx,
        by - 84,
        tx + u * 12,
        by - 22,
        tx + u * 82,
        by - 10,
        tx + u * 92,
        by - 100,
        tx + u * 102,
        by - 196,
        x0,
        y0 + 150,
        x0,
        y0 + 60
      ]);
    }
    return loop2.concat([
      lx + side * 10,
      ly + 110,
      tx + side * 120,
      by - 200,
      tx + side * 30,
      by - 120,
      tx - side * 40,
      by - 60,
      tx - side * 90,
      by - 12,
      tx - side * 80,
      H3 + 40
    ]);
  }

  // arcade/games/swarm/art.js
  var COLORS = {
    night: "#150f24",
    gutter: "#110b1d",
    frame: "#2c2147",
    amber: "#ffb547",
    orange: "#ff7a45",
    pink: "#ff5c93",
    teal: "#46e0d8",
    violet: "#b98cff",
    ink: "#f5eef2",
    dim: "#7d6f9c"
  };
  var PAD = 8;
  function shape(c, pts, close = true) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    if (close) c.closePath();
  }
  function sides(fn) {
    fn(-1);
    fn(1);
  }
  function drawDrone(c, frame2, col) {
    c.lineWidth = 1.8;
    c.lineJoin = "round";
    c.strokeStyle = col.line;
    sides((s) => {
      shape(c, frame2 === 0 ? [s * 4, -2, s * 12, -8, s * 11, 2, s * 5, 2] : [s * 4, -1, s * 13, -1, s * 10, 6, s * 4, 3]);
      c.stroke();
      shape(c, [s * 2, 7, s * 4, 11], false);
      c.stroke();
    });
    shape(c, [0, -7, 5, 0, 0, 8, -5, 0]);
    c.fillStyle = col.fill;
    c.fill();
    c.stroke();
    c.fillStyle = col.core;
    c.fillRect(-1.5, 1.5, 3, 3);
  }
  function drawStinger(c, frame2, col) {
    c.lineWidth = 1.8;
    c.lineJoin = "round";
    c.strokeStyle = col.line;
    sides((s) => {
      shape(c, frame2 === 0 ? [s * 5, -1, s * 14, 5, s * 12, -8, s * 4, -6] : [s * 5, -1, s * 14, -3, s * 9, -12, s * 4, -6]);
      c.stroke();
      shape(c, [s * 2, -8, s * 4, -13], false);
      c.stroke();
    });
    shape(c, [0, 11, 6, -1, 3, -8, -3, -8, -6, -1]);
    c.fillStyle = col.fill;
    c.fill();
    c.stroke();
    c.strokeStyle = col.core;
    c.lineWidth = 1.2;
    shape(c, [0, -4, 0, 6], false);
    c.stroke();
  }
  function drawWarden(c, frame2, col) {
    c.lineWidth = 2;
    c.lineJoin = "round";
    c.strokeStyle = col.line;
    sides((s) => {
      shape(c, frame2 === 0 ? [s * 9, -3, s * 16, -7, s * 16, 6, s * 9, 4] : [s * 9, -3, s * 17, 0, s * 13, 10, s * 9, 4]);
      c.stroke();
      shape(c, [s * 5, -8, s * 8, -14], false);
      c.stroke();
    });
    shape(c, [0, -11, 0, -16], false);
    c.stroke();
    shape(c, [0, -11, 9, -6, 9, 4, 0, 11, -9, 4, -9, -6]);
    c.fillStyle = col.fill;
    c.fill();
    c.stroke();
    c.fillStyle = col.core;
    c.beginPath();
    c.arc(0, 1, 3.4, 0, Math.PI * 2);
    c.fill();
    if (col.cracked) {
      c.strokeStyle = col.core;
      c.lineWidth = 1.2;
      shape(c, [-6, -5, -2, -2, -4, 2], false);
      c.stroke();
    }
  }
  var DRAW2 = { drone: drawDrone, stinger: drawStinger, warden: drawWarden };
  var PALETTES = {
    drone: { line: COLORS.amber, fill: "rgba(255,181,71,0.22)", core: "#fff3d6" },
    stinger: { line: COLORS.pink, fill: "rgba(255,92,147,0.22)", core: "#ffd1e1" },
    warden: { line: COLORS.orange, fill: "rgba(255,122,69,0.2)", core: COLORS.amber },
    wardenHurt: { line: COLORS.violet, fill: "rgba(185,140,255,0.18)", core: COLORS.pink, cracked: true },
    flash: { line: "#ffffff", fill: "rgba(255,255,255,0.5)", core: "#ffffff" }
  };
  var ESIZE = 36;
  function enemySprite(type, frame2, pal) {
    return makeGlowSprite(ESIZE, ESIZE, PAD, pal.line, 7, (c) => {
      c.translate(ESIZE / 2, ESIZE / 2);
      DRAW2[type](c, frame2, pal);
    });
  }
  function buildSprites() {
    const enemy = {};
    for (const type of ["drone", "stinger", "warden"]) {
      const normal = PALETTES[type];
      const hurt = type === "warden" ? PALETTES.wardenHurt : normal;
      enemy[type] = [normal, hurt, PALETTES.flash].map((pal) => [
        enemySprite(type, 0, pal),
        enemySprite(type, 1, pal)
      ]);
    }
    const ship = makeGlowSprite(32, 32, PAD, COLORS.teal, 9, (c) => {
      c.translate(16, 17);
      c.lineWidth = 2;
      c.lineJoin = "round";
      c.strokeStyle = COLORS.teal;
      shape(c, [0, -15, 4, -7, 4, 1, 12, 7, 13, 12, 5, 10, 3, 13, -3, 13, -5, 10, -13, 12, -12, 7, -4, 1, -4, -7]);
      c.fillStyle = "rgba(70,224,216,0.16)";
      c.fill();
      c.stroke();
      c.strokeStyle = COLORS.pink;
      c.lineWidth = 1.6;
      sides((s) => {
        shape(c, [s * 12, 7, s * 12, 1], false);
        c.stroke();
      });
      c.fillStyle = COLORS.amber;
      shape(c, [0, -10, 2.2, -4, -2.2, -4]);
      c.fill();
    });
    const shot = makeGlowSprite(4, 14, 6, COLORS.teal, 6, (c) => {
      c.fillStyle = COLORS.teal;
      c.fillRect(0, 0, 4, 14);
      c.fillStyle = "#ffffff";
      c.fillRect(1, 1, 2, 8);
    });
    const bolt = makeGlowSprite(8, 12, 6, COLORS.pink, 6, (c) => {
      c.fillStyle = COLORS.pink;
      shape(c, [4, 0, 8, 6, 4, 12, 0, 6]);
      c.fill();
      c.fillStyle = "#ffffff";
      shape(c, [4, 3, 5.5, 6, 4, 9, 2.5, 6]);
      c.fill();
    });
    const chevron2 = makeGlowSprite(12, 12, 4, COLORS.amber, 4, (c) => {
      c.strokeStyle = COLORS.amber;
      c.lineWidth = 2;
      shape(c, [1, 3, 6, 9, 11, 3], false);
      c.stroke();
    });
    const flag = makeGlowSprite(14, 16, 4, COLORS.pink, 5, (c) => {
      c.strokeStyle = COLORS.pink;
      c.fillStyle = "rgba(255,92,147,0.35)";
      c.lineWidth = 2;
      shape(c, [2, 16, 2, 1, 13, 5, 2, 9], false);
      c.fill();
      c.stroke();
    });
    return { enemy, ship, shot, bolt, chevron: chevron2, flag, pad: PAD, esize: ESIZE };
  }
  function buildBackdrop(W4, H3, PF2) {
    return makeSprite(W4, H3, (c) => {
      c.fillStyle = COLORS.gutter;
      c.fillRect(0, 0, W4, H3);
      c.fillStyle = COLORS.night;
      c.fillRect(PF2.x0, 0, PF2.w, H3);
      const g = c.createLinearGradient(0, H3 - 150, 0, H3);
      g.addColorStop(0, "rgba(255,92,147,0)");
      g.addColorStop(0.7, "rgba(255,122,69,0.07)");
      g.addColorStop(1, "rgba(255,181,71,0.13)");
      c.fillStyle = g;
      c.fillRect(PF2.x0, H3 - 150, PF2.w, 150);
      c.strokeStyle = COLORS.frame;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(PF2.x0 - 1, 0);
      c.lineTo(PF2.x0 - 1, H3);
      c.moveTo(PF2.x1 + 1, 0);
      c.lineTo(PF2.x1 + 1, H3);
      c.stroke();
      c.strokeStyle = COLORS.teal;
      c.globalAlpha = 0.55;
      const k = 14;
      c.beginPath();
      for (const x of [PF2.x0 - 1, PF2.x1 + 1]) {
        const d = x < W4 / 2 ? 1 : -1;
        c.moveTo(x + d * k, 2);
        c.lineTo(x, 2);
        c.lineTo(x, 2 + k);
        c.moveTo(x + d * k, H3 - 2);
        c.lineTo(x, H3 - 2);
        c.lineTo(x, H3 - 2 - k);
      }
      c.stroke();
      c.globalAlpha = 1;
      c.strokeStyle = "rgba(125,111,156,0.18)";
      c.lineWidth = 1;
      c.beginPath();
      for (const y of [70, 140, 214]) {
        c.moveTo(16, y);
        c.lineTo(PF2.x0 - 16, y);
        c.moveTo(PF2.x1 + 16, y);
        c.lineTo(W4 - 16, y);
      }
      c.stroke();
    });
  }

  // arcade/games/swarm/sfx.js
  function createSfx(audio2) {
    return {
      shot() {
        audio2.play("swarm-shot", (h) => {
          h.tone({ f: 1320, slideTo: 380, dur: 0.09, type: "square", vol: 0.045 });
          h.tone({ f: 2640, slideTo: 900, dur: 0.05, type: "triangle", vol: 0.03 });
        });
      },
      enemyShot() {
        audio2.play("swarm-bolt", (h) => h.tone({ f: 620, slideTo: 240, dur: 0.1, type: "triangle", vol: 0.05 }));
      },
      armor() {
        audio2.play("swarm-armor", (h) => {
          h.tone({ f: 240, slideTo: 720, dur: 0.11, type: "square", vol: 0.06 });
          h.tone({ f: 1500, dur: 0.05, type: "triangle", vol: 0.04, at: 0.03 });
        });
      },
      boom(big) {
        audio2.play(big ? "swarm-boom-big" : "swarm-boom", (h) => {
          h.noise({ dur: big ? 0.45 : 0.26, vol: big ? 0.2 : 0.13, filterFrom: big ? 2200 : 3400, filterTo: 90 });
          h.tone({ f: big ? 220 : 320, slideTo: 45, dur: big ? 0.35 : 0.18, type: "triangle", vol: 0.08 });
        });
      },
      dive() {
        audio2.play("swarm-dive", (h) => {
          h.tone({ f: 1960, slideTo: 380, dur: 1.15, type: "sine", vol: 0.05, attack: 0.06 });
          h.tone({ f: 1930, slideTo: 372, dur: 1.15, type: "triangle", vol: 0.025, attack: 0.06 });
        });
      },
      death() {
        audio2.play("swarm-death", (h) => {
          h.noise({ dur: 0.9, vol: 0.26, filterFrom: 1800, filterTo: 60 });
          h.tone({ f: 260, slideTo: 38, dur: 0.85, type: "sawtooth", vol: 0.11 });
          h.tone({ f: 130, slideTo: 30, dur: 0.6, type: "square", vol: 0.05, at: 0.1 });
        });
      },
      wave() {
        audio2.play("swarm-wave", (h) => h.seq([
          { f: 523, vol: 0.07 },
          { f: 659, vol: 0.07 },
          { f: 784, vol: 0.07 },
          null,
          { f: 1047, vol: 0.08, dur: 0.2 }
        ], 0.09));
      },
      practice() {
        audio2.play("swarm-practice", (h) => h.seq([
          { f: 784, vol: 0.06, type: "triangle" },
          { f: 988, vol: 0.06, type: "triangle" },
          { f: 1175, vol: 0.06, type: "triangle" },
          { f: 1568, vol: 0.07, type: "triangle", dur: 0.22 }
        ], 0.08));
      },
      clear() {
        audio2.play("swarm-clear", (h) => h.seq([
          { f: 880, vol: 0.06 },
          { f: 1109, vol: 0.06 },
          { f: 1319, vol: 0.06 },
          { f: 1760, vol: 0.07, dur: 0.18 }
        ], 0.07));
      },
      bonus() {
        audio2.play("swarm-bonus", (h) => h.seq([
          { f: 1047, vol: 0.06 },
          { f: 1319, vol: 0.06 },
          { f: 1568, vol: 0.06 },
          { f: 2093, vol: 0.07 },
          { f: 1568, vol: 0.05 },
          { f: 2093, vol: 0.08, dur: 0.25 }
        ], 0.07));
      },
      extra() {
        audio2.play("swarm-extra", (h) => h.seq([
          { f: 988, vol: 0.07 },
          { f: 1319, vol: 0.07 },
          { f: 1976, vol: 0.08 },
          { f: 2637, vol: 0.06, dur: 0.2 }
        ], 0.06));
      }
    };
  }

  // arcade/games/swarm.js
  var TAU2 = Math.PI * 2;
  var HALF_PI = Math.PI / 2;
  var PF = { x0: 140, x1: 660, w: 520 };
  var LX = 70;
  var RX = 730;
  var PLAYER_Y = 462;
  var PLAYER_SPEED = 3.8;
  var FORM_TOP = 66;
  var COL_GAP = 40;
  var ROW_GAP = 30;
  var SHOT_SPEED = 9;
  var MAX_SHOTS = 2;
  var AUTO_RATE = 10;
  var TAP_RATE = 5;
  var START_LIVES = 3;
  var FIRST_EXTRA = 1e4;
  var EXTRA_STEP = 3e4;
  var POINTS = { drone: [50, 100], stinger: [80, 160], warden: [150, 400] };
  var ESCORT_BONUS = 800;
  var PRACTICE_POINTS = 100;
  var PERFECT_BONUS = 1e4;
  var RADIUS = { drone: 11, stinger: 12, warden: 14 };
  var TYPE_COLOR = { drone: COLORS.amber, stinger: COLORS.pink, warden: COLORS.orange };
  var TYPES = { D: "drone", S: "stinger", W: "warden" };
  var SPARK_COLORS = [COLORS.amber, COLORS.orange, COLORS.pink, COLORS.teal, COLORS.violet, "#ffffff"];
  var SPARK_INDEX = Object.fromEntries(SPARK_COLORS.map((c, i) => [c, i]));
  var MAX_SPARKS = 900;
  var isPracticeWave = (n) => n % 4 === 3;
  var WAVE_PLAN = [
    [
      [ENTRY_A, false, [["S", 1, 5], ["S", 1, 6], ["D", 3, 5], ["D", 3, 6]]],
      [ENTRY_A, true, [["S", 1, 4], ["S", 1, 3], ["D", 3, 4], ["D", 3, 3]]]
    ],
    [[ENTRY_B, false, [["W", 0, 3], ["S", 2, 3], ["W", 0, 4], ["S", 2, 4], ["W", 0, 5], ["S", 2, 5], ["W", 0, 6], ["S", 2, 6]]]],
    [[ENTRY_B, true, [["S", 1, 8], ["S", 1, 7], ["S", 2, 8], ["S", 2, 7], ["S", 1, 1], ["S", 1, 2], ["S", 2, 1], ["S", 2, 2]]]],
    [[ENTRY_C, false, [["D", 3, 0], ["D", 3, 1], ["D", 3, 2], ["D", 4, 4], ["D", 4, 5], ["D", 3, 7], ["D", 3, 8], ["D", 3, 9]]]],
    [[ENTRY_C, true, [["D", 4, 9], ["D", 4, 8], ["D", 4, 7], ["D", 4, 6], ["D", 4, 3], ["D", 4, 2], ["D", 4, 1], ["D", 4, 0]]]]
  ];
  var PRACTICE_PLAN = [
    [[PRACTICE_A, false, "DDDD"], [PRACTICE_A, true, "DDDD"]],
    [[PRACTICE_B, false, "SSSSSSSS"]],
    [[PRACTICE_B, true, "SSSSSSSS"]],
    [[PRACTICE_A, false, "WDWD"], [PRACTICE_A, true, "WDWD"]],
    [[PRACTICE_B, false, "DSDS"], [PRACTICE_B, true, "DSDS"]]
  ];
  var PCT_GLYPH = [24, 25, 2, 4, 8, 19, 3];
  function mulberry324(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  function wrapAngle(a) {
    while (a > Math.PI) a -= TAU2;
    while (a < -Math.PI) a += TAU2;
    return a;
  }
  function text2(c, str, x, y, opts) {
    drawText(c, str, x, y, opts);
    if (!str.includes("%")) return;
    const scale = opts.scale || 1;
    const width = str.length * CELL * scale;
    const left = opts.align === "center" ? x - width / 2 : opts.align === "right" ? x - width : x;
    c.fillStyle = opts.color;
    for (let i = 0; i < str.length; i++) {
      if (str[i] !== "%") continue;
      const cx2 = left + i * CELL * scale;
      for (let r = 0; r < 7; r++) {
        for (let col = 0; col < 5; col++) {
          if (PCT_GLYPH[r] & 1 << 4 - col) c.fillRect(cx2 + (col + 1) * scale, y + (r + 1) * scale, scale, scale);
        }
      }
    }
  }
  function banner(c, str, x, y, color, scale) {
    text2(c, str, x + scale, y + scale, { color: "#07040e", scale, align: "center" });
    text2(c, str, x, y, { color, scale, align: "center" });
  }
  var swarm_default = {
    id: "SWARM",
    title: "Swarm",
    mode: "landscape",
    ownHud: true,
    start(env) {
      const { ctx, W: W4, H: H3, input: input2, fx: fx2 } = env;
      const rng = env.debug ? mulberry324(369893) : Math.random;
      const crng = env.debug ? mulberry324(787735) : Math.random;
      const spr = buildSprites();
      const backdrop = buildBackdrop(W4, H3, PF);
      const sfx = createSfx(env.audio);
      const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
      let score = 0;
      let lives = START_LIVES;
      let wave = 0;
      let practice = false;
      let phase = "play";
      let phaseT = 0;
      let waveT = 0;
      let frame2 = 0;
      let bannerT = 0;
      let readyT = 0;
      let extraT = 0;
      let warp = 1;
      let nextExtra = FIRST_EXTRA;
      let diveTimer = 0;
      let fireQueued = false;
      let gameOverPending = false;
      let gameOverSent = false;
      let god = false;
      let showPaths = false;
      let shx = 0;
      let shy = 0;
      let entryPaths = [];
      let enemies = [];
      const shots = [];
      const bolts = [];
      const sparks = [];
      const rings = [];
      const popups = [];
      const player = { x: CX, y: PLAYER_Y, alive: true, inv: 0, deadT: 0, fireCd: 0 };
      const stats = { shots: 0, hits: 0, kills: 0 };
      const pstats = { shots: 0, hits: 0, kills: 0, bonus: 0, ratio: 0, perfect: false, total: 40 };
      const form = { t: 0, swayAmp: 1, breatheAmp: 0, sway: 0, spread: 1 };
      const perf = { worst: 0, total: 0, ticks: 0, last: 0 };
      const stars = [
        { n: 48, v: 0.22, size: 1, color: "#55467a" },
        { n: 30, v: 0.55, size: 1.5, color: "#a495cf" },
        { n: 14, v: 1.15, size: 2, color: "#f1ebff" }
      ].map((L) => {
        const xs = new Float32Array(L.n);
        const ys = new Float32Array(L.n);
        for (let i = 0; i < L.n; i++) {
          xs[i] = PF.x0 + crng() * PF.w;
          ys[i] = crng() * H3;
        }
        return { ...L, xs, ys };
      });
      const slotX = (e) => CX + form.sway + (e.col - 4.5) * COL_GAP * form.spread;
      const slotY = (e) => FORM_TOP + e.row * ROW_GAP * (1 + (form.spread - 1) * 0.7);
      const isLive = (e) => e.state === "entry" || e.state === "home" || e.state === "form" || e.state === "dive";
      const aliveCount = () => enemies.reduce((n, e) => n + (e.state !== "dead" && e.state !== "gone" ? 1 : 0), 0);
      const boltCap = () => Math.min(3 + wave, 10);
      const boltSpeed = () => Math.min(3.6 + wave * 0.1, 5);
      const diveSpeed = () => Math.min(3.3 + wave * 0.12, 5);
      function makeEnemy(type, row, col, path, spawnAt, speed) {
        return {
          type,
          row,
          col,
          path,
          spawnAt,
          speed,
          hp: type === "warden" ? 2 : 1,
          state: "wait",
          x: -100,
          y: -100,
          ang: HALF_PI,
          rot: 0,
          s: 0,
          ci: 0,
          flash: 0,
          shotsLeft: 0,
          fireCd: 0,
          delay: 0,
          pending: null,
          sortie: false,
          exit: false,
          escorts: null,
          anim: (row + col) % 2 * 10
        };
      }
      function buildWave(n) {
        const list = [];
        entryPaths = [];
        const flip = n % 2 === 0;
        const plan = practice ? PRACTICE_PLAN : WAVE_PLAN;
        const speed = practice ? 3.6 : Math.min(3.3 + n * 0.1, 4.4);
        const gap = practice ? 100 : Math.max(70, 104 - n * 4);
        const order = !practice && n >= 4 ? [0, 1, 1, 2, 2] : [0, 1, 1, 2, 2].map((v, k) => k === 0 ? 0 : v * 1.25);
        plan.forEach((squad, k) => {
          const t0 = 100 + order[k] * gap;
          for (const [pts, mir, members] of squad) {
            const path = buildPath(mir !== flip ? mirror(pts) : pts);
            entryPaths.push(path);
            [...members].forEach((m, i) => {
              const spec = typeof m === "string" ? [m, 0, 0] : m;
              const col = typeof m === "string" ? 0 : flip ? 9 - spec[2] : spec[2];
              list.push(makeEnemy(TYPES[spec[0]], spec[1], col, path, t0 + i * 10, speed));
            });
          }
        });
        return list;
      }
      function startWave(n) {
        wave = n;
        practice = isPracticeWave(n);
        form.t = 0;
        form.swayAmp = 1;
        form.breatheAmp = 0;
        enemies = buildWave(n);
        waveT = 0;
        phase = "play";
        phaseT = 0;
        bannerT = 130;
        warp = 7;
        diveTimer = 90;
        Object.assign(pstats, { shots: 0, hits: 0, kills: 0, bonus: 0, ratio: 0, perfect: false });
        if (!player.alive && lives > 0) respawn();
        if (practice) sfx.practice();
        else sfx.wave();
      }
      function addScore(p) {
        score += p;
        env.onScore(score);
        while (score >= nextExtra) {
          lives++;
          nextExtra += EXTRA_STEP;
          extraT = 150;
          sfx.extra();
        }
      }
      function spark(x, y, vx, vy, life, color) {
        if (sparks.length >= MAX_SPARKS) sparks.shift();
        sparks.push({ x, y, vx, vy, life, max: life, c: SPARK_INDEX[color] ?? 5 });
      }
      function explode(x, y, color, size) {
        const n = 8 + size * 9;
        for (let i = 0; i < n; i++) {
          const a = crng() * TAU2;
          const sp = 0.6 + crng() * (2.2 + size * 1.1);
          spark(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 16 + crng() * 22, i % 4 === 0 ? "#ffffff" : color);
        }
        rings.push({ x, y, r: 3, vr: 1.8 + size * 0.7, life: 16 + size * 2, max: 16 + size * 2, color });
      }
      function playerFire() {
        if (shots.length >= MAX_SHOTS || player.fireCd > 0) return false;
        shots.push({ x: player.x, y: player.y - 16 });
        player.fireCd = fireQueued ? TAP_RATE : AUTO_RATE;
        stats.shots++;
        if (practice) pstats.shots++;
        sfx.shot();
        return true;
      }
      function fireBolt(e, dvx = 0, ignoreCap = false) {
        if (!ignoreCap && bolts.length >= boltCap()) return;
        const vy = boltSpeed();
        const t = Math.max(24, (PLAYER_Y - e.y) / vy);
        const vx = clamp((player.x - e.x) / t + (rng() - 0.5) * 0.6 + dvx, -2.2, 2.2);
        bolts.push({ x: e.x, y: e.y + 10, vx, vy });
        sfx.enemyShot();
      }
      function maxDivers() {
        return aliveCount() <= 6 ? 6 : Math.min(2 + Math.floor(wave / 2), 6);
      }
      function diveInterval() {
        return aliveCount() <= 6 ? 30 + rng() * 20 : Math.max(50, 150 - wave * 10) + rng() * 50;
      }
      function startSortie(e, pts, delay, escortOf) {
        e.state = "dive";
        e.sortie = true;
        e.delay = delay;
        e.escorts = null;
        e.fireCd = 24;
        e.shotsLeft = practice ? 0 : e.type === "warden" ? 1 : escortOf ? 1 : e.type === "stinger" ? 2 : 1 + (wave >= 4 ? 1 : 0);
        if (pts) {
          e.path = buildPath(pts);
          e.s = 0;
          e.ci = 0;
          e.exit = pts[pts.length - 1] > H3;
        }
      }
      function launchDive(kind, force) {
        const formed = enemies.filter((e) => e.state === "form");
        if (!formed.length) return false;
        if (!force && enemies.filter((e) => e.sortie).length >= maxDivers()) return false;
        if (!kind) {
          const r = rng();
          kind = r < 0.22 + Math.min(wave, 8) * 0.01 ? "warden" : r < 0.6 ? "stinger" : "drone";
        }
        let pool = formed.filter((e) => e.type === kind);
        if (!pool.length) pool = formed;
        const a = pool[Math.floor(rng() * pool.length)];
        const b = pool[Math.floor(rng() * pool.length)];
        const leader = Math.abs(a.col - 4.5) >= Math.abs(b.col - 4.5) ? a : b;
        const side = leader.col < 4.5 ? -1 : 1;
        const tx = clamp(player.x + (rng() - 0.5) * 60, PF.x0 + 60, PF.x1 - 60);
        const pts = divePoints(leader.type, leader.x, leader.y, side, tx, PLAYER_Y, H3);
        startSortie(leader, pts, 0, null);
        if (leader.type === "warden") {
          const escorts = formed.filter((e) => e.type === "stinger" && e.row === 1 && Math.abs(e.col - leader.col) <= 1).sort((p, q) => Math.abs(p.col - leader.col) - Math.abs(q.col - leader.col)).slice(0, 2);
          for (const es of escorts) {
            startSortie(es, translate(pts, es.x - leader.x, es.y - leader.y), 0, leader);
          }
          leader.escorts = escorts;
        } else if (leader.type === "drone" && rng() < 0.5) {
          const mate = formed.find((e) => e !== leader && e.type === "drone" && e.row === leader.row && Math.abs(e.col - leader.col) === 1);
          if (mate) {
            startSortie(mate, null, 14, null);
            mate.pending = { side, tx: clamp(tx + (mate.col - leader.col) * 34, PF.x0 + 60, PF.x1 - 60) };
          }
        }
        sfx.dive();
        return true;
      }
      function steerHome(e) {
        const tx = slotX(e);
        const ty = slotY(e);
        const dx = tx - e.x;
        const dy = ty - e.y;
        const d = Math.hypot(dx, dy);
        const sp = e.speed;
        if (d <= sp + 0.5) {
          e.x = tx;
          e.y = ty;
          e.state = "form";
          e.sortie = false;
          e.escorts = null;
          return;
        }
        if (d < 24) {
          e.x += dx / d * sp;
          e.y += dy / d * sp;
        } else {
          const turn = d < 70 ? 0.22 : 0.085;
          e.ang += clamp(wrapAngle(Math.atan2(dy, dx) - e.ang), -turn, turn);
          e.x += Math.cos(e.ang) * sp;
          e.y += Math.sin(e.ang) * sp;
        }
        e.rot += wrapAngle(e.ang - HALF_PI - e.rot) * 0.3;
      }
      function updateEnemy(e) {
        if (e.flash > 0) e.flash--;
        switch (e.state) {
          case "wait":
            if (waveT >= e.spawnAt) {
              e.state = "entry";
              e.s = 0;
              e.ci = 0;
              advance(e, e.path, 0);
              e.rot = e.ang - HALF_PI;
            }
            break;
          case "entry": {
            const done = advance(e, e.path, e.speed);
            e.rot = e.ang - HALF_PI;
            if (!practice && wave >= 2 && player.alive && e.y > 140 && e.y < 330 && rng() < 35e-4) fireBolt(e);
            if (done) e.state = practice ? "gone" : "home";
            break;
          }
          case "dive": {
            if (e.delay > 0) {
              e.x = slotX(e);
              e.y = slotY(e);
              if (--e.delay === 0 && e.pending) {
                const pts = divePoints(e.type, e.x, e.y, e.pending.side, e.pending.tx, PLAYER_Y, H3);
                e.pending = null;
                startSortie(e, pts, 0, null);
              }
              break;
            }
            const done = advance(e, e.path, diveSpeed());
            e.rot = e.ang - HALF_PI;
            if (e.shotsLeft > 0 && player.alive) {
              if (e.fireCd > 0) e.fireCd--;
              else if (Math.sin(e.ang) > 0.2 && e.y > 150 && e.y < 370 && rng() < 0.06) {
                if (e.type === "warden") {
                  fireBolt(e, -1.1, true);
                  fireBolt(e, 0, true);
                  fireBolt(e, 1.1, true);
                } else {
                  fireBolt(e);
                }
                e.shotsLeft--;
                e.fireCd = 22;
              }
            }
            if (done) {
              if (e.exit) {
                e.x = slotX(e);
                e.y = -26;
                e.ang = HALF_PI;
                e.rot = 0;
              }
              e.state = "home";
            }
            break;
          }
          case "home":
            steerHome(e);
            break;
          case "form":
            e.x = slotX(e);
            e.y = slotY(e);
            e.rot += wrapAngle(-e.rot) * 0.15;
            break;
          default:
            break;
        }
      }
      function hitEnemy(e) {
        stats.hits++;
        if (practice) pstats.hits++;
        e.hp--;
        if (e.hp > 0) {
          e.flash = 10;
          sfx.armor();
          for (let i = 0; i < 6; i++) {
            const a = -HALF_PI + (crng() - 0.5) * 2;
            spark(e.x, e.y + 8, Math.cos(a) * 2, -Math.abs(Math.sin(a)) * 2, 14, COLORS.violet);
          }
          return;
        }
        killEnemy(e);
      }
      function killEnemy(e) {
        const flying = e.state !== "form";
        stats.kills++;
        if (practice) pstats.kills++;
        let pts;
        if (practice) {
          pts = PRACTICE_POINTS;
        } else {
          pts = POINTS[e.type][flying ? 1 : 0];
          if (e.type === "warden" && flying && e.escorts && e.escorts.length && e.escorts.every((x) => x.state === "dead")) pts = ESCORT_BONUS;
        }
        e.state = "dead";
        e.sortie = false;
        addScore(pts);
        if (flying && !practice) {
          popups.push({ x: e.x, y: e.y, text: String(pts), life: 54, color: pts >= 400 ? COLORS.amber : COLORS.ink });
        }
        const big = e.type === "warden";
        explode(e.x, e.y, TYPE_COLOR[e.type], big ? 2 : 1);
        sfx.boom(big);
        if (big) {
          fx2.hitPause(3);
          fx2.shake(3, 8);
        }
      }
      function playerDie() {
        player.alive = false;
        player.deadT = 0;
        lives--;
        shots.length = 0;
        fx2.burst(player.x, player.y, 34, COLORS.teal, [1, 5], [30, 60]);
        fx2.burst(player.x, player.y, 14, COLORS.amber, [0.5, 3], [20, 45]);
        explode(player.x, player.y, COLORS.teal, 3);
        rings.push({ x: player.x, y: player.y, r: 6, vr: 3.2, life: 30, max: 30, color: COLORS.pink });
        fx2.shake(9, 36);
        fx2.hitPause(8);
        sfx.death();
        if (lives <= 0) {
          phase = "over";
          phaseT = 0;
        }
      }
      function respawn() {
        player.alive = true;
        player.x = CX;
        player.inv = 110;
        player.fireCd = 0;
        bolts.length = 0;
        readyT = 80;
      }
      function finishPractice() {
        const ratio = pstats.shots ? pstats.hits / pstats.shots : 0;
        pstats.ratio = ratio;
        pstats.perfect = pstats.kills === pstats.total;
        pstats.bonus = Math.round(ratio * pstats.kills * 100 / 10) * 10 + (pstats.perfect ? PERFECT_BONUS : 0);
        if (pstats.bonus > 0) addScore(pstats.bonus);
        sfx.bonus();
      }
      const touches = input2.trackTouches();
      let dragId = null;
      let dragX = 0;
      input2.onKeyDown((e) => {
        if ((e.key === " " || e.key === "Spacebar") && !e.repeat) fireQueued = true;
      });
      input2.onTap(() => {
        fireQueued = true;
      });
      function updatePlayer() {
        if (player.fireCd > 0) player.fireCd--;
        if (!player.alive) {
          fireQueued = false;
          return;
        }
        if (player.inv > 0) player.inv--;
        let move = 0;
        if (input2.held("ArrowLeft") || input2.held("a") || input2.held("A")) move -= 1;
        if (input2.held("ArrowRight") || input2.held("d") || input2.held("D")) move += 1;
        player.x += move * PLAYER_SPEED;
        let touchHeld = false;
        for (const [id, p] of touches) {
          if (dragId === id) player.x += p.x - dragX;
          dragId = id;
          dragX = p.x;
          touchHeld = true;
          break;
        }
        if (!touchHeld) dragId = null;
        player.x = clamp(player.x, PF.x0 + 16, PF.x1 - 16);
        const held = input2.held(" ") || input2.held("Spacebar") || touchHeld;
        if (fireQueued || held) playerFire();
        fireQueued = false;
      }
      function update() {
        frame2++;
        waveT++;
        if (warp > 1) warp = Math.max(1, warp - 0.08);
        if (bannerT > 0) bannerT--;
        if (readyT > 0) readyT--;
        if (extraT > 0) extraT--;
        const settled = !enemies.some((e) => e.state === "wait" || e.state === "entry");
        form.t++;
        form.swayAmp += ((settled ? 0.3 : 1) - form.swayAmp) * 0.01;
        form.breatheAmp += ((settled ? 1 : 0) - form.breatheAmp) * 0.01;
        form.sway = Math.sin(form.t * 0.017) * 26 * form.swayAmp;
        form.spread = 1 + form.breatheAmp * 0.15 * (0.5 - 0.5 * Math.cos(form.t * 0.03));
        updatePlayer();
        for (const e of enemies) updateEnemy(e);
        if (phase === "play" && !practice && player.alive && settled && --diveTimer <= 0) {
          launchDive(null, false);
          diveTimer = diveInterval();
        }
        for (let i = shots.length - 1; i >= 0; i--) {
          const b = shots[i];
          b.y -= SHOT_SPEED;
          if (b.y < -16) {
            shots.splice(i, 1);
            continue;
          }
          for (const e of enemies) {
            if (!isLive(e)) continue;
            const r = RADIUS[e.type];
            if (Math.abs(b.x - e.x) < r && Math.abs(b.y - e.y) < r + 6) {
              shots.splice(i, 1);
              hitEnemy(e);
              break;
            }
          }
        }
        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i];
          b.x += b.vx;
          b.y += b.vy;
          if (b.y > H3 + 12 || b.x < PF.x0 - 12 || b.x > PF.x1 + 12) {
            bolts.splice(i, 1);
            continue;
          }
          if (player.alive && player.inv <= 0 && !god && Math.abs(b.x - player.x) < 8 && Math.abs(b.y - player.y) < 12) {
            bolts.splice(i, 1);
            playerDie();
          }
        }
        if (player.alive && player.inv <= 0 && !god) {
          for (const e of enemies) {
            if (e.state !== "dive" && e.state !== "entry" && e.state !== "home") continue;
            if (Math.abs(e.x - player.x) < RADIUS[e.type] + 9 && Math.abs(e.y - player.y) < RADIUS[e.type] + 9) {
              killEnemy(e);
              playerDie();
              break;
            }
          }
        }
        if (!player.alive && phase !== "over") {
          player.deadT++;
          const sortie = enemies.some((e) => e.sortie);
          if (player.deadT > 150 && (!sortie || player.deadT > 420)) respawn();
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const p = sparks[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.94;
          p.vy = p.vy * 0.94 + 0.02;
          if (--p.life <= 0) sparks.splice(i, 1);
        }
        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i];
          r.r += r.vr;
          r.vr *= 0.93;
          if (--r.life <= 0) rings.splice(i, 1);
        }
        for (let i = popups.length - 1; i >= 0; i--) {
          popups[i].y -= 0.4;
          if (--popups[i].life <= 0) popups.splice(i, 1);
        }
        if (phase === "play") {
          if (waveT > 100 && enemies.every((e) => e.state === "dead" || e.state === "gone")) {
            phaseT = 0;
            if (practice) {
              phase = "results";
              finishPractice();
            } else {
              phase = "clear";
              sfx.clear();
            }
          }
        } else if (phase === "clear") {
          if (++phaseT > 110) startWave(wave + 1);
        } else if (phase === "results") {
          if (++phaseT > 270) startWave(wave + 1);
        } else if (phase === "over") {
          if (++phaseT === 170 && !gameOverSent) gameOverPending = true;
        }
      }
      function drawStars() {
        const stretch = warp - 1;
        for (const L of stars) {
          ctx.fillStyle = L.color;
          const v = L.v * warp;
          const h = L.size + stretch * L.v * 4;
          for (let i = 0; i < L.n; i++) {
            let y = L.ys[i] + v;
            if (y > H3) {
              y -= H3;
              L.xs[i] = PF.x0 + crng() * PF.w;
            }
            L.ys[i] = y;
            if ((frame2 + i * 37) % 160 < 8) continue;
            ctx.fillRect(L.xs[i], y, L.size, h);
          }
        }
      }
      function drawEnemies() {
        for (const e of enemies) {
          if (!isLive(e)) continue;
          const variant = e.flash > 0 && e.flash & 2 ? 2 : e.type === "warden" && e.hp < 2 ? 1 : 0;
          const f = e.state === "form" ? Math.floor((form.t + e.anim) / 22) % 2 : Math.floor(frame2 / 6) % 2;
          const img = spr.enemy[e.type][variant][f];
          const c = Math.cos(e.rot);
          const s = Math.sin(e.rot);
          ctx.setTransform(c, s, -s, c, e.x + shx, e.y + shy);
          ctx.drawImage(img, -img.width / 2, -img.height / 2);
        }
        ctx.setTransform(1, 0, 0, 1, shx, shy);
      }
      function drawSparks() {
        ctx.lineWidth = 1.6;
        ctx.lineCap = "round";
        for (let c = 0; c < SPARK_COLORS.length; c++) {
          ctx.strokeStyle = SPARK_COLORS[c];
          for (let band = 0; band < 3; band++) {
            ctx.globalAlpha = band === 0 ? 0.35 : band === 1 ? 0.7 : 1;
            ctx.beginPath();
            let any = false;
            for (const p of sparks) {
              if (p.c !== c) continue;
              const k = p.life / p.max;
              if ((k < 0.33 ? 0 : k < 0.66 ? 1 : 2) !== band) continue;
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p.x - p.vx * 3 - 0.5, p.y - p.vy * 3 - 0.5);
              any = true;
            }
            if (any) ctx.stroke();
          }
        }
        ctx.lineWidth = 2;
        for (const r of rings) {
          ctx.globalAlpha = r.life / r.max;
          ctx.strokeStyle = r.color;
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.r, 0, TAU2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.lineCap = "butt";
      }
      function drawPlayer() {
        if (!player.alive) return;
        if (player.inv > 0 && (frame2 >> 2) % 2 === 0) return;
        const img = spr.ship;
        ctx.drawImage(img, player.x - img.width / 2, player.y - img.height / 2);
        const flick = 3 + crng() * 5;
        ctx.strokeStyle = (frame2 >> 1) % 2 ? COLORS.amber : COLORS.orange;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(player.x - 3, player.y + 15);
        ctx.lineTo(player.x, player.y + 15 + flick);
        ctx.lineTo(player.x + 3, player.y + 15);
        ctx.stroke();
      }
      function drawProjectiles() {
        const so = spr.shot;
        for (const b of shots) ctx.drawImage(so, b.x - so.width / 2, b.y - so.height / 2);
        const bo = spr.bolt;
        for (const b of bolts) ctx.drawImage(bo, b.x - bo.width / 2, b.y - bo.height / 2);
      }
      function drawOverlayText() {
        for (const p of popups) {
          ctx.globalAlpha = Math.min(1, p.life / 20);
          banner(ctx, p.text, p.x, p.y - 30, p.color, 2);
        }
        ctx.globalAlpha = 1;
        const mid = 200;
        if (bannerT > 0 && phase === "play") {
          ctx.globalAlpha = Math.min(1, bannerT / 25);
          if (practice) {
            banner(ctx, "PRACTICE WAVE", CX, mid, COLORS.pink, 3);
            banner(ctx, "NO RETURN FIRE", CX, mid + 40, COLORS.amber, 2);
          } else {
            banner(ctx, `WAVE ${wave}`, CX, mid, COLORS.teal, 4);
          }
          ctx.globalAlpha = 1;
        }
        if (readyT > 0 && phase !== "over" && bannerT <= 0) banner(ctx, "READY", CX, mid + 40, COLORS.amber, 3);
        if (extraT > 0 && (extraT >> 3) % 2 === 0) banner(ctx, "EXTRA SHIP", CX, 300, COLORS.amber, 2);
        if (phase === "clear") banner(ctx, "WAVE CLEAR", CX, mid, COLORS.teal, 3);
        if (phase === "results") {
          banner(ctx, pstats.perfect ? "PERFECT" : "PRACTICE OVER", CX, mid - 50, pstats.perfect ? COLORS.amber : COLORS.pink, 3);
          banner(ctx, `DOWNED ${pstats.kills}/${pstats.total}`, CX, mid, COLORS.ink, 2);
          banner(ctx, `HIT RATIO ${Math.round(pstats.ratio * 100)}%`, CX, mid + 26, COLORS.ink, 2);
          if (phaseT > 40) banner(ctx, `BONUS ${pstats.bonus}`, CX, mid + 62, COLORS.amber, 3);
        }
        if (phase === "over" && !gameOverPending) {
          banner(ctx, "GAME OVER", CX, mid, COLORS.pink, 4);
          const ratio = stats.shots ? Math.round(stats.hits / stats.shots * 100) : 0;
          banner(ctx, `HIT RATIO ${ratio}%`, CX, mid + 48, COLORS.ink, 2);
        }
      }
      const hud = makeSprite(W4, H3, () => {
      });
      const hctx = hud.getContext("2d");
      let hudKey = "";
      function drawHud() {
        const ratio = stats.shots ? Math.round(stats.hits / stats.shots * 100) : 0;
        const best = Math.max(env.pb || 0, score);
        const key = `${score}|${best}|${wave}|${lives}|${practice}|${nextExtra}|${ratio}|${pstats.kills}|${player.alive}`;
        if (key !== hudKey) {
          hudKey = key;
          const c = hctx;
          c.clearRect(0, 0, W4, H3);
          const dim = COLORS.dim;
          text2(c, "SCORE", LX, 18, { color: dim, scale: 2, align: "center" });
          text2(c, String(score), LX, 40, { color: COLORS.amber, scale: 2, align: "center" });
          text2(c, "BEST", LX, 88, { color: dim, scale: 2, align: "center" });
          text2(c, String(best), LX, 110, { color: COLORS.ink, scale: 2, align: "center" });
          text2(c, "WAVE", LX, 156, { color: dim, scale: 2, align: "center" });
          text2(c, String(wave), LX, 178, { color: COLORS.teal, scale: 3, align: "center" });
          if (practice) text2(c, "BONUS", LX, 226, { color: COLORS.pink, scale: 2, align: "center" });
          text2(c, "SWARM", LX, 424, { color: COLORS.pink, scale: 3, align: "center" });
          text2(c, coarse ? "DRAG TO MOVE" : "ARROWS MOVE", LX, 456, { color: dim, scale: 1, align: "center" });
          text2(c, coarse ? "HOLD TO FIRE" : "SPACE FIRES", LX, 470, { color: dim, scale: 1, align: "center" });
          text2(c, "SHIPS", RX, 18, { color: dim, scale: 2, align: "center" });
          const reserve = Math.max(0, lives - (player.alive ? 1 : 0));
          const icons = Math.min(reserve, 4);
          const iw = spr.ship.width * 0.62;
          for (let i = 0; i < icons; i++) {
            const x = RX - (icons - 1) * 26 / 2 + i * 26;
            c.drawImage(spr.ship, x - iw / 2, 34, iw, iw);
          }
          if (reserve > 4) text2(c, `+${reserve - 4}`, RX + 58, 46, { color: COLORS.teal, scale: 1, align: "left" });
          text2(c, "1UP AT", RX, 88, { color: dim, scale: 2, align: "center" });
          text2(c, String(nextExtra), RX, 110, { color: COLORS.ink, scale: 2, align: "center" });
          if (practice) {
            text2(c, "DOWNED", RX, 156, { color: dim, scale: 2, align: "center" });
            text2(c, `${pstats.kills}/40`, RX, 178, { color: COLORS.pink, scale: 3, align: "center" });
          } else {
            text2(c, "RATIO", RX, 156, { color: dim, scale: 2, align: "center" });
            text2(c, `${ratio}%`, RX, 178, { color: COLORS.teal, scale: 3, align: "center" });
          }
          const flags = Math.floor(wave / 5);
          const chevs = wave % 5;
          const badges = [];
          for (let i = 0; i < flags; i++) badges.push(spr.flag);
          for (let i = 0; i < chevs; i++) badges.push(spr.chevron);
          badges.slice(-20).forEach((img, i) => {
            const colN = i % 5;
            const rowN = Math.floor(i / 5);
            c.drawImage(img, RX - 50 + colN * 22 - img.width / 2 + 6, H3 - 34 - rowN * 22 - img.height / 2 + 6);
          });
        }
        ctx.drawImage(hud, 0, 0);
      }
      function drawDebugPaths() {
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(70,224,216,0.45)";
        const all = entryPaths.concat(enemies.filter((e) => e.state === "dive" && e.delay === 0).map((e) => e.path));
        for (const p of all) {
          ctx.beginPath();
          ctx.moveTo(p.xs[0], p.ys[0]);
          for (let i = 1; i < p.xs.length; i++) ctx.lineTo(p.xs[i], p.ys[i]);
          ctx.stroke();
        }
      }
      function render() {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = COLORS.gutter;
        ctx.fillRect(0, 0, W4, H3);
        const sh = fx2.shakeOffset();
        shx = sh.x;
        shy = sh.y;
        ctx.setTransform(1, 0, 0, 1, shx, shy);
        ctx.drawImage(backdrop, 0, 0);
        ctx.save();
        ctx.beginPath();
        ctx.rect(PF.x0, 0, PF.w, H3);
        ctx.clip();
        drawStars();
        if (showPaths) drawDebugPaths();
        drawEnemies();
        drawProjectiles();
        drawPlayer();
        drawSparks();
        drawOverlayText();
        ctx.restore();
        drawHud();
        fx2.updateAndDraw();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
      if (env.debug) {
        const counts = () => {
          const out = { alive: 0, wait: 0, entry: 0, home: 0, form: 0, dive: 0, dead: 0, gone: 0, drone: 0, stinger: 0, warden: 0 };
          for (const e of enemies) {
            out[e.state]++;
            if (e.state !== "dead" && e.state !== "gone") {
              out.alive++;
              out[e.type]++;
            }
          }
          return out;
        };
        env.expose({
          get phase() {
            return phase;
          },
          get wave() {
            return wave;
          },
          get practice() {
            return practice;
          },
          get score() {
            return score;
          },
          get lives() {
            return lives;
          },
          get waveT() {
            return waveT;
          },
          get player() {
            return { x: player.x, y: player.y, alive: player.alive, inv: player.inv };
          },
          get shots() {
            return shots.length;
          },
          get bolts() {
            return bolts.length;
          },
          get counts() {
            return counts();
          },
          get enemies() {
            return enemies.map((e, i) => ({ i, type: e.type, state: e.state, hp: e.hp, row: e.row, col: e.col, x: Math.round(e.x), y: Math.round(e.y), sortie: e.sortie }));
          },
          get formation() {
            return { spread: form.spread, sway: form.sway, breathe: form.breatheAmp };
          },
          get stats() {
            return { ...stats };
          },
          get practiceStats() {
            return { ...pstats };
          },
          get particles() {
            return { sparks: sparks.length, rings: rings.length, engine: fx2.count };
          },
          get perf() {
            return { worst: perf.worst, avg: perf.ticks ? perf.total / perf.ticks : 0, ticks: perf.ticks, last: perf.last };
          },
          get nextExtra() {
            return nextExtra;
          }
        });
        env.exposeActions({
          skipEntry() {
            for (const e of enemies) {
              if (e.state === "wait" || e.state === "entry" || e.state === "home") {
                e.state = practice ? "gone" : "form";
                e.x = slotX(e);
                e.y = slotY(e);
                e.rot = 0;
              }
            }
            waveT = Math.max(waveT, 140);
            bannerT = 0;
          },
          dive(kind) {
            return launchDive(kind, true);
          },
          shootAt(i) {
            const e = enemies[i];
            if (!e || !isLive(e)) return false;
            shots.push({ x: e.x, y: e.y + 4 });
            stats.shots++;
            if (practice) pstats.shots++;
            return true;
          },
          fire() {
            fireQueued = true;
          },
          movePlayer(x) {
            player.x = clamp(x, PF.x0 + 16, PF.x1 - 16);
          },
          killPlayer() {
            if (player.alive) playerDie();
          },
          setLives(n) {
            lives = n;
          },
          god(on) {
            god = !!on;
          },
          gotoWave(n) {
            startWave(n);
          },
          clearWave() {
            for (const e of enemies) {
              if (e.state !== "dead" && e.state !== "gone") {
                if (isLive(e)) explode(e.x, e.y, TYPE_COLOR[e.type], 1);
                e.state = "dead";
                e.sortie = false;
              }
            }
          },
          stress(n = 20) {
            const live = enemies.filter(isLive);
            for (let i = 0; i < n; i++) {
              const e = live[i % Math.max(1, live.length)];
              explode(e ? e.x : CX, e ? e.y : 200, SPARK_COLORS[i % 5], 2);
            }
            fx2.burst(CX, 300, 60, COLORS.teal, [1, 5], [40, 80]);
          },
          resetPerf() {
            perf.worst = 0;
            perf.total = 0;
            perf.ticks = 0;
          },
          showPaths(on) {
            showPaths = !!on;
          },
          addScore(p) {
            addScore(p);
          }
        });
      }
      startWave(1);
      env.onScore(0);
      return {
        tick() {
          const t0 = performance.now();
          if (fx2.consumePause()) return;
          update();
          render();
          const dt = performance.now() - t0;
          perf.last = dt;
          perf.total += dt;
          perf.ticks++;
          if (dt > perf.worst) perf.worst = dt;
          if (gameOverPending && !gameOverSent) {
            gameOverSent = true;
            env.onGameOver(score);
          }
        }
      };
    }
  };

  // arcade/games/quadra.js
  var COLS4 = 10;
  var ROWS4 = 22;
  var HID = 2;
  var CELL3 = 24;
  var WX = 280;
  var WY = 10;
  var WW = COLS4 * CELL3;
  var WH = (ROWS4 - HID) * CELL3;
  var DAS = 9;
  var ARR = 2;
  var LOCK_DELAY = 30;
  var MAX_RESETS = 15;
  var SOFT_RATE = 0.6;
  var CLEAR_TICKS = 28;
  var ENTRY_DELAY = 5;
  var INK4 = "#0b0716";
  var NIGHT = "#150f24";
  var WELL_BG = "#1d1535";
  var GRID = "#2a2045";
  var SAND = "#e8d5b0";
  var SAND_DIM = "#a89a82";
  var GOLD = "#ffb547";
  var MONO2 = 'ui-monospace, "Martian Mono", "SF Mono", Menlo, Consolas, monospace';
  var TYPES2 = ["I", "O", "T", "S", "Z", "J", "L"];
  var COLORS2 = {
    I: "#46e0d8",
    // teal
    O: "#ffb547",
    // gold
    T: "#ff5c93",
    // rose
    S: "#8fae6e",
    // sage
    Z: "#ff7a45",
    // sunset
    J: "#a8401d",
    // red rock
    L: "#e8d5b0"
    // sand
  };
  var BASE = {
    I: { n: 4, c: [[0, 1], [1, 1], [2, 1], [3, 1]] },
    O: { n: 4, c: [[1, 0], [2, 0], [1, 1], [2, 1]] },
    T: { n: 3, c: [[1, 0], [0, 1], [1, 1], [2, 1]] },
    S: { n: 3, c: [[1, 0], [2, 0], [0, 1], [1, 1]] },
    Z: { n: 3, c: [[0, 0], [1, 0], [1, 1], [2, 1]] },
    J: { n: 3, c: [[0, 0], [0, 1], [1, 1], [2, 1]] },
    L: { n: 3, c: [[2, 0], [0, 1], [1, 1], [2, 1]] }
  };
  var SHAPES = {};
  for (const t of TYPES2) {
    const { n, c } = BASE[t];
    const rots = [c];
    for (let r = 1; r < 4; r++) rots.push(rots[r - 1].map(([x, y]) => [n - 1 - y, x]));
    SHAPES[t] = rots;
  }
  var KICKS_JLSTZ = {
    "01": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    "10": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    "12": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    "21": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    "23": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    "32": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    "30": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    "03": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]]
  };
  var KICKS_I = {
    "01": [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
    "10": [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
    "12": [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]],
    "21": [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
    "23": [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]],
    "32": [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]],
    "30": [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]],
    "03": [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]]
  };
  var LINE_BASE = [0, 100, 300, 500, 800];
  var LINE_NAME = ["", "SINGLE", "DOUBLE", "TRIPLE", "QUADRA!"];
  function gravity(level) {
    const l = Math.min(Math.max(level, 1), 30);
    const sec = Math.pow(0.8 - (l - 1) * 7e-3, l - 1);
    return Math.min(20, 1 / (sec * 60));
  }
  function mulberry325(seed) {
    let a = seed >>> 0;
    return () => {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var quadra_default = {
    id: "QUADRA",
    title: "QUADRA",
    mode: "landscape",
    ownHud: true,
    // score, level, lines, next and hold live in-canvas
    start(env) {
      const { ctx, W: W4, H: H3 } = env;
      const params2 = new URLSearchParams(location.search);
      const hasTouch = (navigator.maxTouchPoints || 0) > 0;
      let rng = Math.random;
      let seedUsed = null;
      function seedRng(seed) {
        seedUsed = seed;
        rng = mulberry325(seed);
      }
      if (env.debug) seedRng(parseInt(params2.get("seed"), 10) || 1337);
      const S = {
        board: [],
        piece: null,
        queue: [],
        hold: null,
        canHold: true,
        score: 0,
        level: 1,
        lines: 0,
        combo: -1,
        b2b: false,
        paused: false,
        over: false,
        ended: false,
        delay: 36,
        acc: 0,
        lockT: 0,
        resets: 0,
        lowest: 0,
        softDown: false,
        clear: null,
        popups: [],
        trails: [],
        frames: 0,
        dieT: 0,
        piecesPlaced: 0,
        quadras: 0,
        lastClear: 0,
        ghostY: 0,
        levelSfxAt: -1,
        tickMsMax: 0,
        tickMsAvg: 0,
        seed: null
      };
      let dirty = true;
      let tickMsSum = 0;
      let tickCount = 0;
      function emptyBoard() {
        return Array.from({ length: ROWS4 }, () => new Array(COLS4).fill(0));
      }
      function newGame() {
        S.board = emptyBoard();
        S.piece = null;
        S.queue = [];
        S.hold = null;
        S.canHold = true;
        S.score = 0;
        S.level = 1;
        S.lines = 0;
        S.combo = -1;
        S.b2b = false;
        S.paused = false;
        S.over = false;
        S.ended = false;
        S.delay = 36;
        S.acc = 0;
        S.lockT = 0;
        S.resets = 0;
        S.lowest = 0;
        S.clear = null;
        S.popups = [];
        S.trails = [];
        S.dieT = 0;
        S.piecesPlaced = 0;
        S.quadras = 0;
        S.lastClear = 0;
        S.levelSfxAt = -1;
        S.seed = seedUsed;
        refillQueue();
        pushPopup("READY", GOLD, 26, 36);
        dirty = true;
      }
      function refillQueue() {
        while (S.queue.length < 7) {
          const bag = TYPES2.slice();
          for (let i = bag.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [bag[i], bag[j]] = [bag[j], bag[i]];
          }
          S.queue.push(...bag);
        }
      }
      const sfx = {
        move: () => env.audio.play("quadra-move", (h) => h.tone({ f: 250, dur: 0.025, type: "square", vol: 0.035 })),
        rotate: () => env.audio.play("quadra-rotate", (h) => h.tone({ f: 380, slideTo: 540, dur: 0.045, type: "triangle", vol: 0.08 })),
        lock: () => env.audio.play("quadra-lock", (h) => h.tone({ f: 160, slideTo: 90, dur: 0.07, type: "sine", vol: 0.13 })),
        hard: () => env.audio.play("quadra-hard", (h) => {
          h.noise({ dur: 0.09, vol: 0.1, filterFrom: 2600, filterTo: 200 });
          h.tone({ f: 120, slideTo: 55, dur: 0.1, type: "triangle", vol: 0.15 });
        }),
        hold: () => env.audio.play("quadra-hold", (h) => h.seq([{ f: 330, type: "triangle", vol: 0.08 }, { f: 495, type: "triangle", vol: 0.08 }], 0.05)),
        clear: (n) => env.audio.play(`quadra-clear-${n}`, (h) => {
          const notes = [523, 659, 784, 988, 1175, 1319].slice(0, n + 1);
          h.seq(notes.map((f) => ({ f, type: "square", vol: 0.07 })), 0.055);
        }),
        quadra: () => env.audio.play("quadra-quadra", (h) => {
          h.noise({ dur: 0.35, vol: 0.14, filterFrom: 5e3, filterTo: 300 });
          h.seq([523, 659, 784, 1047, 1319, 1568].map((f) => ({ f, type: "square", vol: 0.09 })), 0.06);
          h.tone({ f: 130, slideTo: 65, dur: 0.3, type: "sawtooth", vol: 0.12 });
        }),
        levelup: () => env.audio.play("quadra-levelup", (h) => h.seq(
          [523, 659, 784, 1047, 1319].map((f) => ({ f, type: "triangle", vol: 0.12, dur: 0.12 })),
          0.085
        )),
        over: () => env.audio.play("quadra-over", (h) => {
          h.noise({ dur: 0.4, vol: 0.14 });
          h.tone({ f: 330, slideTo: 50, dur: 0.7, type: "sawtooth", vol: 0.12 });
        })
      };
      function collides(type, rot, x, y) {
        const cells = SHAPES[type][rot];
        for (let i = 0; i < 4; i++) {
          const cx2 = x + cells[i][0];
          const cy2 = y + cells[i][1];
          if (cx2 < 0 || cx2 >= COLS4 || cy2 >= ROWS4) return true;
          if (cy2 >= 0 && S.board[cy2][cx2]) return true;
        }
        return false;
      }
      function ghostY(p) {
        let y = p.y;
        while (!collides(p.type, p.rot, p.x, y + 1)) y++;
        return y;
      }
      function pushPopup(text4, color, size, life) {
        S.popups.push({ text: text4, color, size, t: 0, life });
        if (S.popups.length > 4) S.popups.shift();
      }
      function place(type) {
        S.piece = { type, rot: 0, x: 3, y: 1 };
        S.acc = 0;
        S.lockT = 0;
        S.resets = 0;
        if (collides(type, 0, 3, 1)) {
          topOut();
          return;
        }
        if (!collides(type, 0, 3, 2)) S.piece.y = 2;
        S.lowest = S.piece.y;
        S.ghostY = ghostY(S.piece);
      }
      function spawnNext() {
        const type = S.queue.shift();
        refillQueue();
        place(type);
      }
      function topOut() {
        if (S.over) return;
        S.over = true;
        S.dieT = 0;
        S.softDown = false;
        env.fx.shake(7, 22);
        for (let c = 0; c < COLS4; c++) {
          env.fx.burst(WX + c * CELL3 + CELL3 / 2, WY + 6 * CELL3, 3, c % 2 ? "#ff7a45" : "#ff5c93", [1, 5], [24, 50]);
        }
        sfx.over();
      }
      function adjust() {
        const p = S.piece;
        S.ghostY = ghostY(p);
        if (collides(p.type, p.rot, p.x, p.y + 1) && S.resets < MAX_RESETS) {
          S.lockT = 0;
          S.resets++;
        }
      }
      function tryMove(dx) {
        const p = S.piece;
        if (!p || S.paused || S.over || S.clear) return false;
        if (collides(p.type, p.rot, p.x + dx, p.y)) return false;
        p.x += dx;
        adjust();
        return true;
      }
      function tryRotate(d) {
        const p = S.piece;
        if (!p || S.paused || S.over || S.clear || p.type === "O") return false;
        const to = (p.rot + d + 4) % 4;
        const table = p.type === "I" ? KICKS_I : KICKS_JLSTZ;
        const kicks = table[`${p.rot}${to}`];
        for (let i = 0; i < kicks.length; i++) {
          const nx = p.x + kicks[i][0];
          const ny = p.y - kicks[i][1];
          if (!collides(p.type, to, nx, ny)) {
            p.rot = to;
            p.x = nx;
            p.y = ny;
            if (p.y > S.lowest) {
              S.lowest = p.y;
              S.resets = 0;
            }
            adjust();
            sfx.rotate();
            return true;
          }
        }
        return false;
      }
      function hardDrop() {
        const p = S.piece;
        if (!p || S.paused || S.over || S.clear) return;
        const gy = ghostY(p);
        const dist = gy - p.y;
        if (dist > 0) {
          for (const [cx2, cy2] of SHAPES[p.type][p.rot]) {
            S.trails.push({ x: p.x + cx2, y0: p.y + cy2, y1: gy + cy2, color: COLORS2[p.type], t: 0 });
          }
        }
        S.score += dist * 2;
        dirty = true;
        p.y = gy;
        env.fx.shake(2, 6);
        sfx.hard();
        lockPiece();
      }
      function doHold() {
        if (!S.piece || S.paused || S.over || S.clear || !S.canHold) return;
        const cur = S.piece.type;
        S.canHold = false;
        if (S.hold === null) {
          S.hold = cur;
          spawnNext();
        } else {
          const swap = S.hold;
          S.hold = cur;
          place(swap);
        }
        sfx.hold();
      }
      function lockPiece() {
        const p = S.piece;
        if (!p) return;
        let allHidden = true;
        for (const [cx2, cy2] of SHAPES[p.type][p.rot]) {
          const x = p.x + cx2;
          const y = p.y + cy2;
          if (y >= 0 && y < ROWS4) S.board[y][x] = TYPES2.indexOf(p.type) + 1;
          if (y >= HID) allHidden = false;
        }
        S.piece = null;
        S.piecesPlaced++;
        S.canHold = true;
        S.acc = 0;
        sfx.lock();
        if (allHidden) {
          topOut();
          return;
        }
        const full = [];
        for (let r = 0; r < ROWS4; r++) {
          if (S.board[r].every((v) => v)) full.push(r);
        }
        if (full.length === 0) {
          S.combo = -1;
          S.delay = ENTRY_DELAY;
          return;
        }
        scoreClear(full.length);
        S.clear = { rows: full, t: 0, burst: false, cells: full.map((r) => S.board[r].slice()) };
      }
      function scoreClear(n) {
        const lvl = S.level;
        S.popups = [];
        let pts = LINE_BASE[n] * lvl;
        const hard = n === 4;
        pushPopup(LINE_NAME[n], hard ? GOLD : SAND, hard ? 34 : 24, hard ? 90 : 60);
        if (hard && S.b2b) {
          pts = Math.floor(pts * 1.5);
          pushPopup("BACK-TO-BACK", "#ff7a45", 18, 90);
        }
        S.b2b = hard;
        S.combo++;
        if (S.combo > 0) {
          pts += 50 * S.combo * lvl;
          pushPopup(`COMBO x${S.combo}`, "#46e0d8", 18, 90);
        }
        S.score += pts;
        S.lastClear = n;
        S.lines += n;
        const newLevel = Math.floor(S.lines / 10) + 1;
        dirty = true;
        if (hard) {
          S.quadras++;
          env.fx.shake(6, 18);
          env.fx.hitPause(4);
          sfx.quadra();
        } else {
          sfx.clear(n);
        }
        if (newLevel > S.level) {
          S.level = newLevel;
          pushPopup(`LEVEL ${newLevel}`, "#8fae6e", 24, 80);
          S.levelSfxAt = S.frames + 18;
        }
      }
      function stepClear() {
        const c = S.clear;
        c.t++;
        if (c.t === 8 && !c.burst) {
          c.burst = true;
          const quad = c.rows.length === 4;
          c.rows.forEach((r, i) => {
            for (let col = 0; col < COLS4; col++) {
              const color = COLORS2[TYPES2[c.cells[i][col] - 1]];
              env.fx.burst(
                WX + col * CELL3 + CELL3 / 2,
                WY + (r - HID) * CELL3 + CELL3 / 2,
                quad ? 3 : 2,
                color,
                [1, quad ? 5 : 3.5],
                [16, 38]
              );
            }
          });
        }
        if (c.t >= CLEAR_TICKS) {
          const set = new Set(c.rows);
          S.board = S.board.filter((_, r) => !set.has(r));
          while (S.board.length < ROWS4) S.board.unshift(new Array(COLS4).fill(0));
          S.clear = null;
          S.delay = ENTRY_DELAY;
        }
      }
      let leftDown = false;
      let rightDown = false;
      let dasDir = 0;
      let dasT = 0;
      let lastMoveSfx = -99;
      function stepMove(dir) {
        if (tryMove(dir) && S.frames - lastMoveSfx >= 3) {
          lastMoveSfx = S.frames;
          sfx.move();
        }
      }
      function handleDas() {
        if (!dasDir) return;
        dasT++;
        if (dasT >= DAS && (dasT - DAS) % ARR === 0) stepMove(dasDir);
      }
      env.input.onKeyDown((e) => {
        if (e.repeat || S.ended) return;
        const k = e.key;
        if (k === "p" || k === "P") {
          if (!S.over) S.paused = !S.paused;
          return;
        }
        if (S.paused || S.over) return;
        if (k === "ArrowLeft") {
          leftDown = true;
          dasDir = -1;
          dasT = 0;
          stepMove(-1);
        } else if (k === "ArrowRight") {
          rightDown = true;
          dasDir = 1;
          dasT = 0;
          stepMove(1);
        } else if (k === "ArrowUp" || k === "x" || k === "X") {
          tryRotate(1);
        } else if (k === "z" || k === "Z") {
          tryRotate(-1);
        } else if (k === " " || k === "Spacebar") {
          hardDrop();
        } else if (k === "c" || k === "C" || k === "Shift") {
          doHold();
        }
      });
      env.input.onKeyUp((e) => {
        const k = e.key;
        if (k === "ArrowLeft") {
          leftDown = false;
          if (dasDir === -1) {
            if (rightDown) {
              dasDir = 1;
              dasT = DAS;
            } else dasDir = 0;
          }
        } else if (k === "ArrowRight") {
          rightDown = false;
          if (dasDir === 1) {
            if (leftDown) {
              dasDir = -1;
              dasT = DAS;
            } else dasDir = 0;
          }
        }
      });
      const touches = env.input.trackTouches();
      let tg = null;
      let twoFingerLatch = false;
      function pollTouch() {
        if (touches.size >= 2) {
          if (!twoFingerLatch) {
            twoFingerLatch = true;
            if (!S.over) S.paused = !S.paused;
          }
          if (tg) tg.consumed = true;
          return;
        }
        if (touches.size === 0) {
          twoFingerLatch = false;
          if (tg) {
            if (!tg.moved && !tg.consumed && S.frames - tg.t0 < 22) {
              if (S.paused) S.paused = false;
              else tryRotate(1);
            }
            tg = null;
          }
          return;
        }
        const cur = touches.values().next().value;
        if (!tg) {
          tg = { sx: cur.x, sy: cur.y, ax: cur.x, ay: cur.y, t0: S.frames, moved: false, consumed: false };
          return;
        }
        if (S.paused || S.over || tg.consumed) return;
        if (Math.abs(cur.x - tg.sx) > 28 || Math.abs(cur.y - tg.sy) > 28) tg.moved = true;
        const step = CELL3 * 0.85;
        while (cur.x - tg.ax >= step) {
          stepMove(1);
          tg.moved = true;
          tg.ax += CELL3;
          tg.ay = cur.y;
        }
        while (tg.ax - cur.x >= step) {
          stepMove(-1);
          tg.moved = true;
          tg.ax -= CELL3;
          tg.ay = cur.y;
        }
        const dy = cur.y - tg.ay;
        const dx = cur.x - tg.ax;
        if (Math.abs(dy) > 56 && Math.abs(dx) < Math.abs(dy) * 0.6) {
          tg.consumed = true;
          if (dy > 0) hardDrop();
          else doHold();
        }
      }
      function fall() {
        const p = S.piece;
        S.softDown = env.input.held("ArrowDown");
        let rate = gravity(S.level);
        if (S.softDown) rate = Math.max(rate, SOFT_RATE);
        S.acc += rate;
        let guard = 0;
        while (S.acc >= 1 && guard++ < 30) {
          if (!collides(p.type, p.rot, p.x, p.y + 1)) {
            p.y++;
            S.acc -= 1;
            if (S.softDown) {
              S.score += 1;
              dirty = true;
            }
            if (p.y > S.lowest) {
              S.lowest = p.y;
              S.resets = 0;
            }
          } else {
            S.acc = 0;
            break;
          }
        }
        S.ghostY = ghostY(p);
        if (collides(p.type, p.rot, p.x, p.y + 1)) {
          S.acc = 0;
          S.lockT += S.softDown ? 5 : 1;
          if (S.lockT >= LOCK_DELAY) lockPiece();
        } else {
          S.lockT = 0;
        }
      }
      function update() {
        for (let i = S.popups.length - 1; i >= 0; i--) {
          if (++S.popups[i].t > S.popups[i].life) S.popups.splice(i, 1);
        }
        if (S.levelSfxAt >= 0 && S.frames >= S.levelSfxAt) {
          S.levelSfxAt = -1;
          sfx.levelup();
        }
        if (S.over) {
          S.dieT++;
          if (S.dieT >= 60 && !S.ended) {
            S.ended = true;
            env.onGameOver(S.score);
          }
          return;
        }
        handleDas();
        if (S.clear) {
          stepClear();
          return;
        }
        if (!S.piece) {
          if (--S.delay <= 0) spawnNext();
          return;
        }
        fall();
      }
      function setFont(size) {
        ctx.font = `bold ${size}px ${MONO2}`;
      }
      function tile(x, y, size, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, size, size);
        const i = Math.round(size * 0.3);
        ctx.fillStyle = "rgba(11,7,22,0.14)";
        ctx.fillRect(x + i, y + i, size - i * 2, size - i * 2);
        ctx.strokeStyle = INK4;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 0.75, y + 0.75, size - 1.5, size - 1.5);
      }
      function ghostTile(x, y, color) {
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.14;
        ctx.fillRect(x, y, CELL3, CELL3);
        ctx.globalAlpha = 0.75;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1.5, y + 1.5, CELL3 - 3, CELL3 - 3);
        ctx.globalAlpha = 1;
      }
      const bg = document.createElement("canvas");
      bg.width = W4;
      bg.height = H3;
      {
        const b = bg.getContext("2d");
        b.fillStyle = NIGHT;
        b.fillRect(0, 0, W4, H3);
        b.fillStyle = INK4;
        b.fillRect(WX + 4, WY + 4, WW, WH);
        b.fillStyle = WELL_BG;
        b.fillRect(WX, WY, WW, WH);
        b.strokeStyle = GRID;
        b.lineWidth = 1;
        b.beginPath();
        for (let c = 1; c < COLS4; c++) {
          b.moveTo(WX + c * CELL3 + 0.5, WY);
          b.lineTo(WX + c * CELL3 + 0.5, WY + WH);
        }
        for (let r = 1; r < ROWS4 - HID; r++) {
          b.moveTo(WX, WY + r * CELL3 + 0.5);
          b.lineTo(WX + WW, WY + r * CELL3 + 0.5);
        }
        b.stroke();
        b.strokeStyle = SAND;
        b.lineWidth = 3;
        b.strokeRect(WX - 1.5, WY - 1.5, WW + 3, WH + 3);
        const frame2 = (x, y, w, h) => {
          b.fillStyle = INK4;
          b.fillRect(x + 4, y + 4, w, h);
          b.fillStyle = WELL_BG;
          b.fillRect(x, y, w, h);
          b.strokeStyle = SAND;
          b.lineWidth = 2;
          b.strokeRect(x + 1, y + 1, w - 2, h - 2);
        };
        b.textBaseline = "top";
        b.textAlign = "left";
        b.font = `bold 24px ${MONO2}`;
        b.fillStyle = SAND_DIM;
        b.fillText("HOLD", 24, 8);
        frame2(24, 38, 228, 100);
        b.fillStyle = SAND_DIM;
        b.fillText("NEXT", 548, 8);
        frame2(548, 38, 228, 232);
        ["SCORE", "LEVEL", "LINES", "BEST"].forEach((t, i) => {
          const y = 150 + i * 86;
          frame2(24, y, 228, 80);
          b.fillStyle = SAND_DIM;
          b.fillText(t, 36, y + 5);
        });
      }
      function drawMini(type, cx2, cy2, size, alpha) {
        const { c } = BASE[type];
        let minX = 9, maxX = -1, minY = 9, maxY = -1;
        for (const [x, y] of c) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
        const w = (maxX - minX + 1) * size;
        const h = (maxY - minY + 1) * size;
        ctx.globalAlpha = alpha;
        for (const [x, y] of c) {
          tile(Math.round(cx2 - w / 2 + (x - minX) * size), Math.round(cy2 - h / 2 + (y - minY) * size), size, COLORS2[type]);
        }
        ctx.globalAlpha = 1;
      }
      function fitValue(text4, x, y, maxSize, maxW, color) {
        let size = maxSize;
        setFont(size);
        while (size > 14 && ctx.measureText(text4).width > maxW) {
          size -= 2;
          setFont(size);
        }
        ctx.fillStyle = color;
        ctx.fillText(text4, x, y);
      }
      function drawPanels() {
        ctx.textBaseline = "top";
        ctx.textAlign = "left";
        if (S.hold) drawMini(S.hold, 24 + 114, 38 + 50, 22, S.canHold ? 1 : 0.4);
        for (let i = 0; i < 3; i++) {
          drawMini(S.queue[i], 548 + 114, 38 + 8 + 72 * i + 36, 22, 1);
        }
        const vals = [S.score, S.level, S.lines, Math.max(env.pb || 0, S.score)];
        vals.forEach((v, i) => {
          const y = 150 + i * 86;
          fitValue(String(v), 36, y + 33, 44, 204, i === 3 ? SAND_DIM : i === 0 ? GOLD : SAND);
        });
        setFont(22);
        let sy = 286;
        if (S.b2b) {
          ctx.fillStyle = "#ff7a45";
          ctx.fillText("BACK-TO-BACK", 552, sy);
          sy += 30;
        }
        if (S.combo > 0) {
          ctx.fillStyle = "#46e0d8";
          ctx.fillText(`COMBO x${S.combo}`, 552, sy);
        }
        const hint = hasTouch ? ["TAP: ROTATE", "DRAG: MOVE", "SWIPE DOWN: DROP", "SWIPE UP: HOLD", "2 FINGERS: PAUSE"] : ["ARROWS: MOVE", "UP / X: ROTATE", "Z: ROTATE BACK", "DOWN: SOFT DROP", "SPACE: HARD DROP", "C / SHIFT: HOLD", "P: PAUSE"];
        const hs = hasTouch ? 18 : 14;
        const lh = hasTouch ? 24 : 18;
        setFont(hs);
        ctx.fillStyle = SAND_DIM;
        const top = 488 - hint.length * lh;
        hint.forEach((t, i) => ctx.fillText(t, 552, top + i * lh));
      }
      function cellXY(c, r) {
        return [WX + c * CELL3, WY + (r - HID) * CELL3];
      }
      function drawBoard() {
        const clearing = S.clear;
        const rowSet = clearing ? new Set(clearing.rows) : null;
        const front = ROWS4 - 1 - Math.floor(S.dieT / 2.4);
        for (let r = HID; r < ROWS4; r++) {
          const isClear = rowSet && rowSet.has(r);
          for (let c = 0; c < COLS4; c++) {
            const v = S.board[r][c];
            if (!v) continue;
            const [x, y] = cellXY(c, r);
            if (S.over && r > front) {
              tile(x, y, CELL3, "#3a2f55");
              continue;
            }
            if (isClear) {
              const t = clearing.t;
              if (t < 8) {
                tile(x, y, CELL3, (t >> 1) % 2 === 0 ? "#fff4dc" : COLORS2[TYPES2[v - 1]]);
              } else {
                const p = (t - 8) / (CLEAR_TICKS - 8);
                const d = Math.abs(c - 4.5);
                const k = Math.max(0, Math.min(1, (d - p * 5) * 0.8 + 0.3));
                if (k <= 0.05) continue;
                const s = Math.max(2, Math.round(CELL3 * k));
                tile(x + (CELL3 - s) / 2, y + (CELL3 - s) / 2, s, COLORS2[TYPES2[v - 1]]);
              }
            } else {
              tile(x, y, CELL3, COLORS2[TYPES2[v - 1]]);
            }
          }
        }
      }
      function drawPiece() {
        const p = S.piece;
        if (!p || S.over) return;
        const color = COLORS2[p.type];
        const gy = S.ghostY;
        if (gy !== p.y) {
          for (const [cx2, cy2] of SHAPES[p.type][p.rot]) {
            const r = gy + cy2;
            if (r < HID) continue;
            const [x, y] = cellXY(p.x + cx2, r);
            ghostTile(x, y, p.type === "J" ? "#d4663a" : color);
          }
        }
        const warn = S.lockT > 0 ? S.lockT / LOCK_DELAY : 0;
        for (const [cx2, cy2] of SHAPES[p.type][p.rot]) {
          const r = p.y + cy2;
          if (r < HID) continue;
          const [x, y] = cellXY(p.x + cx2, r);
          tile(x, y, CELL3, color);
          if (warn > 0) {
            ctx.globalAlpha = warn * 0.45;
            ctx.fillStyle = INK4;
            ctx.fillRect(x + 2, y + 2, CELL3 - 4, CELL3 - 4);
            ctx.globalAlpha = 1;
          }
        }
      }
      function drawTrails() {
        for (let i = S.trails.length - 1; i >= 0; i--) {
          const tr = S.trails[i];
          if (!S.paused) tr.t++;
          if (tr.t > 10) {
            S.trails.splice(i, 1);
            continue;
          }
          const yTop = Math.max(tr.y0, HID);
          if (tr.y1 < HID) continue;
          ctx.globalAlpha = 0.35 * (1 - tr.t / 10);
          ctx.fillStyle = tr.color;
          ctx.fillRect(WX + tr.x * CELL3 + 5, WY + (yTop - HID) * CELL3, CELL3 - 10, (tr.y1 - yTop) * CELL3);
          ctx.globalAlpha = 1;
        }
      }
      function drawPopups() {
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineJoin = "round";
        let yc = WY + 3.5 * CELL3;
        for (const pp of S.popups) {
          const fade = Math.min(1, (pp.life - pp.t) / 16);
          const slide = (1 - Math.min(pp.t, 8) / 8) * -12;
          const y = yc + pp.size / 2 + slide;
          yc += pp.size + 6;
          setFont(pp.size);
          ctx.globalAlpha = Math.max(0, fade);
          ctx.lineWidth = 6;
          ctx.strokeStyle = INK4;
          ctx.strokeText(pp.text, WX + WW / 2, y);
          ctx.fillStyle = pp.color;
          ctx.fillText(pp.text, WX + WW / 2, y);
          ctx.globalAlpha = 1;
        }
        ctx.textBaseline = "top";
        ctx.textAlign = "left";
      }
      function drawPauseOverlay() {
        ctx.fillStyle = "rgba(21,15,36,0.9)";
        ctx.fillRect(WX, WY, WW, WH);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        setFont(34);
        ctx.fillStyle = GOLD;
        ctx.fillText("PAUSED", WX + WW / 2, WY + 200);
        setFont(16);
        ctx.fillStyle = SAND;
        ctx.fillText(hasTouch ? "TAP TO RESUME" : "P TO RESUME", WX + WW / 2, WY + 240);
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
      }
      function draw() {
        ctx.drawImage(bg, 0, 0);
        const o = env.fx.shakeOffset();
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.save();
        ctx.beginPath();
        ctx.rect(WX, WY, WW, WH);
        ctx.clip();
        drawTrails();
        drawBoard();
        drawPiece();
        ctx.restore();
        drawPanels();
        env.fx.updateAndDraw();
        drawPopups();
        if (S.paused) drawPauseOverlay();
        ctx.restore();
      }
      const letters = { ".": 0, "#": 3 };
      TYPES2.forEach((t, i) => {
        letters[t] = i + 1;
      });
      const actions = {
        left: () => tryMove(-1),
        right: () => tryMove(1),
        cw: () => tryRotate(1),
        ccw: () => tryRotate(-1),
        hard: () => hardDrop(),
        hold: () => doHold(),
        pause: () => {
          if (!S.over) S.paused = !S.paused;
        },
        reset: (seed) => {
          if (seed != null) seedRng(seed);
          newGame();
        },
        // Rows are strings of 10 chars ('.' empty, a shape letter or '#'), bottom-aligned.
        setBoard: (rows) => {
          S.board = emptyBoard();
          rows.slice().reverse().forEach((row, i) => {
            const r = ROWS4 - 1 - i;
            for (let c = 0; c < COLS4; c++) S.board[r][c] = letters[row[c]] || 0;
          });
          if (S.piece) S.ghostY = ghostY(S.piece);
        },
        setPiece: ({ type, rot = 0, x = 3, y = 0 }) => {
          S.piece = { type, rot, x, y };
          S.acc = 0;
          S.lockT = 0;
          S.resets = 0;
          S.lowest = y;
          S.ghostY = ghostY(S.piece);
        },
        skipDelay: () => {
          S.delay = 1;
        },
        setLevel: (n) => {
          S.level = n;
          S.lines = (n - 1) * 10;
        },
        setLines: (n) => {
          S.lines = n;
        },
        step: (n = 1) => {
          for (let i = 0; i < n; i++) {
            S.frames++;
            if (!S.paused) update();
          }
        },
        ghost: () => S.piece ? ghostY(S.piece) : null,
        shapes: () => SHAPES,
        resetTiming: () => {
          S.tickMsMax = 0;
          tickMsSum = 0;
          tickCount = 0;
        }
      };
      env.expose(S);
      env.exposeActions(actions);
      newGame();
      return {
        tick() {
          if (env.fx.consumePause()) return;
          const t0 = performance.now();
          S.frames++;
          pollTouch();
          if (!S.paused) update();
          draw();
          if (dirty) {
            env.onScore(S.score);
            dirty = false;
          }
          const dt = performance.now() - t0;
          if (dt > S.tickMsMax) S.tickMsMax = dt;
          tickMsSum += dt;
          tickCount++;
          S.tickMsAvg = tickMsSum / tickCount;
        }
      };
    }
  };

  // arcade/games/pinball/table.js
  var W3 = 450;
  var H2 = 720;
  var BALL_R = 10;
  var ARCH = { cx: 225, cy: 270, r: 211 };
  var WALL_L = 14;
  var WALL_R = 436;
  var MX = 208;
  var mirror2 = (x) => 2 * MX - x;
  var LANE = { x0: 408, x1: 436, cx: 422 };
  var GATE_ANGLE = 305 * Math.PI / 180;
  var PLUNGER = { x0: 413, x1: 431, y0: 653, travel: 36, r: 3 };
  var SPAWN = { x: LANE.cx, y: PLUNGER.y0 - PLUNGER.r - BALL_R };
  var DRAIN_Y = 730;
  var deg = Math.PI / 180;
  var ORBIT = { r: ARCH.r - 36, a0: 190 * deg, a1: 235 * deg };
  var FELT = { y0: 262, y1: 430 };
  var LEDGE = { ax: 402, ay: 444, bx: 372, by: 466 };
  var seg = (ax, ay, bx, by, r = 3, mat = "wall") => ({ k: "seg", ax, ay, bx, by, r, mat });
  var post = (x, y, r, mat = "post") => ({ k: "seg", ax: x, ay: y, bx: x, by: y, r, mat });
  var norm = (x, y) => {
    const l = Math.hypot(x, y);
    return [x / l, y / l];
  };
  function build() {
    const statics = [];
    statics.push(seg(WALL_L - 3, FELT.y0, WALL_L - 3, FELT.y1, 3, "felt"));
    statics.push({ k: "wall", ax: WALL_L, ay: ARCH.cy, bx: WALL_L, by: 760, nx: 1, ny: 0, mat: "wall" });
    statics.push({ k: "wall", ax: WALL_R, ay: ARCH.cy, bx: WALL_R, by: 760, nx: -1, ny: 0, mat: "wall" });
    statics.push({ k: "arc", side: "in", cx: ARCH.cx, cy: ARCH.cy, rad: ARCH.r, a0: Math.PI, a1: 2 * Math.PI, mat: "wall" });
    statics.push({ k: "wall", ax: LANE.x0, ay: 700, bx: LANE.x1, by: 700, nx: 0, ny: -1, mat: "wall" });
    statics.push(seg(LANE.x0 - 3, ARCH.cy, LANE.x0 - 3, 706, 3, "wall"));
    statics.push({ k: "arc", side: "band", cx: ARCH.cx, cy: ARCH.cy, rad: ARCH.r - 31, t: 3, a0: GATE_ANGLE, a1: 2 * Math.PI, mat: "wall" });
    statics.push(post(ARCH.cx + (ARCH.r - 31) * Math.cos(GATE_ANGLE), ARCH.cy + (ARCH.r - 31) * Math.sin(GATE_ANGLE), 3, "wall"));
    const FLIP = { len: 64, r0: 9, r1: 5.5, rest: 28 * deg, upAng: 28 * deg, wUp: 17, wDown: 10 };
    const PIV = { x: 126, y: 640 };
    const flippers = [
      { side: "L", px: PIV.x, py: PIV.y, len: FLIP.len, r0: FLIP.r0, r1: FLIP.r1, rest: FLIP.rest, up: -FLIP.upAng, wUp: FLIP.wUp, wDown: FLIP.wDown },
      { side: "R", px: mirror2(PIV.x), py: PIV.y, len: FLIP.len, r0: FLIP.r0, r1: FLIP.r1, rest: Math.PI - FLIP.rest, up: Math.PI + FLIP.upAng, wUp: FLIP.wUp, wDown: FLIP.wDown }
    ];
    const DIV = { x: 50, top: 505, foot: 586 };
    const gdx = PIV.x - DIV.x, gdy = PIV.y - DIV.foot;
    const gd = Math.hypot(gdx, gdy);
    const gOff = Math.asin((FLIP.r0 + 3) / gd);
    const gAng = Math.atan2(gdy, gdx) - gOff;
    const gLen = gd * Math.cos(gOff);
    const guideEnd = [DIV.x + Math.cos(gAng) * gLen, DIV.foot + Math.sin(gAng) * gLen];
    const SL_GAP = 34;
    const p0 = [DIV.x + Math.sin(gAng) * SL_GAP, DIV.foot - Math.cos(gAng) * SL_GAP];
    const slAt = (x) => [x, p0[1] + Math.tan(gAng) * (x - p0[0])];
    const SLING_KICK_ANGLE = 62 * deg;
    const SL_B = slAt(84), SL_F = slAt(120), SL_T = [84, 530];
    const slings = [];
    for (const side of ["L", "R"]) {
      const m = side === "L" ? (x) => x : mirror2;
      statics.push(seg(m(DIV.x), DIV.top, m(DIV.x), DIV.foot, 3, "post"));
      statics.push(seg(m(DIV.x), DIV.foot, m(guideEnd[0]), guideEnd[1], 3, "wall"));
      statics.push(seg(m(SL_T[0]), SL_T[1], m(SL_B[0]), SL_B[1], 3, "rubber"));
      statics.push(seg(m(SL_B[0]), SL_B[1], m(SL_F[0]), SL_F[1], 3, "rubber"));
      const ax = m(SL_T[0]), ay = SL_T[1], bx = m(SL_F[0]), by = SL_F[1];
      let [nx, ny] = norm(by - ay, -(bx - ax));
      if (nx * (MX - (ax + bx) / 2) < 0) {
        nx = -nx;
        ny = -ny;
      }
      const kc = SLING_KICK_ANGLE, kdir = side === "L" ? 1 : -1;
      slings.push({ side, ax, ay, bx, by, cx: m(SL_B[0]), cy: SL_B[1], r: 3, nx, ny, kx: Math.cos(kc) * kdir, ky: -Math.sin(kc) });
    }
    statics.push(seg(LEDGE.ax, LEDGE.ay, LEDGE.bx, LEDGE.by, 3, "wall"));
    const ORBIT_R = ORBIT.r;
    const orbitStart = ORBIT.a0;
    const orbitEnd = ORBIT.a1;
    const onArch = (r, phi) => [ARCH.cx + r * Math.cos(phi), ARCH.cy + r * Math.sin(phi)];
    statics.push({ k: "arc", side: "band", cx: ARCH.cx, cy: ARCH.cy, rad: ORBIT_R, a0: orbitStart, a1: orbitEnd, t: 3, mat: "wall" });
    statics.push(post(...onArch(ORBIT_R, orbitStart), 3, "wall"));
    statics.push(post(...onArch(ORBIT_R, orbitEnd), 3, "wall"));
    const entry = {
      ax: onArch(ARCH.r, orbitStart)[0],
      ay: onArch(ARCH.r, orbitStart)[1],
      bx: onArch(ORBIT_R, orbitStart)[0],
      by: onArch(ORBIT_R, orbitStart)[1],
      nx: -Math.sin(orbitStart),
      ny: Math.cos(orbitStart),
      kind: "entry",
      solid: false
    };
    const orbitGate = {
      ax: onArch(ORBIT_R, orbitEnd)[0],
      ay: onArch(ORBIT_R, orbitEnd)[1],
      bx: onArch(ARCH.r, orbitEnd)[0],
      by: onArch(ARCH.r, orbitEnd)[1],
      nx: -Math.sin(orbitEnd),
      ny: Math.cos(orbitEnd),
      kind: "orbit"
    };
    const flap = (() => {
      const ax = WALL_L, ay = 410, bx = 64, by = 438;
      const [dx, dy] = norm(bx - ax, by - ay);
      return { ax, ay, bx, by, nx: dy, ny: -dx, kind: "flap" };
    })();
    const spinPhi = 205 * deg;
    const spinners = [{
      i: 0,
      ax: onArch(ARCH.r, spinPhi)[0],
      ay: onArch(ARCH.r, spinPhi)[1],
      bx: onArch(ORBIT_R + 3, spinPhi)[0],
      by: onArch(ORBIT_R + 3, spinPhi)[1]
    }];
    const laneXs = [183, 225, 267];
    for (const x of [204, 246, 288]) statics.push(seg(x, 104, x, 128, 4, "post"));
    statics.push(seg(162, 88, 162, 128, 4, "post"));
    const lanes = laneXs.map((x, i) => ({ i, x, y: 116, r: 9 }));
    const bumpers = [
      { x: 175, y: 192, r: 19 },
      { x: 275, y: 192, r: 19 },
      { x: 225, y: 255, r: 19 }
    ];
    const targets = [];
    {
      const top = [348, 300], bot = [364, 380];
      const [dx, dy] = norm(bot[0] - top[0], bot[1] - top[1]);
      const total = Math.hypot(bot[0] - top[0], bot[1] - top[1]);
      const n = 3, half = 9, step = (total - 2 * half - 10) / (n - 1);
      for (let i = 0; i < n; i++) {
        const s = 5 + half + i * step;
        const cx2 = top[0] + dx * s, cy2 = top[1] + dy * s;
        targets.push({ i, ax: cx2 - dx * half, ay: cy2 - dy * half, bx: cx2 + dx * half, by: cy2 + dy * half, r: 5 });
      }
    }
    const gate = {
      ax: ARCH.cx + (ARCH.r - 31) * Math.cos(GATE_ANGLE),
      ay: ARCH.cy + (ARCH.r - 31) * Math.sin(GATE_ANGLE),
      bx: ARCH.cx + ARCH.r * Math.cos(GATE_ANGLE),
      by: ARCH.cy + ARCH.r * Math.sin(GATE_ANGLE),
      nx: Math.sin(GATE_ANGLE),
      ny: -Math.cos(GATE_ANGLE),
      kind: "lane"
    };
    return {
      W: W3,
      H: H2,
      BALL_R,
      ARCH,
      WALL_L,
      WALL_R,
      MX,
      LANE,
      PLUNGER,
      SPAWN,
      DRAIN_Y,
      statics,
      slings,
      flippers,
      bumpers,
      targets,
      lanes,
      gates: [gate, entry, orbitGate, flap],
      spinners,
      inShooter,
      onTable
    };
  }
  var TABLE = build();
  function inShooter(x, y) {
    if (y >= ARCH.cy) return x > LANE.x0 - 1;
    const dx = x - ARCH.cx, dy = y - ARCH.cy;
    if (dx <= 0 || dx * dx + dy * dy < (ARCH.r - 40) * (ARCH.r - 40)) return false;
    let a = Math.atan2(dy, dx);
    if (a < 0) a += 2 * Math.PI;
    return a >= GATE_ANGLE - 0.05;
  }
  function onTable(x, y) {
    if (y > DRAIN_Y + 40) return true;
    if (y < ARCH.cy) {
      const dx = x - ARCH.cx, dy = y - ARCH.cy;
      return dx * dx + dy * dy <= (ARCH.r + 1) * (ARCH.r + 1);
    }
    return x >= WALL_L - 1 && x <= WALL_R + 1;
  }

  // arcade/games/pinball/physics.js
  var GRAVITY = 760;
  var SUBSTEPS = 12;
  var TICK_DT = 1 / 60;
  var DT = TICK_DT / SUBSTEPS;
  var VMAX = 1800;
  var DRAG = 0.1;
  var REST_V = 40;
  var ROLL_V = 6;
  var ITERATIONS = 4;
  var MAT = {
    wall: { e: 0.5, mu: 0.012 },
    post: { e: 0.55, mu: 0.012 },
    rubber: { e: 0.62, mu: 0.04 },
    flipper: { e: 0.3, mu: 0.06 },
    target: { e: 0.3, mu: 0.012 },
    plunger: { e: 0.05, mu: 0.02 },
    gate: { e: 0.15, mu: 0.01 },
    felt: { e: 0.15, mu: 0.03 }
    // the sand-drift strip up the left wall: a ball hitting it slides on instead of bouncing off
  };
  var BUMPER_KICK = 560;
  var BUMPER_MIN = 40;
  var SLING_KICK = 560;
  var SLING_MIN = 90;
  var TARGET_MIN = 60;
  var PULL_RATE = 1.25;
  var PLUNGE_MIN = 0.7;
  var PLUNGER_OMEGA = 36;
  var SEARCH_TICKS = 240;
  var SEARCH_RADIUS = 3;
  var hit2 = { nx: 0, ny: 0, depth: 0, qx: 0, qy: 0, t: 0, r: 0 };
  function capsule(px, py, ax, ay, bx, by, ra, rb) {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    let t = 0;
    if (l2 > 1e-12) {
      t = ((px - ax) * dx + (py - ay) * dy) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
    }
    const qx = ax + dx * t, qy = ay + dy * t;
    const r = ra + (rb - ra) * t;
    const ex = px - qx, ey = py - qy;
    const d2 = ex * ex + ey * ey;
    const lim = BALL_R + r;
    if (d2 >= lim * lim) return false;
    const d = Math.sqrt(d2);
    if (d > 1e-6) {
      hit2.nx = ex / d;
      hit2.ny = ey / d;
    } else if (l2 > 1e-12) {
      const l = Math.sqrt(l2);
      hit2.nx = dy / l;
      hit2.ny = -dx / l;
    } else {
      hit2.nx = 0;
      hit2.ny = -1;
    }
    hit2.depth = lim - d;
    hit2.qx = qx;
    hit2.qy = qy;
    hit2.t = t;
    hit2.r = r;
    return true;
  }
  function respond(b, nx, ny, depth, mat, svx, svy) {
    b.x += nx * depth;
    b.y += ny * depth;
    const rvx = b.vx - svx, rvy = b.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return 0;
    const e = -vn < REST_V ? 0 : mat.e;
    const tvx = rvx - vn * nx, tvy = rvy - vn * ny;
    const tl = Math.sqrt(tvx * tvx + tvy * tvy);
    let fx2 = 0, fy = 0;
    if (tl > ROLL_V) {
      const cut = Math.min(tl, mat.mu * (1 + e) * -vn) / tl;
      fx2 = -tvx * cut;
      fy = -tvy * cut;
    }
    const bounce = -e * vn;
    b.vx = svx + tvx + fx2 + nx * bounce;
    b.vy = svy + tvy + fy + ny * bounce;
    return -vn;
  }
  function prepStatic(s) {
    const out = { ...s, m: MAT[s.mat] || MAT.wall };
    const pad = BALL_R + 2;
    if (s.k === "seg") {
      out.x0 = Math.min(s.ax, s.bx) - s.r - pad;
      out.x1 = Math.max(s.ax, s.bx) + s.r + pad;
      out.y0 = Math.min(s.ay, s.by) - s.r - pad;
      out.y1 = Math.max(s.ay, s.by) + s.r + pad;
    } else if (s.k === "wall") {
      out.dx = s.bx - s.ax;
      out.dy = s.by - s.ay;
      out.len2 = out.dx * out.dx + out.dy * out.dy;
      out.x0 = -1e9;
      out.x1 = 1e9;
      out.y0 = -1e9;
      out.y1 = 1e9;
    } else if (s.k === "arc") {
      const rr3 = s.rad + (s.t || 0) + pad;
      out.x0 = s.cx - rr3;
      out.x1 = s.cx + rr3;
      out.y0 = s.cy - rr3;
      out.y1 = s.cy + rr3;
    }
    return out;
  }
  function createWorld(table = TABLE, { rng = Math.random, search = true } = {}) {
    const w = {
      table,
      rng,
      search,
      tick: 0,
      ball: {
        x: table.SPAWN.x,
        y: table.SPAWN.y,
        vx: 0,
        vy: 0,
        active: false,
        inLane: true,
        flipTouch: -99,
        flipSide: "",
        ax: 0,
        ay: 0,
        still: 0
      },
      statics: table.statics.map(prepStatic),
      flippers: table.flippers.map((f) => ({ ...f, angle: f.rest, omega: 0, held: false, cool: 0 })),
      plunger: {
        ...table.PLUNGER,
        y: table.PLUNGER.y0,
        vy: 0,
        pull: 0,
        held: false,
        state: "idle",
        t: 0,
        s0: 0
      },
      bumpers: table.bumpers.map((b) => ({ ...b, flash: 0, cool: 0 })),
      slings: table.slings.map((s) => ({ ...s, flash: 0, cool: 0 })),
      targets: table.targets.map((t) => ({ ...t, down: false, flash: 0 })),
      gates: table.gates.map((g) => ({ ...g, open: 0 })),
      spinners: table.spinners.map((s) => ({ ...s, angle: 0, omega: 0, acc: 0 })),
      lanes: table.lanes.map((l) => ({ ...l, inside: false })),
      events: [],
      hitSpeed: 0,
      // hardest wall hit this tick, for the click sound
      stats: { searches: 0, escapes: 0, maxSpeed: 0, ticks: 0 }
    };
    w.ball.ax = w.ball.x;
    w.ball.ay = w.ball.y;
    w.laneGate = w.gates.find((g) => g.kind === "lane") || null;
    return w;
  }
  function placeBall(w, x, y, vx = 0, vy = 0) {
    const b = w.ball;
    b.x = x;
    b.y = y;
    b.vx = vx;
    b.vy = vy;
    b.active = true;
    b.still = 0;
    b.ax = x;
    b.ay = y;
    for (const l of w.lanes) l.inside = (x - l.x) * (x - l.x) + (y - l.y) * (y - l.y) < l.r * l.r;
    updateInLane(w);
  }
  function serveBall(w) {
    const p = w.plunger;
    p.y = p.y0;
    p.vy = 0;
    p.pull = 0;
    p.state = "idle";
    p.held = false;
    placeBall(w, w.table.SPAWN.x, w.table.SPAWN.y, 0, 0);
  }
  function setFlipper(w, side, held) {
    for (const f of w.flippers) if (f.side === side) f.held = !!held;
  }
  function setPlunger(w, held) {
    w.plunger.held = !!held;
  }
  function nudge(w, dvx, dvy) {
    const b = w.ball;
    if (!b.active || b.inLane) return false;
    b.vx += dvx;
    b.vy += dvy;
    return true;
  }
  function resetTargets(w) {
    for (const t of w.targets) {
      t.down = false;
      t.flash = 14;
    }
  }
  function launch(w, power) {
    const p = w.plunger;
    p.pull = Math.max(0, Math.min(1, power));
    p.y = p.y0 + p.travel * p.pull;
    p.state = "pulling";
    p.held = false;
  }
  function ballOnPlunger(w) {
    const b = w.ball, p = w.plunger;
    if (!b.active || !b.inLane) return false;
    const seat = p.y - p.r - BALL_R;
    return Math.abs(b.y - seat) < 6 && Math.abs(b.vy - p.vy) < 90 && Math.abs(b.vx) < 60;
  }
  function gateSide(g, x, y) {
    return (x - g.ax) * g.nx + (y - g.ay) * g.ny;
  }
  function gateCrossed(g, x0, y0, x1, y1) {
    const s0 = gateSide(g, x0, y0), s1 = gateSide(g, x1, y1);
    if (!(s0 <= 0 && s1 > 0)) return false;
    const t = s0 / (s0 - s1);
    const ix = x0 + (x1 - x0) * t, iy = y0 + (y1 - y0) * t;
    const u = ((ix - g.ax) * (g.bx - g.ax) + (iy - g.ay) * (g.by - g.ay)) / ((g.bx - g.ax) ** 2 + (g.by - g.ay) ** 2);
    return u >= -0.1 && u <= 1.1;
  }
  function updateInLane(w) {
    const b = w.ball;
    let lane = w.table.inShooter(b.x, b.y);
    if (lane && w.laneGate && gateSide(w.laneGate, b.x, b.y) > 0) lane = false;
    b.inLane = lane;
  }
  function advanceParts(w) {
    for (const f of w.flippers) {
      const target = f.held ? f.up : f.rest;
      const diff = target - f.angle;
      if (Math.abs(diff) < 1e-9) {
        f.omega = 0;
        continue;
      }
      const speed = f.held ? f.wUp : f.wDown;
      const step = speed * DT;
      if (Math.abs(diff) <= step) {
        f.omega = diff / DT;
        f.angle = target;
      } else {
        f.omega = Math.sign(diff) * speed;
        f.angle += Math.sign(diff) * step;
      }
    }
    const p = w.plunger;
    if (p.state === "firing") {
      p.t += DT;
      const phase = PLUNGER_OMEGA * p.t;
      if (phase >= Math.PI / 2) {
        p.vy = (p.y0 - p.y) / DT;
        p.y = p.y0;
        p.state = "idle";
        p.pull = 0;
        p.fired = true;
      } else {
        const ny = p.y0 + p.travel * p.s0 * Math.cos(phase);
        p.vy = (ny - p.y) / DT;
        p.y = ny;
      }
    } else if (p.held) {
      p.state = "pulling";
      p.pull = Math.min(1, p.pull + PULL_RATE * DT);
      const ny = p.y0 + p.travel * p.pull;
      p.vy = (ny - p.y) / DT;
      p.y = ny;
    } else if (p.state === "pulling") {
      if (p.pull < 0.02) {
        p.state = "idle";
        p.pull = 0;
        p.y = p.y0;
        p.vy = 0;
      } else {
        p.state = "firing";
        p.t = 0;
        p.s0 = p.pull;
        p.vy = 0;
        p.fired = false;
      }
    } else {
      p.vy = 0;
    }
    for (const s of w.spinners) {
      if (s.omega !== 0) {
        const decay = 1 - 0.9 * DT;
        s.omega *= decay;
        const fr = 1.5 * DT;
        if (Math.abs(s.omega) <= fr) s.omega = 0;
        else s.omega -= Math.sign(s.omega) * fr;
        s.angle += s.omega * DT;
        s.acc += Math.abs(s.omega) * DT;
        while (s.acc >= Math.PI) {
          s.acc -= Math.PI;
          w.events.push({ type: "spin", i: s.i, omega: s.omega });
        }
      }
    }
  }
  function note(w, speed) {
    if (speed > w.hitSpeed) w.hitSpeed = speed;
  }
  function resolveStatics(w) {
    const b = w.ball;
    let any = false;
    for (const s of w.statics) {
      if (b.x < s.x0 || b.x > s.x1 || b.y < s.y0 || b.y > s.y1) continue;
      if (s.k === "seg") {
        if (!capsule(b.x, b.y, s.ax, s.ay, s.bx, s.by, s.r, s.r)) continue;
        note(w, respond(b, hit2.nx, hit2.ny, hit2.depth, s.m, 0, 0));
        any = true;
      } else if (s.k === "wall") {
        const rx = b.x - s.ax, ry = b.y - s.ay;
        const t = (rx * s.dx + ry * s.dy) / s.len2;
        if (t < 0 || t > 1) continue;
        const dist = rx * s.nx + ry * s.ny;
        if (dist >= BALL_R) continue;
        note(w, respond(b, s.nx, s.ny, BALL_R - dist, s.m, 0, 0));
        any = true;
      } else if (s.k === "arc") {
        const dx = b.x - s.cx, dy = b.y - s.cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        let nx, ny, depth;
        if (s.side === "in") {
          if (dist + BALL_R <= s.rad) continue;
          depth = dist + BALL_R - s.rad;
          nx = -dx / dist;
          ny = -dy / dist;
        } else {
          const off = dist - s.rad;
          if (Math.abs(off) >= s.t + BALL_R) continue;
          if (off >= 0) {
            depth = s.t + BALL_R - off;
            nx = dx / dist;
            ny = dy / dist;
          } else {
            depth = s.t + BALL_R + off;
            nx = -dx / dist;
            ny = -dy / dist;
          }
        }
        let a = Math.atan2(dy, dx);
        if (a < 0) a += 2 * Math.PI;
        if (a < s.a0 || a > s.a1) continue;
        note(w, respond(b, nx, ny, depth, s.m, 0, 0));
        any = true;
      }
    }
    return any;
  }
  function resolveGates(w) {
    const b = w.ball;
    let any = false;
    for (const g of w.gates) {
      if (g.solid === false) continue;
      if (gateSide(g, b.x, b.y) <= 0) continue;
      if (!capsule(b.x, b.y, g.ax, g.ay, g.bx, g.by, 1.5, 1.5)) continue;
      const vn = b.vx * g.nx + b.vy * g.ny;
      if (vn >= 0) {
        g.open = 1;
        continue;
      }
      note(w, respond(b, g.nx, g.ny, hit2.depth, MAT.gate, 0, 0));
      any = true;
    }
    return any;
  }
  function resolveBumpers(w) {
    const b = w.ball;
    let any = false;
    for (let i = 0; i < w.bumpers.length; i++) {
      const m = w.bumpers[i];
      if (!capsule(b.x, b.y, m.x, m.y, m.x, m.y, m.r, m.r)) continue;
      any = true;
      const vn = b.vx * hit2.nx + b.vy * hit2.ny;
      if (vn < -BUMPER_MIN && m.cool <= 0) {
        b.x += hit2.nx * hit2.depth;
        b.y += hit2.ny * hit2.depth;
        const tvx = b.vx - vn * hit2.nx, tvy = b.vy - vn * hit2.ny;
        b.vx = tvx * 0.3 + hit2.nx * BUMPER_KICK;
        b.vy = tvy * 0.3 + hit2.ny * BUMPER_KICK;
        m.cool = 4;
        m.flash = 12;
        w.events.push({ type: "bumper", i, speed: -vn });
      } else {
        note(w, respond(b, hit2.nx, hit2.ny, hit2.depth, MAT.rubber, 0, 0));
      }
    }
    return any;
  }
  function resolveSlings(w) {
    const b = w.ball;
    let any = false;
    for (let i = 0; i < w.slings.length; i++) {
      const s = w.slings[i];
      if (!capsule(b.x, b.y, s.ax, s.ay, s.bx, s.by, s.r, s.r)) continue;
      any = true;
      const front = (b.x - s.ax) * s.nx + (b.y - s.ay) * s.ny > 0;
      const vn = b.vx * s.nx + b.vy * s.ny;
      if (front && vn < -SLING_MIN && s.cool <= 0) {
        b.x += hit2.nx * hit2.depth;
        b.y += hit2.ny * hit2.depth;
        const tvx = b.vx - vn * s.nx, tvy = b.vy - vn * s.ny;
        b.vx = tvx * 0.4 + s.kx * SLING_KICK;
        b.vy = tvy * 0.4 + s.ky * SLING_KICK;
        s.cool = 6;
        s.flash = 10;
        w.events.push({ type: "sling", i, speed: -vn });
      } else {
        note(w, respond(b, hit2.nx, hit2.ny, hit2.depth, MAT.rubber, 0, 0));
      }
    }
    return any;
  }
  function resolveTargets(w) {
    const b = w.ball;
    let any = false;
    for (let i = 0; i < w.targets.length; i++) {
      const t = w.targets[i];
      if (t.down) continue;
      if (!capsule(b.x, b.y, t.ax, t.ay, t.bx, t.by, t.r, t.r)) continue;
      any = true;
      const speed = respond(b, hit2.nx, hit2.ny, hit2.depth, MAT.target, 0, 0);
      if (speed > TARGET_MIN) {
        t.down = true;
        t.flash = 14;
        w.events.push({ type: "target", i, speed });
      }
      note(w, speed);
    }
    return any;
  }
  function resolveFlippers(w) {
    const b = w.ball;
    let any = false;
    for (const f of w.flippers) {
      const c = Math.cos(f.angle), s = Math.sin(f.angle);
      const tx = f.px + f.len * c, ty = f.py + f.len * s;
      if (!capsule(b.x, b.y, f.px, f.py, tx, ty, f.r0, f.r1)) continue;
      any = true;
      const rx = hit2.qx + hit2.nx * hit2.r - f.px, ry = hit2.qy + hit2.ny * hit2.r - f.py;
      const svx = -f.omega * ry, svy = f.omega * rx;
      const speed = respond(b, hit2.nx, hit2.ny, hit2.depth, MAT.flipper, svx, svy);
      b.flipTouch = w.tick;
      b.flipSide = f.side;
      if (speed > 120 && f.cool <= 0) {
        f.cool = 8;
        w.events.push({ type: "flipper-hit", side: f.side, speed, along: hit2.t });
      }
    }
    return any;
  }
  function resolvePlunger(w) {
    const b = w.ball, p = w.plunger;
    if (b.x < p.x0 - 20 || b.y < p.y - 40) return false;
    if (!capsule(b.x, b.y, p.x0, p.y, p.x1, p.y, p.r, p.r)) return false;
    note(w, respond(b, hit2.nx, hit2.ny, hit2.depth, MAT.plunger, 0, p.vy));
    return true;
  }
  function resolve(w) {
    for (let it = 0; it < ITERATIONS; it++) {
      let any = resolveStatics(w);
      if (resolveGates(w)) any = true;
      if (resolveBumpers(w)) any = true;
      if (resolveSlings(w)) any = true;
      if (resolveTargets(w)) any = true;
      if (resolveFlippers(w)) any = true;
      if (resolvePlunger(w)) any = true;
      if (!any) break;
    }
  }
  function crossing(x0, y0, x1, y1, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const s0 = dx * (y0 - ay) - dy * (x0 - ax);
    const s1 = dx * (y1 - ay) - dy * (x1 - ax);
    if (s0 > 0 && s1 > 0 || s0 < 0 && s1 < 0 || s0 === 0 && s1 === 0) return 0;
    const t = s0 / (s0 - s1);
    const ix = x0 + (x1 - x0) * t, iy = y0 + (y1 - y0) * t;
    const u = ((ix - ax) * dx + (iy - ay) * dy) / (dx * dx + dy * dy);
    if (u < 0 || u > 1) return 0;
    return s1 > s0 ? 1 : -1;
  }
  function sensors(w, x0, y0) {
    const b = w.ball;
    for (const l of w.lanes) {
      const dx = b.x - l.x, dy = b.y - l.y;
      const inside = dx * dx + dy * dy < l.r * l.r;
      if (inside && !l.inside) w.events.push({ type: "lane", i: l.i, vy: b.vy });
      l.inside = inside;
    }
    for (const s of w.spinners) {
      const dir = crossing(x0, y0, b.x, b.y, s.ax, s.ay, s.bx, s.by);
      if (dir !== 0) {
        const speed = Math.hypot(b.vx, b.vy);
        s.omega += dir * Math.min(speed, 1200) * 0.05 * (s.omega * dir > 0 ? 0.5 : 1);
        s.omega = Math.max(-60, Math.min(60, s.omega));
        b.vx *= 0.93;
        b.vy *= 0.93;
        w.events.push({ type: "spinner", i: s.i, dir, speed });
      }
    }
    for (let i = 0; i < w.gates.length; i++) {
      const g = w.gates[i];
      if (gateCrossed(g, x0, y0, b.x, b.y)) w.events.push({ type: "gate", i, kind: g.kind, vx: b.vx, vy: b.vy });
    }
  }
  function substep(w) {
    advanceParts(w);
    const b = w.ball;
    if (!b.active) return;
    const x0 = b.x, y0 = b.y;
    b.vy += GRAVITY * DT;
    const k = 1 - DRAG * DT;
    b.vx *= k;
    b.vy *= k;
    const sp2 = b.vx * b.vx + b.vy * b.vy;
    if (sp2 > VMAX * VMAX) {
      const s = VMAX / Math.sqrt(sp2);
      b.vx *= s;
      b.vy *= s;
    }
    b.x += b.vx * DT;
    b.y += b.vy * DT;
    resolve(w);
    sensors(w, x0, y0);
  }
  function nudgeFree(w) {
    const b = w.ball;
    w.stats.searches++;
    const r = w.rng();
    b.vx += (w.rng() - 0.5) * 360;
    b.vy -= 260 + r * 220;
    b.y -= 1.5;
    w.events.push({ type: "search" });
  }
  function afterTick(w) {
    const b = w.ball;
    w.stats.ticks++;
    for (const f of w.flippers) if (f.cool > 0) f.cool--;
    for (const m of w.bumpers) {
      if (m.cool > 0) m.cool--;
      if (m.flash > 0) m.flash--;
    }
    for (const s of w.slings) {
      if (s.cool > 0) s.cool--;
      if (s.flash > 0) s.flash--;
    }
    for (const t of w.targets) if (t.flash > 0) t.flash--;
    for (const g of w.gates) g.open = Math.max(0, g.open - 0.1);
    if (!b.active) return;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > w.stats.maxSpeed) w.stats.maxSpeed = sp;
    updateInLane(w);
    if (b.y > w.table.DRAIN_Y) {
      b.active = false;
      w.events.push({ type: "drain" });
      return;
    }
    if (!w.table.onTable(b.x, b.y) || !Number.isFinite(b.x) || !Number.isFinite(b.y)) {
      w.stats.escapes++;
      w.events.push({ type: "escape", x: b.x, y: b.y });
      serveBall(w);
      return;
    }
    const p = w.plunger;
    if (p.fired) {
      p.fired = false;
      if (b.inLane && b.vy < -250) w.events.push({ type: "launch", speed: -b.vy, power: p.s0 });
    }
    if (b.inLane) {
      b.still = 0;
      b.ax = b.x;
      b.ay = b.y;
      return;
    }
    const cradled = w.tick - b.flipTouch <= 3 && w.flippers.some((f) => f.side === b.flipSide && f.held);
    const dx = b.x - b.ax, dy = b.y - b.ay;
    if (dx * dx + dy * dy > SEARCH_RADIUS * SEARCH_RADIUS || cradled) {
      b.ax = b.x;
      b.ay = b.y;
      b.still = 0;
    } else if (++b.still >= SEARCH_TICKS && w.search) {
      b.still = 0;
      nudgeFree(w);
    }
  }
  function stepWorld(w) {
    w.events.length = 0;
    w.hitSpeed = 0;
    w.tick++;
    for (let i = 0; i < SUBSTEPS; i++) substep(w);
    afterTick(w);
  }

  // arcade/games/pinball/rules.js
  var BALLS = 3;
  var SAVE_TICKS = 8 * 60;
  var SKILL_TICKS = 7 * 60;
  var BANK_RESET_TICKS = 55;
  var MULT_MAX = 5;
  var SCORE2 = {
    bumper: 250,
    sling: 50,
    spin: 100,
    lane: 500,
    // a lane lit for the first time
    laneAgain: 100,
    laneSet: 2e3,
    // all three lit, times the new multiplier
    multMax: 5e3,
    // all three lit again at the top multiplier
    target: 750,
    bank: 1e4,
    orbitIn: 1e3,
    // the ball goes up the orbit
    orbit: 2500,
    // ...and comes out of the top of it
    jackpot: 5e4,
    skill: 5e3
  };
  var BONUS = { bumper: 10, sling: 5, spin: 5, lane: 250, target: 100, bank: 2500, orbit: 500 };
  var NUDGE = { dvy: -95, dvx: 70, cool: 10, window: 150, limit: 4 };
  var PRIO = { info: 3, bank: 5, saved: 6, big: 7, extra: 8, tilt: 9 };
  var rotate = (a, dir) => dir > 0 ? [a[2], a[0], a[1]] : [a[1], a[2], a[0]];
  function createGame(opts = {}) {
    const rng = opts.rng ?? Math.random;
    const ballsTotal = opts.balls ?? BALLS;
    const world = createWorld(opts.table ?? TABLE, { rng });
    const g = {
      world,
      rng,
      ballsTotal,
      phase: "serve",
      // serve (ball on the plunger) | play | drained | bonus | over
      phaseT: 0,
      tick: 0,
      score: 0,
      ball: 1,
      // which ball of ballsTotal is being played
      extra: 0,
      // extra balls earned, shot after this ball drains
      again: false,
      // this ball is a replayed one (shoot again)
      mult: 1,
      bonus: 0,
      lanes: [false, false, false],
      skill: { lane: 0, live: false, t: 0, taken: false },
      orbitLit: null,
      // null | 'extra' | 'jackpot'
      extraThisBall: false,
      bank: { resetT: 0, cleared: 0 },
      save: { t: 0, used: false },
      tilt: { warnings: 0, tilted: false, hits: [], cool: 0 },
      onTable: false,
      // the ball has left the shooter lane this ball
      launched: false,
      // the plunger has been fired at least once this game
      armed: false,
      // the plunger may be pulled (it was let go since the ball was served)
      msg: null,
      // { text, t, prio, born }
      queue: [],
      cues: [],
      count: { shown: 0, total: 0, mult: 1 },
      // end-of-ball bonus count
      stats: { bumpers: 0, slings: 0, spins: 0, targets: 0, banks: 0, orbits: 0, skillShots: 0, saves: 0, extras: 0, tilts: 0, lanes: 0 },
      finished: false,
      // the closing screen has run its course: report the score
      prev: { left: false, right: false },
      update,
      dispatch,
      say,
      serve,
      debugPlace
    };
    function say(text4, ticks = 90, prio = PRIO.info) {
      const m = { text: text4, t: ticks, prio, born: g.tick };
      if (g.msg && g.msg.t > 0 && g.msg.prio > prio) {
        if (g.queue.length < 3) g.queue.push(m);
        return;
      }
      g.msg = m;
    }
    function newBallState() {
      g.mult = 1;
      g.bonus = 0;
      g.lanes = [false, false, false];
      g.orbitLit = null;
      g.extraThisBall = false;
      g.save = { t: 0, used: false };
      g.tilt = { warnings: 0, tilted: false, hits: [], cool: 0 };
      g.bank.resetT = 0;
      resetTargets(world);
      for (const t of world.targets) t.flash = 0;
    }
    function serve(first = false) {
      serveBall(world);
      g.phase = "serve";
      g.phaseT = 0;
      g.onTable = false;
      g.armed = false;
      g.skill = { lane: Math.floor(rng() * 3), live: false, t: 0, taken: false };
      g.cues.push({ t: "serve", first });
    }
    function startBall(first) {
      newBallState();
      g.msg = null;
      g.queue.length = 0;
      serve(first);
    }
    function nextBall() {
      if (g.extra > 0) {
        g.extra--;
        g.again = true;
        startBall(false);
        say("SHOOT AGAIN", 110, PRIO.extra);
        return;
      }
      if (g.ball >= g.ballsTotal) {
        g.phase = "over";
        g.phaseT = 0;
        g.msg = null;
        g.queue.length = 0;
        say("GAME OVER", 9999, PRIO.tilt);
        g.cues.push({ t: "over" });
        return;
      }
      g.ball++;
      g.again = false;
      startBall(false);
      say(`BALL ${g.ball}`, 70);
    }
    function endBall(drainX) {
      g.cues.push({ t: "drain", x: drainX });
      g.skill.live = false;
      if (g.tilt.tilted) {
        g.phase = "drained";
        g.phaseT = 0;
        g.count = { shown: 0, total: 0, mult: g.mult };
        return;
      }
      if (g.save.t > 0) {
        g.save = { t: 0, used: true };
        g.stats.saves++;
        serve();
        say("BALL SAVED", 110, PRIO.saved);
        g.cues.push({ t: "saved" });
        return;
      }
      g.phase = "drained";
      g.phaseT = 0;
      g.count = { shown: 0, total: g.bonus * g.mult, mult: g.mult };
    }
    function add(points) {
      g.score += points;
    }
    function rollLane(i) {
      if (g.skill.live) {
        g.skill.live = false;
        if (i === g.skill.lane) {
          g.skill.taken = true;
          g.stats.skillShots++;
          add(SCORE2.skill);
          say("SKILL SHOT", 130, PRIO.big);
          g.cues.push({ t: "skill" });
        }
      }
      g.stats.lanes++;
      if (g.lanes[i]) {
        add(SCORE2.laneAgain);
        g.cues.push({ t: "lane", i, fresh: false });
        return;
      }
      g.lanes[i] = true;
      add(SCORE2.lane);
      g.bonus += BONUS.lane;
      g.cues.push({ t: "lane", i, fresh: true });
      if (g.lanes.every(Boolean)) {
        if (g.mult < MULT_MAX) {
          g.mult++;
          add(SCORE2.laneSet * g.mult);
          say(`BONUS X${g.mult}`, 110, PRIO.big);
        } else {
          add(SCORE2.multMax);
          say("MAX BONUS 5000", 110, PRIO.big);
        }
        g.lanes = [false, false, false];
        g.cues.push({ t: "laneSet", mult: g.mult });
      }
    }
    function bankCleared() {
      g.stats.banks++;
      g.bank.cleared++;
      g.bank.resetT = BANK_RESET_TICKS;
      add(SCORE2.bank);
      g.bonus += BONUS.bank;
      if (!g.extraThisBall && g.orbitLit !== "extra") {
        g.orbitLit = "extra";
        say("EXTRA BALL LIT", 130, PRIO.bank);
      } else {
        g.orbitLit = "jackpot";
        say("JACKPOT LIT", 130, PRIO.bank);
      }
      g.cues.push({ t: "bank", lit: g.orbitLit });
    }
    function enterOrbit() {
      g.skill.live = false;
      add(SCORE2.orbitIn);
      g.cues.push({ t: "orbit" });
      if (g.orbitLit === "extra") {
        g.orbitLit = null;
        g.extraThisBall = true;
        g.extra++;
        g.stats.extras++;
        say("EXTRA BALL", 140, PRIO.extra);
        g.cues.push({ t: "extra" });
      } else if (g.orbitLit === "jackpot") {
        g.orbitLit = null;
        add(SCORE2.jackpot);
        say("JACKPOT 50000", 140, PRIO.big);
        g.cues.push({ t: "jackpot" });
      }
    }
    function dispatch(e) {
      switch (e.type) {
        case "bumper":
          g.stats.bumpers++;
          add(SCORE2.bumper);
          g.bonus += BONUS.bumper;
          g.skill.live = false;
          g.cues.push({ t: "bumper", i: e.i, speed: e.speed });
          break;
        case "sling":
          g.stats.slings++;
          add(SCORE2.sling);
          g.bonus += BONUS.sling;
          g.skill.live = false;
          g.cues.push({ t: "sling", i: e.i });
          break;
        case "spin":
          if (g.phase !== "play" && g.phase !== "serve") break;
          g.stats.spins++;
          add(SCORE2.spin);
          g.bonus += BONUS.spin;
          g.cues.push({ t: "spin", i: e.i });
          break;
        case "spinner":
          g.skill.live = false;
          break;
        case "target": {
          g.stats.targets++;
          add(SCORE2.target);
          g.bonus += BONUS.target;
          g.skill.live = false;
          g.cues.push({ t: "target", i: e.i });
          if (world.targets.every((t) => t.down) && g.bank.resetT === 0) bankCleared();
          break;
        }
        case "lane":
          rollLane(e.i);
          break;
        case "gate":
          if (e.kind === "lane") {
            g.onTable = true;
            g.phase = "play";
            g.phaseT = 0;
            g.save = { t: g.tilt.tilted || g.save.used ? 0 : SAVE_TICKS, used: g.save.used };
            g.cues.push({ t: "gate" });
          } else if (e.kind === "entry") {
            enterOrbit();
          } else if (e.kind === "orbit") {
            g.stats.orbits++;
            add(SCORE2.orbit);
            g.bonus += BONUS.orbit;
            say("ORBIT", 60, PRIO.info);
            g.cues.push({ t: "orbitTop" });
          }
          break;
        case "flipper-hit":
          g.skill.live = false;
          g.cues.push({ t: "flipHit", side: e.side, speed: e.speed });
          break;
        case "launch":
          g.launched = true;
          g.skill.live = true;
          g.skill.t = 0;
          g.cues.push({ t: "launch", speed: e.speed, power: e.power });
          break;
        case "drain":
          if (g.phase === "play" || g.phase === "serve") endBall(world.ball.x);
          break;
        case "escape":
          g.phase = "serve";
          g.phaseT = 0;
          g.onTable = false;
          g.skill.live = false;
          break;
        default:
          break;
      }
    }
    function debugPlace(x, y, vx = 0, vy = 0) {
      placeBall(world, x, y, vx, vy);
      g.phase = "play";
      g.phaseT = 0;
      g.onTable = !world.ball.inLane;
      g.skill.live = false;
    }
    function doNudge() {
      if (g.phase !== "play" || g.tilt.tilted) return;
      const t = g.tilt;
      t.hits = t.hits.filter((at) => g.tick - at < NUDGE.window);
      t.hits.push(g.tick);
      if (t.cool <= 0) {
        const dx = (rng() * 2 - 1) * NUDGE.dvx;
        nudge(world, dx, NUDGE.dvy);
        t.cool = NUDGE.cool;
        g.cues.push({ t: "nudge" });
      }
      if (t.hits.length >= NUDGE.limit) {
        t.hits.length = 0;
        t.warnings++;
        if (t.warnings >= 2) {
          t.tilted = true;
          g.stats.tilts++;
          g.save.t = 0;
          g.skill.live = false;
          setFlipper(world, "L", false);
          setFlipper(world, "R", false);
          say("TILT", 9999, PRIO.tilt);
          g.cues.push({ t: "tilt" });
        } else {
          say("DANGER", 110, PRIO.tilt);
          g.cues.push({ t: "warn" });
        }
      }
    }
    function update(input2 = {}) {
      g.tick++;
      g.phaseT++;
      g.cues.length = 0;
      if (g.msg) {
        g.msg.t--;
        if (g.msg.t <= 0) g.msg = g.queue.length ? g.queue.shift() : null;
      }
      if (g.tilt.cool > 0) g.tilt.cool--;
      if (g.bank.resetT > 0 && --g.bank.resetT === 0) {
        resetTargets(world);
        g.cues.push({ t: "bankReset" });
      }
      if (g.save.t > 0) g.save.t--;
      if (g.skill.live && ++g.skill.t > SKILL_TICKS) g.skill.live = false;
      const tilted = g.tilt.tilted;
      const left = !!input2.left && !tilted, right = !!input2.right && !tilted;
      if (g.phase !== "over") {
        if (left && !g.prev.left) pressFlipper("L");
        if (right && !g.prev.right) pressFlipper("R");
      }
      g.prev.left = left;
      g.prev.right = right;
      setFlipper(world, "L", left);
      setFlipper(world, "R", right);
      if (!input2.plunger) g.armed = true;
      setPlunger(world, g.phase === "serve" && g.armed && !!input2.plunger && ballOnPlunger(world));
      if (input2.nudge) doNudge();
      stepWorld(world);
      for (const e of world.events) dispatch(e);
      if (world.hitSpeed > 90) g.cues.push({ t: "wall", speed: world.hitSpeed });
      if (g.phase === "serve" && g.skill.live && ballOnPlunger(world)) g.skill.live = false;
      if (g.phase === "drained") {
        if (g.phaseT >= 40) {
          if (g.tilt.tilted || g.count.total === 0) {
            if (g.phaseT >= 70) nextBall();
          } else {
            g.phase = "bonus";
            g.phaseT = 0;
          }
        }
      } else if (g.phase === "bonus") {
        const c = g.count;
        if (c.shown < c.total) {
          const step = Math.min(c.total - c.shown, Math.max(50, Math.ceil(c.total / 75 / 10) * 10));
          c.shown += step;
          g.score += step;
          if (g.tick % 3 === 0) g.cues.push({ t: "bonusTick" });
        } else if (g.phaseT > 100 || c.total === 0 && g.phaseT > 30) {
          nextBall();
        }
      } else if (g.phase === "over") {
        if (g.phaseT >= 170) g.finished = true;
      }
    }
    function pressFlipper(side) {
      g.cues.push({ t: "flip", side });
      const dir = side === "R" ? 1 : -1;
      if (g.phase === "serve") {
        g.skill.lane = (g.skill.lane + dir + 3) % 3;
        g.cues.push({ t: "skillShift" });
      } else if (g.phase === "play") {
        g.lanes = rotate(g.lanes, dir);
      }
    }
    startBall(true);
    return g;
  }

  // arcade/games/pinball/rng.js
  function mulberry326(seed) {
    let a = seed >>> 0;
    return function rng() {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // arcade/games/pinball/gfx.js
  var TAU3 = Math.PI * 2;
  var PAL2 = {
    ink: "#2b2118",
    ink2: "#4a3a30",
    paper: "#f1e4c4",
    paperLight: "#f8efd8",
    sand: "#e8d5b0",
    sandDark: "#d6bf93",
    sandLine: "#c4a977",
    sage: "#9fb08a",
    sageDark: "#6f8560",
    sageLight: "#c3d0aa",
    terracotta: "#c8693f",
    terraLight: "#e08c61",
    redrock: "#a8401d",
    redrockDark: "#7d2f15",
    mustard: "#dcae45",
    mustardLight: "#f4cf72",
    sunset: "#e8803a",
    turq: "#35b5a8",
    turqLight: "#9fdcd2",
    turqDark: "#237f78",
    cactus: "#5f8a4a",
    cactusDark: "#3f6234",
    cactusLight: "#8db96a",
    plum: "#2a2030",
    plumDeep: "#1b141f",
    plumLine: "#4a3a54",
    silver: "#e4e6e5",
    silverDark: "#a3abb0",
    flame: "#ff7a45"
  };
  var MONO3 = 'ui-monospace, "Martian Mono", "SF Mono", Menlo, Consolas, monospace';
  function rr2(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function rail(c, halfWidth, fill, outline = 2) {
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = PAL2.ink;
    c.lineWidth = halfWidth * 2 + outline * 2;
    c.stroke();
    c.strokeStyle = fill;
    c.lineWidth = halfWidth * 2;
    c.stroke();
  }
  function disc(c, x, y, r, fill, ink = true, lw = 2) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU3);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (ink) {
      c.strokeStyle = PAL2.ink;
      c.lineWidth = lw;
      c.stroke();
    }
  }
  function mulberry(a) {
    return function() {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // arcade/games/pinball/art.js
  var DEG = Math.PI / 180;
  function scenery(c, T) {
    const rng = mulberry(11);
    c.fillStyle = PAL2.plumLine;
    for (let i = 0; i < 46; i++) {
      const x = rng() * T.W, y = 50 + rng() * 230;
      const d = Math.hypot(x - T.ARCH.cx, y - T.ARCH.cy);
      if (d < T.ARCH.r + 18) continue;
      const s = rng() < 0.25 ? 3 : 2;
      c.fillRect(Math.round(x), Math.round(y), s, s);
    }
    c.fillStyle = PAL2.plumDeep;
    c.strokeStyle = PAL2.plumLine;
    c.lineWidth = 1.5;
    rr2(c, 22, 92, 11, 58, 5);
    c.fill();
    c.stroke();
    rr2(c, 9, 106, 6, 22, 3);
    c.fill();
    c.stroke();
    rr2(c, 9, 122, 17, 6, 3);
    c.fill();
    c.stroke();
    rr2(c, 36, 100, 6, 24, 3);
    c.fill();
    c.stroke();
    rr2(c, 29, 118, 13, 6, 3);
    c.fill();
    c.stroke();
    c.fillStyle = PAL2.sandLine;
    c.beginPath();
    c.arc(420, 104, 12, 0, TAU3);
    c.fill();
    c.fillStyle = PAL2.plumDeep;
    c.beginPath();
    c.arc(425, 100, 11, 0, TAU3);
    c.fill();
  }
  function speckle(c, T) {
    const rng = mulberry(5);
    c.fillStyle = PAL2.sandLine;
    c.globalAlpha = 0.55;
    for (let i = 0; i < 200; i++) {
      const x = T.WALL_L + rng() * (T.WALL_R - T.WALL_L), y = 55 + rng() * (T.H - 55);
      c.fillRect(Math.round(x), Math.round(y), rng() < 0.2 ? 3 : 2, 2);
    }
    c.globalAlpha = 1;
  }
  function swirl(c, x, y, r, turns, color, width) {
    c.beginPath();
    const n = 90;
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = u * turns * TAU3 - Math.PI / 2, rad = 3 + u * r;
      const px = x + Math.cos(a) * rad * 1, py = y + Math.sin(a) * rad * 0.62;
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
  }
  function chevron(c, x, y, ang, size, color, lw = 2.5) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.beginPath();
    c.moveTo(-size * 0.6, -size);
    c.lineTo(size * 0.5, 0);
    c.lineTo(-size * 0.6, size);
    c.strokeStyle = color;
    c.lineWidth = lw;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.stroke();
    c.restore();
  }
  function decals(c, T) {
    const A = T.ARCH, LANE2 = T.LANE;
    c.beginPath();
    c.arc(A.cx, A.cy, A.r, ORBIT.a0, ORBIT.a1);
    c.arc(A.cx, A.cy, ORBIT.r + 3, ORBIT.a1, ORBIT.a0, true);
    c.closePath();
    c.fillStyle = PAL2.turqLight;
    c.globalAlpha = 0.6;
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = PAL2.turqLight;
    c.globalAlpha = 0.4;
    c.fillRect(T.WALL_L, FELT.y0, 17, FELT.y1 - FELT.y0);
    c.globalAlpha = 1;
    c.fillStyle = PAL2.sandLine;
    for (let y = FELT.y0 + 6; y < FELT.y1; y += 9) {
      c.fillRect(T.WALL_L + 3 + y * 7 % 11, y, 2, 2);
      c.fillRect(T.WALL_L + 9 + y * 5 % 6, y + 4, 2, 2);
    }
    for (const y of [300, 352, 404]) chevron(c, T.WALL_L + 9, y, -Math.PI / 2, 4.2, PAL2.turqDark, 2.2);
    c.fillStyle = PAL2.sandDark;
    c.fillRect(LANE2.x0, A.cy, LANE2.x1 - LANE2.x0, 700 - A.cy);
    c.beginPath();
    c.arc(A.cx, A.cy, A.r, GATE_ANGLE, TAU3);
    c.arc(A.cx, A.cy, A.r - 28, TAU3, GATE_ANGLE, true);
    c.closePath();
    c.fill();
    for (let y = 650; y > 300; y -= 52) chevron(c, LANE2.cx, y, -Math.PI / 2, 6.5, PAL2.sandLine, 2.5);
    c.fillStyle = "#efd7a4";
    c.beginPath();
    c.arc(208, 452, 58, Math.PI, TAU3);
    c.fill();
    c.fillStyle = "#e6cd9a";
    c.beginPath();
    c.moveTo(14, 452);
    c.lineTo(14, 432);
    c.lineTo(34, 432);
    c.lineTo(42, 420);
    c.lineTo(78, 420);
    c.lineTo(88, 432);
    c.lineTo(110, 432);
    c.lineTo(118, 446);
    c.lineTo(130, 452);
    c.moveTo(286, 452);
    c.lineTo(296, 440);
    c.lineTo(322, 440);
    c.lineTo(330, 426);
    c.lineTo(366, 426);
    c.lineTo(374, 438);
    c.lineTo(404, 438);
    c.lineTo(404, 452);
    c.closePath();
    c.fill();
    c.fillStyle = "#ddc48f";
    c.fillRect(14, 452, 391, 6);
    swirl(c, 208, 520, 70, 2.6, PAL2.sand, 7);
    swirl(c, 208, 520, 70, 2.6, PAL2.sandDark, 2);
    c.fillStyle = PAL2.sandLine;
    for (const [x, y, k] of [[116, 560, 3], [138, 590, 2], [296, 585, 3], [320, 548, 2], [98, 528, 2], [312, 492, 3]]) c.fillRect(x, y, k, k);
    const word = "DUST DEVIL";
    const sc = 4, w = word.length * 8 * sc, x0 = Math.round(208 - w / 2), y0 = 396;
    c.globalAlpha = 0.9;
    drawText(c, word, x0 + 3, y0 + 3, { color: PAL2.sandLine, scale: sc });
    drawText(c, word, x0, y0, { color: PAL2.sandDark, scale: sc });
    c.globalAlpha = 1;
    c.fillStyle = PAL2.sandLine;
    c.fillRect(x0 + 8, y0 + 38, w - 16, 2);
    for (const b of T.bumpers) {
      disc(c, b.x, b.y, b.r + 5, PAL2.sand, true, 2);
      c.fillStyle = PAL2.sandLine;
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU3;
        c.fillRect(Math.round(b.x + Math.cos(a) * (b.r + 2.6)) - 1, Math.round(b.y + Math.sin(a) * (b.r + 2.6)) - 1, 2, 2);
      }
    }
    {
      const t0 = T.targets[0], t2 = T.targets[T.targets.length - 1];
      const cx2 = (t0.ax + t0.bx + t2.ax + t2.bx) / 4, cy2 = (t0.ay + t0.by + t2.ay + t2.by) / 4;
      const ang = Math.atan2(t2.by - t0.ay, t2.bx - t0.ax);
      c.save();
      c.translate(cx2, cy2);
      c.rotate(ang - Math.PI / 2);
      rr2(c, -16, -62, 32, 124, 8);
      c.fillStyle = PAL2.sand;
      c.fill();
      c.strokeStyle = PAL2.ink;
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    }
    for (const s of T.spinners) {
      disc(c, (s.ax + s.bx) / 2, (s.ay + s.by) / 2, 14.5, PAL2.turqLight, true, 2);
    }
    for (const [x, y, a] of [[66, 548, 1.1], [86, 596, 0.5], [350, 548, Math.PI - 1.1], [330, 596, Math.PI - 0.5]]) chevron(c, x, y, a, 7.5, PAL2.sandLine, 3);
  }
  function frame(c, T) {
    const A = T.ARCH;
    c.beginPath();
    c.moveTo(T.WALL_L - 5, T.H + 10);
    c.lineTo(T.WALL_L - 5, A.cy);
    c.arc(A.cx, A.cy, A.r + 5, Math.PI, TAU3);
    c.lineTo(T.WALL_R + 5, T.H + 10);
    rail(c, 3, PAL2.redrock);
  }
  var RAIL_FILL = { wall: PAL2.terracotta, rubber: PAL2.redrock, post: PAL2.sage };
  function railPath(c, s) {
    if (s.k === "seg") {
      if (s.ax === s.bx && s.ay === s.by) {
        c.moveTo(s.ax + 0.01, s.ay);
        c.lineTo(s.ax, s.ay);
      } else {
        c.moveTo(s.ax, s.ay);
        c.lineTo(s.bx, s.by);
      }
    } else if (s.k === "arc" && s.side === "band") {
      c.moveTo(s.cx + Math.cos(s.a0) * s.rad, s.cy + Math.sin(s.a0) * s.rad);
      c.arc(s.cx, s.cy, s.rad, s.a0, s.a1);
    }
  }
  function drawRails(c, T, mat) {
    const list = T.statics.filter((s) => s.mat === mat && (s.k === "seg" || s.k === "arc" && s.side === "band"));
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const pass of [0, 1]) {
      for (const s of list) {
        const half = s.k === "seg" ? s.r : s.t;
        c.beginPath();
        railPath(c, s);
        c.strokeStyle = pass === 0 ? PAL2.ink : RAIL_FILL[mat];
        c.lineWidth = pass === 0 ? half * 2 + 4 : half * 2;
        c.stroke();
      }
    }
  }
  function apron(c, T) {
    c.fillStyle = PAL2.plum;
    c.fillRect(T.WALL_L, 690, T.LANE.x0 - 3 - T.WALL_L, T.H - 690);
    c.strokeStyle = PAL2.ink;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(T.WALL_L, 690);
    c.lineTo(T.LANE.x0 - 3, 690);
    c.stroke();
    c.fillStyle = PAL2.plumLine;
    for (let x = 28; x < 400; x += 18) c.fillRect(x, 700, 8, 2);
  }
  function buildStatic(T) {
    const cv = document.createElement("canvas");
    cv.width = T.W;
    cv.height = T.H;
    const c = cv.getContext("2d");
    const A = T.ARCH;
    c.fillStyle = PAL2.plumDeep;
    c.fillRect(0, 0, T.W, T.H);
    scenery(c, T);
    const field = new Path2D();
    field.arc(A.cx, A.cy, A.r, Math.PI, TAU3);
    field.lineTo(T.WALL_R, T.H);
    field.lineTo(T.WALL_L, T.H);
    field.closePath();
    c.fillStyle = PAL2.paper;
    c.fill(field);
    c.save();
    c.clip(field);
    speckle(c, T);
    decals(c, T);
    apron(c, T);
    c.restore();
    frame(c, T);
    c.beginPath();
    c.moveTo(T.LANE.x0, 703);
    c.lineTo(T.LANE.x1, 703);
    rail(c, 3, PAL2.redrock);
    for (const s of T.slings) {
      c.beginPath();
      c.moveTo(s.ax, s.ay);
      c.lineTo(s.cx, s.cy);
      c.lineTo(s.bx, s.by);
      c.closePath();
      c.fillStyle = PAL2.sand;
      c.fill();
    }
    for (const mat of ["wall", "rubber", "post"]) drawRails(c, T, mat);
    for (const g of T.gates) {
      const mx = (g.ax + g.bx) / 2, my = (g.ay + g.by) / 2;
      if (g.solid === false) continue;
      c.beginPath();
      c.moveTo(g.ax, g.ay);
      c.lineTo(g.bx, g.by);
      rail(c, 1.6, PAL2.mustard, 1.6);
      disc(c, g.ax, g.ay, 2.6, PAL2.ink, false);
      const tx = -g.ny, ty = g.nx;
      c.beginPath();
      c.moveTo(mx + g.nx * 15, my + g.ny * 15);
      c.lineTo(mx + g.nx * 7 + tx * 4.5, my + g.ny * 7 + ty * 4.5);
      c.lineTo(mx + g.nx * 7 - tx * 4.5, my + g.ny * 7 - ty * 4.5);
      c.closePath();
      c.fillStyle = PAL2.ink2;
      c.fill();
    }
    return cv;
  }
  function drawBumper(c, b) {
    const k = b.flash > 0 ? b.flash / 12 : 0;
    const R2 = b.r * (1 + 0.07 * k);
    if (k > 0) {
      c.beginPath();
      c.arc(b.x, b.y, R2 + 4 + (1 - k) * 9, 0, TAU3);
      c.strokeStyle = PAL2.paperLight;
      c.globalAlpha = Math.min(1, k * 1.4);
      c.lineWidth = 3;
      c.stroke();
      c.globalAlpha = 1;
    }
    disc(c, b.x, b.y, R2, k > 0.35 ? PAL2.cactusLight : PAL2.cactus, true, 2);
    c.lineCap = "round";
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * TAU3 + 0.31;
      c.beginPath();
      c.moveTo(b.x + Math.cos(a) * 7, b.y + Math.sin(a) * 7);
      c.lineTo(b.x + Math.cos(a) * (R2 - 2.5), b.y + Math.sin(a) * (R2 - 2.5));
      c.strokeStyle = PAL2.cactusDark;
      c.lineWidth = 1.8;
      c.stroke();
      c.beginPath();
      c.arc(b.x + Math.cos(a + 0.16) * (R2 - 5.5), b.y + Math.sin(a + 0.16) * (R2 - 5.5), 1.1, 0, TAU3);
      c.fillStyle = PAL2.paperLight;
      c.fill();
    }
    const pr = 4.3 + 1.5 * k;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU3 + 0.2;
      c.save();
      c.translate(b.x + Math.cos(a) * pr, b.y + Math.sin(a) * pr);
      c.rotate(a);
      c.beginPath();
      c.ellipse(0, 0, 3.6, 2.1, 0, 0, TAU3);
      c.fillStyle = k > 0.3 ? "#fff3c4" : PAL2.mustardLight;
      c.fill();
      c.strokeStyle = PAL2.ink;
      c.lineWidth = 1.2;
      c.stroke();
      c.restore();
    }
    disc(c, b.x, b.y, 3.1, PAL2.terracotta, true, 1.4);
  }
  function drawSling(c, s) {
    const k = s.flash > 0 ? s.flash / 10 : 0;
    const mx = (s.ax + s.bx) / 2 + s.nx * 5 * k, my = (s.ay + s.by) / 2 + s.ny * 5 * k;
    c.beginPath();
    c.moveTo(s.ax, s.ay);
    c.quadraticCurveTo(mx * 2 - (s.ax + s.bx) / 2, my * 2 - (s.ay + s.by) / 2, s.bx, s.by);
    c.lineCap = "round";
    c.strokeStyle = PAL2.ink;
    c.lineWidth = 9;
    c.stroke();
    c.strokeStyle = k > 0.3 ? PAL2.mustardLight : PAL2.terraLight;
    c.lineWidth = 5;
    c.stroke();
  }
  function drawTarget(c, t) {
    const cx2 = (t.ax + t.bx) / 2, cy2 = (t.ay + t.by) / 2;
    const ang = Math.atan2(t.by - t.ay, t.bx - t.ax);
    const len = Math.hypot(t.bx - t.ax, t.by - t.ay) + 2 * t.r;
    let k = 1;
    if (t.down) k = t.flash > 0 ? t.flash / 14 : 0;
    else if (t.flash > 0) k = 1 - t.flash / 14;
    c.save();
    c.translate(cx2, cy2);
    c.rotate(ang);
    if (k <= 0.02) {
      rr2(c, -len / 2, -t.r, len, t.r * 2, 3);
      c.fillStyle = PAL2.sandDark;
      c.fill();
      c.strokeStyle = PAL2.ink2;
      c.lineWidth = 1.5;
      c.stroke();
    } else {
      const h = t.r * 2 * k;
      c.globalAlpha = 0.25;
      c.fillStyle = PAL2.ink;
      rr2(c, -len / 2 + 2, -h / 2 + 2, len, h, 3);
      c.fill();
      c.globalAlpha = 1;
      rr2(c, -len / 2, -h / 2, len, h, 3);
      c.fillStyle = t.flash > 0 && t.down ? PAL2.paperLight : PAL2.redrock;
      c.fill();
      c.strokeStyle = PAL2.ink;
      c.lineWidth = 2;
      c.stroke();
      if (h > 6) {
        c.strokeStyle = PAL2.terracotta;
        c.lineWidth = Math.min(2, h * 0.22);
        c.beginPath();
        c.moveTo(-len / 2 + 4, -h / 4);
        c.lineTo(len / 2 - 4, -h / 4);
        c.stroke();
        c.strokeStyle = PAL2.redrockDark;
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(-len / 2 + 4, h / 5);
        c.lineTo(len / 2 - 4, h / 5);
        c.stroke();
      }
    }
    c.restore();
  }
  function drawSpinner(c, s, a, fast) {
    const x = (s.ax + s.bx) / 2, y = (s.ay + s.by) / 2;
    c.save();
    c.translate(x, y);
    if (fast > 0.05) {
      c.globalAlpha = 0.35 * fast;
      c.beginPath();
      c.arc(0, 0, 15.5, 0, TAU3);
      c.fillStyle = PAL2.paperLight;
      c.fill();
      c.globalAlpha = 1;
    }
    c.lineCap = "round";
    c.lineJoin = "round";
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      for (let i = 0; i <= 10; i++) {
        const u = i / 10, ang = a + k * (TAU3 / 3) + u * 1.7, rad = 1.5 + u * 11;
        const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
        if (i) c.lineTo(px, py);
        else c.moveTo(px, py);
      }
      c.strokeStyle = PAL2.ink;
      c.lineWidth = 5;
      c.stroke();
      c.strokeStyle = PAL2.turq;
      c.lineWidth = 2.2;
      c.stroke();
    }
    c.restore();
  }
  function flipperPath(c, f) {
    const th = Math.acos((f.r0 - f.r1) / f.len);
    c.beginPath();
    c.moveTo(f.r0 * Math.cos(th), f.r0 * Math.sin(th));
    c.lineTo(f.len + f.r1 * Math.cos(th), f.r1 * Math.sin(th));
    c.arc(f.len, 0, f.r1, th, -th, true);
    c.lineTo(f.r0 * Math.cos(th), -f.r0 * Math.sin(th));
    c.arc(0, 0, f.r0, -th, th - TAU3, true);
    c.closePath();
  }
  function drawFlipper(c, f) {
    c.save();
    c.translate(f.px, f.py);
    c.rotate(f.angle);
    const up = Math.cos(f.angle) > 0 ? -1 : 1;
    flipperPath(c, f);
    c.fillStyle = f.held ? PAL2.sunset : PAL2.terracotta;
    c.fill();
    c.lineJoin = "round";
    c.strokeStyle = PAL2.ink;
    c.lineWidth = 2;
    c.stroke();
    c.beginPath();
    c.moveTo(f.r0 * 0.5, up * (f.r0 - 3.6));
    c.lineTo(f.len - 2, up * (f.r1 - 2.6));
    c.strokeStyle = PAL2.terraLight;
    c.lineWidth = 2;
    c.lineCap = "round";
    c.stroke();
    disc(c, 0, 0, 3.6, PAL2.ink, false);
    disc(c, 0, 0, 1.3, PAL2.paperLight, false);
    c.restore();
  }
  function drawPlunger(c, T, p, pullFrac) {
    const cx2 = T.LANE.cx;
    const y = p.y;
    const top = y + 4, bot = 700;
    const coils = 9, amp = 7.5;
    c.beginPath();
    c.moveTo(cx2, top);
    for (let i = 1; i <= coils; i++) c.lineTo(cx2 + (i % 2 ? amp : -amp), top + (bot - top) * (i - 0.5) / coils);
    c.lineTo(cx2, bot);
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = PAL2.ink;
    c.lineWidth = 4.4;
    c.stroke();
    c.strokeStyle = pullFrac > 0.05 ? PAL2.mustard : PAL2.sandLine;
    c.lineWidth = 2;
    c.stroke();
    rr2(c, p.x0 - 3.5, y - 4, p.x1 - p.x0 + 7, 8, 3);
    c.fillStyle = PAL2.terracotta;
    c.fill();
    c.strokeStyle = PAL2.ink;
    c.lineWidth = 2;
    c.stroke();
  }
  function drawBall(c, b, marks) {
    const x = b.x, y = b.y, R2 = BALL_R;
    c.globalAlpha = 0.3;
    c.fillStyle = PAL2.ink;
    c.beginPath();
    c.ellipse(x + 2.5, y + 4, R2 * 0.95, R2 * 0.8, 0, 0, TAU3);
    c.fill();
    c.globalAlpha = 1;
    disc(c, x, y, R2, "#eef0ef", true, 2.2);
    c.lineCap = "round";
    c.beginPath();
    c.arc(x, y, R2 - 3, 10 * DEG, 100 * DEG);
    c.strokeStyle = PAL2.silverDark;
    c.lineWidth = 3.2;
    c.stroke();
    c.beginPath();
    c.arc(x, y, R2 - 3.2, 190 * DEG, 262 * DEG);
    c.strokeStyle = "#ffffff";
    c.lineWidth = 2.2;
    c.stroke();
    c.fillStyle = PAL2.ink2;
    for (const m of marks) {
      if (m[2] < 0.15) continue;
      c.beginPath();
      c.arc(x + m[0] * (R2 - 3), y + m[1] * (R2 - 3), 0.9 + m[2] * 1.2, 0, TAU3);
      c.fill();
    }
  }
  function createArt(T) {
    const still = buildStatic(T);
    const mulLabels = ["2X", "3X", "4X", "5X"];
    function laneInserts(c, g, v) {
      const blink = v.calm || Math.floor(v.t / 12) % 2 === 0;
      const showSkill = g.skill.live || g.phase === "serve" && !g.skill.taken;
      T.lanes.forEach((l, i) => {
        const lit = g.lanes[i];
        disc(c, l.x, l.y, 9, lit ? PAL2.turq : PAL2.paperLight, true, 2);
        if (lit) {
          c.beginPath();
          c.arc(l.x - 2.5, l.y - 2.5, 3, 0, TAU3);
          c.fillStyle = PAL2.turqLight;
          c.fill();
        }
        if (showSkill && g.skill.lane === i) {
          const col = blink ? PAL2.mustard : PAL2.sunset;
          c.beginPath();
          c.moveTo(l.x - 8, l.y - 31);
          c.lineTo(l.x + 8, l.y - 31);
          c.lineTo(l.x, l.y - 17);
          c.closePath();
          c.fillStyle = col;
          c.fill();
          c.strokeStyle = PAL2.ink;
          c.lineWidth = 2;
          c.lineJoin = "round";
          c.stroke();
        }
      });
    }
    function multiplierLamps(c, g) {
      c.font = `bold 11px ${MONO3}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      mulLabels.forEach((s, k) => {
        const x = 168 + k * 38, y = 152, lit = g.mult >= k + 2;
        rr2(c, x - 15, y - 9, 30, 18, 6);
        c.fillStyle = lit ? PAL2.mustard : PAL2.paperLight;
        c.fill();
        c.strokeStyle = PAL2.ink;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = lit ? PAL2.ink : "#9a845c";
        c.fillText(s, x, y + 0.5);
      });
    }
    function orbitArrows(c, g, v) {
      const A = T.ARCH, r = (A.r + ORBIT.r) / 2;
      const lit = g.orbitLit;
      const pulse = Math.floor(v.t / 6) % 3;
      for (let i = 0; i < 4; i++) {
        const phi = ORBIT.a0 + (7 + i * 11) * DEG;
        const x = A.cx + Math.cos(phi) * r, y = A.cy + Math.sin(phi) * r;
        const ang = phi + Math.PI / 2;
        let col = PAL2.sandLine;
        if (lit) col = pulse === i % 3 || pulse === (i + 1) % 3 ? lit === "extra" ? PAL2.mustard : PAL2.turqDark : PAL2.sandLine;
        chevron(c, x, y, ang, 4.4, PAL2.ink, 4.6);
        chevron(c, x, y, ang, 4.4, col, 2.2);
      }
    }
    function saveShield(c, g, v) {
      if (g.save.t <= 0) return;
      const fade = g.save.t < 120 && !v.calm ? Math.floor(v.t / 10) % 2 === 0 ? 1 : 0.25 : 1;
      c.globalAlpha = fade;
      c.beginPath();
      c.moveTo(T.WALL_L + 6, 686);
      c.lineTo(T.LANE.x0 - 10, 686);
      c.lineCap = "round";
      c.strokeStyle = PAL2.ink;
      c.lineWidth = 6;
      c.stroke();
      c.strokeStyle = PAL2.turq;
      c.lineWidth = 2.6;
      c.stroke();
      c.globalAlpha = 1;
    }
    function particles(c, v) {
      for (const p of v.parts) {
        const k = p.life / p.max;
        c.globalAlpha = Math.max(0, Math.min(1, k * 1.3));
        c.fillStyle = p.color;
        if (p.kind === "chip") {
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.rot);
          c.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
          c.restore();
        } else {
          c.beginPath();
          c.arc(p.x, p.y, p.r * (1.4 - k * 0.6), 0, TAU3);
          c.fill();
        }
      }
      c.globalAlpha = 1;
    }
    function trail(c, b, v) {
      if (Math.hypot(b.vx, b.vy) < 450) return;
      const n = v.trail.length / 2;
      for (let i = 0; i < n - 1; i++) {
        c.globalAlpha = 0.1 + 0.09 * i;
        c.fillStyle = PAL2.silverDark;
        c.beginPath();
        c.arc(v.trail[i * 2], v.trail[i * 2 + 1], BALL_R * (0.55 + 0.1 * i), 0, TAU3);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    function bigText(c, text4, cx2, y, sc, color) {
      const w = text4.length * 8 * sc, x = Math.round(cx2 - w / 2);
      drawText(c, text4, x + 3, y + 3, { color: PAL2.ink, scale: sc });
      drawText(c, text4, x, y, { color, scale: sc });
    }
    function hint(c, v) {
      c.font = `bold 11px ${MONO3}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = PAL2.sand;
      const txt = v.touch ? "Hold left or right to flip. Hold to pull, let go to launch." : "Z and / flip.  Hold SPACE, release to launch.";
      c.fillText(txt, 208, 707, 376);
    }
    return {
      still,
      draw(c, g, v) {
        const w = g.world;
        c.drawImage(still, 0, 0);
        c.save();
        if (v.shake > 0.05) c.translate(Math.sin(v.t * 2.9) * v.shake, Math.cos(v.t * 3.7) * v.shake * 0.8);
        laneInserts(c, g, v);
        multiplierLamps(c, g);
        orbitArrows(c, g, v);
        for (const t of w.targets) drawTarget(c, t);
        for (const s of T.spinners) drawSpinner(c, s, v.swirl, Math.min(1, Math.abs(w.spinners[0].omega) / 25));
        for (const b of w.bumpers) drawBumper(c, b);
        for (const s of w.slings) drawSling(c, s);
        drawPlunger(c, T, w.plunger, w.plunger.pull);
        saveShield(c, g, v);
        for (const f of w.flippers) drawFlipper(c, f);
        if (w.ball.active) {
          trail(c, w.ball, v);
          drawBall(c, w.ball, v.marks);
        }
        particles(c, v);
        if (!g.launched && g.phase === "serve") hint(c, v);
        c.restore();
        if (g.tilt.tilted) {
          const on = v.calm || Math.floor(v.t / 24) % 2 === 0;
          c.fillStyle = on ? "rgba(168,64,29,0.30)" : "rgba(168,64,29,0.16)";
          c.fillRect(T.WALL_L, 56, T.WALL_R - T.WALL_L, T.H - 56);
          if (on) bigText(c, "TILT", T.MX, 300, 7, PAL2.flame);
        }
        if (g.phase === "over") {
          c.fillStyle = "rgba(27,20,31,0.55)";
          c.fillRect(T.WALL_L, 56, T.WALL_R - T.WALL_L, T.H - 56);
          bigText(c, "GAME", T.MX, 270, 7, PAL2.paper);
          bigText(c, "OVER", T.MX, 336, 7, PAL2.paper);
        }
      }
    };
  }

  // arcade/games/pinball/strip.js
  var STRIP = { x: 6, y: 3, w: 438, h: 43 };
  var C2 = {
    panel: "#17111a",
    rim: "#2b2118",
    rim2: "#4a3a54",
    dim: "#4a3743",
    amber: "#ffb13b",
    amberDim: "#a8742c",
    hot: "#ffe2a0",
    label: "#cdbb92",
    ok: "#7ad9a8",
    bad: "#ff7a5c",
    paper: "#f1e4c4"
  };
  var PITCH = 3;
  var CELL4 = 8 * PITCH;
  var COLS5 = 17;
  var GX = Math.round((450 - COLS5 * CELL4) / 2);
  var GY = 5;
  var glyphs = /* @__PURE__ */ new Map();
  function glyphOf(ch) {
    let px = glyphs.get(ch);
    if (px) return px;
    const cv = document.createElement("canvas");
    cv.width = 8;
    cv.height = 8;
    const c = cv.getContext("2d", { willReadFrequently: true });
    drawText(c, ch, 0, 0, { color: "#fff", scale: 1 });
    const data = c.getImageData(0, 0, 8, 8).data;
    px = [];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (data[(y * 8 + x) * 4 + 3] > 128) px.push([x, y]);
    glyphs.set(ch, px);
    return px;
  }
  function pixelsOf(str) {
    const out = [];
    [...str.toUpperCase()].forEach((ch, i) => {
      for (const [x, y] of glyphOf(ch)) out.push([x + i * 8, y]);
    });
    return out;
  }
  function dots(c, str, cell, color, r = PITCH * 0.47) {
    const px = pixelsOf(str);
    c.fillStyle = color;
    c.beginPath();
    for (const [x, y] of px) {
      const cx2 = GX + cell * CELL4 + x * PITCH + PITCH / 2, cy2 = GY + y * PITCH + PITCH / 2;
      c.moveTo(cx2 + r, cy2);
      c.arc(cx2, cy2, r, 0, Math.PI * 2);
    }
    c.fill();
  }
  var group = (n) => String(Math.max(0, Math.floor(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  function createStrip() {
    const base = document.createElement("canvas");
    base.width = 450;
    base.height = 50;
    {
      const c = base.getContext("2d");
      c.lineJoin = "round";
      c.fillStyle = C2.rim;
      rr2(c, STRIP.x - 2, STRIP.y - 2, STRIP.w + 4, STRIP.h + 4, 8);
      c.fill();
      c.fillStyle = C2.panel;
      rr2(c, STRIP.x, STRIP.y, STRIP.w, STRIP.h, 6);
      c.fill();
      c.strokeStyle = C2.rim2;
      c.lineWidth = 1;
      rr2(c, STRIP.x + 2.5, STRIP.y + 2.5, STRIP.w - 5, STRIP.h - 5, 4);
      c.stroke();
      c.fillStyle = C2.dim;
      c.beginPath();
      const r = PITCH * 0.36;
      for (let cell = 0; cell < COLS5; cell++) {
        for (let y = 1; y <= 7; y++) for (let x = 1; x <= 5; x++) {
          const cx2 = GX + cell * CELL4 + x * PITCH + PITCH / 2, cy2 = GY + y * PITCH + PITCH / 2;
          c.moveTo(cx2 + r, cy2);
          c.arc(cx2, cy2, r, 0, Math.PI * 2);
        }
      }
      c.fill();
    }
    const live = document.createElement("canvas");
    live.width = 450;
    live.height = 50;
    const lc = live.getContext("2d");
    let lastKey = "";
    function render(s) {
      lc.clearRect(0, 0, 450, 50);
      if (s.power) {
        dots(lc, "POWER", 0, C2.amber);
        const n = 10, x0 = GX + 6 * CELL4 - 2, w = 17, gap = 6;
        for (let i = 0; i < n; i++) {
          const on = (i + 1) / n <= s.power.frac + 1e-6;
          const go = (i + 1) / n >= s.power.min - 1e-6;
          lc.fillStyle = on ? go ? C2.ok : C2.amber : C2.dim;
          rr2(lc, x0 + i * (w + gap), GY + 5, w, 17, 3);
          lc.fill();
        }
      } else if (s.msg) {
        const text4 = s.msg.slice(0, COLS5);
        dots(lc, text4, Math.floor((COLS5 - text4.length) / 2), s.hot ? C2.hot : C2.amber);
      } else {
        const txt = group(s.score);
        dots(lc, txt, Math.floor((COLS5 - txt.length) / 2), C2.amber);
        dots(lc, `X${s.mult}`, COLS5 - 2, s.mult > 1 ? C2.hot : C2.amberDim);
      }
      lc.font = `bold 11px ${MONO3}`;
      lc.textBaseline = "alphabetic";
      const y = STRIP.y + STRIP.h - 3;
      lc.textAlign = "left";
      lc.fillStyle = C2.label;
      lc.fillText(`BALL ${s.ball} OF ${s.balls}${s.extra ? ` +${s.extra}` : ""}`, STRIP.x + 12, y);
      lc.textAlign = "right";
      lc.fillText(`BONUS ${group(s.bonus)}`, STRIP.x + STRIP.w - 12, y);
      lc.textAlign = "center";
      if (s.tilted) {
        lc.fillStyle = C2.bad;
        lc.fillText("TILT", 225, y);
      } else if (s.save > 0) {
        lc.fillStyle = C2.ok;
        lc.fillText(`SAVE ${Math.ceil(s.save / 60)}`, 225, y);
      } else if (s.award) {
        lc.fillStyle = C2.amber;
        lc.fillText(s.award === "extra" ? "EXTRA BALL LIT" : "JACKPOT LIT", 225, y);
      }
    }
    return {
      /** Draw the strip. `s`: score, mult, ball, balls, extra, bonus, msg, hot, save, award, tilted, power. */
      draw(ctx, s) {
        const key = [
          s.score,
          s.mult,
          s.ball,
          s.balls,
          s.extra,
          s.bonus,
          s.msg,
          s.hot,
          Math.ceil(s.save / 60),
          s.award,
          s.tilted,
          s.power ? Math.round(s.power.frac * 40) : "-"
        ].join("|");
        if (key !== lastKey) {
          lastKey = key;
          render(s);
        }
        ctx.drawImage(base, 0, 0);
        ctx.drawImage(live, 0, 0);
      }
    };
  }

  // arcade/games/pinball/sfx.js
  function createSfx2(audio2) {
    const BUMPER_PITCH = [1, 1.122, 1.26];
    const LANE_NOTE = [659, 784, 988];
    return {
      flip() {
        audio2.play("pb-flip", (h) => {
          h.tone({ f: 170, slideTo: 70, dur: 0.06, type: "triangle", vol: 0.07 });
          h.noise({ dur: 0.03, vol: 0.025, filterFrom: 1600, filterTo: 300 });
        });
      },
      bumper(i = 0) {
        const k = BUMPER_PITCH[i % 3];
        audio2.play("pb-bumper", (h) => {
          h.tone({ f: 420 * k, slideTo: 760 * k, dur: 0.07, type: "square", vol: 0.045 });
          h.tone({ f: 880 * k, dur: 0.05, type: "triangle", vol: 0.03, at: 0.012 });
        });
      },
      sling() {
        audio2.play("pb-sling", (h) => {
          h.noise({ dur: 0.06, vol: 0.045, filterFrom: 3e3, filterTo: 600 });
          h.tone({ f: 280, slideTo: 150, dur: 0.07, type: "sawtooth", vol: 0.035 });
        });
      },
      spin() {
        audio2.play("pb-spin", (h) => h.tone({ f: 1500, dur: 0.018, type: "square", vol: 0.014 }));
      },
      target() {
        audio2.play("pb-target", (h) => {
          h.noise({ dur: 0.07, vol: 0.055, filterFrom: 1800, filterTo: 200 });
          h.tone({ f: 210, slideTo: 110, dur: 0.09, type: "triangle", vol: 0.05 });
        });
      },
      bank() {
        audio2.play("pb-bank", (h) => h.seq([
          { f: 523, vol: 0.05, type: "triangle" },
          { f: 659, vol: 0.05, type: "triangle" },
          { f: 784, vol: 0.05, type: "triangle" },
          { f: 1047, vol: 0.06, type: "triangle", dur: 0.18 }
        ], 0.07));
      },
      lane(i = 0, fresh = true) {
        audio2.play("pb-lane", (h) => {
          h.tone({ f: LANE_NOTE[i % 3], dur: 0.08, type: "sine", vol: fresh ? 0.05 : 0.025 });
          if (fresh) h.tone({ f: LANE_NOTE[i % 3] * 2, dur: 0.06, type: "triangle", vol: 0.025, at: 0.04 });
        });
      },
      laneSet() {
        audio2.play("pb-laneset", (h) => h.seq([
          { f: 784, vol: 0.05 },
          { f: 988, vol: 0.05 },
          { f: 1175, vol: 0.05 },
          { f: 1568, vol: 0.06, dur: 0.16 }
        ], 0.06));
      },
      launch() {
        audio2.play("pb-launch", (h) => {
          h.noise({ dur: 0.22, vol: 0.05, filterFrom: 500, filterTo: 2600 });
          h.tone({ f: 90, slideTo: 260, dur: 0.18, type: "sawtooth", vol: 0.035 });
        });
      },
      gate() {
        audio2.play("pb-gate", (h) => h.tone({ f: 740, slideTo: 520, dur: 0.05, type: "triangle", vol: 0.03 }));
      },
      orbit() {
        audio2.play("pb-orbit", (h) => h.tone({ f: 440, slideTo: 1320, dur: 0.22, type: "triangle", vol: 0.045 }));
      },
      orbitTop() {
        audio2.play("pb-orbit-top", (h) => h.seq([{ f: 880, vol: 0.05, type: "triangle" }, { f: 1320, vol: 0.05, type: "triangle", dur: 0.14 }], 0.06));
      },
      drain() {
        audio2.play("pb-drain", (h) => {
          h.tone({ f: 330, slideTo: 55, dur: 0.55, type: "sawtooth", vol: 0.05 });
          h.noise({ dur: 0.3, vol: 0.035, filterFrom: 1400, filterTo: 80 });
        });
      },
      saved() {
        audio2.play("pb-saved", (h) => h.seq([
          { f: 523, vol: 0.05 },
          { f: 659, vol: 0.05 },
          { f: 784, vol: 0.05 },
          { f: 1047, vol: 0.06, dur: 0.18 }
        ], 0.07));
      },
      skill() {
        audio2.play("pb-skill", (h) => h.seq([
          { f: 988, vol: 0.055 },
          { f: 1319, vol: 0.055 },
          { f: 1568, vol: 0.055 },
          { f: 1976, vol: 0.06 },
          { f: 2637, vol: 0.06, dur: 0.22 }
        ], 0.06));
      },
      extra() {
        audio2.play("pb-extra", (h) => h.seq([
          { f: 659, vol: 0.055 },
          { f: 784, vol: 0.055 },
          { f: 988, vol: 0.055 },
          { f: 1319, vol: 0.055 },
          { f: 988, vol: 0.05 },
          { f: 1319, vol: 0.06 },
          { f: 1760, vol: 0.065, dur: 0.26 }
        ], 0.07));
      },
      jackpot() {
        audio2.play("pb-jackpot", (h) => h.seq([
          { f: 523, vol: 0.05 },
          { f: 659, vol: 0.05 },
          { f: 784, vol: 0.05 },
          { f: 1047, vol: 0.055 },
          { f: 1319, vol: 0.055 },
          { f: 1568, vol: 0.06 },
          { f: 2093, vol: 0.065, dur: 0.3 }
        ], 0.06));
      },
      tilt() {
        audio2.play("pb-tilt", (h) => {
          h.tone({ f: 75, dur: 0.55, type: "sawtooth", vol: 0.06 });
          h.tone({ f: 56, dur: 0.55, type: "square", vol: 0.04 });
        });
      },
      warn() {
        audio2.play("pb-warn", (h) => h.seq([{ f: 196, vol: 0.06, type: "square" }, null, { f: 196, vol: 0.06, type: "square" }], 0.09));
      },
      nudge() {
        audio2.play("pb-nudge", (h) => h.noise({ dur: 0.06, vol: 0.04, filterFrom: 700, filterTo: 150 }));
      },
      wall(speed = 300) {
        const vol = Math.min(0.03, 4e-3 + speed / 4e4);
        audio2.play("pb-wall", (h) => h.noise({ dur: 0.02, vol, filterFrom: 2400, filterTo: 700 }));
      },
      bonusTick() {
        audio2.play("pb-bonus", (h) => h.tone({ f: 880, dur: 0.02, type: "square", vol: 0.018 }));
      },
      serve() {
        audio2.play("pb-serve", (h) => h.tone({ f: 520, slideTo: 640, dur: 0.04, type: "triangle", vol: 0.03 }));
      },
      over() {
        audio2.play("pb-over", (h) => h.seq([
          { f: 659, vol: 0.055 },
          { f: 523, vol: 0.055 },
          { f: 392, vol: 0.055 },
          { f: 262, vol: 0.06, dur: 0.3 }
        ], 0.12));
      }
    };
  }

  // arcade/games/pinball.js
  var LEFT = ["ArrowLeft", "z", "Z"];
  var RIGHT = ["ArrowRight", "/", "?"];
  var PLUNGE = [" ", "Spacebar", "ArrowDown"];
  var TAU4 = Math.PI * 2;
  var MARKS = [[0.577, 0.577, 0.577], [-0.577, -0.577, 0.577], [-0.577, 0.577, -0.577], [0.577, -0.577, -0.577]];
  var pinball_default = {
    id: "PINBALL",
    title: "Dust Devil Pinball",
    mode: "tall",
    ownHud: true,
    start(env) {
      const { ctx, W: W4, input: input2, audio: audio2 } = env;
      const rng = env.debug ? mulberry326(53335) : Math.random;
      const fxRng = env.debug ? mulberry326(24301) : Math.random;
      const calm = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const g = createGame({ rng });
      const art = createArt(TABLE);
      const strip = createStrip();
      const sfx = createSfx2(audio2);
      const touches = input2.trackTouches();
      const latch = { L: false, R: false, plunger: false, nudge: false };
      const dbg = { L: false, R: false, plunger: false, nudge: false };
      const hold = { L: 0, R: 0 };
      input2.onKeyDown((e) => {
        if (e.key === "/" || e.key === "?") e.preventDefault();
        if (e.repeat) return;
        if (LEFT.includes(e.key)) latch.L = true;
        else if (RIGHT.includes(e.key)) latch.R = true;
        else if (PLUNGE.includes(e.key)) latch.plunger = true;
        else if (e.key === "ArrowUp") latch.nudge = true;
      });
      const anyHeld = (keys) => keys.some((k) => input2.held(k));
      const view = {
        t: 0,
        shake: 0,
        touch: false,
        calm,
        swirl: 0,
        trail: [],
        parts: [],
        marks: MARKS.map((m) => m.slice())
      };
      let lastScore = -1;
      let spinCount = 0;
      let reported = false;
      function readInput() {
        let left = anyHeld(LEFT) || latch.L || dbg.L;
        let right = anyHeld(RIGHT) || latch.R || dbg.R;
        let plunger = anyHeld(PLUNGE) || latch.plunger || dbg.plunger;
        const nudge2 = latch.nudge || dbg.nudge;
        latch.L = latch.R = latch.plunger = latch.nudge = false;
        dbg.nudge = false;
        if (touches.size > 0) {
          view.touch = true;
          if (g.phase === "serve" && ballOnPlunger(g.world)) {
            plunger = true;
          } else {
            let tl = false, tr = false;
            for (const t of touches.values()) {
              if (t.x < W4 / 2) tl = true;
              else tr = true;
            }
            if (tl) hold.L = 4;
            if (tr) hold.R = 4;
          }
        }
        if (hold.L > 0) {
          hold.L--;
          left = true;
        }
        if (hold.R > 0) {
          hold.R--;
          right = true;
        }
        return { left, right, plunger, nudge: nudge2 };
      }
      function puff(x, y, n, color, speed = 1.6, r = 3) {
        for (let i = 0; i < n && view.parts.length < 90; i++) {
          const a = i / n * TAU4 + fxRng() * 0.8;
          const s = speed * (0.5 + fxRng() * 0.7);
          const life = 16 + Math.floor(fxRng() * 12);
          view.parts.push({ kind: "puff", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, r: r * (0.7 + fxRng() * 0.6), color });
        }
      }
      function chips(x, y, n, color) {
        for (let i = 0; i < n && view.parts.length < 90; i++) {
          const a = -Math.PI / 2 + (fxRng() - 0.5) * 2.4;
          const s = 1.2 + fxRng() * 2.2;
          const life = 26 + Math.floor(fxRng() * 14);
          view.parts.push({ kind: "chip", x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, r: 2 + fxRng() * 1.6, color, rot: fxRng() * TAU4, vrot: (fxRng() - 0.5) * 0.5 });
        }
      }
      function confetti(x, y, n) {
        const cols = [PAL2.mustard, PAL2.turq, PAL2.terracotta, PAL2.paperLight, PAL2.sage];
        for (let i = 0; i < n; i++) chips(x, y, 1, cols[i % cols.length]);
      }
      function shake(amount) {
        if (!calm) view.shake = Math.max(view.shake, amount);
      }
      function react() {
        const w = g.world;
        for (const c of g.cues) {
          switch (c.t) {
            case "flip":
              sfx.flip();
              break;
            case "bumper": {
              sfx.bumper(c.i);
              shake(1.3);
              const b = w.bumpers[c.i];
              puff(b.x, b.y, 7, PAL2.paperLight, 1.8, 3.2);
              break;
            }
            case "sling": {
              sfx.sling();
              shake(1.1);
              const s = w.slings[c.i];
              puff((s.ax + s.bx) / 2 + s.nx * 6, (s.ay + s.by) / 2 + s.ny * 6, 4, PAL2.sand, 1.5, 2.6);
              break;
            }
            case "spin":
              if ((spinCount++ & 1) === 0) sfx.spin();
              break;
            case "target": {
              sfx.target();
              const t = w.targets[c.i];
              chips((t.ax + t.bx) / 2, (t.ay + t.by) / 2, 6, PAL2.redrock);
              break;
            }
            case "bank":
              sfx.bank();
              confetti(358, 340, 10);
              break;
            case "lane":
              sfx.lane(c.i, c.fresh);
              break;
            case "laneSet":
              sfx.laneSet();
              confetti(225, 130, 10);
              break;
            case "launch":
              sfx.launch();
              break;
            case "gate":
              sfx.gate();
              break;
            case "orbit":
              sfx.orbit();
              break;
            case "orbitTop":
              sfx.orbitTop();
              break;
            case "drain":
              sfx.drain();
              break;
            case "saved":
              sfx.saved();
              break;
            case "skill":
              sfx.skill();
              confetti(225, 120, 16);
              break;
            case "extra":
              sfx.extra();
              confetti(225, 300, 18);
              break;
            case "jackpot":
              sfx.jackpot();
              confetti(225, 300, 18);
              break;
            case "tilt":
              sfx.tilt();
              shake(5);
              break;
            case "warn":
              sfx.warn();
              shake(3);
              break;
            case "nudge":
              sfx.nudge();
              shake(3.5);
              break;
            case "wall":
              if (g.tick % 3 === 0) sfx.wall(c.speed);
              break;
            case "bonusTick":
              sfx.bonusTick();
              break;
            case "serve":
              if (!c.first) sfx.serve();
              break;
            case "over":
              sfx.over();
              break;
            default:
              break;
          }
        }
      }
      function rollBall() {
        const b = g.world.ball;
        if (!b.active) return;
        const sp = Math.hypot(b.vx, b.vy);
        if (sp < 2) return;
        const ang = Math.min(0.6, sp / 60 / BALL_R);
        const ax = -b.vy / sp, ay = b.vx / sp;
        const cs = Math.cos(ang), sn = Math.sin(ang);
        for (const m of view.marks) {
          const [x, y, z] = m;
          const dot = ax * x + ay * y;
          m[0] = x * cs + ay * z * sn + ax * dot * (1 - cs);
          m[1] = y * cs - ax * z * sn + ay * dot * (1 - cs);
          m[2] = z * cs + (ax * y - ay * x) * sn;
        }
      }
      function stepView() {
        view.t++;
        view.shake *= 0.86;
        const sp = g.world.spinners[0];
        view.swirl += 0.03 + Math.max(-0.5, Math.min(0.5, sp.omega / 60));
        for (let i = view.parts.length - 1; i >= 0; i--) {
          const p = view.parts[i];
          p.x += p.vx;
          p.y += p.vy;
          if (p.kind === "chip") {
            p.vy += 0.13;
            p.rot += p.vrot;
          } else {
            p.vx *= 0.93;
            p.vy *= 0.93;
          }
          if (--p.life <= 0) view.parts.splice(i, 1);
        }
        rollBall();
        const b = g.world.ball;
        if (b.active) {
          view.trail.push(b.x, b.y);
          if (view.trail.length > 8) view.trail.splice(0, 2);
        } else view.trail.length = 0;
      }
      function stripState() {
        const m = g.msg;
        const plunger = g.world.plunger;
        const pulling = g.phase === "serve" && plunger.state === "pulling" && plunger.pull > 0.04;
        return {
          score: g.score,
          mult: g.mult,
          ball: g.ball,
          balls: g.ballsTotal,
          extra: g.extra,
          bonus: g.phase === "bonus" || g.phase === "drained" ? Math.max(0, g.count.total - g.count.shown) : g.bonus,
          msg: m ? m.text : null,
          hot: m ? calm ? true : g.tick - m.born < 36 && Math.floor((g.tick - m.born) / 9) % 2 === 0 : false,
          save: g.save.t,
          award: g.orbitLit,
          tilted: g.tilt.tilted,
          power: pulling ? { frac: plunger.pull, min: PLUNGE_MIN } : null
        };
      }
      if (env.debug) {
        env.expose({
          get ball() {
            const b = g.world.ball;
            return { x: b.x, y: b.y, vx: b.vx, vy: b.vy, active: b.active, inLane: b.inLane };
          },
          get flippers() {
            const f = g.world.flippers;
            return { L: f[0].angle, R: f[1].angle, held: { L: f[0].held, R: f[1].held } };
          },
          get score() {
            return g.score;
          },
          get ballNumber() {
            return g.ball;
          },
          get ballsLeft() {
            return g.ballsTotal - g.ball + g.extra;
          },
          get lanes() {
            return g.lanes.slice();
          },
          get skillLane() {
            return g.skill.lane;
          },
          get skillLive() {
            return g.skill.live;
          },
          get targets() {
            return g.world.targets.map((t) => t.down);
          },
          get tiltWarnings() {
            return g.tilt.warnings;
          },
          get tilted() {
            return g.tilt.tilted;
          },
          get ballSave() {
            return g.save.t;
          },
          get multiplier() {
            return g.mult;
          },
          get bonus() {
            return g.bonus;
          },
          get orbitLit() {
            return g.orbitLit;
          },
          get phase() {
            return g.phase;
          },
          get plunger() {
            return { pull: g.world.plunger.pull, state: g.world.plunger.state };
          },
          get stats() {
            return { ...g.stats };
          },
          get message() {
            return g.msg ? g.msg.text : null;
          },
          get game() {
            return g;
          }
        });
        env.exposeActions({
          /** Put the ball anywhere on the table, in play. */
          placeBall(x, y, vx = 0, vy = 0) {
            g.debugPlace(x, y, vx, vy);
            return true;
          },
          /** Hold (down true) or release a flipper, 'L' or 'R', on top of the real keys. */
          flip(side, down = true) {
            dbg[side === "R" ? "R" : "L"] = !!down;
            return true;
          },
          /** Fire the plunger at once with this pull, 0 to 1. Only while the ball is on it. */
          launch(power = 1) {
            if (!(g.phase === "serve" && ballOnPlunger(g.world))) return false;
            launch(g.world, power);
            return true;
          },
          /** Pull the plunger (down true) or let go. */
          plunge(down = true) {
            dbg.plunger = !!down;
            return true;
          },
          /** Lose the ball now. */
          drain() {
            g.debugPlace(208, 735, 0, 0);
            return true;
          },
          nudge() {
            dbg.nudge = true;
            return true;
          },
          /** Pretend the ball hit drop target i / rolled top lane i. */
          hitTarget(i) {
            g.world.targets[i].down = true;
            g.dispatch({ type: "target", i, speed: 300 });
            return true;
          },
          lane(i) {
            g.dispatch({ type: "lane", i });
            return true;
          }
        });
      }
      return {
        tick() {
          g.update(readInput());
          react();
          stepView();
          if (g.score !== lastScore) {
            lastScore = g.score;
            env.onScore(g.score);
          }
          art.draw(ctx, g, view);
          strip.draw(ctx, stripState());
          if (g.finished && !reported) {
            reported = true;
            env.onGameOver(g.score);
          }
        }
      };
    }
  };

  // arcade/games/mesa/physics.js
  var DT2 = 1 / 60;
  var LEFT2 = 1;
  var MAIN = 2;
  var RIGHT2 = 4;
  var FLYING = 0;
  var LANDED = 1;
  var CRASHED = 2;
  var LOST = 3;
  var PHYS2 = {
    gravity: 48,
    // px/s^2, always pulling down
    thrust: 118,
    // px/s^2 along the lander's up axis while the main engine burns
    torque: 5,
    // rad/s^2 from a side thruster
    sidePush: 6,
    // px/s^2 sideways shove from a side thruster
    spinDamp: 1.2,
    // per second: the attitude jets bleed off spin
    maxSpin: 3,
    // rad/s
    fuelMain: 0.07,
    // share of a full tank burned per second of main engine
    fuelSide: 0.012
    // same, per side thruster
  };
  var BODY = {
    foot: { x: 16, y: 15 },
    // the two feet sit at (-16, 15) and (16, 15)
    hull: [[-11, -14], [11, -14], [-11, 8], [11, 8]],
    // hull corners: any touch is a crash
    reach: 24
    // farther than any body point from the center
  };
  var LIMITS = {
    vy: 40,
    // px/s straight down
    vx: 24,
    // px/s sideways
    tilt: 0.22,
    // rad (about 12.6 degrees)
    spin: 1.1
    // rad/s
  };
  var OUT_SIDE = 24;
  var OUT_TOP = 150;
  function makeTerrain(spec = {}) {
    const W4 = spec.W ?? 800;
    const H3 = spec.H ?? 500;
    const floor = spec.floor ?? 440;
    const mesas = (spec.mesas ?? []).map((m) => ({ lean: 0.16, ...m }));
    const h = new Float64Array(W4 + 2).fill(floor);
    for (const m of mesas) {
      const half = m.topW / 2;
      const reach = half + (floor - m.top) * m.lean;
      const x0 = Math.max(0, Math.floor(m.cx - reach));
      const x1 = Math.min(W4 + 1, Math.ceil(m.cx + reach));
      for (let x = x0; x <= x1; x++) {
        const d = Math.abs(x - m.cx);
        const y = d <= half ? m.top : m.top + (d - half) / m.lean;
        if (y < h[x]) h[x] = y;
      }
    }
    const padMesa = mesas[spec.padOn ?? 0];
    if (!padMesa) throw new Error("makeTerrain needs a mesa for the pad");
    const width = spec.padWidth ?? 96;
    const cx2 = padMesa.cx + (spec.padOffset ?? 0);
    if (width > padMesa.topW) throw new Error("the pad is wider than its mesa");
    const pad = { x0: cx2 - width / 2, x1: cx2 + width / 2, cx: cx2, y: padMesa.top, width };
    let topY = floor;
    for (let x = 0; x <= W4; x++) if (h[x] < topY) topY = h[x];
    return { W: W4, H: H3, floor, h, topY, pad, mesas };
  }
  function surfaceAt(t, x) {
    if (x <= 0) return t.h[0];
    if (x >= t.W) return t.h[t.W];
    const i = x | 0;
    const f = x - i;
    const a = t.h[i];
    return a + (t.h[i + 1] - a) * f;
  }
  function makeLander(init = {}) {
    return {
      x: init.x ?? 0,
      y: init.y ?? 0,
      vx: init.vx ?? 0,
      vy: init.vy ?? 0,
      a: init.a ?? 0,
      // tilt in rad: 0 upright, positive leans the nose to the right
      w: init.w ?? 0,
      // spin in rad/s, positive turns clockwise
      fuel: init.fuel ?? 1,
      burn: 0,
      // fuel used so far, in tanks
      t: 0,
      // ticks flown
      fire: 0,
      // which engines fired on the last tick (LEFT | MAIN | RIGHT)
      status: FLYING,
      cause: "",
      // why it crashed: wall, offpad, fast, slide, tilt, spin
      impact: { vx: 0, vy: 0, a: 0, w: 0, dx: 0, speed: 0 }
    };
  }
  function resetLander(s, init = {}) {
    s.x = init.x ?? 0;
    s.y = init.y ?? 0;
    s.vx = init.vx ?? 0;
    s.vy = init.vy ?? 0;
    s.a = init.a ?? 0;
    s.w = init.w ?? 0;
    s.fuel = init.fuel ?? 1;
    s.burn = 0;
    s.t = 0;
    s.fire = 0;
    s.status = FLYING;
    s.cause = "";
    return s;
  }
  function altitude(s, t) {
    return t.pad.y - (s.y + BODY.foot.y * Math.cos(s.a));
  }
  function stepLander(s, ctl, t, wind = 0) {
    if (s.status !== FLYING) return s.status;
    const sin = Math.sin(s.a);
    const cos = Math.cos(s.a);
    let ax = wind;
    let ay = PHYS2.gravity;
    let alpha = 0;
    let fire = 0;
    if (s.fuel > 0) {
      let used = 0;
      if (ctl & MAIN) {
        ax += PHYS2.thrust * sin;
        ay -= PHYS2.thrust * cos;
        fire |= MAIN;
        used += PHYS2.fuelMain;
      }
      if (ctl & LEFT2) {
        alpha -= PHYS2.torque;
        ax -= PHYS2.sidePush * cos;
        ay -= PHYS2.sidePush * sin;
        fire |= LEFT2;
        used += PHYS2.fuelSide;
      }
      if (ctl & RIGHT2) {
        alpha += PHYS2.torque;
        ax += PHYS2.sidePush * cos;
        ay += PHYS2.sidePush * sin;
        fire |= RIGHT2;
        used += PHYS2.fuelSide;
      }
      if (used > 0) {
        used *= DT2;
        s.burn += used;
        s.fuel -= used;
        if (s.fuel < 0) s.fuel = 0;
      }
    }
    s.fire = fire;
    s.x += s.vx * DT2 + 0.5 * ax * DT2 * DT2;
    s.y += s.vy * DT2 + 0.5 * ay * DT2 * DT2;
    s.vx += ax * DT2;
    s.vy += ay * DT2;
    s.a += s.w * DT2 + 0.5 * alpha * DT2 * DT2;
    s.w += alpha * DT2;
    s.w -= s.w * PHYS2.spinDamp * DT2;
    if (s.w > PHYS2.maxSpin) s.w = PHYS2.maxSpin;
    else if (s.w < -PHYS2.maxSpin) s.w = -PHYS2.maxSpin;
    if (s.a > Math.PI) s.a -= 2 * Math.PI;
    else if (s.a < -Math.PI) s.a += 2 * Math.PI;
    s.t++;
    if (s.x < -OUT_SIDE || s.x > t.W + OUT_SIDE || s.y < -OUT_TOP) {
      s.status = LOST;
      return LOST;
    }
    if (s.y + BODY.reach < t.topY) return FLYING;
    return touch(s, t);
  }
  function steep(t, x) {
    return Math.abs(surfaceAt(t, x + 3) - surfaceAt(t, x - 3)) > 12;
  }
  function touch(s, t) {
    const sin = Math.sin(s.a);
    const cos = Math.cos(s.a);
    const fx2 = BODY.foot.x;
    const fy = BODY.foot.y;
    const lx = s.x - fx2 * cos - fy * sin;
    const ly = s.y - fx2 * sin + fy * cos;
    const rx = s.x + fx2 * cos - fy * sin;
    const ry = s.y + fx2 * sin + fy * cos;
    const leftIn = ly >= surfaceAt(t, lx);
    const rightIn = ry >= surfaceAt(t, rx);
    const feetIn = leftIn || rightIn;
    let hullIn = false;
    const hull = BODY.hull;
    for (let i = 0; i < hull.length; i++) {
      const bx = hull[i][0];
      const by = hull[i][1];
      const px = s.x + bx * cos - by * sin;
      const py = s.y + bx * sin + by * cos;
      if (py >= surfaceAt(t, px)) {
        hullIn = true;
        break;
      }
    }
    if (!feetIn && !hullIn) return FLYING;
    const im = s.impact;
    im.vx = s.vx;
    im.vy = s.vy;
    im.a = s.a;
    im.w = s.w;
    im.dx = s.x - t.pad.cx;
    im.speed = Math.hypot(s.vx, s.vy);
    const pad = t.pad;
    const lo = Math.min(lx, rx);
    const hi = Math.max(lx, rx);
    const onWall = leftIn && steep(t, lx) || rightIn && steep(t, rx);
    let cause = "";
    if (hullIn || onWall) cause = "wall";
    else if (lo < pad.x0 - 1 || hi > pad.x1 + 1) cause = "offpad";
    else if (s.vy > LIMITS.vy) cause = "fast";
    else if (Math.abs(s.vx) > LIMITS.vx) cause = "slide";
    else if (Math.abs(s.a) > LIMITS.tilt) cause = "tilt";
    else if (Math.abs(s.w) > LIMITS.spin) cause = "spin";
    s.fire = 0;
    if (cause) {
      s.status = CRASHED;
      s.cause = cause;
      s.vx = 0;
      s.vy = 0;
      s.w = 0;
      return CRASHED;
    }
    s.status = LANDED;
    s.cause = "";
    s.vx = 0;
    s.vy = 0;
    s.w = 0;
    s.a = 0;
    s.y = pad.y - fy;
    return LANDED;
  }

  // arcade/games/mesa/rng.js
  function mulberry327(seed) {
    let a = seed >>> 0;
    return function rng() {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hashSeed2(a, b) {
    let h = (Math.imul(a >>> 0, 2654435761) ^ Math.imul((b >>> 0) + 2135587861, 2246822507)) >>> 0;
    h = Math.imul(h ^ h >>> 16, 2246822507) >>> 0;
    h = Math.imul(h ^ h >>> 13, 3266489909) >>> 0;
    return (h ^ h >>> 16) >>> 0;
  }
  function gaussian2(rng) {
    let u = 0;
    while (u === 0) u = rng();
    const v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  // arcade/games/mesa/levels.js
  var SCREEN = { W: 800, H: 500, floor: 440 };
  var LANDERS = 3;
  var LEAN = 0.16;
  var padWidthFor = (n) => Math.max(54, 120 - 9 * (n - 1));
  var tankFor = (n) => n <= 3 ? 1 : Math.max(0.65, 1 - 0.05 * (n - 3));
  var windFor = (n) => n < 3 ? 0 : Math.min(8, n);
  var reachOf = (m) => m.topW / 2 + (SCREEN.floor - m.top) * LEAN;
  function levelSpec2(n) {
    const rng = mulberry327(hashSeed2(n, 19781));
    const padWidth = padWidthFor(n);
    const mesas = [];
    let start;
    if (n === 1) {
      mesas.push({ cx: 560, top: 312, topW: padWidth + 74 });
      mesas.push({ cx: 160, top: 368, topW: 130 });
      mesas.push({ cx: 372, top: 402, topW: 58 });
      start = { x: 330, y: 112, vx: 10, vy: 0, a: 0 };
    } else {
      const side = rng() < 0.5 ? -1 : 1;
      const padCx = Math.round(side > 0 ? 470 + rng() * 190 : 140 + rng() * 190);
      const padTop = Math.round(272 + rng() * 78);
      const margin = 14 + rng() * 24;
      mesas.push({ cx: padCx, top: padTop, topW: Math.round(padWidth + margin * 2) });
      const want = 3 + (n >= 4 ? 1 : 0) + (n >= 7 ? 1 : 0);
      for (let tries = 0; mesas.length < want && tries < 300; tries++) {
        const topW = Math.round(50 + rng() * 80);
        const cx2 = Math.round(60 + rng() * 680);
        const tall = Math.abs(cx2 - padCx) > 270 && rng() < 0.5;
        const top = Math.round(tall ? 195 + rng() * (padTop - 215) : padTop + 28 + rng() * (402 - padTop - 28));
        const m = { cx: cx2, top, topW };
        if (mesas.every((o) => Math.abs(o.cx - m.cx) >= reachOf(o) + reachOf(m) + 16)) mesas.push(m);
      }
      const dist = 220 + rng() * 160;
      start = {
        x: Math.round(Math.max(60, Math.min(740, padCx - side * dist))),
        y: Math.round(100 + rng() * 40),
        vx: Math.round((rng() - 0.5) * 40),
        vy: Math.round(rng() * 16),
        a: +((rng() - 0.5) * 0.2).toFixed(2)
      };
    }
    return {
      n,
      padWidth,
      mesas,
      start,
      tank: tankFor(n),
      wind: { amp: windFor(n), w1: 0.45 + rng() * 0.25, p1: rng() * 6.283, w2: 1.1 + rng() * 0.6, p2: rng() * 6.283 },
      sceneSeed: hashSeed2(n, 23785)
    };
  }
  function buildLevel(n) {
    const spec = levelSpec2(n);
    const terrain = makeTerrain({
      W: SCREEN.W,
      H: SCREEN.H,
      floor: SCREEN.floor,
      mesas: spec.mesas,
      padOn: 0,
      padWidth: spec.padWidth
    });
    return { ...spec, terrain };
  }
  function windAt(spec, tick) {
    const w = spec.wind;
    if (!w.amp) return 0;
    const t = tick / 60;
    const ramp = Math.min(1, t / 2);
    return ramp * w.amp * (0.65 * Math.sin(t * w.w1 + w.p1) + 0.35 * Math.sin(t * w.w2 + w.p2));
  }
  function scoreLanding(level, lander, terrain) {
    const im = lander.impact;
    const soft = Math.round(100 * (1 - Math.min(1, Math.max(0, im.vy) / LIMITS.vy)));
    const room = Math.max(1, terrain.pad.width / 2 + 1 - BODY.foot.x);
    const aim = Math.round(100 * (1 - Math.min(1, Math.abs(im.dx) / room)));
    const fuel = Math.round(100 * Math.max(0, Math.min(1, lander.fuel)));
    const base = 100 * level;
    return { base, soft, aim, fuel, total: base + soft + aim + fuel };
  }

  // arcade/games/mesa/art.js
  var TAU5 = Math.PI * 2;
  var PAL3 = {
    ink: "#2b2118",
    ink2: "#4a3a30",
    paper: "#f1e4c4",
    paperHi: "#f8f0da",
    sand: "#e8d5b0",
    sandDark: "#d6bf93",
    sandLine: "#c4a977",
    sage: "#9fb08a",
    sageDark: "#6f8560",
    sageLight: "#c3d0aa",
    cactus: "#7f9c63",
    rock: "#c0603c",
    rockDark: "#a94b2b",
    rockShade: "#8f3b22",
    rockCap: "#e3c79b",
    redrock: "#a8401d",
    mustard: "#dcae45",
    turq: "#3fa7a0",
    turqDark: "#1f7a6e",
    turqLight: "#a5d8d0",
    sunset: "#e8793a",
    crash: "#c8402a",
    sky: ["#c98f86", "#d89d88", "#e6b194", "#efc59f", "#f4d7ad"],
    sun: "#f8e2ae",
    butte: "#cf8a63"
  };
  var FONT = {
    ui: 'Archivo, "Helvetica Neue", Arial, sans-serif',
    num: '"Martian Mono", ui-monospace, Menlo, Consolas, monospace'
  };
  function makeCanvas2(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.ceil(w);
    c.height = Math.ceil(h);
    return c;
  }
  function hex2(c) {
    const n = parseInt(c.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function mix2(a, b, t) {
    const A = hex2(a);
    const B = hex2(b);
    return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
  }
  function text3(ctx, str, x, y, { size = 14, weight = 600, color = PAL3.ink, align = "left", font = FONT.ui, maxW } = {}) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "alphabetic";
    if (maxW) ctx.fillText(str, x, y, maxW);
    else ctx.fillText(str, x, y);
  }
  function roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function chip(c, x, y, w, h, { fill = PAL3.paper, border = PAL3.ink, bw = 2, r = 6, alpha = 1 } = {}) {
    c.globalAlpha = alpha;
    roundRectPath(c, x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = bw;
    c.strokeStyle = border;
    c.stroke();
    c.globalAlpha = 1;
  }
  function arrow(c, x, y, dir, s, color) {
    c.beginPath();
    if (dir === "up") {
      c.moveTo(x, y - s);
      c.lineTo(x + s, y + s * 0.7);
      c.lineTo(x - s, y + s * 0.7);
    } else if (dir === "down") {
      c.moveTo(x, y + s);
      c.lineTo(x + s, y - s * 0.7);
      c.lineTo(x - s, y - s * 0.7);
    } else if (dir === "left") {
      c.moveTo(x - s, y);
      c.lineTo(x + s * 0.7, y - s);
      c.lineTo(x + s * 0.7, y + s);
    } else {
      c.moveTo(x + s, y);
      c.lineTo(x - s * 0.7, y - s);
      c.lineTo(x - s * 0.7, y + s);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  function inkStyle2(c, w = 1.5) {
    c.lineWidth = w;
    c.strokeStyle = PAL3.ink;
    c.lineJoin = "round";
    c.lineCap = "round";
  }
  function drawLander(c, x, y, a, fire, tick, alpha = 1) {
    c.save();
    c.globalAlpha = alpha;
    c.translate(x, y);
    c.rotate(a);
    c.lineJoin = "round";
    c.lineCap = "round";
    const flick = tick % 4 / 4;
    if (fire & MAIN) {
      const len = 21 + 10 * Math.abs(Math.sin(tick * 1.7)) + 4 * flick;
      c.lineWidth = 1.3;
      c.strokeStyle = PAL3.ink;
      c.beginPath();
      c.moveTo(-7, 11);
      c.lineTo(0, 11 + len);
      c.lineTo(7, 11);
      c.closePath();
      c.fillStyle = PAL3.sunset;
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(-3.8, 11);
      c.lineTo(0, 11 + len * 0.6);
      c.lineTo(3.8, 11);
      c.closePath();
      c.fillStyle = PAL3.mustard;
      c.fill();
    }
    c.lineWidth = 2;
    c.strokeStyle = PAL3.ink;
    c.beginPath();
    c.moveTo(-8, 3);
    c.lineTo(-16, 14.5);
    c.moveTo(8, 3);
    c.lineTo(16, 14.5);
    c.moveTo(-20.5, 15);
    c.lineTo(-11.5, 15);
    c.moveTo(11.5, 15);
    c.lineTo(20.5, 15);
    c.stroke();
    c.beginPath();
    c.moveTo(-4.5, 8);
    c.lineTo(4.5, 8);
    c.lineTo(6.5, 12);
    c.lineTo(-6.5, 12);
    c.closePath();
    c.fillStyle = PAL3.ink2;
    c.fill();
    c.lineWidth = 1.5;
    c.stroke();
    for (const side of [LEFT2, RIGHT2]) {
      if (!(fire & side)) continue;
      const dir = side === LEFT2 ? 1 : -1;
      const ln = 8 + 5 * flick;
      c.beginPath();
      c.moveTo(dir * 10, -11);
      c.lineTo(dir * (10 + ln), -8.5);
      c.lineTo(dir * 10, -6);
      c.closePath();
      c.fillStyle = PAL3.paperHi;
      c.fill();
      c.lineWidth = 1.5;
      c.stroke();
    }
    c.beginPath();
    c.moveTo(-11, 8);
    c.lineTo(-11, -7);
    c.arcTo(-11, -14, 0, -14, 9);
    c.arcTo(11, -14, 11, -7, 9);
    c.lineTo(11, 8);
    c.closePath();
    c.fillStyle = PAL3.paperHi;
    c.fill();
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = PAL3.sunset;
    c.fillRect(-10, 1.5, 20, 4);
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(-11, 1.5);
    c.lineTo(11, 1.5);
    c.moveTo(-11, 5.5);
    c.lineTo(11, 5.5);
    c.stroke();
    c.beginPath();
    c.arc(0, -5, 4.6, 0, TAU5);
    c.fillStyle = PAL3.turq;
    c.fill();
    c.lineWidth = 1.6;
    c.stroke();
    c.beginPath();
    c.arc(-1.4, -6.4, 1.2, 0, TAU5);
    c.fillStyle = PAL3.turqLight;
    c.fill();
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(0, -14);
    c.lineTo(0, -19);
    c.stroke();
    c.beginPath();
    c.arc(0, -20, 1.7, 0, TAU5);
    c.fillStyle = PAL3.sunset;
    c.fill();
    c.restore();
  }
  function polygon(c, pts, fill, line = true) {
    c.beginPath();
    pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (line) c.stroke();
  }
  function butte(g, cx2, baseY, w, h, color, rng) {
    const tiers = rng() < 0.5 ? 2 : 3;
    const tierH = h / tiers;
    const left = [];
    const right = [];
    let half = w / 2;
    for (let i = 0; i < tiers; i++) {
      const yb = baseY - tierH * i;
      const yt = baseY - tierH * (i + 1);
      left.push([cx2 - half, yb], [cx2 - half, yt]);
      right.push([cx2 + half, yb], [cx2 + half, yt]);
      half *= 0.62;
    }
    g.beginPath();
    g.moveTo(cx2 - w / 2 - 14, baseY);
    for (const p of left) g.lineTo(p[0], p[1]);
    for (let i = right.length - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
    g.lineTo(cx2 + w / 2 + 14, baseY);
    g.closePath();
    g.fillStyle = color;
    g.fill();
    g.stroke();
  }
  function saguaro(g, x, baseY, h, rng) {
    const tw = 10 + rng() * 3;
    const fill = PAL3.cactus;
    inkStyle2(g, 1.6);
    const arm = (side, y, reach, rise) => {
      g.beginPath();
      g.moveTo(x + side * tw * 0.4, y);
      g.lineTo(x + side * (tw * 0.4 + reach), y);
      g.lineTo(x + side * (tw * 0.4 + reach), y - rise);
      g.lineWidth = tw * 0.62 + 3.2;
      g.strokeStyle = PAL3.ink;
      g.stroke();
      g.lineWidth = tw * 0.62;
      g.strokeStyle = fill;
      g.stroke();
    };
    if (h > 34) arm(-1, baseY - h * 0.42, tw * 0.9, h * 0.28);
    if (h > 44 && rng() < 0.8) arm(1, baseY - h * 0.55, tw * 0.9, h * 0.24);
    roundRectPath(g, x - tw / 2, baseY - h, tw, h, tw / 2);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = 1.6;
    g.strokeStyle = PAL3.ink;
    g.stroke();
    g.lineWidth = 1;
    g.strokeStyle = PAL3.sageDark;
    g.beginPath();
    g.moveTo(x - 1.5, baseY - h + 5);
    g.lineTo(x - 1.5, baseY - 3);
    g.moveTo(x + 2.2, baseY - h + 6);
    g.lineTo(x + 2.2, baseY - 3);
    g.stroke();
  }
  function boulder(g, x, baseY, w, h) {
    inkStyle2(g, 1.5);
    g.beginPath();
    g.moveTo(x - w / 2, baseY);
    g.quadraticCurveTo(x - w / 2, baseY - h, x - w * 0.1, baseY - h);
    g.quadraticCurveTo(x + w / 2, baseY - h, x + w / 2, baseY);
    g.closePath();
    g.fillStyle = "#c9b48f";
    g.fill();
    g.stroke();
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x - w * 0.15, baseY - h * 0.55);
    g.lineTo(x + w * 0.08, baseY - h * 0.45);
    g.stroke();
  }
  function tuft(g, x, baseY, s) {
    g.lineWidth = 1.5;
    g.strokeStyle = PAL3.sageDark;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x - s * 0.5, baseY);
    g.lineTo(x - s * 0.7, baseY - s);
    g.moveTo(x, baseY);
    g.lineTo(x, baseY - s * 1.25);
    g.moveTo(x + s * 0.5, baseY);
    g.lineTo(x + s * 0.8, baseY - s * 0.9);
    g.stroke();
  }
  function mesaPath(g, t, m) {
    const reach = m.topW / 2 + (t.floor - m.top) * m.lean;
    const x0 = Math.max(0, Math.floor(m.cx - reach));
    const x1 = Math.min(t.W, Math.ceil(m.cx + reach));
    g.beginPath();
    g.moveTo(x0, t.floor + 1);
    for (let x = x0; x <= x1; x++) g.lineTo(x, t.h[x]);
    g.lineTo(x1, t.floor + 1);
    g.closePath();
    return [x0, x1];
  }
  function buildScene(t, { seed = 1, startBox = null } = {}) {
    const { W: W4, H: H3, floor: F } = t;
    const rng = mulberry327(seed);
    const c = makeCanvas2(W4, H3);
    const g = c.getContext("2d");
    inkStyle2(g, 1.5);
    const cuts = [0, 62, 132, 210, 290, F];
    for (let i = 0; i < 5; i++) {
      g.fillStyle = PAL3.sky[i];
      g.fillRect(0, cuts[i], W4, cuts[i + 1] - cuts[i] + 1);
    }
    const sunX = W4 * (0.62 + rng() * 0.25);
    const sunY = 168;
    g.beginPath();
    g.arc(sunX, sunY, 40, 0, TAU5);
    g.fillStyle = PAL3.sun;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = PAL3.ink2;
    g.stroke();
    g.fillStyle = PAL3.sky[2];
    for (let i = 0; i < 3; i++) g.fillRect(sunX - 40 + i, sunY + 6 + i * 11, 80 - i * 2, 4);
    g.fillStyle = PAL3.paper;
    g.globalAlpha = 0.65;
    for (let i = 0; i < 5; i++) {
      const cx2 = rng() * W4;
      const cy2 = 40 + rng() * 150;
      const cw = 60 + rng() * 110;
      roundRectPath(g, cx2, cy2, cw, 7, 3.5);
      g.fill();
    }
    g.globalAlpha = 1;
    g.strokeStyle = PAL3.ink2;
    g.lineWidth = 1.4;
    g.globalAlpha = 0.9;
    const hazeA = mix2(PAL3.butte, PAL3.sky[4], 0.45);
    const hazeB = mix2(PAL3.butte, PAL3.sky[4], 0.62);
    let bx = -30 + rng() * 60;
    while (bx < W4 + 60) {
      const w = 80 + rng() * 90;
      const h = 70 + rng() * 80;
      butte(g, bx + w / 2, F, w, h, rng() < 0.5 ? hazeA : hazeB, rng);
      bx += w * (0.7 + rng() * 0.9);
    }
    g.globalAlpha = 1;
    g.fillStyle = PAL3.sand;
    g.fillRect(0, F, W4, H3 - F);
    g.fillStyle = PAL3.sandDark;
    g.fillRect(0, F, W4, 7);
    g.fillStyle = PAL3.sandLine;
    for (let i = 0; i < 26; i++) {
      g.fillRect(rng() * W4, F + 14 + rng() * (H3 - F - 18), 8 + rng() * 16, 2);
    }
    inkStyle2(g, 2.2);
    for (const m of t.mesas) {
      const [x0, x1] = mesaPath(g, t, m);
      g.fillStyle = PAL3.rock;
      g.fill();
      g.save();
      g.clip();
      let y = m.top + 8;
      let k = 0;
      while (y < F) {
        const bh = 9 + Math.floor(rng() * 10);
        if (k % 2 === 0) {
          g.fillStyle = PAL3.rockDark;
          g.fillRect(x0, y, x1 - x0, bh);
        }
        y += bh;
        k++;
      }
      g.fillStyle = PAL3.rockShade;
      g.globalAlpha = 0.5;
      g.fillRect(m.cx + m.topW * 0.12, m.top, x1 - m.cx, F - m.top + 2);
      g.globalAlpha = 1;
      g.fillStyle = PAL3.rockCap;
      g.fillRect(m.cx - m.topW / 2, m.top, m.topW, 8);
      g.restore();
      g.beginPath();
      for (let x = x0; x <= x1; x++) x === x0 ? g.moveTo(x, t.h[x]) : g.lineTo(x, t.h[x]);
      g.lineWidth = 2.4;
      g.strokeStyle = PAL3.ink;
      g.stroke();
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(m.cx - m.topW / 2, m.top + 8.5);
      g.lineTo(m.cx + m.topW / 2, m.top + 8.5);
      g.stroke();
    }
    g.lineWidth = 2.4;
    g.strokeStyle = PAL3.ink;
    g.beginPath();
    g.moveTo(0, F);
    for (let x = 0; x <= W4; x++) if (t.h[x] >= F - 0.01) g.lineTo(x, F);
    else g.moveTo(x + 1, F);
    g.stroke();
    const { x0: px0, x1: px1, y: py } = t.pad;
    g.fillStyle = PAL3.turq;
    g.fillRect(px0, py, px1 - px0, 10);
    g.fillStyle = PAL3.paperHi;
    for (let x = px0 + 20; x < px1 - 24; x += 16) g.fillRect(x, py + 3.5, 9, 3);
    polygon(g, [[px0 + 3, py + 1.5], [px0 + 11, py + 5], [px0 + 3, py + 8.5]], PAL3.paperHi, false);
    polygon(g, [[px1 - 3, py + 1.5], [px1 - 11, py + 5], [px1 - 3, py + 8.5]], PAL3.paperHi, false);
    g.lineWidth = 2;
    g.strokeStyle = PAL3.ink;
    g.strokeRect(px0, py, px1 - px0, 10);
    const fgTop = F + 6;
    for (let i = 0; i < 4 + Math.round(W4 / 220); i++) {
      const x = 24 + rng() * (W4 - 48);
      saguaro(g, x, H3 - 4 - rng() * 14, 28 + rng() * 22, rng);
    }
    for (let i = 0; i < 3 + Math.round(W4 / 300); i++) boulder(g, 30 + rng() * (W4 - 60), H3 - 3 - rng() * 12, 22 + rng() * 22, 11 + rng() * 8);
    for (let i = 0; i < 8; i++) tuft(g, 12 + rng() * (W4 - 24), fgTop + 8 + rng() * (H3 - fgTop - 12), 6 + rng() * 4);
    if (startBox) {
      const { x0, x1, y0, y1 } = startBox;
      g.save();
      g.setLineDash([7, 6]);
      g.lineWidth = 1.8;
      g.strokeStyle = PAL3.ink2;
      g.globalAlpha = 0.5;
      g.strokeRect(x0, y0, x1 - x0, y1 - y0);
      g.restore();
    }
    return c;
  }
  function drawBeacons(c, pad, tick) {
    const on = Math.floor(tick / 24) % 2 === 0;
    c.lineWidth = 2;
    c.strokeStyle = PAL3.ink;
    c.lineCap = "round";
    for (const x of [pad.x0, pad.x1]) {
      c.beginPath();
      c.moveTo(x, pad.y);
      c.lineTo(x, pad.y - 8);
      c.stroke();
      c.beginPath();
      c.arc(x, pad.y - 11, 4, 0, TAU5);
      c.fillStyle = on ? PAL3.sunset : PAL3.mustard;
      c.fill();
      c.lineWidth = 1.5;
      c.stroke();
      c.lineWidth = 2;
    }
  }

  // arcade/games/mesa/parts.js
  var CONFETTI = [PAL3.turq, PAL3.mustard, PAL3.sunset, PAL3.sage, PAL3.paperHi];
  var DEBRIS = [PAL3.paperHi, PAL3.sunset, PAL3.turq, PAL3.ink2, PAL3.paperHi];
  var Parts = class {
    constructor(max = 240) {
      this.max = max;
      this.list = [];
    }
    get count() {
      return this.list.length;
    }
    clear() {
      this.list.length = 0;
    }
    add(p) {
      if (this.list.length < this.max) this.list.push(p);
    }
    dust(x, y, vx, vy, r = 5, life = 34) {
      this.add({ k: "dust", x, y, vx, vy, life, max: life, r, rot: 0, vr: 0, color: PAL3.sand });
    }
    smoke(x, y, vx, vy, r = 3.5, life = 22) {
      this.add({ k: "smoke", x, y, vx, vy, life, max: life, r, rot: 0, vr: 0, color: PAL3.paperHi });
    }
    spark(x, y, vx, vy, life = 20) {
      this.add({ k: "spark", x, y, vx, vy, life, max: life, r: 2, rot: 0, vr: 0, color: PAL3.mustard });
    }
    debris(x, y, vx, vy, rand) {
      const life = 60 + Math.floor(rand() * 40);
      this.add({
        k: "debris",
        x,
        y,
        vx,
        vy,
        life,
        max: life,
        r: 2.5 + rand() * 2.5,
        rot: rand() * TAU5,
        vr: (rand() - 0.5) * 0.5,
        color: DEBRIS[Math.floor(rand() * DEBRIS.length)]
      });
    }
    confetti(x, y, vx, vy, rand) {
      const life = 80 + Math.floor(rand() * 50);
      this.add({
        k: "confetti",
        x,
        y,
        vx,
        vy,
        life,
        max: life,
        r: 3 + rand() * 2,
        rot: rand() * TAU5,
        vr: (rand() - 0.5) * 0.4,
        color: CONFETTI[Math.floor(rand() * CONFETTI.length)]
      });
    }
    /** A ring of dust and chunks for a crash. */
    crash(x, y, rand) {
      for (let i = 0; i < 14; i++) {
        const a = Math.PI + rand() * Math.PI;
        const v = 1.2 + rand() * 3.2;
        this.debris(x, y, Math.cos(a) * v, Math.sin(a) * v - 0.8, rand);
      }
      for (let i = 0; i < 12; i++) {
        const a = rand() * TAU5;
        const v = 0.6 + rand() * 1.8;
        this.dust(x + Math.cos(a) * 6, y + Math.sin(a) * 3, Math.cos(a) * v, Math.sin(a) * v * 0.5 - 0.3, 6 + rand() * 5, 34 + Math.floor(rand() * 22));
      }
      for (let i = 0; i < 6; i++) this.spark(x, y, (rand() - 0.5) * 5, -rand() * 4 - 1, 16 + Math.floor(rand() * 10));
    }
    /** @param {import('./physics.js').Terrain | null} [terrain] debris and confetti come to rest on it */
    update(terrain = null) {
      const list = this.list;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life--;
        if (p.k === "debris") {
          p.vy += 0.14;
        } else if (p.k === "confetti") {
          p.vy += 0.045;
          p.vx *= 0.985;
          if (p.vy > 1.3) p.vy = 1.3;
        } else if (p.k === "dust") {
          p.vx *= 0.96;
          p.vy *= 0.96;
        } else if (p.k === "smoke") {
          p.vx *= 0.97;
          p.vy *= 0.97;
        } else if (p.k === "spark") {
          p.vy += 0.1;
        }
        if (terrain && (p.k === "debris" || p.k === "confetti") && p.x > 0 && p.x < terrain.W) {
          const ground = surfaceAt(terrain, p.x);
          if (p.y > ground) {
            p.y = ground;
            p.vy = 0;
            p.vx *= 0.6;
            p.vr = 0;
          }
        }
        if (p.life <= 0) {
          list[i] = list[list.length - 1];
          list.pop();
        }
      }
    }
    /**
     * Draw the particles. Dust and smoke belong behind the lander ('under'), the rest in
     * front of it ('over'); with no layer, all of them.
     * @param {CanvasRenderingContext2D} c
     * @param {'under' | 'over'} [layer]
     */
    draw(c, layer) {
      c.lineWidth = 1.2;
      c.strokeStyle = PAL3.ink2;
      for (const p of this.list) {
        if (layer) {
          const under = p.k === "dust" || p.k === "smoke";
          if (under !== (layer === "under")) continue;
        }
        const t = p.life / p.max;
        if (p.k === "dust") {
          const r = p.r * (1 + (1 - t) * 0.8);
          c.globalAlpha = Math.min(1, t * 1.6);
          c.beginPath();
          c.arc(p.x, p.y, r, 0, TAU5);
          c.fillStyle = p.color;
          c.fill();
          c.stroke();
        } else if (p.k === "smoke") {
          const r = p.r * (0.7 + (1 - t) * 0.9);
          c.globalAlpha = Math.min(1, t * 1.4) * 0.9;
          c.beginPath();
          c.arc(p.x, p.y, r, 0, TAU5);
          c.fillStyle = p.color;
          c.fill();
          c.stroke();
        } else if (p.k === "spark") {
          c.globalAlpha = Math.min(1, t * 2);
          c.beginPath();
          c.arc(p.x, p.y, p.r, 0, TAU5);
          c.fillStyle = p.color;
          c.fill();
        } else {
          c.globalAlpha = Math.min(1, t * 3);
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.rot);
          c.fillStyle = p.color;
          if (p.k === "confetti") {
            const w = p.r * 2 * Math.abs(Math.cos(p.rot * 1.7));
            c.fillRect(-w / 2, -p.r * 0.6, Math.max(1.5, w), p.r * 1.2);
          } else {
            c.beginPath();
            c.moveTo(-p.r, -p.r * 0.7);
            c.lineTo(p.r, -p.r * 0.3);
            c.lineTo(p.r * 0.5, p.r * 0.8);
            c.lineTo(-p.r * 0.8, p.r * 0.5);
            c.closePath();
            c.fill();
            c.stroke();
          }
          c.restore();
        }
      }
      c.globalAlpha = 1;
    }
  };

  // arcade/games/mesa/sfx.js
  function createSfx3(audio2) {
    let noiseBuf = null;
    let hiss = null;
    let rumble = null;
    audio2.stopLoop();
    function engineLoop(h) {
      const ctx = h.ctx;
      if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
        const len = Math.floor(ctx.sampleRate * 0.6);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 560;
      const mine = ctx.createGain();
      mine.gain.value = 1e-4;
      src.connect(lp).connect(mine).connect(h.out);
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = 62;
      const mineLow = ctx.createGain();
      mineLow.gain.value = 1e-4;
      osc.connect(mineLow).connect(h.out);
      src.start();
      osc.start();
      hiss = mine;
      rumble = mineLow;
      return () => {
        const t = ctx.currentTime;
        mine.gain.cancelScheduledValues(t);
        mine.gain.setTargetAtTime(1e-4, t, 0.02);
        mineLow.gain.cancelScheduledValues(t);
        mineLow.gain.setTargetAtTime(1e-4, t, 0.02);
        try {
          src.stop(t + 0.1);
          osc.stop(t + 0.1);
        } catch {
        }
        if (hiss === mine) {
          hiss = null;
          rumble = null;
        }
      };
    }
    function swell() {
      if (!hiss) return;
      const t = hiss.context.currentTime;
      hiss.gain.cancelScheduledValues(t);
      hiss.gain.setTargetAtTime(0.055, t, 0.02);
      hiss.gain.setTargetAtTime(1e-4, t + 0.12, 0.03);
      rumble.gain.cancelScheduledValues(t);
      rumble.gain.setTargetAtTime(0.022, t, 0.02);
      rumble.gain.setTargetAtTime(1e-4, t + 0.12, 0.03);
    }
    return {
      engine(on) {
        if (on) {
          audio2.setLoop("mesa-engine", engineLoop);
          swell();
        } else {
          audio2.stopLoop();
        }
      },
      puff() {
        audio2.play("mesa-puff", (h) => h.noise({ dur: 0.06, vol: 0.035, filterFrom: 3200, filterTo: 1200 }));
      },
      land() {
        audio2.play("mesa-land", (h) => h.seq([
          { f: 523, type: "triangle", vol: 0.06 },
          { f: 659, type: "triangle", vol: 0.06 },
          { f: 784, type: "triangle", vol: 0.065, dur: 0.2 }
        ], 0.09));
      },
      crash() {
        audio2.play("mesa-crash", (h) => {
          h.noise({ dur: 0.42, vol: 0.16, filterFrom: 1700, filterTo: 80 });
          h.tone({ f: 150, slideTo: 38, dur: 0.4, type: "sawtooth", vol: 0.06 });
        });
      },
      lost() {
        audio2.play("mesa-lost", (h) => h.tone({ f: 520, slideTo: 150, dur: 0.5, type: "sine", vol: 0.05 }));
      },
      level() {
        audio2.play("mesa-level", (h) => h.seq([
          { f: 392, type: "triangle", vol: 0.05 },
          { f: 523, type: "triangle", vol: 0.05, dur: 0.14 }
        ], 0.1));
      },
      low() {
        audio2.play("mesa-low", (h) => h.tone({ f: 880, dur: 0.07, type: "square", vol: 0.025 }));
      },
      over() {
        audio2.play("mesa-over", (h) => h.seq([
          { f: 392, type: "triangle", vol: 0.055 },
          { f: 311, type: "triangle", vol: 0.055 },
          { f: 247, type: "triangle", vol: 0.06, dur: 0.24 }
        ], 0.13));
      },
      // The learning mode is quieter still: a soft chime for a landing, a thud for a crash.
      watchLand() {
        audio2.play("mesa-watch-land", (h) => h.tone({ f: 880, slideTo: 1175, dur: 0.12, type: "triangle", vol: 0.035 }));
      },
      watchCrash() {
        audio2.play("mesa-watch-crash", (h) => h.noise({ dur: 0.16, vol: 0.05, filterFrom: 900, filterTo: 90 }));
      }
    };
  }

  // arcade/games/mesa/play.js
  var INTRO_TICKS = 70;
  var LANDED_TICKS = 170;
  var CRASHED_TICKS = 110;
  var OVER_TICKS2 = 80;
  var HUD_H = 66;
  var WHY = {
    wall: "Hit the side of a mesa",
    offpad: "Missed the pad",
    fast: "Came down too fast",
    slide: "Sliding sideways",
    tilt: "Landed tilted",
    spin: "Still spinning",
    lost: "Lost contact"
  };
  var fmt2 = (n) => Math.round(n).toLocaleString("en-US");
  function startPlay(env) {
    const { ctx, W: W4, H: H3, input: input2, audio: audio2 } = env;
    const sfx = createSfx3(audio2);
    const touches = input2.trackTouches();
    const hasTouch = (navigator.maxTouchPoints || 0) > 0;
    const rand = env.debug ? mulberry327(hashSeed2(1, 64017)) : Math.random;
    const parts = new Parts();
    const S = {
      mode: "play",
      phase: "intro",
      // intro | play | landed | crashed | over | done
      phaseT: 0,
      paused: false,
      level: 1,
      score: 0,
      landers: LANDERS,
      tick: 0,
      // ticks since the game began
      levelTick: 0,
      // ticks since this lander was set loose (drives the wind)
      wind: 0,
      windOverride: null,
      held: null,
      // test hook: controls held by hand instead of the keys
      frozen: false,
      last: null,
      // the last landing's points, or the last crash's cause
      touchSeen: false,
      lander: null,
      L: null,
      get fuel() {
        return S.lander.fuel;
      },
      get altitude() {
        return altitude(S.lander, S.L.terrain);
      },
      get pad() {
        return S.L.terrain.pad;
      },
      get ctl() {
        return ctl;
      }
    };
    let ctl = 0;
    let scene = null;
    let nextLevel = null;
    let ended = false;
    let lowBeepAt = -99;
    let puffAt = -99;
    let zoneHot = { left: false, right: false, thrust: false };
    let shown = 0;
    let impact = null;
    const streaks = Array.from({ length: 18 }, () => ({ x: rand() * W4, y: 70 + rand() * 300, len: 14 + rand() * 28, spd: 0.6 + rand() * 0.9 }));
    function loadLevel(n, preBuilt = null) {
      S.level = n;
      S.L = preBuilt ? preBuilt.level : buildLevel(n);
      scene = preBuilt ? preBuilt.scene : buildScene(S.L.terrain, { seed: S.L.sceneSeed });
      S.lander = makeLander({ ...S.L.start, fuel: S.L.tank });
      S.levelTick = 0;
      S.wind = 0;
      S.phase = "intro";
      S.phaseT = 0;
      parts.clear();
      impact = null;
      sfx.level();
    }
    function retryLevel() {
      resetLander(S.lander, { ...S.L.start, fuel: S.L.tank });
      S.levelTick = 0;
      S.wind = 0;
      S.phase = "intro";
      S.phaseT = 0;
      parts.clear();
      impact = null;
    }
    const zoneOf = (p) => {
      if (p.x < W4 * 0.25) return "left";
      if (p.x > W4 * 0.75) return "right";
      if (p.y > H3 * 0.55) return "thrust";
      return null;
    };
    function readControls() {
      if (S.held != null) return S.held;
      zoneHot = { left: false, right: false, thrust: false };
      for (const p of touches.values()) {
        const z = zoneOf(p);
        if (z) zoneHot[z] = true;
      }
      if (touches.size > 0) S.touchSeen = true;
      let c = 0;
      if (input2.held("ArrowLeft") || input2.held("a") || input2.held("A") || zoneHot.left) c |= LEFT2;
      if (input2.held("ArrowRight") || input2.held("d") || input2.held("D") || zoneHot.right) c |= RIGHT2;
      if (input2.held("ArrowUp") || input2.held(" ") || input2.held("w") || input2.held("W") || zoneHot.thrust) c |= MAIN;
      return c;
    }
    input2.onKeyDown((e) => {
      if (ended || e.repeat) return;
      if (e.key === "p" || e.key === "P") {
        S.paused = !S.paused;
        if (S.paused) sfx.engine(false);
      }
    });
    function onLanded() {
      const lander = S.lander;
      const pts = scoreLanding(S.level, lander, S.L.terrain);
      S.score += pts.total;
      env.onScore(S.score);
      S.last = { kind: "landed", ...pts, level: S.level };
      S.phase = "landed";
      S.phaseT = 0;
      shown = 0;
      sfx.engine(false);
      sfx.land();
      const pad = S.L.terrain.pad;
      for (let i = 0; i < 34; i++) {
        parts.confetti(pad.cx + (rand() - 0.5) * pad.width * 0.8, pad.y - 14, (rand() - 0.5) * 3.2, -1.2 - rand() * 2.8, rand);
      }
      for (let i = 0; i < 6; i++) parts.dust(lander.x + (rand() < 0.5 ? -14 : 14), pad.y - 2, (rand() - 0.5) * 1.6, -rand() * 0.4, 4 + rand() * 3, 26);
      const lv = buildLevel(S.level + 1);
      nextLevel = { level: lv, scene: buildScene(lv.terrain, { seed: lv.sceneSeed }) };
    }
    function onCrashed(status) {
      const lander = S.lander;
      S.landers--;
      S.phase = "crashed";
      S.phaseT = 0;
      sfx.engine(false);
      if (status === LOST) {
        S.last = { kind: "lost", cause: "lost", why: WHY.lost };
        sfx.lost();
      } else {
        S.last = { kind: "crashed", cause: lander.cause, why: WHY[lander.cause] || "Crashed" };
        impact = { x: lander.x, y: lander.y + 10 };
        parts.crash(lander.x, lander.y + 6, rand);
        env.fx.shake(6, 16);
        env.fx.hitPause(3);
        sfx.crash();
      }
    }
    function gameOver() {
      S.phase = "over";
      S.phaseT = 0;
      sfx.over();
    }
    function update() {
      S.tick++;
      const L = S.L;
      const lander = S.lander;
      for (const s of streaks) {
        if (Math.abs(S.wind) > 0.3) {
          s.x += S.wind * s.spd * 0.9;
          if (s.x > W4 + 40) s.x = -40;
          else if (s.x < -40) s.x = W4 + 40;
        }
      }
      S.phaseT++;
      if (S.phase === "intro") {
        if (S.phaseT >= INTRO_TICKS) {
          S.phase = "play";
          S.phaseT = 0;
        }
      } else if (S.phase === "play") {
        ctl = readControls();
        S.levelTick++;
        S.wind = S.windOverride != null ? S.windOverride : windAt(L, S.levelTick);
        const st = S.frozen ? FLYING : stepLander(lander, ctl, L.terrain, S.wind);
        sfx.engine((lander.fire & MAIN) !== 0);
        if (lander.fire & (LEFT2 | RIGHT2) && S.tick - puffAt > 8) {
          puffAt = S.tick;
          sfx.puff();
        }
        if (lander.fuel > 0 && lander.fuel < 0.2 && S.tick - lowBeepAt > 50) {
          lowBeepAt = S.tick;
          sfx.low();
        }
        exhaust(lander, L);
        if (st === LANDED) onLanded();
        else if (st === CRASHED || st === LOST) onCrashed(st);
      } else if (S.phase === "landed") {
        if (S.phaseT < 24 && S.phaseT % 4 === 0) {
          const pad = L.terrain.pad;
          for (let i = 0; i < 3; i++) parts.confetti(pad.cx + (rand() - 0.5) * pad.width * 0.7, pad.y - 14, (rand() - 0.5) * 3, -1 - rand() * 2.4, rand);
        }
        if (S.phaseT >= LANDED_TICKS) {
          loadLevel(S.level + 1, nextLevel);
          nextLevel = null;
        }
      } else if (S.phase === "crashed") {
        if (S.phaseT >= CRASHED_TICKS) {
          if (S.landers > 0) retryLevel();
          else gameOver();
        }
      } else if (S.phase === "over") {
        if (S.phaseT >= OVER_TICKS2) {
          S.phase = "done";
          S.phaseT = 0;
        }
      }
      parts.update(L.terrain);
    }
    function exhaust(lander, L) {
      const sin = Math.sin(lander.a);
      const cos = Math.cos(lander.a);
      if (lander.fire & MAIN && S.tick % 2 === 0) {
        const nx = lander.x - sin * 14;
        const ny = lander.y + cos * 14;
        parts.smoke(nx, ny, -sin * 1.5 + lander.vx / 60, cos * 1.5 + lander.vy / 60 + 0.2, 3, 20);
      }
      const alt = altitude(lander, L.terrain);
      if (lander.fire & MAIN && alt < 60 && S.tick % 3 === 0) {
        const gx = lander.x;
        const gy = surfaceAt(L.terrain, gx);
        const dir = rand() < 0.5 ? -1 : 1;
        parts.dust(gx + dir * 6, gy - 2, dir * (1.2 + rand() * 1.4), -rand() * 0.5, 3 + rand() * 3, 26);
      }
    }
    const judge = (v, limit) => {
      const a = Math.abs(v);
      return a <= limit ? PAL3.turqDark : a <= limit * 1.6 ? "#9a6a10" : PAL3.crash;
    };
    function readout(x, label, value, color, dir) {
      text3(ctx, label, x, 57, { size: 14, weight: 700, color: PAL3.ink2, font: FONT.ui });
      text3(ctx, value, x + 80, 57, { size: 20, weight: 700, color, font: FONT.num, maxW: 52 });
      if (dir) arrow(ctx, x + 80 + Math.min(52, ctx.measureText(value).width) + 12, 50, dir, 5.5, color);
    }
    function drawHud() {
      const L = S.L;
      const lander = S.lander;
      ctx.fillStyle = PAL3.paper;
      ctx.globalAlpha = 0.94;
      ctx.fillRect(0, 0, W4, HUD_H);
      ctx.globalAlpha = 1;
      ctx.fillStyle = PAL3.ink;
      ctx.fillRect(0, HUD_H, W4, 2.5);
      text3(ctx, `LEVEL ${S.level}`, 14, 28, { size: 20, weight: 800 });
      text3(ctx, "SCORE", 150, 28, { size: 14, weight: 700, color: PAL3.ink2 });
      text3(ctx, fmt2(S.score), 208, 28, { size: 20, weight: 700, font: FONT.num, maxW: 110 });
      for (let i = 0; i < LANDERS; i++) {
        ctx.save();
        ctx.translate(352 + i * 38, 21);
        ctx.scale(0.64, 0.64);
        drawLander(ctx, 0, 0, 0, 0, 0, i < S.landers ? 1 : 0.2);
        ctx.restore();
      }
      text3(ctx, "FUEL", 470, 28, { size: 14, weight: 700, color: PAL3.ink2 });
      const bx = 520, by = 10, bw = 262, bh = 20;
      ctx.fillStyle = PAL3.sandDark;
      ctx.fillRect(bx, by, bw, bh);
      const f = Math.max(0, lander.fuel);
      ctx.fillStyle = f > 0.35 ? PAL3.sage : f > 0.18 ? PAL3.mustard : S.tick % 24 < 12 ? PAL3.sunset : PAL3.crash;
      ctx.fillRect(bx, by, bw * Math.min(1, f), bh);
      ctx.lineWidth = 2;
      ctx.strokeStyle = PAL3.ink;
      ctx.strokeRect(bx, by, bw, bh);
      if (L.tank < 1) {
        ctx.beginPath();
        ctx.moveTo(bx + bw * L.tank, by - 1);
        ctx.lineTo(bx + bw * L.tank, by + bh + 1);
        ctx.stroke();
      }
      const alt = Math.max(0, Math.round(altitude(lander, L.terrain)));
      readout(14, "ALTITUDE", String(alt), PAL3.ink, null);
      const vx = lander.vx;
      const vy = lander.vy;
      readout(178, "SIDEWAYS", String(Math.round(Math.abs(vx))), judge(vx, LIMITS.vx), vx < -0.5 ? "left" : vx > 0.5 ? "right" : null);
      readout(336, "FALLING", String(Math.round(Math.abs(vy))), vy <= LIMITS.vy ? PAL3.turqDark : judge(vy, LIMITS.vy), vy > 0.5 ? "down" : vy < -0.5 ? "up" : null);
      const deg2 = lander.a * 57.2958;
      readout(494, "TILT", `${Math.round(Math.abs(deg2))}°`, judge(lander.a, LIMITS.tilt), deg2 < -0.5 ? "left" : deg2 > 0.5 ? "right" : null);
      if (L.wind.amp > 0) {
        const w = S.wind;
        readout(646, "WIND", String(Math.round(Math.abs(w) * 10) / 10), PAL3.ink2, w < -0.2 ? "left" : w > 0.2 ? "right" : null);
      }
    }
    function drawDropLine() {
      const l = S.lander;
      if (S.phase !== "play" && S.phase !== "intro") return;
      const t = S.L.terrain;
      const pad = t.pad;
      const gx = l.x;
      if (gx < 4 || gx > t.W - 4) return;
      const gy = surfaceAt(t, gx);
      const y0 = l.y + 17;
      if (gy - y0 < 6) return;
      const over = gx - 16 >= pad.x0 - 1 && gx + 16 <= pad.x1 + 1 && gy <= pad.y + 0.5;
      ctx.save();
      ctx.setLineDash([2, 6]);
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.strokeStyle = over ? PAL3.turqDark : PAL3.ink2;
      ctx.globalAlpha = over ? 0.8 : 0.4;
      ctx.beginPath();
      ctx.moveTo(gx, y0);
      ctx.lineTo(gx, gy - 3);
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(gx, gy - 2, 3.4, 0, TAU5);
      ctx.fillStyle = over ? PAL3.turq : PAL3.sunset;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = PAL3.ink;
      ctx.stroke();
    }
    function drawPadMarker() {
      if (S.phase !== "play" && S.phase !== "intro") return;
      const pad = S.L.terrain.pad;
      const l = S.lander;
      const dist = Math.hypot(l.x - pad.cx, l.y - pad.y);
      if (dist < 120) return;
      const bob = Math.sin(S.tick * 0.09) * 4;
      ctx.globalAlpha = Math.min(1, (dist - 120) / 60);
      ctx.beginPath();
      ctx.moveTo(pad.cx, pad.y - 26 + bob);
      ctx.lineTo(pad.cx - 9, pad.y - 42 + bob);
      ctx.lineTo(pad.cx + 9, pad.y - 42 + bob);
      ctx.closePath();
      ctx.fillStyle = PAL3.sunset;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = PAL3.ink;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    function drawZones() {
      if (!S.touchSeen && !hasTouch) return;
      const a = S.touchSeen ? 1 : 0.55;
      const box = (x, y, w, h, hot) => {
        ctx.globalAlpha = (hot ? 0.2 : 0.07) * a;
        ctx.fillStyle = PAL3.paperHi;
        ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 0.5 * a;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = PAL3.ink2;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
        ctx.setLineDash([]);
      };
      box(0, HUD_H + 3, W4 * 0.25, H3 - HUD_H - 3, zoneHot.left);
      box(W4 * 0.75, HUD_H + 3, W4 * 0.25, H3 - HUD_H - 3, zoneHot.right);
      box(W4 * 0.25, H3 * 0.55, W4 * 0.5, H3 * 0.45, zoneHot.thrust);
      ctx.globalAlpha = 0.6 * a;
      arrow(ctx, W4 * 0.125, H3 * 0.5, "left", 14, PAL3.ink2);
      arrow(ctx, W4 * 0.875, H3 * 0.5, "right", 14, PAL3.ink2);
      arrow(ctx, W4 * 0.5, H3 * 0.72, "up", 14, PAL3.ink2);
      ctx.globalAlpha = 0.7 * a;
      text3(ctx, "TURN", W4 * 0.125, H3 * 0.5 + 34, { size: 13, weight: 700, color: PAL3.ink2, align: "center" });
      text3(ctx, "TURN", W4 * 0.875, H3 * 0.5 + 34, { size: 13, weight: 700, color: PAL3.ink2, align: "center" });
      text3(ctx, "THRUST", W4 * 0.5, H3 * 0.72 + 36, { size: 13, weight: 700, color: PAL3.ink2, align: "center" });
      ctx.globalAlpha = 1;
    }
    function drawWind() {
      if (Math.abs(S.wind) <= 0.3) return;
      ctx.strokeStyle = PAL3.paperHi;
      ctx.lineCap = "round";
      ctx.lineWidth = 2;
      ctx.globalAlpha = Math.min(0.75, 0.25 + Math.abs(S.wind) / 10);
      const dir = S.wind > 0 ? 1 : -1;
      ctx.beginPath();
      for (const s of streaks) {
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - dir * s.len, s.y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    function drawOffscreen() {
      const l = S.lander;
      if (S.phase !== "play") return;
      if (l.y < -10) {
        const x = Math.max(20, Math.min(W4 - 20, l.x));
        arrow(ctx, x, HUD_H + 14, "up", 9, PAL3.crash);
        text3(ctx, `${Math.round(-l.y)} up`, x, HUD_H + 40, { size: 13, weight: 700, color: PAL3.crash, align: "center" });
      } else if (l.x < 12 || l.x > W4 - 12) {
        const left = l.x < 12;
        const y = Math.max(HUD_H + 20, Math.min(H3 - 60, l.y));
        arrow(ctx, left ? 14 : W4 - 14, y, left ? "left" : "right", 9, PAL3.crash);
      }
    }
    function banner2(title2, sub, color = PAL3.redrock, hint = "") {
      const w = Math.max(320, title2.length * 22 + 60, (sub ? sub.length * 8.4 : 0) + 50, (hint ? hint.length * 8.2 : 0) + 50);
      const h = (sub ? 92 : 62) + (hint ? 30 : 0);
      const x = Math.round((W4 - w) / 2);
      const y = 168;
      chip(ctx, x, y, w, h, { fill: PAL3.paper });
      text3(ctx, title2, W4 / 2, y + 40, { size: 30, weight: 800, color, align: "center", maxW: w - 24 });
      if (sub) text3(ctx, sub, W4 / 2, y + 72, { size: 15, weight: 600, color: PAL3.ink2, align: "center", maxW: w - 24 });
      if (hint) text3(ctx, hint, W4 / 2, y + 102, { size: 15, weight: 700, color: PAL3.ink, align: "center", maxW: w - 24 });
    }
    function drawChips() {
      const L = S.L;
      if (S.phase === "intro") {
        const sub = L.wind.amp > 0 ? `Pad ${L.padWidth} wide. Gusts blow from the side.` : `Pad ${L.padWidth} wide.`;
        const hint = S.level > 1 ? "" : hasTouch ? "Hold an edge to turn, the lower middle to thrust." : "Left and right turn. Up or Space fires the engine.";
        banner2(`LEVEL ${S.level}`, sub, PAL3.turqDark, hint);
      } else if (S.phase === "play" && S.level === 1 && S.levelTick < 330 && S.lander.fuel > 0.9) {
        chip(ctx, W4 / 2 - 250, 70, 500, 30, { fill: PAL3.paper, alpha: 0.92 });
        text3(ctx, "Touch down gently, upright, on the turquoise pad.", W4 / 2, 91, { size: 15, weight: 600, align: "center", maxW: 480 });
      } else if (S.phase === "landed") {
        const r = S.last;
        const w = 520;
        const x = (W4 - w) / 2;
        const y = 84;
        chip(ctx, x, y, w, 150, { fill: PAL3.paper });
        text3(ctx, "LANDED", W4 / 2, y + 42, { size: 32, weight: 800, color: PAL3.turqDark, align: "center" });
        const cols = [["BASE", r.base], ["SOFT", r.soft], ["AIM", r.aim], ["FUEL", r.fuel]];
        cols.forEach(([k, v], i) => {
          const cx2 = x + 70 + i * 127;
          text3(ctx, k, cx2, y + 72, { size: 13, weight: 700, color: PAL3.ink2, align: "center" });
          text3(ctx, `+${v}`, cx2, y + 94, { size: 18, weight: 700, font: FONT.num, align: "center", maxW: 100 });
        });
        shown = Math.min(r.total, shown + Math.max(6, Math.ceil(r.total / 36)));
        text3(ctx, `+${fmt2(shown)}`, W4 / 2, y + 134, { size: 26, weight: 800, font: FONT.num, color: PAL3.redrock, align: "center" });
      } else if (S.phase === "crashed" && S.phaseT > 6) {
        const r = S.last;
        banner2(
          r.kind === "lost" ? "LOST CONTACT" : "CRASHED",
          `${r.why}. ${S.landers > 0 ? `${S.landers} lander${S.landers === 1 ? "" : "s"} left.` : "No landers left."}`,
          PAL3.crash
        );
      } else if (S.phase === "over") {
        banner2("GAME OVER", `Score ${fmt2(S.score)} on level ${S.level}`, PAL3.crash);
      }
      if (S.paused) {
        ctx.fillStyle = "rgba(43, 33, 24, 0.35)";
        ctx.fillRect(0, HUD_H + 3, W4, H3);
        banner2("PAUSED", "Press P to go on.", PAL3.ink);
      }
      if (S.phase === "play" && S.lander.fuel <= 0) {
        chip(ctx, W4 / 2 - 110, 70, 220, 32, { fill: PAL3.crash, border: PAL3.ink });
        text3(ctx, "OUT OF FUEL", W4 / 2, 92, { size: 17, weight: 800, color: PAL3.paperHi, align: "center" });
      }
    }
    function draw() {
      const o = env.fx.shakeOffset();
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.drawImage(scene, 0, 0);
      drawBeacons(ctx, S.L.terrain.pad, S.tick);
      drawPadMarker();
      drawWind();
      drawDropLine();
      if (impact) {
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = PAL3.ink2;
        ctx.beginPath();
        ctx.ellipse(impact.x, impact.y + 4, 22, 5, 0, 0, TAU5);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      parts.draw(ctx, "under");
      if (S.phase !== "crashed" && S.phase !== "over" && S.phase !== "done") {
        const l = S.lander;
        drawLander(ctx, l.x, l.y, l.a, l.fire, S.tick);
      }
      parts.draw(ctx, "over");
      ctx.restore();
      drawZones();
      drawOffscreen();
      drawHud();
      drawChips();
      if (S.phase === "done") {
        ctx.fillStyle = `rgba(36, 28, 36, ${Math.min(0.7, 0.35 * S.phaseT).toFixed(2)})`;
        ctx.fillRect(0, 0, W4, H3);
      }
    }
    if (env.debug) {
      env.expose(S);
      env.exposeActions({
        /** Put the lander somewhere and let it fly: setState({ x, y, vx, vy, a, w, fuel }). */
        setState(o = {}) {
          const l = S.lander;
          for (const k of ["x", "y", "vx", "vy", "a", "w", "fuel"]) if (o[k] != null) l[k] = o[k];
          l.status = FLYING;
          l.cause = "";
          S.phase = "play";
          S.phaseT = 0;
        },
        setLevel(n) {
          loadLevel(n);
          S.phaseT = INTRO_TICKS;
        },
        setLanders(n) {
          S.landers = n;
        },
        setScore(n) {
          S.score = n;
          env.onScore(n);
        },
        setWind(v) {
          S.windOverride = v;
        },
        freeze(on = true) {
          S.frozen = on;
        },
        /** Hold controls by hand: hold({ left, main, right }) or hold(null) to give the keys back. */
        hold(c) {
          if (c == null) {
            S.held = null;
            return;
          }
          S.held = (c.left ? LEFT2 : 0) | (c.main ? MAIN : 0) | (c.right ? RIGHT2 : 0);
        },
        /** Run n ticks of the world with no drawing. */
        sim(n = 1) {
          for (let i = 0; i < n; i++) update();
          finish();
          return S.lander.status;
        },
        end() {
          S.phase = "done";
          S.phaseT = 3;
          finish();
        }
      });
    }
    function finish() {
      if (S.phase !== "done" || S.phaseT < 3 || ended) return;
      ended = true;
      audio2.stopLoop();
      env.onGameOver(S.score);
    }
    env.onScore(0);
    loadLevel(1);
    return {
      tick() {
        if (ended) return;
        if (env.fx.consumePause()) return;
        if (!S.paused) update();
        draw();
        finish();
      }
    };
  }

  // arcade/games/mesa/net.js
  var Mlp = class {
    /** @param {number} nIn @param {number} n1 @param {number} n2 @param {number} nOut */
    constructor(nIn, n1, n2, nOut) {
      this.nIn = nIn;
      this.n1 = n1;
      this.n2 = n2;
      this.nOut = nOut;
      const sizes = [n1 * nIn, n1, n2 * n1, n2, nOut * n2, nOut];
      this.size = sizes.reduce((a, b) => a + b, 0);
      this.p = new Float64Array(this.size);
      this.g = new Float64Array(this.size);
      let o = 0;
      const take = (n) => {
        const at = o;
        o += n;
        return at;
      };
      this.oW1 = take(sizes[0]);
      this.oB1 = take(sizes[1]);
      this.oW2 = take(sizes[2]);
      this.oB2 = take(sizes[3]);
      this.oW3 = take(sizes[4]);
      this.oB3 = take(sizes[5]);
      this.a1 = new Float64Array(n1);
      this.a2 = new Float64Array(n2);
      this.out = new Float64Array(nOut);
      this.d1 = new Float64Array(n1);
      this.d2 = new Float64Array(n2);
    }
    /**
     * Gaussian weights scaled by 1/sqrt(fan-in); the output layer gets `outGain`
     * (small for a policy, so it starts out nearly uniform). Biases start at zero.
     */
    init(rng, outGain = 1) {
      const fill = (at, n, fanIn, gain) => {
        const std = gain / Math.sqrt(fanIn);
        for (let i = 0; i < n; i++) this.p[at + i] = gaussian2(rng) * std;
      };
      fill(this.oW1, this.n1 * this.nIn, this.nIn, 1);
      fill(this.oW2, this.n2 * this.n1, this.n1, 1);
      fill(this.oW3, this.nOut * this.n2, this.n2, outGain);
    }
    /** Copy another network's parameters into this one. */
    copyFrom(other) {
      this.p.set(other.p);
    }
    /** Forward pass for the input at x[xo ... xo + nIn); leaves the output in this.out. */
    forward(x, xo = 0) {
      const { nIn, n1, n2, nOut, p, a1, a2, out } = this;
      const oW1 = this.oW1, oB1 = this.oB1, oW2 = this.oW2, oB2 = this.oB2, oW3 = this.oW3, oB3 = this.oB3;
      for (let j = 0; j < n1; j++) {
        let s = p[oB1 + j];
        const row = oW1 + j * nIn;
        for (let i = 0; i < nIn; i++) s += p[row + i] * x[xo + i];
        a1[j] = Math.tanh(s);
      }
      for (let k = 0; k < n2; k++) {
        let s = p[oB2 + k];
        const row = oW2 + k * n1;
        for (let j = 0; j < n1; j++) s += p[row + j] * a1[j];
        a2[k] = Math.tanh(s);
      }
      for (let o = 0; o < nOut; o++) {
        let s = p[oB3 + o];
        const row = oW3 + o * n2;
        for (let k = 0; k < n2; k++) s += p[row + k] * a2[k];
        out[o] = s;
      }
      return out;
    }
    /**
     * Backprop for the sample of the last forward() call: adds d(loss)/d(parameter)
     * into this.g given dOut = d(loss)/d(output). `x`/`xo` must be that sample's input.
     */
    backward(x, xo, dOut) {
      const { nIn, n1, n2, nOut, p, g, a1, a2, d1, d2 } = this;
      const oW1 = this.oW1, oB1 = this.oB1, oW2 = this.oW2, oB2 = this.oB2, oW3 = this.oW3, oB3 = this.oB3;
      d2.fill(0);
      for (let o = 0; o < nOut; o++) {
        const go = dOut[o];
        g[oB3 + o] += go;
        const row = oW3 + o * n2;
        for (let k = 0; k < n2; k++) {
          g[row + k] += go * a2[k];
          d2[k] += p[row + k] * go;
        }
      }
      d1.fill(0);
      for (let k = 0; k < n2; k++) {
        const gk = d2[k] * (1 - a2[k] * a2[k]);
        g[oB2 + k] += gk;
        const row = oW2 + k * n1;
        for (let j = 0; j < n1; j++) {
          g[row + j] += gk * a1[j];
          d1[j] += p[row + j] * gk;
        }
      }
      for (let j = 0; j < n1; j++) {
        const gj = d1[j] * (1 - a1[j] * a1[j]);
        g[oB1 + j] += gj;
        const row = oW1 + j * nIn;
        for (let i = 0; i < nIn; i++) g[row + i] += gj * x[xo + i];
      }
    }
  };
  var Adam = class {
    constructor(net, { beta1 = 0.9, beta2 = 0.999, eps = 1e-5 } = {}) {
      this.net = net;
      this.m = new Float64Array(net.size);
      this.v = new Float64Array(net.size);
      this.beta1 = beta1;
      this.beta2 = beta2;
      this.eps = eps;
      this.t = 0;
    }
    /** One update from net.g (then clears it). Returns the gradient norm before clipping. */
    step(lr, maxNorm = 0) {
      const { p, g, size } = this.net;
      const { m, v, beta1, beta2, eps } = this;
      let norm2 = 0;
      for (let i = 0; i < size; i++) norm2 += g[i] * g[i];
      norm2 = Math.sqrt(norm2);
      const scale = maxNorm > 0 && norm2 > maxNorm ? maxNorm / (norm2 + 1e-12) : 1;
      this.t++;
      const c1 = 1 - Math.pow(beta1, this.t);
      const c2 = 1 - Math.pow(beta2, this.t);
      const alpha = lr * Math.sqrt(c2) / c1;
      for (let i = 0; i < size; i++) {
        const gi = g[i] * scale;
        const mi = beta1 * m[i] + (1 - beta1) * gi;
        const vi = beta2 * v[i] + (1 - beta2) * gi * gi;
        m[i] = mi;
        v[i] = vi;
        p[i] -= alpha * mi / (Math.sqrt(vi) + eps * Math.sqrt(c2));
        g[i] = 0;
      }
      return norm2;
    }
  };

  // arcade/games/mesa/env.js
  var AI_WORLD = { W: 560, floor: 440, mesa: { cx: 280, top: 330, topW: 150 }, padWidth: 96 };
  function aiTerrain() {
    return makeTerrain({ W: AI_WORLD.W, floor: AI_WORLD.floor, mesas: [AI_WORLD.mesa], padWidth: AI_WORLD.padWidth });
  }
  var START = {
    x: [100, 460],
    y: [50, 290],
    vx: [-45, 45],
    vy: [0, 35],
    a: [-0.3, 0.3],
    w: [-0.4, 0.4]
  };
  var ACTION_CTL = [0, LEFT2, MAIN, RIGHT2];
  var OBS_DIM = 9;
  var REWARD = {
    gamma: 0.99,
    land: 30,
    crash: 10,
    // the worst crash, and drifting out of the world
    crashMin: 3,
    // a crash at zero speed costs this much; it grows with the impact speed
    crashRef: 120,
    // px/s at which a crash costs the full amount
    dist: 5,
    // potential per 200 px from the pad
    speed: 0.5,
    // potential per 100 px/s
    tilt: 2,
    // potential per radian
    main: 0.1,
    // per decision with the main engine on
    side: 0.01,
    // per decision with a side thruster on
    time: 0.05
    // per decision
  };
  var SETUP = { skip: 3, maxTicks: 1800 };
  var clip = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
  function observe(s, t, out) {
    const dx = s.x - t.pad.cx;
    const alt = altitude(s, t);
    out[0] = clip(dx / 250, -2, 2);
    out[1] = clip(alt / 250, -1, 2);
    out[2] = clip(s.vx / 120, -2, 2);
    out[3] = clip(s.vy / 120, -2, 2);
    out[4] = Math.sin(s.a);
    out[5] = Math.cos(s.a);
    out[6] = clip(s.w / 2, -1.5, 1.5);
    out[7] = clip(dx / 60, -1, 1);
    out[8] = clip(alt / 60, -1, 1);
  }
  var MesaEnv = class {
    /** @param {{ rng: () => number, terrain?: ReturnType<typeof aiTerrain>, skip?: number, maxTicks?: number }} o */
    constructor({ rng, terrain = aiTerrain(), skip = SETUP.skip, maxTicks = SETUP.maxTicks }) {
      this.rng = rng;
      this.terrain = terrain;
      this.skip = skip;
      this.maxTicks = maxTicks;
      this.s = makeLander({ fuel: Infinity });
      this.reward = 0;
      this.done = false;
      this.truncated = false;
      this.outcome = FLYING;
      this.phi = 0;
      this.decisions = 0;
    }
    /** Start a new attempt from a random position and speed; writes the observation. */
    reset(out) {
      const r = this.rng;
      const pick = (b) => b[0] + (b[1] - b[0]) * r();
      resetLander(this.s, {
        x: pick(START.x),
        y: pick(START.y),
        vx: pick(START.vx),
        vy: pick(START.vy),
        a: pick(START.a),
        w: pick(START.w),
        fuel: Infinity
      });
      this.done = false;
      this.truncated = false;
      this.outcome = FLYING;
      this.reward = 0;
      this.decisions = 0;
      this.phi = this.potential();
      if (out) observe(this.s, this.terrain, out);
    }
    potential() {
      const s = this.s;
      const dx = (s.x - this.terrain.pad.cx) / 200;
      const alt = altitude(s, this.terrain) / 200;
      const vx = s.vx / 100;
      const vy = s.vy / 100;
      return -(REWARD.dist * Math.sqrt(dx * dx + alt * alt) + REWARD.speed * Math.sqrt(vx * vx + vy * vy) + REWARD.tilt * Math.abs(s.a));
    }
    /** Hold `action` for one decision (a few ticks); sets reward/done/truncated/outcome. */
    step(action, out) {
      const s = this.s;
      const ctl = ACTION_CTL[action];
      let st = FLYING;
      for (let k = 0; k < this.skip; k++) {
        st = stepLander(s, ctl, this.terrain, 0);
        if (st !== FLYING) break;
      }
      this.decisions++;
      let r = -REWARD.time;
      if (action === 2) r -= REWARD.main;
      else if (action !== 0) r -= REWARD.side;
      const phi = this.potential();
      r += REWARD.gamma * phi - this.phi;
      this.phi = phi;
      this.truncated = false;
      if (st === LANDED) {
        r += REWARD.land;
        this.done = true;
        this.outcome = LANDED;
      } else if (st === CRASHED || st === LOST) {
        const frac = st === LOST ? 1 : Math.min(1, s.impact.speed / REWARD.crashRef);
        r -= REWARD.crashMin + (REWARD.crash - REWARD.crashMin) * frac;
        this.done = true;
        this.outcome = st;
      } else if (s.t >= this.maxTicks) {
        this.done = true;
        this.truncated = true;
      }
      this.reward = r;
      if (out) observe(s, this.terrain, out);
      return r;
    }
  };

  // arcade/games/mesa/learn.js
  var N_ACTIONS = 4;
  var HYPER = {
    hidden: 32,
    // tanh units in each of the two hidden layers
    rollout: 2048,
    // decisions gathered before each round of learning
    epochs: 6,
    // passes over those decisions
    minibatch: 256,
    lr: 15e-4,
    gamma: 0.99,
    lambda: 0.95,
    clip: 0.2,
    // how far the policy may move per update (ratio within 1 +/- clip)
    entropy: 0.05,
    // bonus for staying a little unsure, at the start ...
    entropyEnd: 0.01,
    // ... and after `entropyUpdates` rounds of learning
    entropyUpdates: 100,
    vfCoef: 0.5,
    maxGradNorm: 0.5,
    targetKl: 0,
    // 0: never stop an update early
    chunk: 32,
    // samples per unit of update work
    outGain: 0.01,
    // the policy starts out nearly uniform
    collectUnit: 8
    // decisions per unit of collection work
  };
  var COLLECT = 0;
  var UPDATE = 1;
  var now = () => typeof performance !== "undefined" ? performance.now() : Date.now();
  var Learner = class {
    /**
     * @param {{ seed?: number, hyper?: Partial<typeof HYPER>, terrain?: ReturnType<typeof aiTerrain>,
     *   onEpisode?: (outcome: number, info: { ret: number, decisions: number, speed: number }) => void }} o
     */
    constructor({ seed = 1, hyper = {}, terrain = aiTerrain(), onEpisode = null } = {}) {
      const h = this.h = { ...HYPER, ...hyper };
      this.seed = seed >>> 0;
      this.rng = mulberry327(hashSeed2(this.seed, 6701));
      this.onEpisode = onEpisode;
      const D = OBS_DIM;
      this.actor = new Mlp(D, h.hidden, h.hidden, N_ACTIONS);
      this.critic = new Mlp(D, h.hidden, h.hidden, 1);
      this.actor.init(this.rng, h.outGain);
      this.critic.init(this.rng, 1);
      this.actorOpt = new Adam(this.actor);
      this.criticOpt = new Adam(this.critic);
      this.pubActor = new Mlp(D, h.hidden, h.hidden, N_ACTIONS);
      this.pubCritic = new Mlp(D, h.hidden, h.hidden, 1);
      this.pubActor.copyFrom(this.actor);
      this.pubCritic.copyFrom(this.critic);
      this.env = new MesaEnv({ rng: this.rng, terrain });
      const N2 = h.rollout;
      this.bufObs = new Float64Array(N2 * D);
      this.bufAct = new Int32Array(N2);
      this.bufLogp = new Float64Array(N2);
      this.bufVal = new Float64Array(N2);
      this.bufRew = new Float64Array(N2);
      this.bufDone = new Uint8Array(N2);
      this.bufTerm = new Uint8Array(N2);
      this.bufBoot = new Float64Array(N2);
      this.adv = new Float64Array(N2);
      this.ret = new Float64Array(N2);
      this.perm = new Int32Array(N2);
      this.obs = new Float64Array(D);
      this.next = new Float64Array(D);
      this.probs = new Float64Array(N_ACTIONS);
      this.dz = new Float64Array(N_ACTIONS);
      this.dv = new Float64Array(1);
      this.pinfo = { ratio: 1, logp: 0, entropy: 0 };
      this.entCoef = h.entropy;
      this.phase = COLLECT;
      this.t = 0;
      this.epoch = 0;
      this.mbStart = 0;
      this.mbPos = 0;
      this.steps = 0;
      this.episodes = 0;
      this.landings = 0;
      this.updates = 0;
      this.ticks = 0;
      this.ring = new Uint8Array(100);
      this.ringN = 0;
      this.epRet = 0;
      this.returns = [];
      this.history = [];
      this.ustats = { pg: 0, vf: 0, ent: 0, kl: 0, clipFrac: 0, gradA: 0, gradC: 0, n: 0, explVar: 0 };
      this.stats = { ...this.ustats };
      this.env.reset(this.obs);
    }
    /** Share of the last `n` attempts (at most 100) that landed; 0 before any attempt. */
    rate(n = 50) {
      const m = Math.min(n, this.ringN, this.ring.length);
      if (m === 0) return 0;
      let c = 0;
      const len = this.ring.length;
      for (let i = 0; i < m; i++) c += this.ring[(this.ringN - 1 - i) % len];
      return c / m;
    }
    /**
     * The shown brain's view of an observation: action probabilities into `probs`,
     * returns the critic's value. Uses the copy published after the last update.
     */
    infer(obs, probs) {
      const z = this.pubActor.forward(obs, 0);
      softmax(z, probs);
      return this.pubCritic.forward(obs, 0)[0];
    }
    /** Do units of work until `ms` milliseconds have passed; returns the units done. */
    work(ms) {
      const t0 = now();
      let units = 0;
      do {
        this.advance();
        units++;
      } while (now() - t0 < ms);
      return units;
    }
    /** One unit of work: 8 decisions while collecting, or 32 training samples. */
    advance() {
      if (this.phase === COLLECT) {
        const n = Math.min(this.h.collectUnit, this.h.rollout - this.t);
        for (let i = 0; i < n; i++) this.collectStep();
        if (this.t >= this.h.rollout) this.beginUpdate();
      } else {
        this.updateChunk();
      }
    }
    /** Run whole units until at least `n` more decisions have been made (for tests and the gate). */
    runSteps(n) {
      const target = this.steps + n;
      while (this.steps < target) this.advance();
    }
    collectStep() {
      const D = OBS_DIM;
      const i = this.t;
      const obs = this.obs;
      this.bufObs.set(obs, i * D);
      const z = this.actor.forward(obs, 0);
      const probs = this.probs;
      softmax(z, probs);
      const u = this.rng();
      let a = 0;
      let c = probs[0];
      while (u > c && a < N_ACTIONS - 1) c += probs[++a];
      this.bufAct[i] = a;
      this.bufLogp[i] = Math.log(probs[a] + 1e-12);
      this.bufVal[i] = this.critic.forward(obs, 0)[0];
      const env = this.env;
      const r = env.step(a, this.next);
      this.bufRew[i] = r;
      this.epRet += r;
      this.steps++;
      this.t++;
      if (env.done) {
        this.bufDone[i] = 1;
        if (env.truncated) {
          this.bufTerm[i] = 0;
          this.bufBoot[i] = this.critic.forward(this.next, 0)[0];
        } else {
          this.bufTerm[i] = 1;
          this.bufBoot[i] = 0;
        }
        this.finishEpisode();
        env.reset(this.obs);
      } else {
        this.bufDone[i] = 0;
        this.bufTerm[i] = 0;
        this.bufBoot[i] = 0;
        this.obs.set(this.next);
      }
    }
    finishEpisode() {
      const env = this.env;
      const landed = env.outcome === LANDED ? 1 : 0;
      this.ring[this.ringN % this.ring.length] = landed;
      this.ringN++;
      this.episodes++;
      this.landings += landed;
      this.ticks += env.s.t;
      this.returns.push(this.epRet);
      if (this.returns.length > 50) this.returns.shift();
      if (this.onEpisode) {
        this.onEpisode(env.outcome, { ret: this.epRet, decisions: env.decisions, speed: env.s.impact.speed });
      }
      this.epRet = 0;
    }
    // Work out, for every decision, how much better than expected it turned out.
    beginUpdate() {
      const { rollout: N2, gamma, lambda } = this.h;
      const lastVal = this.critic.forward(this.obs, 0)[0];
      let adv = 0;
      for (let i = N2 - 1; i >= 0; i--) {
        let nextV;
        if (this.bufDone[i]) {
          nextV = this.bufBoot[i];
          adv = 0;
        } else {
          nextV = i === N2 - 1 ? lastVal : this.bufVal[i + 1];
        }
        const delta = this.bufRew[i] + gamma * nextV - this.bufVal[i];
        adv = delta + gamma * lambda * adv;
        this.adv[i] = adv;
        this.ret[i] = adv + this.bufVal[i];
      }
      let mean = 0;
      for (let i = 0; i < N2; i++) mean += this.adv[i];
      mean /= N2;
      let varr = 0;
      for (let i = 0; i < N2; i++) varr += (this.adv[i] - mean) ** 2;
      const sd = Math.sqrt(varr / N2) + 1e-8;
      for (let i = 0; i < N2; i++) this.adv[i] = (this.adv[i] - mean) / sd;
      let rm = 0;
      for (let i = 0; i < N2; i++) rm += this.ret[i];
      rm /= N2;
      let rv = 0;
      let ev = 0;
      for (let i = 0; i < N2; i++) {
        rv += (this.ret[i] - rm) ** 2;
        ev += (this.ret[i] - this.bufVal[i]) ** 2;
      }
      this.ustats = { pg: 0, vf: 0, ent: 0, kl: 0, clipFrac: 0, gradA: 0, gradC: 0, n: 0, mb: 0, explVar: rv > 0 ? 1 - ev / rv : 0 };
      for (let i = 0; i < N2; i++) this.perm[i] = i;
      this.shuffle();
      const fade = Math.min(1, this.updates / Math.max(1, this.h.entropyUpdates));
      this.entCoef = this.h.entropy + (this.h.entropyEnd - this.h.entropy) * fade;
      this.epoch = 0;
      this.mbStart = 0;
      this.mbPos = 0;
      this.epochKl = 0;
      this.epochN = 0;
      this.phase = UPDATE;
    }
    shuffle() {
      const perm = this.perm;
      for (let i = perm.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        const tmp = perm[i];
        perm[i] = perm[j];
        perm[j] = tmp;
      }
    }
    // Train on the next `chunk` samples of the current minibatch.
    updateChunk() {
      const h = this.h;
      const D = OBS_DIM;
      const mbSize = h.minibatch;
      const end = Math.min(this.mbPos + h.chunk, this.mbStart + mbSize);
      const inv = 1 / mbSize;
      const actor = this.actor;
      const critic = this.critic;
      const probs = this.probs;
      const dz = this.dz;
      const dv = this.dv;
      const us = this.ustats;
      const clipLo = 1 - h.clip;
      const clipHi = 1 + h.clip;
      const info = this.pinfo;
      for (let pos = this.mbPos; pos < end; pos++) {
        const i = this.perm[pos];
        const z = actor.forward(this.bufObs, i * D);
        softmax(z, probs);
        const a = this.bufAct[i];
        const A = this.adv[i];
        policyGrad(probs, a, A, this.bufLogp[i], h.clip, this.entCoef, inv, dz, info);
        actor.backward(this.bufObs, i * D, dz);
        const ratio = info.ratio;
        const v = critic.forward(this.bufObs, i * D)[0];
        const err = v - this.ret[i];
        dv[0] = h.vfCoef * err * inv;
        critic.backward(this.bufObs, i * D, dv);
        us.pg += -Math.min(A * ratio, A * Math.min(Math.max(ratio, clipLo), clipHi));
        us.vf += 0.5 * err * err;
        us.ent += info.entropy;
        const kl = ratio - 1 - (info.logp - this.bufLogp[i]);
        us.kl += kl;
        this.epochKl += kl;
        this.epochN++;
        if (ratio < clipLo || ratio > clipHi) us.clipFrac++;
        us.n++;
      }
      this.mbPos = end;
      if (end < this.mbStart + mbSize) return;
      const lr = h.lr;
      us.gradA += this.actorOpt.step(lr, h.maxGradNorm);
      us.gradC += this.criticOpt.step(lr, h.maxGradNorm);
      us.mb++;
      this.mbStart = end;
      if (end < h.rollout) return;
      this.epoch++;
      const stop = h.targetKl > 0 && this.epochKl / Math.max(1, this.epochN) > h.targetKl;
      this.epochKl = 0;
      this.epochN = 0;
      if (this.epoch >= h.epochs || stop) {
        this.finishUpdate();
      } else {
        this.shuffle();
        this.mbStart = 0;
        this.mbPos = 0;
      }
    }
    finishUpdate() {
      const us = this.ustats;
      const n = Math.max(1, us.n);
      this.stats = {
        pg: us.pg / n,
        vf: us.vf / n,
        ent: us.ent / n,
        kl: us.kl / n,
        clipFrac: us.clipFrac / n,
        gradA: us.gradA / Math.max(1, us.mb),
        gradC: us.gradC / Math.max(1, us.mb),
        explVar: us.explVar
      };
      this.updates++;
      this.pubActor.copyFrom(this.actor);
      this.pubCritic.copyFrom(this.critic);
      this.history.push({ episodes: this.episodes, steps: this.steps, rate: this.rate(50) });
      this.phase = COLLECT;
      this.t = 0;
    }
  };
  function policyGrad(probs, a, A, logpOld, clip2, entCoef, inv, dz, info) {
    const logpNew = Math.log(probs[a] + 1e-12);
    const ratio = Math.exp(logpNew - logpOld);
    const active = A >= 0 ? ratio < 1 + clip2 : ratio > 1 - clip2;
    const coef = active ? -A * ratio * inv : 0;
    let H3 = 0;
    for (let j = 0; j < N_ACTIONS; j++) H3 -= probs[j] * Math.log(probs[j] + 1e-12);
    for (let j = 0; j < N_ACTIONS; j++) {
      dz[j] = coef * ((j === a ? 1 : 0) - probs[j]) + entCoef * inv * probs[j] * (Math.log(probs[j] + 1e-12) + H3);
    }
    info.ratio = ratio;
    info.logp = logpNew;
    info.entropy = H3;
  }
  function softmax(z, p) {
    let m = z[0];
    for (let j = 1; j < N_ACTIONS; j++) if (z[j] > m) m = z[j];
    let sum = 0;
    for (let j = 0; j < N_ACTIONS; j++) {
      const e = Math.exp(z[j] - m);
      p[j] = e;
      sum += e;
    }
    const inv = 1 / sum;
    for (let j = 0; j < N_ACTIONS; j++) p[j] *= inv;
  }

  // arcade/games/mesa/flight.js
  var TIMEOUT = 4;
  var Flight = class {
    /** @param {{ rng: () => number, terrain: ReturnType<import('./env.js').aiTerrain>, hidden: number }} o */
    constructor({ rng, terrain, hidden }) {
      this.rng = rng;
      this.env = new MesaEnv({ rng, terrain });
      this.terrain = terrain;
      this.s = this.env.s;
      this.actor = new Mlp(OBS_DIM, hidden, hidden, N_ACTIONS);
      this.critic = new Mlp(OBS_DIM, hidden, hidden, 1);
      this.obs = new Float64Array(OBS_DIM);
      this.probs = new Float64Array(N_ACTIONS).fill(1 / N_ACTIONS);
      this.value = 0;
      this.action = 0;
      this.ctl = 0;
      this.status = FLYING;
      this.version = 0;
      this.ticks = 0;
      this.decisions = 0;
      this.since = 0;
      this.trail = [];
      this.values = [];
    }
    /** Take a frozen copy of the learner's latest published brain. */
    adopt(learner) {
      this.actor.copyFrom(learner.pubActor);
      this.critic.copyFrom(learner.pubCritic);
      this.version = learner.updates;
    }
    /** Start a new attempt from a random position with the learner's latest brain. */
    begin(learner) {
      this.adopt(learner);
      this.restart();
    }
    /** Start a new attempt with the brain already held (same random stream). */
    restart() {
      this.env.reset(this.obs);
      this.status = FLYING;
      this.ticks = 0;
      this.decisions = 0;
      this.since = 0;
      this.trail = [this.s.x, this.s.y];
      this.values = [];
      this.decide();
    }
    /** Look, then choose: the action probabilities and the value come from the same moment. */
    decide() {
      observe(this.s, this.terrain, this.obs);
      const z = this.actor.forward(this.obs, 0);
      softmax(z, this.probs);
      const u = this.rng();
      let a = 0;
      let c = this.probs[0];
      while (u > c && a < N_ACTIONS - 1) c += this.probs[++a];
      this.action = a;
      this.ctl = ACTION_CTL[a];
      this.value = this.critic.forward(this.obs, 0)[0];
      this.values.push(this.value);
      this.decisions++;
    }
    /** One physics tick (1/60 s). The brain decides every SETUP.skip ticks. Returns the status. */
    tick() {
      if (this.status !== FLYING) return this.status;
      const st = stepLander(this.s, this.ctl, this.terrain, 0);
      this.ticks++;
      if ((this.ticks & 1) === 0 || st !== FLYING) this.trail.push(this.s.x, this.s.y);
      if (st !== FLYING) {
        this.status = st;
      } else if (this.s.t >= this.env.maxTicks) {
        this.status = TIMEOUT;
      } else if (++this.since >= SETUP.skip) {
        this.since = 0;
        this.decide();
      }
      return this.status;
    }
  };

  // arcade/games/mesa/panels.js
  var COL_X = 560;
  var CX2 = 568;
  var CW = 224;
  var CARD = {
    pips: { x: CX2, y: 8, w: CW, h: 78 },
    curve: { x: CX2, y: 94, w: CW, h: 120 },
    expect: { x: CX2, y: 222, w: CW, h: 100 },
    bars: { x: CX2, y: 330, w: CW, h: 106 },
    foot: { x: CX2, y: 442, w: CW, h: 52 }
  };
  var BUTTONS = {
    speeds: [1, 2, 3, 4].map((m, i) => ({ speed: m, label: `${m}x`, x: 12 + i * 66, y: 452, w: 60, h: 42 })),
    newBrain: { id: "new", x: 286, y: 452, w: 160, h: 42 },
    end: { id: "end", x: 458, y: 452, w: 82, h: 42 }
  };
  function hit3(b, x, y, slop = 3) {
    return x >= b.x - slop && x <= b.x + b.w + slop && y >= b.y - slop && y <= b.y + b.h + slop;
  }
  var OUT = { landed: PAL3.turq, crashed: PAL3.crash };
  function paintColumn(g, H3) {
    g.fillStyle = PAL3.paper;
    g.fillRect(COL_X, 0, 800 - COL_X, H3);
    g.fillStyle = PAL3.ink;
    g.fillRect(COL_X - 1, 0, 3, H3);
    for (const c of Object.values(CARD)) {
      roundRectPath(g, c.x, c.y, c.w, c.h, 8);
      g.fillStyle = PAL3.paperHi;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = PAL3.ink;
      g.stroke();
    }
  }
  var title = (ctx, c, str) => text3(ctx, str, c.x + 10, c.y + 22, { size: 13, weight: 700, color: PAL3.ink2, maxW: c.w - 20 });
  var fmt3 = (n) => Math.round(n).toLocaleString("en-US");
  function drawPips(ctx, ring, finished) {
    const c = CARD.pips;
    title(ctx, c, "THE LAST 20 ATTEMPTS");
    const n = Math.min(20, finished);
    const pw = 8;
    const gap = 2.4;
    let landed = 0;
    for (let i = 0; i < 20; i++) {
      const x = c.x + 10 + i * (pw + gap);
      const y = c.y + 32;
      const k = i - (20 - n);
      ctx.beginPath();
      roundRectPath(ctx, x, y, pw, 18, 2);
      if (k >= 0) {
        const v = ring[(finished - n + k) % 20];
        if (v) landed++;
        ctx.fillStyle = v ? OUT.landed : OUT.crashed;
        ctx.fill();
      }
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = PAL3.ink;
      ctx.stroke();
    }
    if (n === 0) {
      text3(ctx, "waiting for the first one", c.x + 10, c.y + 72, { size: 16, weight: 700, color: PAL3.ink2, maxW: c.w - 20 });
      return;
    }
    text3(ctx, String(landed), c.x + 10, c.y + 74, { size: 26, weight: 700, font: FONT.num, color: PAL3.turqDark });
    const w = ctx.measureText(String(landed)).width;
    text3(ctx, `of ${n} landed`, c.x + 16 + w, c.y + 74, { size: 16, weight: 700, color: PAL3.ink, maxW: c.w - 28 - w });
  }
  function niceMax(n) {
    let m = 1e3;
    while (m < n * 1.02) m *= m < 4e3 ? 2 : 2.5;
    return m;
  }
  function drawCurve(ctx, history2, episodes, rate) {
    const c = CARD.curve;
    text3(ctx, "PRACTICE LANDING RATE", c.x + 10, c.y + 22, { size: 13, weight: 700, color: PAL3.ink2, maxW: 142 });
    text3(ctx, `${Math.round(rate * 100)}%`, c.x + c.w - 10, c.y + 24, { size: 18, weight: 700, font: FONT.num, color: PAL3.turqDark, align: "right", maxW: 56 });
    const x0 = c.x + 44;
    const x1 = c.x + c.w - 12;
    const y0 = c.y + 36;
    const y1 = c.y + 90;
    const xmax = niceMax(episodes);
    const X = (e) => x0 + e / xmax * (x1 - x0);
    const Y = (r) => y1 - r * (y1 - y0);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = PAL3.sandLine;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x0, Y(0.5));
    ctx.lineTo(x1, Y(0.5));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = PAL3.ink2;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 2);
    ctx.lineTo(x0, y1);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    text3(ctx, "100%", c.x + 38, y0 + 5, { size: 13, weight: 600, color: PAL3.ink2, align: "right" });
    text3(ctx, "50%", c.x + 38, Y(0.5) + 5, { size: 13, weight: 600, color: PAL3.ink2, align: "right" });
    text3(ctx, "0%", c.x + 38, y1 + 5, { size: 13, weight: 600, color: PAL3.ink2, align: "right" });
    text3(ctx, "0", x0, y1 + 20, { size: 13, weight: 600, color: PAL3.ink2 });
    text3(ctx, `${fmt3(xmax)} attempts`, x1, y1 + 20, { size: 13, weight: 600, color: PAL3.ink2, align: "right" });
    const stride = Math.max(1, Math.ceil(history2.length / 160));
    ctx.lineWidth = 2.6;
    ctx.lineJoin = "round";
    ctx.strokeStyle = PAL3.turqDark;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0));
    for (let i = stride - 1; i < history2.length; i += stride) ctx.lineTo(X(history2[i].episodes), Y(history2[i].rate));
    ctx.lineTo(X(episodes), Y(rate));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(X(episodes), Y(rate), 4, 0, TAU5);
    ctx.fillStyle = PAL3.turq;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = PAL3.ink;
    ctx.stroke();
  }
  var VALUE_RANGE = [-12, 32];
  function drawExpect(ctx, values, value, outcome) {
    const c = CARD.expect;
    title(ctx, c, "WHAT IT EXPECTS");
    const sign = value >= 0 ? "+" : "-";
    text3(ctx, `${sign}${Math.abs(value).toFixed(1)}`, c.x + c.w - 10, c.y + 23, { size: 16, weight: 700, font: FONT.num, color: PAL3.ink, align: "right" });
    const gx = c.x + 12;
    const gw = 20;
    const gy0 = c.y + 34;
    const gy1 = c.y + c.h - 12;
    const [lo, hi] = VALUE_RANGE;
    const Y = (v) => gy1 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * (gy1 - gy0);
    const zones = [[hi, 10, PAL3.turqLight], [10, 0, PAL3.sand], [0, lo, "#e6a58f"]];
    for (const [a, b, col] of zones) {
      ctx.fillStyle = col;
      ctx.fillRect(gx, Y(a), gw, Y(b) - Y(a));
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = PAL3.ink;
    ctx.strokeRect(gx, gy0, gw, gy1 - gy0);
    const ny = Y(value);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(gx - 3, ny);
    ctx.lineTo(gx + gw + 3, ny);
    ctx.stroke();
    arrow(ctx, gx + gw + 9, ny, "left", 5.5, PAL3.ink);
    const tx0 = gx + gw + 26;
    const tx1 = c.x + c.w - 10;
    const n = values.length;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = PAL3.sandLine;
    ctx.beginPath();
    ctx.moveTo(tx0, Y(0));
    ctx.lineTo(tx1, Y(0));
    ctx.stroke();
    ctx.setLineDash([]);
    text3(ctx, "landing", tx1, gy0 + 11, { size: 12, weight: 600, color: PAL3.turqDark, align: "right" });
    text3(ctx, "crash", tx1, gy1 - 3, { size: 12, weight: 600, color: PAL3.crash, align: "right" });
    if (n > 1) {
      const span = Math.max(160, n);
      const X = (i) => tx0 + i / span * (tx1 - tx0);
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.strokeStyle = PAL3.ink;
      ctx.beginPath();
      for (let i = 0; i < n; i++) i ? ctx.lineTo(X(i), Y(values[i])) : ctx.moveTo(X(i), Y(values[i]));
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(X(n - 1), Y(values[n - 1]), 3.6, 0, TAU5);
      ctx.fillStyle = outcome === "landed" ? PAL3.turq : outcome === "crashed" ? PAL3.crash : PAL3.sunset;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  var ACTION_COLORS = [PAL3.sandLine, PAL3.turq, PAL3.sunset, PAL3.turq];
  var ACTION_NAMES = ["idle", "left", "main", "right"];
  function drawBars(ctx, probs, chosen) {
    const c = CARD.bars;
    title(ctx, c, "WHAT IT WILL DO");
    for (let i = 0; i < 4; i++) {
      const y = c.y + 34 + i * 17.5;
      const on = i === chosen;
      text3(ctx, ACTION_NAMES[i], c.x + 22, y + 11, { size: 13, weight: on ? 800 : 600, color: PAL3.ink });
      if (on) arrow(ctx, c.x + 14, y + 6.5, "right", 4.2, PAL3.ink);
      const bx = c.x + 66;
      const bw = 108;
      ctx.fillStyle = PAL3.sand;
      ctx.fillRect(bx, y, bw, 13);
      ctx.fillStyle = ACTION_COLORS[i];
      ctx.fillRect(bx, y, bw * probs[i], 13);
      ctx.lineWidth = on ? 2.2 : 1.5;
      ctx.strokeStyle = PAL3.ink;
      ctx.strokeRect(bx, y, bw, 13);
      text3(ctx, `${Math.round(probs[i] * 100)}%`, c.x + c.w - 10, y + 11, { size: 13, weight: 700, font: FONT.num, color: PAL3.ink, align: "right" });
    }
  }
  function drawFoot(ctx, info) {
    const c = CARD.foot;
    const lines2 = [
      `${fmt3(info.attempts)} practice attempts`,
      info.training ? `brain v${info.version} · ${info.perSec >= 1e3 ? `${(info.perSec / 1e3).toFixed(1)}k` : fmt3(info.perSec)} decisions/s` : `brain v${info.version} · practice is over`,
      "free fuel, but burning it costs points"
    ];
    lines2.forEach((l, i) => text3(ctx, l, c.x + 10, c.y + 15 + i * 16, { size: 13, weight: i === 0 ? 700 : 600, color: i === 0 ? PAL3.ink : PAL3.ink2, maxW: c.w - 20 }));
  }
  function button(ctx, b, label, { active = false, size = 18 } = {}) {
    roundRectPath(ctx, b.x, b.y, b.w, b.h, 7);
    ctx.fillStyle = active ? PAL3.sunset : PAL3.paper;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = PAL3.ink;
    ctx.stroke();
    text3(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + size * 0.34, { size, weight: 800, color: PAL3.ink, align: "center", maxW: b.w - 12 });
  }
  function drawButtons(ctx, speed, touch2) {
    for (const b of BUTTONS.speeds) button(ctx, b, b.label, { active: b.speed === speed, size: 19 });
    button(ctx, BUTTONS.newBrain, touch2 ? "NEW BRAIN" : "NEW BRAIN (R)", { size: 15 });
    button(ctx, BUTTONS.end, touch2 ? "END" : "END (ESC)", { size: 15 });
  }

  // arcade/games/mesa/watch.js
  var SPEED_MS = [0, 6, 8.5, 10.5, 12];
  var TICK_CAP_MS = [0, 11, 12.5, 13.5, 14.5];
  var LATE_GAP_MS = 1;
  var LATE_HIGH = 0.1;
  var LATE_LOW = 0.03;
  var REST_TICKS = 30;
  var MAX_STEPS = 15e5;
  var TRAIL_KEEP = 12;
  var WHY2 = {
    wall: "hit the mesa",
    offpad: "missed the pad",
    fast: "came in too fast",
    slide: "was sliding sideways",
    tilt: "touched down tilted",
    spin: "was still spinning",
    lost: "flew away",
    timeout: "ran out of time"
  };
  var newSeed = () => Math.random() * 4294967296 >>> 0;
  function startWatch(env) {
    const { ctx, W: W4, H: H3, input: input2, audio: audio2 } = env;
    const sfx = createSfx3(audio2);
    const hasTouch = (navigator.maxTouchPoints || 0) > 0;
    const terrain = aiTerrain();
    const parts = new Parts(160);
    const startBox = { x0: START.x[0], x1: START.x[1], y0: START.y[0], y1: START.y[1] };
    let baseSeed = 1;
    if (env.debug) baseSeed = Number(new URLSearchParams(location.search).get("seed")) >>> 0 || 1;
    else baseSeed = newSeed();
    const rand = env.debug ? mulberry327(hashSeed2(baseSeed, 64017)) : Math.random;
    const S = {
      mode: "learn",
      speed: 1,
      seed: baseSeed,
      brainNo: 0,
      tick: 0,
      phase: "fly",
      // fly | rest
      restT: 0,
      training: true,
      finished: 0,
      // attempts you have watched to the end
      shownLandings: 0,
      result: null,
      // how the last watched attempt ended
      budgetMs: SPEED_MS[1],
      tickMs: 0,
      // a whole tick, learning included (smoothed)
      drawMs: 1.5,
      // everything but the learning (smoothed)
      late: 0,
      // share of recent ticks the engine had to run back to back (smoothed)
      tickMsMax: 0,
      perSec: 0,
      // decisions per second of wall time, for the footer
      learner: null,
      flight: null,
      get attempt() {
        return S.finished + (S.phase === "fly" ? 1 : 0);
      },
      get lander() {
        return S.flight.s;
      },
      get value() {
        return S.flight.value;
      },
      get probs() {
        return Array.from(S.flight.probs);
      },
      get action() {
        return S.flight.action;
      },
      get recentLandings() {
        return recentLandings();
      },
      get recentRate() {
        return S.finished ? recentLandings() / Math.min(20, S.finished) : 0;
      },
      get trainAttempts() {
        return S.learner.episodes;
      },
      get trainRate() {
        return S.learner.rate(50);
      },
      get trainRate20() {
        return S.learner.rate(20);
      },
      get steps() {
        return S.learner.steps;
      },
      get stepsPerSec() {
        return S.perSec;
      },
      get updates() {
        return S.learner.updates;
      },
      get returns() {
        return S.learner.returns.slice(-10);
      },
      get history() {
        return S.learner.history.slice(-60);
      },
      get entropy() {
        return S.learner.stats.ent;
      }
    };
    let scene = null;
    let ended = false;
    let ring = new Uint8Array(20);
    let trails = [];
    let flightRng = null;
    let lastEnd = 0;
    let late = 0;
    let share = 1;
    let winT = 0;
    let winSteps = 0;
    const crashSpeed = { n: 0, first: [], firstMean: 0, recent: 0 };
    function onEpisode(outcome, info) {
      if (outcome !== CRASHED) return;
      const cs = crashSpeed;
      cs.n++;
      if (cs.first.length < 50) {
        cs.first.push(info.speed);
        cs.firstMean = cs.first.reduce((a, b) => a + b, 0) / cs.first.length;
      }
      cs.recent = cs.n === 1 ? info.speed : cs.recent * 0.97 + info.speed * 0.03;
    }
    function newBrain(seed) {
      S.brainNo++;
      S.seed = seed != null ? seed >>> 0 : env.debug ? baseSeed + S.brainNo - 1 >>> 0 : newSeed();
      S.learner = new Learner({ seed: S.seed, terrain, onEpisode });
      flightRng = mulberry327(hashSeed2(S.seed, 3349));
      S.flight = new Flight({ rng: flightRng, terrain, hidden: S.learner.h.hidden });
      ring = new Uint8Array(20);
      trails = [];
      S.finished = 0;
      S.shownLandings = 0;
      S.result = null;
      crashSpeed.n = 0;
      crashSpeed.first = [];
      crashSpeed.firstMean = 0;
      crashSpeed.recent = 0;
      parts.clear();
      startFlight();
    }
    function startFlight() {
      S.flight.begin(S.learner);
      S.phase = "fly";
      S.restT = 0;
    }
    function recentLandings() {
      const n = Math.min(20, S.finished);
      let c = 0;
      for (let k = 0; k < n; k++) c += ring[(S.finished - 1 - k) % 20];
      return c;
    }
    function stepFlight() {
      const f = S.flight;
      if (S.phase === "rest") {
        if (++S.restT >= REST_TICKS) startFlight();
        return;
      }
      const st = f.tick();
      const s = f.s;
      if (S.speed <= 2) {
        if (s.fire & MAIN && f.ticks % 2 === 0) {
          const sin = Math.sin(s.a);
          const cos = Math.cos(s.a);
          parts.smoke(s.x - sin * 14, s.y + cos * 14, -sin * 1.5 + s.vx / 60, cos * 1.5 + s.vy / 60 + 0.2, 3, 18);
        }
      }
      if (st !== FLYING) finishFlight(st);
    }
    function finishFlight(st) {
      const f = S.flight;
      const s = f.s;
      const landed = st === LANDED;
      ring[S.finished % 20] = landed ? 1 : 0;
      S.finished++;
      if (landed) {
        S.shownLandings++;
        env.onScore(S.shownLandings);
      }
      const why = st === LOST ? "lost" : st === TIMEOUT ? "timeout" : s.cause;
      S.result = {
        landed,
        why,
        text: landed ? "Landed!" : `Crashed: ${WHY2[why] || "crashed"}`,
        x: s.x,
        y: s.y,
        speed: s.impact.speed
      };
      const path = new Path2D();
      const t = f.trail;
      path.moveTo(t[0], t[1]);
      for (let i = 2; i < t.length; i += 2) path.lineTo(t[i], t[i + 1]);
      trails.push({ path, landed, x: s.x, y: s.y });
      if (trails.length > TRAIL_KEEP) trails.shift();
      if (S.speed <= 2) {
        if (landed) {
          sfx.watchLand();
          for (let i = 0; i < 12; i++) parts.confetti(s.x + (rand() - 0.5) * 40, s.y - 10, (rand() - 0.5) * 2.4, -1 - rand() * 2, rand);
        } else {
          sfx.watchCrash();
          if (st === CRASHED) parts.crash(s.x, s.y + 6, rand);
        }
      }
      S.phase = "rest";
      S.restT = 0;
    }
    function caption() {
      const n = Math.max(1, S.attempt);
      const L = S.learner;
      const v = S.flight.version;
      let rate = 0;
      if (v > 0) {
        const from = Math.max(0, v - 5);
        for (let i = from; i < v; i++) rate += L.history[i].rate;
        rate /= v - from;
      }
      if (v === 0) return `Attempt ${n}: it has never flown before, so every move is a guess.`;
      const lead = `Attempt ${n}: `;
      if (rate < 0.05) return `${lead}still guessing. It crashes almost every time.`;
      if (rate < 0.25) {
        const cs = crashSpeed;
        const slower = cs.n > 80 && cs.recent < cs.firstMean * 0.8;
        return slower ? `${lead}still crashing, but slower.` : `${lead}still crashing, just as hard.`;
      }
      if (rate < 0.5) return `${lead}it finds the pad now and then.`;
      if (rate < 0.7) return `${lead}it lands more often than not.`;
      if (rate < 0.85) return `${lead}it has learned to land, with a few misses.`;
      return S.training ? `${lead}it lands most of the time.` : `${lead}it lands most of the time. Practice is over.`;
    }
    function buildFull() {
      const full = makeCanvas2(W4, H3);
      const g = full.getContext("2d");
      g.drawImage(buildScene(terrain, { seed: 7, startBox }), 0, 0);
      text3(g, "random start spot, speed and tilt", startBox.x0 + 8, startBox.y1 - 8, { size: 13, weight: 600, color: PAL3.ink2 });
      paintColumn(g, H3);
      return full;
    }
    function drawTrails() {
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      const n = trails.length;
      for (let i = 0; i < n; i++) {
        const tr = trails[i];
        const age = n - 1 - i;
        ctx.globalAlpha = Math.max(0.16, 0.6 - age * 0.04);
        ctx.lineWidth = 3;
        ctx.strokeStyle = tr.landed ? PAL3.turq : PAL3.crash;
        ctx.stroke(tr.path);
        ctx.lineWidth = 2.4;
        if (tr.landed) {
          ctx.beginPath();
          ctx.arc(tr.x, tr.y + 14, 5, 0, TAU5);
          ctx.stroke();
        } else {
          const x = tr.x;
          const y = Math.min(tr.y, 440);
          ctx.beginPath();
          ctx.moveTo(x - 5, y - 5);
          ctx.lineTo(x + 5, y + 5);
          ctx.moveTo(x + 5, y - 5);
          ctx.lineTo(x - 5, y + 5);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    function drawLive() {
      const f = S.flight;
      const t = f.trail;
      if (S.phase === "fly" && t.length > 3) {
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2;
        ctx.strokeStyle = PAL3.ink2;
        ctx.beginPath();
        ctx.moveTo(t[0], t[1]);
        for (let i = 2; i < t.length; i += 2) ctx.lineTo(t[i], t[i + 1]);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      const crashedNow = S.phase === "rest" && f.status === CRASHED;
      if (!crashedNow) drawLander(ctx, f.s.x, f.s.y, f.s.a, f.s.fire, S.tick);
    }
    function drawTag() {
      if (S.phase !== "rest" || !S.result) return;
      const r = S.result;
      const str = r.text;
      ctx.font = '700 15px Archivo, "Helvetica Neue", Arial, sans-serif';
      const w = Math.ceil(ctx.measureText(str).width) + 24;
      const x = Math.max(8, Math.min(COL_X - w - 8, r.x - w / 2));
      const y = Math.max(44, Math.min(380, r.y - 58));
      chip(ctx, x, y, w, 30, { fill: PAL3.paperHi, border: r.landed ? PAL3.turqDark : PAL3.crash });
      text3(ctx, str, x + w / 2, y + 21, { size: 15, weight: 700, color: r.landed ? PAL3.turqDark : PAL3.crash, align: "center" });
    }
    function drawCaption() {
      const str = caption();
      ctx.font = '800 16px Archivo, "Helvetica Neue", Arial, sans-serif';
      const w = Math.min(COL_X - 20, Math.ceil(ctx.measureText(str).width) + 26);
      chip(ctx, 10, 6, w, 30, { fill: PAL3.paper, alpha: 0.96 });
      text3(ctx, str, 23, 27, { size: 16, weight: 800, color: PAL3.ink, maxW: w - 26 });
    }
    function draw() {
      ctx.drawImage(scene, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, COL_X, H3);
      ctx.clip();
      drawBeacons(ctx, terrain.pad, S.tick);
      drawTrails();
      parts.draw(ctx, "under");
      drawLive();
      parts.draw(ctx, "over");
      drawTag();
      drawCaption();
      ctx.restore();
      const f = S.flight;
      const L = S.learner;
      drawPips(ctx, ring, S.finished);
      drawCurve(ctx, L.history, L.episodes, L.rate(50));
      drawExpect(ctx, f.values, f.value, S.phase === "rest" ? S.result.landed ? "landed" : "crashed" : null);
      drawBars(ctx, f.probs, f.action);
      drawFoot(ctx, { attempts: L.episodes, version: f.version, perSec: S.perSec, training: S.training });
      drawButtons(ctx, S.speed, hasTouch);
    }
    function setSpeed(n) {
      if (n >= 1 && n <= 4) {
        S.speed = n | 0;
      }
    }
    let endT = -1;
    function end(now2 = false) {
      if (ended || endT >= 0) return;
      endT = now2 === true ? 3 : 0;
      if (now2 === true) finishEnd();
    }
    function finishEnd() {
      if (ended) return;
      ended = true;
      audio2.stopLoop();
      env.onGameOver(S.shownLandings);
    }
    input2.onKeyDown((e) => {
      if (ended || e.repeat) return;
      const k = e.key;
      if (k === "Escape" || k === "q" || k === "Q") end();
      else if (k === "r" || k === "R") newBrain();
      else if (/^[1-4]$/.test(k)) setSpeed(Number(k));
    });
    const press = (x, y) => {
      if (ended) return;
      for (const b of BUTTONS.speeds) if (hit3(b, x, y)) return setSpeed(b.speed);
      if (hit3(BUTTONS.newBrain, x, y)) return newBrain();
      if (hit3(BUTTONS.end, x, y)) return end();
    };
    input2.onClick(press);
    input2.onTap(press);
    if (env.debug) {
      env.expose(S);
      env.exposeActions({
        setSpeed,
        newBrain(seed) {
          newBrain(seed);
          return S.seed;
        },
        /** Put the shown lander somewhere: setState({ x, y, vx, vy, a, w }). */
        setState(o = {}) {
          const s = S.flight.s;
          for (const k of ["x", "y", "vx", "vy", "a", "w"]) if (o[k] != null) s[k] = o[k];
          S.flight.decide();
        },
        /** Train n more decisions right now, with no drawing (for tests). */
        runSteps(n = 2048) {
          S.learner.runSteps(n);
          return S.learner.rate(50);
        },
        trainOn(on = true) {
          S.training = on;
        },
        end() {
          end(true);
        },
        resetPerf() {
          S.tickMsMax = 0;
        }
      });
    }
    env.onScore(0);
    scene = buildFull();
    newBrain(baseSeed);
    return {
      tick() {
        if (ended) return;
        if (endT >= 0) {
          endT++;
          draw();
          ctx.fillStyle = `rgba(36, 28, 36, ${Math.min(0.7, 0.35 * endT).toFixed(2)})`;
          ctx.fillRect(0, 0, W4, H3);
          if (endT >= 4) finishEnd();
          return;
        }
        const t0 = performance.now();
        S.tick++;
        if (lastEnd > 0) {
          late += ((t0 - lastEnd < LATE_GAP_MS ? 1 : 0) - late) * 0.03;
          if (late > LATE_HIGH) share = Math.max(0.2, share - 0.03);
          else if (late < LATE_LOW) share = Math.min(1, share + 3e-3);
        }
        S.late = late;
        S.budgetMs = Math.max(1, Math.min(SPEED_MS[S.speed], TICK_CAP_MS[S.speed] - S.drawMs) * share);
        if (S.training && S.learner.steps >= MAX_STEPS) S.training = false;
        if (S.training) S.learner.work(S.budgetMs);
        const t1 = performance.now();
        for (let i = 0; i < S.speed; i++) stepFlight();
        parts.update(terrain);
        draw();
        const t2 = performance.now();
        lastEnd = t2;
        const dt = t2 - t0;
        S.drawMs += (t2 - t1 - S.drawMs) * 0.08;
        S.tickMs = S.tickMs * 0.92 + dt * 0.08;
        if (S.tick > 30 && dt > S.tickMsMax) S.tickMsMax = dt;
        if (t2 - winT >= 700) {
          const steps = S.learner.steps;
          if (winT > 0) S.perSec = S.perSec * 0.5 + (steps - winSteps) / ((t2 - winT) / 1e3) * 0.5;
          winT = t2;
          winSteps = steps;
        }
      }
    };
  }

  // arcade/games/mesa.js
  var mesa_default = {
    id: "MESA",
    title: "Mesa Lander",
    mode: "landscape",
    ownHud: true,
    start(env) {
      return env.learn ? startWatch(env) : startPlay(env);
    }
  };

  // arcade/games/mesa-ai.js
  var mesa_ai_default = {
    ...mesa_default,
    id: "MESAAI",
    title: "Mesa Lander: watch it learn",
    start(env) {
      return mesa_default.start({ ...env, learn: true });
    }
  };

  // arcade/games/attract.js
  var ROLL = [
    { name: "blinky", character: "SHADOW", nickname: '"BLINKY"' },
    { name: "pinky", character: "SPEEDY", nickname: '"PINKY"' },
    { name: "inky", character: "BASHFUL", nickname: '"INKY"' },
    { name: "clyde", character: "POKEY", nickname: '"CLYDE"' }
  ];
  var GHOSTS = ["blinky", "pinky", "inky", "clyde"];
  function createAttract(screen2) {
    const ctx = screen2.ctx;
    let t = 0;
    return {
      tick() {
        t++;
        const W4 = screen2.w;
        const H3 = screen2.h;
        ctx.clearRect(0, 0, W4, H3);
        drawText(ctx, "CHARACTER / NICKNAME", W4 / 2, 18, { color: "#f8f8ff", scale: 2, align: "center" });
        const idx = Math.floor(t / 200) % ROLL.length;
        const entry = ROLL[idx];
        const appear = t % 200;
        const cx2 = W4 / 2;
        ctx.save();
        ctx.translate(cx2 - 150, 62);
        ctx.scale(2.4, 2.4);
        drawGhost(ctx, 0, 0, {
          color: GHOST_COLORS[entry.name],
          dirName: "right",
          frame: Math.floor(t / 12) % 2,
          mode: "normal"
        });
        ctx.restore();
        if (appear > 40) {
          drawText(ctx, entry.character, cx2 - 110, 48, { color: GHOST_COLORS[entry.name], scale: 2 });
        }
        if (appear > 90) {
          drawText(ctx, entry.nickname, cx2 - 110, 68, { color: GHOST_COLORS[entry.name], scale: 2 });
        }
        const y = H3 - 46;
        const span = W4 + 240;
        const phase = t * 1.6 % (span * 2);
        const fleeing = phase >= span;
        const p = fleeing ? span * 2 - phase : phase;
        const px = p - 120;
        ctx.save();
        ctx.translate(0, y);
        const scale = 2;
        ctx.scale(scale, scale);
        const mouth = Math.abs((t >> 2) % 4 - 2) / 2;
        if (!fleeing) {
          drawPac(ctx, px / scale, 0, "right", mouth);
          GHOSTS.forEach((g, i) => {
            drawGhost(ctx, (px - 34 - i * 26) / scale, 0, {
              color: GHOST_COLORS[g],
              dirName: "right",
              frame: Math.floor(t / 10) % 2,
              mode: "normal"
            });
          });
        } else {
          drawPac(ctx, px / scale, 0, "left", mouth);
          GHOSTS.forEach((g, i) => {
            drawGhost(ctx, (px - 40 - i * 30) / scale, 0, {
              dirName: "left",
              frame: Math.floor(t / 10) % 2,
              mode: Math.floor(t / 16) % 4 === 0 ? "frightFlash" : "fright"
            });
          });
        }
        ctx.restore();
        if (Math.floor(t / 40) % 2 === 0) {
          drawText(ctx, "SELECT A GAME", W4 / 2, H3 - 20, { color: "#ffb8ae", align: "center" });
        }
      }
    };
  }

  // arcade/explainers.js
  var EXPLAINERS = {
    MENU: {
      name: "The cabinet",
      title: "One small engine, twelve games",
      body: "Every game is a plug-in module on the same tiny engine: a fixed loop of 60 steps a second, a fixed screen (800 by 500, a tall 450 by 720 for the pinball table, or Pac-Man's original 224 by 288) scaled to fit yours, and sound synthesized live with Web Audio. There are no sound files, no libraries and no build step. Switching games is instant, and the address bar follows along, so any game can be linked directly.",
      rows: [
        ["Keys", "1 to 9, 0, - and = start a game, A watches the AI play, L watches it learn, [ and ] switch"],
        ["Touch", "Tap a game, then use the arrows under the screen to switch"],
        ["Dependencies", "0"]
      ]
    },
    PACMAN: {
      name: "Pac-Man",
      title: "Four ghosts, four rules",
      body: "A rebuild of the 1980 arcade logic, not a lookalike. Each ghost picks a target tile, and at every intersection it turns toward whichever exit is closest to that target in a straight line. Blinky targets you. Pinky aims four tiles ahead of you, and when you face up also four to the left, the original overflow bug kept on purpose. Inky doubles the line from Blinky through a point two tiles ahead of you. Clyde chases until he gets within eight tiles, then retreats to his corner.",
      rows: [
        ["Keys", "Arrow keys or WASD"],
        ["Touch", "Swipe to turn"],
        ["Ghost rules", "4, one per ghost, on the arcade's own scatter and chase timer"]
      ]
    },
    PACMANAI: {
      name: "Watch the AI play",
      title: "An AI that shows its reasoning",
      body: "Every time Pac-Man reaches a new tile, the AI replays each ghost's real targeting rules a few seconds into the future and works out the earliest moment any ghost could reach every tile. Then it searches for a route that stays ahead of all of them, weighing dots, power pellets, fruit and frightened ghosts, and it turns down any goal it couldn't escape from. The line above the maze is its current plan, the line on the board is its route, and red tiles are where a ghost could get there first.",
      rows: [
        ["Keys", "Arrow keys or WASD take over, O hides the thoughts"],
        ["Touch", "Swipe to take over"],
        ["Test runs", "Cleared level 1 in 40 of 40 games, averaging about 38,000 points"]
      ]
    },
    SNAKE: {
      name: "Neon Snake",
      title: "A grid and a clock",
      body: "The board is a grid of 20-pixel cells, and the snake moves one cell every eight game steps. Each apple adds a segment and 10 points, and every 100 points the clock tightens by one step, down to a move every two steps, so the game speeds up exactly as fast as you get good at it. Leave the board and it's over.",
      rows: [
        ["Keys", "Arrow keys"],
        ["Touch", "Swipe to turn"],
        ["Top speed", "One cell every 2 steps, 4 times the start"]
      ]
    },
    FLAPPY: {
      name: "Flappy UFO",
      title: "Gravity and one button",
      body: "Gravity adds a little downward speed every step, and a flap replaces whatever speed you had with the same fixed lift. That reset is why the game is about rhythm rather than holding a button: two quick flaps don't climb twice as far. Pipes scroll in at a steady pace with a 200-pixel gap at a random height, and three layers of stars drift at different speeds behind them for depth.",
      rows: [
        ["Keys", "Space or up arrow"],
        ["Touch", "Tap to flap"],
        ["Gap", "200 pixels, at a random height every time"]
      ]
    },
    BREAKOUT: {
      name: "Breakout",
      title: "Aim with the paddle",
      body: "Where the ball meets the paddle sets where it goes next. Hit it dead center and it rises straight up; hit it near an edge and it leaves at up to 63 degrees. That is the one real skill in Breakout, and it's how you aim at the last few bricks. Clear the 8 by 5 wall and it rebuilds with a faster ball.",
      rows: [
        ["Mouse", "Move to steer"],
        ["Touch", "Drag to steer"],
        ["Widest angle", "63 degrees off vertical, at the paddle's edge"]
      ]
    },
    ASTEROIDS: {
      name: "Asteroids",
      title: "Momentum in a wraparound sky",
      body: "Your ship keeps its momentum, losing only half a percent of its speed each step, so every burn of thrust is a commitment. Everything wraps from one edge of the screen to the other. A large rock splits into two medium ones and a medium into two small ones, each flying off in a random direction, so one good shot can make the sky busier.",
      rows: [
        ["Keys", "Left and right turn, up thrusts, Space fires"],
        ["Touch", "Hold the left or right edge to turn, the lower middle to thrust, tap to fire"],
        ["Points", "20 large, 50 medium, 100 small"]
      ]
    },
    FOUR: {
      name: "Four in a Row",
      title: "Search you can watch",
      body: "The AI uses alpha-beta search: it plays out future moves for both sides and skips any line of play it can prove is worse than one it has already found. It remembers positions it has seen, searches the most promising columns first, and deepens one move at a time, so the panel always shows its best answer so far. The bars are how it rates each column: up is good for the AI, down is good for you.",
      rows: [
        ["Keys", "Click a column, or 1 to 7, or left, right and Enter"],
        ["Touch", "Tap a column"],
        ["Hard mode", "Searches 11 to 12 moves deep on its first move"]
      ]
    },
    EVOLVE: {
      name: "UFO Evolution",
      title: "Sixty brains, one lesson",
      body: "Each UFO flies a tiny neural network: five inputs (its height, its speed, the distance to the next pipe, and the top and bottom of the gap), eight hidden neurons, and one output that decides whether to flap. Nobody trains it. When the whole flock has crashed, the four best pilots carry over unchanged, and the rest are bred from winners of small tournaments, mixing their parents' neurons and adding a little random mutation. The panel shows the current best brain.",
      rows: [
        ["Keys", "1 to 4 set the speed, R starts a new flock, Esc ends"],
        ["Touch", "Use the buttons on screen"],
        ["Flock", "60 UFOs a generation, 40 generations a session"]
      ]
    },
    CROSSING: {
      name: "Roadrunner Crossing",
      title: "Lanes on a loop",
      body: "Each lane is a loop of vehicles or logs with its own speed and direction, and the gaps are drawn from a range so the pattern never quite repeats. In the arroyo you ride whatever is under you, so you drift with it and can be carried off the edge. Fill all five shady spots to clear a level; each level runs about 11 percent faster, up to 2.2 times the start, with tighter gaps and a shorter clock. The roadrunner and the plants are the same drawings used across this site.",
      rows: [
        ["Keys", "Arrow keys or WASD hop"],
        ["Touch", "Swipe to hop, tap to go up"],
        ["Bonus", "A prickly pear in an open spot is worth 200"]
      ]
    },
    SWARM: {
      name: "Swarm",
      title: "Choreography, then chaos",
      body: "Five squads of eight fly in along curved paths, some in mirrored pairs, and settle into a ten by five formation that sways while they arrive and breathes once they have landed. Then ships peel off to dive: drones swoop through and wrap around, stingers loop back up to their places, and two-hit Wardens dive with escorts and fire a spread. Every fourth wave, starting with the third, is a practice run with no enemy fire and a bonus for your hit ratio.",
      rows: [
        ["Keys", "Left and right or A and D, Space fires, hold to autofire"],
        ["Touch", "Drag to move, tap or hold to fire"],
        ["Per wave", "40 ships, each on its own flight path"]
      ]
    },
    QUADRA: {
      name: "QUADRA",
      title: "Modern rules, its own name",
      body: "Pieces come from a 7-bag: every seven pieces hold each shape exactly once, so you never wait long for the long bar. Rotations use the standard wall kicks, trying a few nearby positions before giving up, and a piece that lands waits a moment before it locks so you can still slide it into place. Hold one piece for later, follow the ghost to see where it will land, and chain clears for combo and back-to-back bonuses.",
      rows: [
        ["Keys", "Left and right move, up or X rotates, Z rotates back, Space drops, C holds"],
        ["Touch", "Drag to move, tap to rotate, swipe down to drop, swipe up to hold"],
        ["Four lines", "800 points times the level, and 1.5 times that back to back"]
      ]
    },
    PINBALL: {
      name: "Dust Devil Pinball",
      title: "Tiny steps, honest walls",
      body: "Every frame is cut into twelve tiny physics steps, 720 a second, so a fast ball cannot skip a wall. At top speed (1,800 pixels a second) the ball would cover 30 pixels in a single frame, but the rails are only 6 pixels thick, so one big step could drop it on the far side of a wall and push it out the wrong way, which is called tunneling. Twelve steps keep each move to 2.5 pixels, a quarter of the ball's own radius, so every wall gets to push back. A flipper is a moving surface: the game works out how fast it is moving at the exact spot the ball touches (its swing speed times the distance from the pivot) and bounces the ball off that, so a hit near the tip leaves much faster than one near the pivot. Pop bumpers and slingshots simply kick the ball away at a fixed 560 pixels a second, and everything else is gravity on a tilted table.",
      rows: [
        ["Keys", "Z or left arrow flips left, / or right arrow flips right, hold Space and let go to launch, up arrow nudges"],
        ["Touch", "Hold the left or right half of the screen to flip; while the ball waits, hold anywhere to pull the plunger and let go to launch"],
        ["Flip speed", "A ball at rest leaves a flipper at about 650 pixels a second near the pivot and 1,300 at the tip"]
      ]
    },
    MESA: {
      name: "Mesa Lander",
      title: "Point first, then push",
      body: "Gravity adds 48 pixels per second of downward speed every second, and the engine pushes along whichever way the lander points, about two and a half times harder than gravity. That is the whole puzzle: to move sideways you must first tilt with the side jets, which also nudge you a little, and only then burn. The jets spin you faster the longer you hold them and the spin fades slowly, so a quick tap overshoots. A landing counts only with both feet on the pad and a gentle touchdown. Each level narrows the pad, from 120 pixels down to 54, and from level 3 gusts push the lander sideways.",
      rows: [
        ["Keys", "Left and right turn, Up or Space fires the engine, P pauses"],
        ["Touch", "Hold the left or right edge to turn, the lower middle to thrust"],
        ["Safe touchdown", "Under 40 px/s down, 24 across and 12.6 degrees of tilt"]
      ]
    },
    MESAAI: {
      name: "Watch it learn",
      title: "A lander that teaches itself",
      body: "Nobody tells this lander how to fly: it starts as a small neural network that picks idle, left, main or right at random, 20 times a second, and it crashes. Each attempt earns a score (a landing pays 30, a crash costs 3 to 10, and getting closer, slower and more upright pays a little), and a second network learns to predict that score from wherever the lander is, which is the needle that sinks before a crash. Every 2,048 decisions the first network is nudged toward the choices that beat the prediction, a method called PPO, one of the reinforcement learning methods that has been used to fine-tune chat models from human feedback. The practice happens out of sight, in the world you see (one mesa, a random start each time, free fuel that costs points), and the lander on screen is a frozen copy of the newest brain rolling the same dice, so the landings you watch are the honest rate.",
      rows: [
        ["Keys", "1 to 4 set the speed, R starts a new brain, Esc ends"],
        ["Touch", "Use the buttons on screen"],
        ["Learning time", "About 30 s to land 70% of practice attempts at 1x (23 to 40 s over five seeds, measured in desktop Chrome)"]
      ]
    }
  };

  // arcade/icons.js
  var ICONS = {
    PACMAN: {
      palette: { Y: "#ffd23f", w: "#ffb8ae" },
      rows: [
        "....YYYY....",
        "..YYYYYYYY..",
        ".YYYYYYYYYY.",
        ".YYYYYYY....",
        "YYYYYY......",
        "YYYY....w..w",
        "YYYY........",
        "YYYYYY......",
        ".YYYYYYY....",
        ".YYYYYYYYYY.",
        "..YYYYYYYY..",
        "....YYYY...."
      ]
    },
    // Pac-Man with the autopilot's planned route and goal bracket ahead of him.
    PACMANAI: {
      palette: { Y: "#ffd23f", c: "#5eead4" },
      rows: [
        ".......cc.cc",
        ".......c...c",
        "..YYY.......",
        ".YYYYY.c...c",
        "YYYY...cc.cc",
        "YYY.....c...",
        "YYY.....c...",
        "YYYY....c...",
        ".YYYYY..c...",
        "..YYY...c...",
        ".....cccc...",
        "............"
      ]
    },
    SNAKE: {
      palette: { b: "#3b82f6", h: "#93c5fd", r: "#ef4444", g: "#4ade80" },
      rows: [
        "............",
        ".........g..",
        "........rr..",
        ".bbbbb..rr..",
        ".b...b......",
        ".b...b......",
        ".b...bbbbh..",
        ".b..........",
        ".b..........",
        ".bbbbbbbb...",
        "............",
        "............"
      ]
    },
    FLAPPY: {
      palette: { p: "#e879f9", d: "#c4b5fd", s: "#94a3b8", g: "#22c55e", G: "#15803d" },
      rows: [
        "gG......gG..",
        "gG......gG..",
        "gG......gG..",
        "GGG....GGG..",
        "...dd.......",
        "..dddd......",
        ".pppppp.....",
        "ppsppspp....",
        ".pppppp.....",
        "GGG....GGG..",
        "gG......gG..",
        "gG......gG.."
      ]
    },
    BREAKOUT: {
      palette: { r: "#f43f5e", o: "#fb923c", y: "#facc15", g: "#4ade80", w: "#f5eef2", p: "#e879f9" },
      rows: [
        "rrr.rrr.rrr.",
        "ooo.ooo.ooo.",
        "yyy.yyy.....",
        "ggg.........",
        "............",
        ".......ww...",
        ".......ww...",
        "............",
        "............",
        "............",
        "...pppppp...",
        "............"
      ]
    },
    ASTEROIDS: {
      palette: { v: "#a78bfa", c: "#22d3ee", w: "#f5eef2" },
      rows: [
        ".....vvvv...",
        "....v....v..",
        "...v......v.",
        "...v.....v..",
        "....v....v..",
        ".....vvvv...",
        "............",
        ".c..........",
        ".ccc...w....",
        ".ccccc......",
        ".ccc........",
        ".c.........."
      ]
    },
    FOUR: {
      palette: { a: "#ffb547", k: "#ff5c93", f: "#3b2a5e" },
      rows: [
        "ffffffffffff",
        "f..f..f..fkf",
        "f..f..f..fkf",
        "ffffffffffff",
        "f..f..fkkf.f",
        "f..f..fkkf.f",
        "ffffffffffff",
        "f..fkkfaaf.f",
        "f..fkkfaaf.f",
        "ffffffffffff",
        "fkkfaafaaf.f",
        "fkkfaafaaf.f"
      ]
    },
    // The flock climbing: the best pilot (amber) leads two of its descendants.
    EVOLVE: {
      palette: { a: "#ffb547", A: "#fff1c7", p: "#a855f7", P: "#e9d5ff", l: "#5b3f86" },
      rows: [
        ".........AA.",
        "........aaaa",
        ".........l..",
        ".....PP..l..",
        "....pppp....",
        ".....l......",
        ".PP..l......",
        "pppp........",
        ".l..........",
        ".l..........",
        "............",
        "............"
      ]
    },
    CROSSING: {
      palette: { g: "#6f8f4e", G: "#4c6b34", y: "#f4c95d", s: "#8a7a68" },
      rows: [
        ".....g......",
        "....ggg.....",
        ".g..ggg..g..",
        ".g..ggg..g..",
        ".gg.ggg.gg..",
        "..ggggggg...",
        "....ggg.....",
        "....GGG.....",
        "ssssssssssss",
        "............",
        "yy..yy..yy..",
        "............"
      ]
    },
    SWARM: {
      palette: { k: "#ff5c93", a: "#ffb547", w: "#f5eef2" },
      rows: [
        "..k......k..",
        "...k....k...",
        "..kkkkkkkk..",
        ".kkwkkkkwkk.",
        "kkkkkkkkkkkk",
        "k.kkkkkkkk.k",
        "k.k......k.k",
        "...kk..kk...",
        "............",
        ".....a......",
        "....aaa.....",
        "...a.a.a...."
      ]
    },
    QUADRA: {
      palette: { t: "#d4663a", g: "#8fae6b", s: "#e6c89a", i: "#2a1d14" },
      rows: [
        "....ttt.....",
        ".....t......",
        "............",
        ".........s..",
        ".........s..",
        "gg.......ss.",
        "gg.ss.tttss.",
        "gggssstt.ttt",
        "ggggssstggtt",
        "tgggssttggtt",
        "ttggsssgggtt",
        "tttgssggggtt"
      ]
    },
    PINBALL: {
      palette: { G: "#2f4f28", g: "#6f9a4e", y: "#f4c95d", w: "#f1f3f2", s: "#9aa3a8", t: "#d4713f" },
      rows: [
        "...GGG......",
        "..GgggG.....",
        ".GggyggG....",
        ".GgyyygG....",
        ".GggyggG.ww.",
        "..GgggG.wwws",
        "...GGG..wwss",
        ".........ss.",
        "............",
        ".tt......tt.",
        "..ttt..ttt..",
        "....tt.tt..."
      ]
    },
    MESA: {
      palette: { w: "#f8f0da", t: "#3fa7a0", o: "#ff8a3d", R: "#c8693f", r: "#a8401d" },
      rows: [
        "............",
        ".....ww.....",
        "....wttw....",
        "....wwww....",
        "...w.oo.w...",
        ".....oo.....",
        "............",
        ".tttttttttt.",
        ".RRRRRRRRRR.",
        "RRrRRRRrRRRR",
        "RRRrRRRRRrRR",
        "RRRRRRRRRRRR"
      ]
    },
    MESAAI: {
      palette: { w: "#f8f0da", t: "#3fa7a0", c: "#5eead4", k: "#2ec4a6", R: "#c8693f", r: "#a8401d" },
      rows: [
        "c...........",
        ".k..........",
        "..c.........",
        "...k....w...",
        "....c..wtw..",
        ".....kwwwww.",
        "......w...w.",
        ".tttttttttt.",
        ".RRRRRRRRRR.",
        "RRrRRRRrRRRR",
        "RRRrRRRRRrRR",
        "RRRRRRRRRRRR"
      ]
    }
  };
  var SIZE = 12;
  function iconCanvas(id) {
    const c = document.createElement("canvas");
    c.width = SIZE;
    c.height = SIZE;
    c.className = "cart-icon";
    c.setAttribute("aria-hidden", "true");
    const icon = ICONS[id];
    const ctx = c.getContext("2d");
    if (!icon || !ctx) return c;
    icon.rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        const color = icon.palette[ch];
        if (!color) return;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      });
    });
    return c;
  }

  // arcade/main.js
  var GAMES = [pacman_default, pacman_ai_default, snake_default, flappy_default, breakout_default, asteroids_default, four_default, evolve_default, crossing_default, swarm_default, quadra_default, pinball_default, mesa_default, mesa_ai_default];
  var LABELS = {
    PACMAN: "Pac-Man",
    PACMANAI: "Pac-Man · AI",
    SNAKE: "Neon Snake",
    FLAPPY: "Flappy UFO",
    BREAKOUT: "Breakout",
    ASTEROIDS: "Asteroids",
    FOUR: "Four in a Row",
    EVOLVE: "UFO Evolution",
    CROSSING: "Roadrunner",
    SWARM: "Swarm",
    QUADRA: "QUADRA",
    PINBALL: "Pinball",
    MESA: "Mesa Lander",
    MESAAI: "Mesa Lander · AI"
  };
  var AI_TWIN = { PACMAN: "PACMANAI", MESA: "MESAAI" };
  var HUMAN_TWIN = { PACMANAI: "PACMAN", MESAAI: "MESA" };
  var STEPS2 = GAMES.filter((g) => !(g.id in HUMAN_TWIN));
  var byId = (id) => GAMES.find((g) => g.id === id);
  var params = new URLSearchParams(location.search);
  var DEBUG = params.get("debug") === "1";
  var displayCanvas = document.getElementById("gameCanvas");
  var menuScreen = document.getElementById("arcade-menu");
  var gameOverScreen = document.getElementById("game-over-screen");
  var hudScore = document.getElementById("hud-score");
  var currentScoreText = document.getElementById("current-score");
  var finalScoreText = document.getElementById("final-score");
  var screen = createScreen(displayCanvas);
  var input = createInput(screen);
  var fx = createFx(screen.ctx);
  var debugState = { sfxLog: [] };
  var audio = createAudio({
    muted: getSettings().muted,
    onPlay(name) {
      debugState.sfxLog.push(name);
      if (debugState.sfxLog.length > 200) debugState.sfxLog.shift();
    }
  });
  document.addEventListener("pointerdown", () => audio.unlock());
  document.addEventListener("keydown", () => audio.unlock());
  var REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var attract = createAttract(screen);
  var attractLoop = createLoop({ tick: () => attract.tick(), render: screen.blit });
  var cabinet = document.getElementById("arcade-section");
  var crtBtn = document.getElementById("btn-crt");
  function renderCrt() {
    const on = getSettings().crt;
    cabinet.classList.toggle("crt-off", !on);
    if (crtBtn) crtBtn.textContent = on ? "CRT · ON" : "CRT · OFF";
  }
  if (crtBtn) {
    crtBtn.addEventListener("click", () => {
      setSetting("crt", !getSettings().crt);
      renderCrt();
    });
  }
  renderCrt();
  var stage = document.getElementById("arcade-stage");
  var fillBtn = document.getElementById("btn-fill");
  if (fillBtn && stage && stage.requestFullscreen && document.fullscreenEnabled) {
    fillBtn.addEventListener("click", () => {
      fillBtn.blur();
      if (document.fullscreenElement) document.exitFullscreen();
      else stage.requestFullscreen().catch(() => {
      });
    });
    document.addEventListener("fullscreenchange", () => {
      fillBtn.textContent = document.fullscreenElement ? "EXIT FILL" : "FILL SCREEN";
      screen.resize();
      showStage(false);
    });
  } else if (fillBtn) {
    fillBtn.hidden = true;
  }
  var muteBtn = document.getElementById("btn-mute");
  function renderMute() {
    if (muteBtn) muteBtn.textContent = audio.muted ? "SOUND · OFF" : "SOUND · ON";
  }
  if (muteBtn) {
    muteBtn.addEventListener("click", () => {
      audio.setMuted(!audio.muted);
      setSetting("muted", audio.muted);
      renderMute();
    });
    renderMute();
  }
  var activeGame = null;
  var loop = null;
  var currentScore = 0;
  var drainToken = 0;
  if (DEBUG) {
    window.__arcade = {
      get game() {
        return activeGame ? activeGame.id : null;
      },
      get score() {
        return currentScore;
      },
      get audioReady() {
        return audio.ready;
      },
      sfxLog: debugState.sfxLog,
      screen
    };
  }
  function renderPBs() {
    const pbs = getPBs();
    document.querySelectorAll("[data-game]").forEach((el) => {
      const value = pbs[el.dataset.game];
      el.textContent = value != null ? `PB · ${value}` : "PB · –";
    });
  }
  document.querySelectorAll(".tile-main[data-icon]").forEach((btn) => {
    btn.querySelector(".tile-icon")?.append(iconCanvas(btn.dataset.icon));
  });
  var deckEl = (id) => document.getElementById(id);
  var deckNow = { icon: deckEl("deck-now-icon"), name: deckEl("deck-now-name"), meta: deckEl("deck-now-meta") };
  var deckMode = deckEl("deck-mode");
  var deckMenu = deckEl("deck-menu");
  function stepIndex(id) {
    return id ? STEPS2.findIndex((g) => g.id === (HUMAN_TWIN[id] || id)) : -1;
  }
  function stepGame(step) {
    const i = activeGame ? stepIndex(activeGame.id) : step > 0 ? -1 : 0;
    startGame(STEPS2[(i + step + STEPS2.length) % STEPS2.length]);
  }
  function deckButton(id, fn) {
    const b = document.getElementById(id);
    if (b) b.addEventListener("click", () => {
      b.blur();
      fn();
    });
  }
  deckButton("deck-prev", () => stepGame(-1));
  deckButton("deck-next", () => stepGame(1));
  deckButton("deck-menu", () => showMenu());
  deckButton("deck-mode", () => {
    if (!activeGame) return;
    const twin = AI_TWIN[activeGame.id] || HUMAN_TWIN[activeGame.id];
    if (twin) startGame(byId(twin));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "[" && e.key !== "]" || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    e.preventDefault();
    stepGame(e.key === "]" ? 1 : -1);
  });
  var howName = document.getElementById("how-name");
  var howTitle = document.getElementById("how-title");
  var howBody = document.getElementById("how-body");
  var howRows = document.getElementById("how-rows");
  function renderDeck(id) {
    const at = stepIndex(id);
    const prev = STEPS2[((at < 0 ? 0 : at) - 1 + STEPS2.length) % STEPS2.length];
    const next = STEPS2[(at + 1) % STEPS2.length];
    deckEl("deck-prev-name").textContent = LABELS[prev.id];
    deckEl("deck-next-name").textContent = LABELS[next.id];
    deckNow.icon.replaceChildren(...id ? [iconCanvas(id)] : []);
    deckNow.name.textContent = id ? LABELS[id] : "Pick a game";
    deckNow.meta.textContent = id ? `Game ${at + 1} of ${STEPS2.length}${id in HUMAN_TWIN ? " · AI mode" : ""}` : `${STEPS2.length} games`;
    deckNow.icon.hidden = id === null;
    const twin = id ? AI_TWIN[id] || HUMAN_TWIN[id] : null;
    deckMode.hidden = !twin;
    if (twin) deckMode.textContent = id in AI_TWIN ? "Watch the AI" : "Play it yourself";
    deckMenu.hidden = id === null;
  }
  function sceneChanged(id) {
    cabinet.classList.toggle("is-playing", id !== null);
    renderDeck(id);
    const ex = EXPLAINERS[id || "MENU"] || EXPLAINERS.MENU;
    if (howName) howName.textContent = ex.name;
    if (howTitle) howTitle.textContent = ex.title;
    if (howBody) howBody.textContent = ex.body;
    if (howRows) {
      howRows.replaceChildren(...ex.rows.flatMap(([k, v]) => {
        const dt = document.createElement("dt");
        dt.textContent = k;
        const dd = document.createElement("dd");
        dd.textContent = v;
        return [dt, dd];
      }));
    }
    const url = new URL(location.href);
    if (id) url.searchParams.set("game", id.toLowerCase());
    else url.searchParams.delete("game");
    if (url.href !== location.href) history.replaceState(history.state, "", url);
  }
  function showMenu() {
    drainToken++;
    stopScene();
    sceneChanged(null);
    menuScreen.style.display = "block";
    gameOverScreen.style.display = "none";
    hudScore.style.display = "none";
    screen.setMode("landscape");
    screen.ctx.clearRect(0, 0, screen.w, screen.h);
    renderPBs();
    if (REDUCED_MOTION) {
      attract.tick();
    } else {
      attractLoop.start();
    }
    screen.blit();
  }
  function stopScene() {
    attractLoop.stop();
    if (loop) loop.stop();
    loop = null;
    input.detachAll();
    audio.stopLoop();
    fx.clear();
    activeGame = null;
  }
  function showStage(instant) {
    if (!stage || document.fullscreenElement) return;
    const r = stage.getBoundingClientRect();
    const navH = document.getElementById("nav")?.offsetHeight || 0;
    if (r.top >= navH && r.bottom <= window.innerHeight) return;
    stage.scrollIntoView({ block: "start", behavior: instant || REDUCED_MOTION ? "auto" : "smooth" });
  }
  function startGame(entry, instant = false) {
    drainToken++;
    attractLoop.stop();
    if (loop) loop.stop();
    input.detachAll();
    fx.clear();
    activeGame = entry;
    sceneChanged(entry.id);
    currentScore = 0;
    menuScreen.style.display = "none";
    gameOverScreen.style.display = "none";
    hudScore.style.display = entry.ownHud ? "none" : "block";
    currentScoreText.textContent = "0";
    screen.setMode(entry.mode);
    showStage(instant);
    input.attach();
    const env = {
      ctx: screen.ctx,
      W: screen.w,
      H: screen.h,
      input,
      fx,
      audio,
      pb: getPB(entry.id),
      debug: DEBUG,
      onScore(score) {
        currentScore = score;
        currentScoreText.textContent = score;
      },
      onGameOver(score) {
        onGameOver(score);
      },
      expose(state) {
        if (DEBUG) window.__arcade.gameState = state;
      },
      exposeActions(actions) {
        if (DEBUG) window.__arcade.actions = actions;
      }
    };
    const scene = entry.start(env);
    loop = createLoop({ tick: scene.tick, render: screen.blit });
    loop.start();
  }
  function onGameOver(score) {
    const entry = activeGame;
    if (loop) loop.stop();
    loop = null;
    input.detachAll();
    audio.stopLoop();
    const isNewPB = recordPB(entry.id, score);
    finalScoreText.textContent = `Score: ${score}`;
    if (isNewPB) {
      const badge = document.createElement("span");
      badge.className = "new-pb";
      badge.textContent = "new personal best";
      finalScoreText.append(" ", badge);
    }
    renderPBs();
    hudScore.style.display = "none";
    gameOverScreen.style.display = "block";
    const token = ++drainToken;
    const ctx = screen.ctx;
    (function drain() {
      if (token !== drainToken || fx.count === 0) return;
      ctx.fillStyle = "rgba(15, 23, 42, 0.15)";
      ctx.fillRect(0, 0, screen.w, screen.h);
      fx.updateAndDraw();
      screen.blit();
      requestAnimationFrame(drain);
    })();
  }
  for (const entry of GAMES) {
    const btn = document.getElementById(`btn-${entry.id.toLowerCase()}`);
    if (btn) btn.addEventListener("click", () => startGame(entry));
  }
  document.getElementById("btn-restart").addEventListener("click", () => {
    const entry = activeGame;
    if (entry) startGame(entry);
  });
  document.getElementById("btn-menu").addEventListener("click", showMenu);
  var MENU_NUMS = { "0": "10", "-": "11", "=": "12" };
  var menuTiles = [...menuScreen.querySelectorAll(".tile-main")];
  document.addEventListener("keydown", (e) => {
    if (menuScreen.style.display === "none" || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.startsWith("Arrow")) {
      const cols = getComputedStyle(menuScreen.querySelector(".menu-buttons")).gridTemplateColumns.split(" ").length;
      const here = menuTiles.indexOf(document.activeElement?.closest(".tile")?.querySelector(".tile-main"));
      const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
      e.preventDefault();
      let to = here < 0 ? 0 : here + move;
      if (here >= 0 && Math.abs(move) === 1) to = (to + menuTiles.length) % menuTiles.length;
      else if (here >= 0) to = Math.min(Math.max(to, 0), menuTiles.length - 1);
      menuTiles[to].focus();
    } else if (/^[0-9=-]$/.test(e.key)) {
      const num = MENU_NUMS[e.key] || e.key.padStart(2, "0");
      const btn = menuTiles.find((b) => b.querySelector(".num")?.textContent === num);
      if (btn) btn.click();
    } else if (e.key === "a" || e.key === "A") {
      document.getElementById("btn-pacmanai")?.click();
    } else if (e.key === "l" || e.key === "L") {
      document.getElementById("btn-mesaai")?.click();
    }
  });
  renderPBs();
  showMenu();
  var requested = (params.get("game") || "").toUpperCase();
  var deepLink = GAMES.find((g) => g.id === requested);
  if (deepLink) startGame(deepLink, true);
})();
