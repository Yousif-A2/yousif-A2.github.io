// One grid behind the whole page, like a circuit board under the content.
// - The grid drifts slower than the page on scroll, so it reads as a layer behind.
// - Near the pointer the grid crossings light up as dots, the same dots as the name.
// - Now and then a short amber signal runs along the lines and turns at a crossing.
// Drawing stops when the tab is hidden; with reduced motion only the still grid is drawn.

const canvas = document.createElement("canvas");
canvas.className = "backdrop";
canvas.setAttribute("aria-hidden", "true");
document.body.prepend(canvas);

const ctx = canvas.getContext("2d");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(pointer: fine)");

const CELL = 48;           // same spacing as the old hero grid
const PARALLAX = 0.3;      // the grid moves at 30% of the scroll speed
const LANTERN = 190;       // radius around the pointer where crossings light up
const MAX_SIGNALS = 4;

let w = 0, h = 0, dpr = 1;
let colors = { line: "rgba(238,240,245,0.04)", dot: "#eef0f5", hot: "#f0b45a" };
let pointer = null;        // {x, y} in viewport pixels
let signals = [];
let nextSignalAt = 0;
let raf = 0;
let last = 0;

function readColors() {
    const s = getComputedStyle(document.body);
    colors = {
        line: s.getPropertyValue("--grid-line").trim() || colors.line,
        dot: s.getPropertyValue("--field-ink").trim() || colors.dot,
        hot: s.getPropertyValue("--field-hot").trim() || colors.hot
    };
}

function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    readColors();
    draw(performance.now());
}

// where the grid starts on screen for the current scroll position
function gridOffset() {
    const shift = (window.scrollY * PARALLAX) % CELL;
    return { ox: -1, oy: -shift - 1 };
}

// a signal lives in page-grid coordinates (column/row) so it scrolls with the grid
function spawnSignal() {
    const cols = Math.ceil(w / CELL) + 1;
    const rows = Math.ceil(h / CELL) + 2;
    const baseRow = Math.floor((window.scrollY * PARALLAX) / CELL);
    const horizontal = Math.random() < 0.5;
    signals.push({
        x: Math.floor(Math.random() * cols),
        y: baseRow + Math.floor(Math.random() * rows),
        dir: horizontal ? [Math.random() < 0.5 ? 1 : -1, 0] : [0, Math.random() < 0.5 ? 1 : -1],
        travelled: 0,                                  // cells moved on the current leg
        leg: 3 + Math.floor(Math.random() * 6),         // cells before it may turn
        turns: Math.floor(Math.random() * 3),           // how many turns it takes
        progress: 0,                                    // 0..1 inside the current cell
        trail: [],                                      // recent crossings, for the fading tail
        life: 1,
        speed: 5 + Math.random() * 4                    // cells per second
    });
}

function stepSignals(dt) {
    for (const s of signals) {
        if (s.turns < 0) {
            s.life -= dt * 1.6;                          // fade out after the last leg
            continue;
        }
        s.progress += s.speed * dt;
        while (s.progress >= 1) {
            s.progress -= 1;
            s.trail.push([s.x, s.y]);
            if (s.trail.length > 4) s.trail.shift();
            s.x += s.dir[0];
            s.y += s.dir[1];
            s.travelled += 1;
            if (s.travelled >= s.leg) {
                s.travelled = 0;
                s.leg = 3 + Math.floor(Math.random() * 6);
                s.turns -= 1;
                if (s.turns >= 0) {
                    const side = Math.random() < 0.5 ? 1 : -1;
                    s.dir = s.dir[0] !== 0 ? [0, side] : [side, 0];
                } else {
                    s.progress = 0;
                    break;
                }
            }
        }
    }
    signals = signals.filter((s) => s.life > 0);
}

function draw(now) {
    const { ox, oy } = gridOffset();
    const baseRow = Math.floor((window.scrollY * PARALLAX) / CELL);
    ctx.clearRect(0, 0, w, h);

    // 1. the grid itself
    ctx.strokeStyle = colors.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = ox; x <= w; x += CELL) {
        ctx.moveTo(Math.round(x) + 0.5, 0);
        ctx.lineTo(Math.round(x) + 0.5, h);
    }
    for (let y = oy; y <= h; y += CELL) {
        ctx.moveTo(0, Math.round(y) + 0.5);
        ctx.lineTo(w, Math.round(y) + 0.5);
    }
    ctx.stroke();

    // 2. crossings near the pointer light up as dots
    if (pointer) {
        const c0 = Math.floor((pointer.x - LANTERN - ox) / CELL);
        const c1 = Math.ceil((pointer.x + LANTERN - ox) / CELL);
        const r0 = Math.floor((pointer.y - LANTERN - oy) / CELL);
        const r1 = Math.ceil((pointer.y + LANTERN - oy) / CELL);
        for (let c = c0; c <= c1; c++) {
            for (let r = r0; r <= r1; r++) {
                const x = ox + c * CELL + 0.5;
                const y = oy + r * CELL + 0.5;
                const d = Math.hypot(x - pointer.x, y - pointer.y);
                if (d > LANTERN) continue;
                const t = 1 - d / LANTERN;
                const size = 1.5 + t * 2.5;
                ctx.globalAlpha = t * t * 0.6;
                ctx.fillStyle = t > 0.72 ? colors.hot : colors.dot;
                ctx.fillRect(x - size / 2, y - size / 2, size, size);
            }
        }
        ctx.globalAlpha = 1;
    }

    // 3. signals: a bright head with a short fading tail along the lines
    for (const s of signals) {
        const toScreen = ([cx, cy]) => [ox + cx * CELL + 0.5, oy + (cy - baseRow) * CELL + 0.5];
        const head = toScreen([s.x + s.dir[0] * s.progress, s.y + s.dir[1] * s.progress]);
        const points = [...s.trail.map(toScreen), toScreen([s.x, s.y]), head];
        ctx.lineCap = "round";
        for (let i = 1; i < points.length; i++) {
            const a = (i / points.length) * 0.55 * Math.max(0, s.life);
            ctx.strokeStyle = colors.hot;
            ctx.globalAlpha = a;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(points[i - 1][0], points[i - 1][1]);
            ctx.lineTo(points[i][0], points[i][1]);
            ctx.stroke();
        }
        ctx.globalAlpha = 0.9 * Math.max(0, s.life);
        ctx.fillStyle = colors.hot;
        ctx.fillRect(head[0] - 1.5, head[1] - 1.5, 3, 3);
        ctx.globalAlpha = 1;
    }
}

function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (now >= nextSignalAt && signals.length < MAX_SIGNALS) {
        spawnSignal();
        nextSignalAt = now + 900 + Math.random() * 1600;
    }
    stepSignals(dt);
    draw(now);
    raf = requestAnimationFrame(frame);
}

function start() {
    if (raf || reduceMotion.matches || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
}

function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
}

window.addEventListener("resize", resize);
window.addEventListener("scroll", () => { if (!raf) draw(performance.now()); }, { passive: true });
document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
reduceMotion.addEventListener?.("change", () => { stop(); signals = []; start(); draw(performance.now()); });

if (finePointer.matches) {
    window.addEventListener("pointermove", (e) => {
        pointer = { x: e.clientX, y: e.clientY };
        if (!raf) draw(performance.now());
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => {
        pointer = null;
        if (!raf) draw(performance.now());
    });
}

// the theme toggle changes the colors: watch the body class
new MutationObserver(() => { readColors(); draw(performance.now()); })
    .observe(document.body, { attributes: true, attributeFilter: ["class"] });

resize();
start();
