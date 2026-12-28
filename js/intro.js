// Opening intro, once per visit:
//   1. the name decodes out of code characters, switching between Latin and Arabic,
//      while a counter follows the page actually loading
//   2. the portrait appears as a small circle with an amber ring (like the voice agent)
//   3. the circle flies to the portrait's place in the hero and opens up to its full shape
//   4. the overlay fades, the dot name assembles and the rest of the hero comes in
// A click, a key or a scroll skips straight to the end.

const root = document.documentElement;
const overlay = document.getElementById("intro");

if (overlay && root.classList.contains("intro-playing")) run();
else overlay?.remove();

function run() {
    const wordEl = document.getElementById("intro-word");
    const countEl = document.getElementById("intro-count");
    const skipEl = document.getElementById("intro-skip");
    const photo = document.querySelector(".home__photo");

    let lang = "en";
    try { lang = localStorage.getItem("portfolio-language") === "ar" ? "ar" : "en"; } catch {}
    const words = lang === "ar" ? ["يوسف", "Yousif", "{ AI }", "يوسف"] : ["Yousif", "يوسف", "{ AI }", "Yousif"];
    skipEl.textContent = lang === "ar" ? "اضغط للتخطي" : "Click to skip";
    overlay.dir = lang === "ar" ? "rtl" : "ltr";

    const GLYPHS = "01{}<>#$%&@=+/\\*";
    const isArabic = (t) => /[\u0600-\u06FF]/.test(t);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    let skipped = false;
    let finished = false;

    // ---------- 1. decode a word: letters settle left to right out of random code characters
    function decode(target, ms) {
        return new Promise((resolve) => {
            wordEl.classList.toggle("intro__word--ar", isArabic(target));
            if (isArabic(target)) {
                // scrambling Latin characters inside Arabic breaks the letter joining, so Arabic fades in instead
                wordEl.textContent = target;
                wordEl.animate([{ opacity: 0, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0)" }], { duration: ms * 0.7, easing: "ease-out" });
                setTimeout(resolve, ms);
                return;
            }
            const start = performance.now();
            const tick = (now) => {
                const p = Math.min(1, (now - start) / (ms * 0.75));
                const settled = Math.floor(p * target.length);
                let out = "";
                for (let i = 0; i < target.length; i++) {
                    if (i < settled || target[i] === " ") out += target[i];
                    else out += `<span class="intro__glyph">${GLYPHS[(Math.random() * GLYPHS.length) | 0]}</span>`;
                }
                wordEl.innerHTML = out;
                if (p < 1 && !skipped) requestAnimationFrame(tick);
                else { wordEl.textContent = target; setTimeout(resolve, skipped ? 0 : ms * 0.25); }
            };
            requestAnimationFrame(tick);
        });
    }

    // ---------- the counter follows real loading: content rendered, fonts ready, portrait loaded
    let ready = 0;
    const markReady = () => { ready += 1; };
    if (document.body.dataset.rendered) markReady(); else document.addEventListener("content:rendered", markReady, { once: true });
    (document.fonts?.ready ?? Promise.resolve()).then(markReady);
    if (!photo || photo.complete) markReady(); else { photo.addEventListener("load", markReady, { once: true }); photo.addEventListener("error", markReady, { once: true }); }

    let shown = 0;
    const counter = setInterval(() => {
        const goal = ready >= 3 ? 100 : Math.min(90, shown + 3);   // waits at 90 until everything is loaded
        shown = Math.min(goal, shown + (ready >= 3 ? 6 : 2));
        countEl.textContent = String(shown).padStart(3, "0");
    }, 30);
    const loaded = () => new Promise((resolve) => {
        const check = () => (shown >= 100 || skipped ? resolve() : setTimeout(check, 40));
        check();
    });

    // ---------- skip on click, key or wheel
    const skip = () => { skipped = true; };
    overlay.addEventListener("click", skip);
    window.addEventListener("keydown", skip, { once: true });
    window.addEventListener("wheel", skip, { once: true, passive: true });
    window.addEventListener("touchmove", skip, { once: true, passive: true });
    setTimeout(skip, 7000);   // never keep anyone waiting on a slow connection

    (async () => {
        for (const w of words) {
            if (skipped) break;
            await decode(w, 520);
        }
        await Promise.race([loaded(), wait(skipped ? 0 : 2500)]);
        if (skipped) return finish();

        // ---------- 2 + 3. the portrait: a small circle in the middle, then into its place
        const target = photo?.getBoundingClientRect();
        if (!photo || !target || target.width < 10) return finish();

        countEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" });
        await wordEl.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-12px)" }], { duration: 260, fill: "forwards", easing: "ease-in" }).finished;

        const clone = photo.cloneNode();
        clone.removeAttribute("srcset");
        clone.src = photo.currentSrc || photo.src;
        clone.className = "intro__photo";
        const cs = getComputedStyle(photo);
        Object.assign(clone.style, {
            left: `${target.left}px`, top: `${target.top}px`,
            width: `${target.width}px`, height: `${target.height}px`,
            objectFit: cs.objectFit, objectPosition: cs.objectPosition,
            borderRadius: cs.borderRadius,
            maskImage: cs.maskImage, webkitMaskImage: cs.webkitMaskImage
        });
        const ring = document.createElement("span");
        ring.className = "intro__ring";
        overlay.append(clone, ring);

        // where the face sits inside the photo, so the small circle shows the face
        const faceX = 50, faceY = 30;
        const circle = Math.min(140, innerWidth * 0.32);   // px, the circle in the middle
        const startScale = 1;
        const cx = innerWidth / 2 - (target.left + target.width * faceX / 100);
        const cy = innerHeight / 2 - (target.top + target.height * faceY / 100);
        const r0 = `circle(${circle / 2}px at ${faceX}% ${faceY}%)`;
        const r1 = `circle(${Math.hypot(target.width, target.height)}px at ${faceX}% ${faceY}%)`;
        ring.style.left = `${innerWidth / 2}px`;
        ring.style.top = `${innerHeight / 2}px`;
        ring.style.width = ring.style.height = `${circle + 8}px`;

        // pop in
        await clone.animate([
            { transform: `translate(${cx}px, ${cy}px) scale(0.2)`, clipPath: r0, opacity: 0, transformOrigin: `${faceX}% ${faceY}%` },
            { transform: `translate(${cx}px, ${cy}px) scale(${startScale})`, clipPath: r0, opacity: 1, transformOrigin: `${faceX}% ${faceY}%` }
        ], { duration: 380, easing: "cubic-bezier(.2,.9,.3,1.3)", fill: "forwards" }).finished;
        ring.animate([{ transform: "translate(-50%,-50%) scale(0.6)", opacity: 0.9 }, { transform: "translate(-50%,-50%) scale(2.4)", opacity: 0 }],
            { duration: 800, easing: "ease-out", fill: "forwards" });
        await wait(skipped ? 0 : 650);

        // fly into place while the circle opens up to the real shape
        overlay.classList.add("intro--leaving");
        await clone.animate([
            { transform: `translate(${cx}px, ${cy}px) scale(${startScale})`, clipPath: r0, transformOrigin: `${faceX}% ${faceY}%` },
            { transform: "translate(0, 0) scale(1)", clipPath: r1, transformOrigin: `${faceX}% ${faceY}%` }
        ], { duration: skipped ? 0 : 850, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" }).finished;
        finish();
    })();

    // ---------- 4. hand over to the page
    function finish() {
        if (finished) return;
        finished = true;
        clearInterval(counter);
        try { sessionStorage.setItem("intro-seen", "1"); } catch {}
        root.classList.add("intro-reveal");
        root.classList.remove("intro-playing");   // the real portrait shows at once, under the clone
        requestAnimationFrame(() => {
            overlay.querySelectorAll(".intro__photo, .intro__ring").forEach((el) => el.remove());
            overlay.classList.add("intro--gone");
        });
        document.dispatchEvent(new CustomEvent("intro:done"));
        setTimeout(() => {
            overlay.remove();
            root.classList.remove("intro-reveal");
        }, 1400);
    }
}
