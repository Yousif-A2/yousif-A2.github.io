// The hero name rests as a dot matrix. Each dot has a home inside the
// letters; the pointer pushes dots away, they turn into code glyphs while
// they move and settle back into dots. A tap sends a shockwave. The loop
// only runs while something is still moving.

const hero = document.querySelector(".home.section");
const canvas = document.getElementById("field");

if (hero && canvas) init();

function init() {
    const ctx = canvas.getContext("2d");
    const reduceMotion = { matches: !!window.REDUCE_MOTION };   // set in index.html
    const CHARS = "01{}<>#$%&@=+LLMRAGAIPYTORCHGEMINIAGENTVECTORSQLNWC".split("");

    let w = 0;
    let h = 0;
    let dpr = 1;
    let step = 7;
    let particles = [];
    let atlas = null;
    let cell = 0;
    let running = false;
    let visible = true;
    let pointer = null;
    let still = 0;
    let colors = { ink: "#e6edf3", hot: "#5b8cff", dim: "#3a4352" };
    let entered = false;

    // row 0: the resting dot; row 1: a glyph near the pointer; row 2: a loose glyph
    function buildAtlas() {
        cell = Math.ceil(step * 2 * dpr);
        atlas = document.createElement("canvas");
        atlas.width = cell * CHARS.length;
        atlas.height = cell * 3;
        const a = atlas.getContext("2d");
        const dot = Math.max(2, Math.round(step * 0.78 * dpr));
        a.fillStyle = colors.ink;
        CHARS.forEach((_, i) => a.fillRect(i * cell + (cell - dot) / 2, (cell - dot) / 2, dot, dot));
        a.font = `700 ${Math.round(step * 1.6 * dpr)}px "JetBrains Mono", ui-monospace, monospace`;
        a.textAlign = "center";
        a.textBaseline = "middle";
        [colors.hot, colors.ink].forEach((color, k) => {
            a.fillStyle = color;
            CHARS.forEach((ch, i) => a.fillText(ch, i * cell + cell / 2, (k + 1) * cell + cell / 2));
        });
    }

    function readColors() {
        const s = getComputedStyle(document.body);
        colors = {
            ink: s.getPropertyValue("--field-ink").trim() || colors.ink,
            hot: s.getPropertyValue("--field-hot").trim() || colors.hot,
            dim: s.getPropertyValue("--field-dim").trim() || colors.dim
        };
    }

    // sample the heading lines into home positions
    function layout(scatter) {
        const rect = canvas.getBoundingClientRect();
        w = Math.max(1, Math.round(rect.width));
        h = Math.max(1, Math.round(rect.height));
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        step = w < 700 ? 4 : w < 1200 ? 6 : 7;
        readColors();
        buildAtlas();

        const off = document.createElement("canvas");
        off.width = w;
        off.height = h;
        const o = off.getContext("2d");
        o.fillStyle = "#000";
        hero.querySelectorAll(".home__line").forEach((line) => {
            if (!line.textContent.trim()) return;
            const r = line.getBoundingClientRect();
            const cs = getComputedStyle(line);
            o.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            o.direction = cs.direction === "rtl" ? "rtl" : "ltr";
            if ("letterSpacing" in o) o.letterSpacing = cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing;
            o.textAlign = "start";
            o.textBaseline = "alphabetic";
            const m = o.measureText(line.textContent);
            const asc = m.fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.8;
            const desc = m.fontBoundingBoxDescent ?? parseFloat(cs.fontSize) * 0.2;
            const y = r.top - rect.top + (r.height - (asc + desc)) / 2 + asc;
            const x = (o.direction === "rtl" ? r.right : r.left) - rect.left;
            o.fillText(line.textContent, x, y);
        });

        const data = o.getImageData(0, 0, w, h).data;
        const homes = [];
        for (let y = 0; y < h; y += step) {
            for (let x = 0; x < w; x += step) {
                if (data[(y * w + x) * 4 + 3] > 140) homes.push([x, y]);
            }
        }

        const old = particles;
        particles = homes.map(([x, y], i) => {
            const prev = old[i];
            const start = scatter && !reduceMotion.matches
                ? [x + (Math.random() - 0.5) * w * 0.9, y + (Math.random() - 0.5) * h * 0.9]
                : prev ? [prev.x, prev.y] : [x, y];
            return {
                x: start[0],
                y: start[1],
                vx: 0,
                vy: 0,
                hx: x,
                hy: y,
                c: (Math.random() * CHARS.length) | 0,
                heat: 0
            };
        });

        entered = true;
        document.body.classList.add("field-ready");
        draw();
        if (!reduceMotion.matches) start();
    }

    function tick() {
        let energy = 0;
        const R = w < 700 ? 80 : 140;
        const R2 = R * R;
        for (const p of particles) {
            if (pointer) {
                const dx = p.x - pointer[0];
                const dy = p.y - pointer[1];
                const d2 = dx * dx + dy * dy;
                if (d2 < R2 && d2 > 0.01) {
                    const d = Math.sqrt(d2);
                    const f = (1 - d / R) * 3.2;
                    p.vx += (dx / d) * f;
                    p.vy += (dy / d) * f;
                    p.heat = 1;
                    if (Math.random() < 0.08) p.c = (Math.random() * CHARS.length) | 0;
                }
            }
            p.vx += (p.hx - p.x) * 0.055;
            p.vy += (p.hy - p.y) * 0.055;
            p.vx *= 0.84;
            p.vy *= 0.84;
            p.x += p.vx;
            p.y += p.vy;
            p.heat *= 0.94;
            energy += Math.abs(p.vx) + Math.abs(p.vy) + p.heat;
        }
        return energy / Math.max(1, particles.length);
    }

    function draw() {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (!atlas) return;
        const half = cell / 2;
        for (const p of particles) {
            const off = Math.hypot(p.x - p.hx, p.y - p.hy);
            const row = p.heat > 0.3 ? 1 : off > step * 1.5 || p.heat > 0.06 ? 2 : 0;
            ctx.drawImage(atlas, p.c * cell, row * cell, cell, cell, Math.round(p.x * dpr - half), Math.round(p.y * dpr - half), cell, cell);
        }
    }

    // physics runs in fixed 60 Hz steps, so a throttled or slow tab
    // still settles on time instead of freezing mid-flight
    let last = 0;
    function frame(now) {
        if (!running) return;
        const steps = last ? Math.min(30, Math.max(1, Math.round((now - last) / 16.7))) : 1;
        last = now;
        let e = 0;
        for (let k = 0; k < steps; k++) e = tick();
        draw();
        still = e < 0.05 && !pointer ? still + steps : 0;
        if (still > 20 || !visible) {
            // land every dot exactly on its home so the matrix rests crisp
            for (const p of particles) {
                p.x = p.hx;
                p.y = p.hy;
                p.vx = 0;
                p.vy = 0;
                p.heat = 0;
            }
            draw();
            running = false;
            last = 0;
            return;
        }
        requestAnimationFrame(frame);
    }

    function start() {
        if (running || !visible) return;
        running = true;
        still = 0;
        requestAnimationFrame(frame);
    }

    function local(e) {
        const o = canvas.getBoundingClientRect();
        return [e.clientX - o.left, e.clientY - o.top];
    }

    // the pointer always moves the dots, even with reduced motion on: it only
    // answers the visitor's own hand. The entrance and the card flicker stay off.
    hero.addEventListener("pointermove", (e) => {
        pointer = local(e);
        start();
    }, { passive: true });

    hero.addEventListener("pointerleave", () => { pointer = null; });
    hero.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") pointer = null; });
    hero.addEventListener("pointercancel", () => { pointer = null; });

    hero.addEventListener("pointerdown", (e) => {
        if (e.target.closest("a, button")) return;
        const [x, y] = local(e);
        for (const p of particles) {
            const dx = p.x - x;
            const dy = p.y - y;
            const d = Math.hypot(dx, dy) || 1;
            const f = Math.max(0, 1 - d / 420) * 26;
            p.vx += (dx / d) * f;
            p.vy += (dy / d) * f;
            p.heat = Math.max(p.heat, f / 26);
            p.c = (Math.random() * CHARS.length) | 0;
        }
        document.body.classList.add("field-touched");
        start();
    }, { passive: true });

    // the voice card "speaks": while it is hovered, dots flicker into code
    const card = document.getElementById("call-card");
    let talkTimer = 0;
    if (card) {
        const talk = () => {
            for (let k = 0; k < 14; k++) {
                const p = particles[(Math.random() * particles.length) | 0];
                if (!p) break;
                p.c = (Math.random() * CHARS.length) | 0;
                p.heat = 1;
            }
            draw();
        };
        const on = () => {
            if (reduceMotion.matches || talkTimer) return;
            talkTimer = setInterval(talk, 90);
        };
        const off = () => {
            clearInterval(talkTimer);
            talkTimer = 0;
            start();
        };
        card.addEventListener("pointerenter", on);
        card.addEventListener("pointerleave", off);
        card.addEventListener("focus", on);
        card.addEventListener("blur", off);
    }

    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
    }).observe(hero);

    document.addEventListener("visibilitychange", () => {
        visible = !document.hidden;
        if (visible) start();
    });

    let resizeTimer = 0;
    new ResizeObserver(() => {
        if (!entered) return;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => layout(false), 150);
    }).observe(hero);

    const look = () => `${document.body.classList.contains("dark-theme")}|${document.body.classList.contains("rtl")}`;
    let lastLook = look();
    new MutationObserver(() => {
        const now = look();
        if (now === lastLook) return;
        lastLook = now;
        requestAnimationFrame(() => layout(true));
    }).observe(document.body, { attributes: true, attributeFilter: ["class"] });

    // the opening intro covers the name while it first assembles, so it asks for a replay when it leaves
    document.addEventListener("intro:done", () => requestAnimationFrame(() => layout(true)));

    let fontsReady = false;
    document.addEventListener("content:rendered", () => {
        if (fontsReady) requestAnimationFrame(() => layout(!entered));
    });

    (document.fonts?.ready ?? Promise.resolve()).then(() => {
        fontsReady = true;
        if (document.body.dataset.rendered) layout(!entered);
    });
}
