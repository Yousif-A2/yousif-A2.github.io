/* ===================================================================
   craft.js — the moving parts of the portfolio
   1. A voice line under the hero that answers the pointer
   2. Line figures in the services cards (@lucasmarkes/hairline, MIT)
   3. The projects map: lines draw in, a pulse runs along a project's links
   Everything rests only if window.REDUCE_MOTION is switched on in index.html.
   =================================================================== */

import { relay, plot, exploded, dish } from "https://cdn.jsdelivr.net/npm/@lucasmarkes/hairline@0.5.1/dist/index.js";

const reduceMotion = !!window.REDUCE_MOTION;   // set in index.html; false = always animate
const FIGURES = { relay, plot, exploded, dish };

/* ── 1. Voice line ───────────────────────────────────────────────── */
function voiceLine() {
    const canvas = document.getElementById("voice-line");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let w = 0;
    let h = 0;
    let running = false;
    let raf = 0;
    let t = 0;

    // the pointer leaves energy behind it, the way a voice leaves a trace
    const pointer = { x: 0.5, energy: 0, target: 0 };

    function resize() {
        const rect = canvas.getBoundingClientRect();
        w = rect.width;
        h = rect.height;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (!running) draw();
    }

    function readColors() {
        const cs = getComputedStyle(document.body);
        return {
            base: cs.getPropertyValue("--text-muted").trim() || "#7a8296",
            accent: cs.getPropertyValue("--accent").trim() || "#f0b45a"
        };
    }

    let colors = readColors();

    function y(x01, layer) {
        // a calm carrier, plus a spoken burst around the pointer
        const carrier =
            Math.sin(x01 * 18 + t * 1.1 + layer) * 0.18 +
            Math.sin(x01 * 41 - t * 1.7 + layer * 2) * 0.08;
        const d = x01 - pointer.x;
        const envelope = Math.exp(-(d * d) / 0.006);
        const speech =
            (Math.sin(x01 * 120 - t * 9 + layer) * 0.6 + Math.sin(x01 * 63 + t * 6) * 0.4) *
            envelope *
            pointer.energy;
        return h / 2 + (carrier * 6 + speech * h * 0.38) * (1 - layer * 0.35);
    }

    function stroke(layer, color, alpha, width, gradient) {
        ctx.beginPath();
        const step = 3;
        for (let x = 0; x <= w; x += step) {
            const yy = y(x / w, layer);
            if (x === 0) ctx.moveTo(x, yy);
            else ctx.lineTo(x, yy);
        }
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = gradient || color;
        ctx.lineWidth = width;
        ctx.stroke();
        ctx.globalAlpha = 1;
    }

    function draw() {
        ctx.clearRect(0, 0, w, h);
        stroke(1, colors.base, 0.25, 1);
        stroke(0, colors.base, 0.55, 1.25);

        if (pointer.energy > 0.01) {
            // the spoken part of the line takes the accent, fading out from the pointer
            const g = ctx.createLinearGradient(0, 0, w, 0);
            const px = pointer.x;
            const spread = 0.12;
            g.addColorStop(0, "rgba(0,0,0,0)");
            g.addColorStop(Math.max(0, px - spread), "rgba(0,0,0,0)");
            g.addColorStop(Math.min(1, Math.max(0, px)), colors.accent);
            g.addColorStop(Math.min(1, px + spread), "rgba(0,0,0,0)");
            g.addColorStop(1, "rgba(0,0,0,0)");
            stroke(0, colors.accent, Math.min(1, pointer.energy * 1.4), 1.75, g);
        }
    }

    function frame() {
        t += 0.016;
        pointer.energy += (pointer.target - pointer.energy) * 0.06;
        pointer.target *= 0.965;
        draw();
        raf = requestAnimationFrame(frame);
    }

    function start() {
        if (running || reduceMotion) return;
        running = true;
        raf = requestAnimationFrame(frame);
    }

    function stop() {
        running = false;
        cancelAnimationFrame(raf);
    }

    let lastX = null;
    window.addEventListener(
        "pointermove",
        (e) => {
            const rect = canvas.getBoundingClientRect();
            const near = e.clientY > rect.top - 360 && e.clientY < rect.bottom + 80;
            if (!near) return;
            const x01 = (e.clientX - rect.left) / rect.width;
            const speed = lastX === null ? 0 : Math.abs(x01 - lastX);
            lastX = x01;
            pointer.x += (x01 - pointer.x) * 0.5;
            pointer.target = Math.min(1, pointer.target + speed * 9 + 0.04);
        },
        { passive: true }
    );

    // a short greeting when the page opens, so the line shows what it does
    if (!reduceMotion) {
        setTimeout(() => {
            pointer.x = 0.32;
            pointer.target = 0.9;
        }, 700);
    }

    new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop())).observe(canvas);
    new ResizeObserver(resize).observe(canvas);
    new MutationObserver(() => {
        colors = readColors();
        if (!running) draw();
    }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    resize();
}

/* ── 2. Line figures ─────────────────────────────────────────────── */
const mounted = new WeakMap();

function mountFigures() {
    document.querySelectorAll("[data-figure]").forEach((el) => {
        if (mounted.has(el)) return;
        const make = FIGURES[el.dataset.figure];
        if (!make) return;
        const figure = make(el, { play: !reduceMotion, intensity: 0.6, theme: "dark" });
        mounted.set(el, figure);
        const card = el.closest(".services__content, .new-project-bg");
        if (card) {
            card.addEventListener("pointerenter", () => figure.update({ intensity: 0.9 }));
            card.addEventListener("pointerleave", () => figure.update({ intensity: 0.6 }));
        }
    });
}

/* ── 3. Projects map ─────────────────────────────────────────────── */
const reveal = new IntersectionObserver(
    (entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add("is-drawn");
                reveal.unobserve(entry.target);
            }
        });
    },
    { threshold: 0.25 }
);

function wireMaps() {
    document.querySelectorAll(".project-map").forEach((board) => {
        if (board.dataset.wired) return;
        board.dataset.wired = "true";
        if (reduceMotion) board.classList.add("is-drawn");
        else reveal.observe(board);

        const edges = [...board.querySelectorAll(".project-map__edge")];
        const nodes = [...board.querySelectorAll(".project-map__node")];
        const pulse = board.querySelector(".project-map__pulse");
        let pulseAnim = null;

        function runPulse(path) {
            if (!pulse || reduceMotion || !path.getTotalLength) return;
            const len = path.getTotalLength();
            pulseAnim?.cancel?.();
            const start = performance.now();
            const duration = 700;
            pulse.style.opacity = "1";
            function step(now) {
                const k = Math.min(1, (now - start) / duration);
                const eased = 1 - Math.pow(1 - k, 3);
                const p = path.getPointAtLength(len * eased);
                pulse.setAttribute("cx", p.x);
                pulse.setAttribute("cy", p.y);
                if (k < 1) pulseAnim = { id: requestAnimationFrame(step), cancel() { cancelAnimationFrame(this.id); } };
                else pulse.style.opacity = "0";
            }
            pulseAnim = { id: requestAnimationFrame(step), cancel() { cancelAnimationFrame(this.id); } };
        }

        function focusNode(i) {
            board.classList.add("has-hot");
            nodes.forEach((n) => n.classList.toggle("is-hot", n.dataset.index === String(i)));
            let first = null;
            edges.forEach((e) => {
                const hot = e.dataset.a === String(i) || e.dataset.b === String(i);
                e.classList.toggle("is-hot", hot);
                if (hot) {
                    nodes[e.dataset.a === String(i) ? e.dataset.b : e.dataset.a]?.classList.add("is-near");
                    if (!first) first = e;
                }
            });
            if (first) runPulse(first);
        }

        function clear() {
            board.classList.remove("has-hot");
            nodes.forEach((n) => n.classList.remove("is-hot", "is-near"));
            edges.forEach((e) => e.classList.remove("is-hot"));
        }

        nodes.forEach((node) => {
            node.addEventListener("pointerenter", () => focusNode(node.dataset.index));
            node.addEventListener("focus", () => focusNode(node.dataset.index));
            node.addEventListener("pointerleave", clear);
            node.addEventListener("blur", clear);
        });
    });

    // a map in a tab that was hidden draws when its tab opens
    document.querySelectorAll(".projects__button").forEach((tab) => {
        if (tab.dataset.wiredMap) return;
        tab.dataset.wiredMap = "true";
        tab.addEventListener("click", () => {
            setTimeout(() => {
                document.querySelectorAll(".projects__content.projects__active .project-map").forEach((b) => b.classList.add("is-drawn"));
            }, 30);
        });
    });
}

/* ── 4. The call card waveform keeps talking ─────────────────────────
   Like a voice note playing: a playhead walks across the bars and paints
   them amber, every bar breathes at its own pace, and the bars around the
   playhead jump the most, where the voice "is" right now. Hover speeds it up.
   It rests when the card is off screen, the tab is hidden, or motion is reduced. */
let callCardStarted = false;
function callCard() {
    const card = document.getElementById("call-card");
    const bars = [...(card?.querySelectorAll(".call-card__wave rect") ?? [])];
    if (!card || !bars.length || callCardStarted) return;
    callCardStarted = true;
    card.classList.add("is-live");

    const n = bars.length;
    // each bar gets its own speed and phase so they never move in step
    const voice = bars.map((_, i) => ({
        speed: 3.2 + ((i * 7919) % 13) / 13 * 3.6,
        phase: ((i * 104729) % 97) / 97 * Math.PI * 2
    }));

    if (reduceMotion) {
        bars.forEach((r, i) => r.classList.toggle("is-played", i < n / 2));
        return;
    }

    const PLAY_SECONDS = 5;      // one pass of the playhead
    const REST_SECONDS = 0.8;    // a short pause before it plays again
    let hover = 0, hoverTarget = 0;
    let visible = true;
    let raf = 0, last = performance.now(), t = 0, played = 0;

    card.addEventListener("pointerenter", () => (hoverTarget = 1));
    card.addEventListener("pointerleave", () => (hoverTarget = 0));
    card.addEventListener("focus", () => (hoverTarget = 1));
    card.addEventListener("blur", () => (hoverTarget = 0));

    function frame(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        hover += (hoverTarget - hover) * Math.min(1, dt * 6);
        const pace = 1 + hover * 0.9;
        t += dt * pace;
        played = (played + dt * pace) % (PLAY_SECONDS + REST_SECONDS);
        const head = Math.min(1, played / PLAY_SECONDS) * n;    // bar index of the playhead
        const resting = played > PLAY_SECONDS;

        for (let i = 0; i < n; i++) {
            const v = voice[i];
            const breathe = 0.5 + 0.5 * Math.sin(t * v.speed + v.phase);     // 0..1
            const near = resting ? 0 : Math.exp(-((i - head) ** 2) / 6);     // 1 right at the playhead
            const scale = 0.45 + 0.4 * breathe * (0.6 + hover * 0.4) + near * 0.35;
            bars[i].style.transform = `scaleY(${scale.toFixed(3)})`;
            bars[i].classList.toggle("is-played", i < head && !resting);
        }
        raf = requestAnimationFrame(frame);
    }

    const start = () => { if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(card);
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
    start();
}

function afterRender() {
    mountFigures();
    wireMaps();
    callCard();
}

voiceLine();
document.addEventListener("content:rendered", afterRender);
if (document.body.dataset.rendered) afterRender();
