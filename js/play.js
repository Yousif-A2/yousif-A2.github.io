// Small interactions through the page, all in the intro's language (code characters, amber, dots):
//   1. section titles decode out of code characters the first time they come into view
//   (the About numbers already count up in main.js)
//   2. the qualification timeline draws itself in amber as you scroll, lighting each point it passes
//   3. cards: a faint amber light follows the pointer along their edge
//   4. a thin reading-progress line at the top of the page
// Contact fields get an amber line that draws on focus (CSS only, in sections.css).
// With reduced motion only the progress line and the static styles stay.

const reduceMotion = !!window.REDUCE_MOTION;   // set in index.html; false = always animate
const GLYPHS = "01{}<>#$%&@=+/*";
const isArabic = (t) => /[\u0600-\u06FF]/.test(t);

/* ── 1. Decoding titles ──────────────────────────────────────────── */
const decoded = new WeakSet();

function decodeTitle(el) {
    const target = el.textContent;
    if (!target.trim() || decoded.has(el)) return;
    decoded.add(el);
    if (isArabic(target)) {
        // scrambling Latin characters inside Arabic breaks the letter joining, so Arabic eases in
        el.animate([{ opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0)" }], { duration: 600, easing: "ease-out" });
        return;
    }
    const duration = Math.min(900, 300 + target.length * 45);
    const start = performance.now();
    const tick = (now) => {
        if (el.textContent !== target && !el.dataset.decoding) return; // the language changed underneath
        const p = Math.min(1, (now - start) / duration);
        const settled = Math.floor(p * target.length);
        let out = "";
        for (let i = 0; i < target.length; i++) {
            if (i < settled || target[i] === " ") out += target[i];
            else out += `<span class="decode__glyph">${GLYPHS[(Math.random() * GLYPHS.length) | 0]}</span>`;
        }
        el.dataset.decoding = "1";
        el.innerHTML = out;
        if (p < 1) requestAnimationFrame(tick);
        else { el.textContent = target; delete el.dataset.decoding; }
    };
    requestAnimationFrame(tick);
}

/* ── watch for things entering the screen (content is re-rendered on language change) ── */
const seen = new IntersectionObserver((entries) => {
    for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        decodeTitle(el);
        seen.unobserve(el);
    }
}, { threshold: 0.6 });

function watch() {
    if (reduceMotion) return;
    document.querySelectorAll(".section__title").forEach((el) => {
        if (!decoded.has(el)) seen.observe(el);
    });
}

/* ── 2. The timeline draws itself ────────────────────────────────── */
function drawTimeline() {
    const mark = innerHeight * 0.62;   // the "pen" sits a little below the middle of the screen
    document.querySelectorAll(".qualification__active .qualification__data").forEach((row) => {
        const dot = row.querySelector(".qualification__rounder");
        const line = row.querySelector(".qualification__line");
        if (!dot) return;
        const d = dot.getBoundingClientRect();
        dot.classList.toggle("is-lit", reduceMotion || d.top + d.height / 2 < mark);
        if (line) {
            const r = line.getBoundingClientRect();
            const fill = reduceMotion ? 1 : Math.max(0, Math.min(1, (mark - r.top) / Math.max(1, r.height)));
            line.style.setProperty("--fill", fill.toFixed(3));
        }
    });
}

/* ── 3. Pointer light on cards ───────────────────────────────────── */
const SPOT = ".skills__content, .award, .post, .services__container.roles .role, .research__item";

function spotlight(e) {
    const card = e.target.closest?.(SPOT);
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
}

/* ── 4. Reading progress ─────────────────────────────────────────── */
const bar = document.createElement("div");
bar.className = "read-progress";
bar.setAttribute("aria-hidden", "true");
document.body.appendChild(bar);

function progress() {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
}

/* ── wiring ──────────────────────────────────────────────────────── */
let ticking = false;
function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
        ticking = false;
        progress();
        drawTimeline();
    });
}

window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll);
if (window.matchMedia("(pointer: fine)").matches) document.addEventListener("pointermove", spotlight, { passive: true });

// switching Education / Work shows another list: redraw it
document.addEventListener("click", (e) => {
    if (e.target.closest?.(".qualification__button")) requestAnimationFrame(drawTimeline);
});

function refresh() {
    document.body.classList.add("has-play");
    watch();
    drawTimeline();
    progress();
}
document.addEventListener("content:rendered", () => requestAnimationFrame(refresh));
if (document.body.dataset.rendered) refresh();
