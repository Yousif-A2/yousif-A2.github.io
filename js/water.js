// The hero is a water surface. The name is drawn under it, so a touch, a
// pointer passing over it or the voice card "talking" bends the letters.
// A small height field runs on the CPU and a WebGL shader refracts the
// text through it. The loop only runs while the water is moving.

const hero = document.querySelector(".home.section");
const canvas = document.getElementById("water");

if (hero && canvas) init();

function init() {
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false });
    if (!gl) {
        document.body.classList.add("no-water");
        return;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const DAMP = 0.974;

    // ── shader ──────────────────────────────────────────────────────
    const vert = `
        attribute vec2 p;
        varying vec2 vUv;
        void main() {
            vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
            gl_Position = vec4(p, 0.0, 1.0);
        }`;
    const frag = `
        precision mediump float;
        uniform sampler2D uH;
        uniform sampler2D uText;
        uniform vec2 uTexel;
        uniform vec3 uDeep;
        uniform vec3 uShallow;
        uniform vec3 uFoam;
        uniform float uSpec;
        varying vec2 vUv;
        void main() {
            float hL = texture2D(uH, vUv - vec2(uTexel.x, 0.0)).r;
            float hR = texture2D(uH, vUv + vec2(uTexel.x, 0.0)).r;
            float hU = texture2D(uH, vUv - vec2(0.0, uTexel.y)).r;
            float hD = texture2D(uH, vUv + vec2(0.0, uTexel.y)).r;
            vec2 g = vec2(hR - hL, hD - hU);

            // light falls from the top: shallow at the top, deep below
            float depth = smoothstep(-0.1, 1.15, vUv.y + 0.18 * vUv.x);
            vec3 water = mix(uShallow, uDeep, depth);

            vec4 t = texture2D(uText, vUv + g * 0.09);
            vec3 col = mix(water, t.rgb, t.a);

            vec3 n = normalize(vec3(-g * 7.0, 1.0));
            vec3 l = normalize(vec3(-0.45, -0.55, 0.7));
            float spec = pow(max(dot(n, l), 0.0), 48.0);
            col *= 1.0 + (g.y - g.x) * 1.6;
            col += uFoam * spec * uSpec;
            gl_FragColor = vec4(col, 1.0);
        }`;

    const program = link(gl, vert, frag);
    if (!program) {
        document.body.classList.add("no-water");
        return;
    }
    gl.useProgram(program);

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const pLoc = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(pLoc);
    gl.vertexAttribPointer(pLoc, 2, gl.FLOAT, false, 0, 0);

    const u = (name) => gl.getUniformLocation(program, name);
    const uTexel = u("uTexel");
    const uDeep = u("uDeep");
    const uShallow = u("uShallow");
    const uFoam = u("uFoam");
    const uSpec = u("uSpec");
    gl.uniform1i(u("uH"), 0);
    gl.uniform1i(u("uText"), 1);

    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const heightTex = makeTexture(gl, 0);
    const textTex = makeTexture(gl, 1);

    // ── state ───────────────────────────────────────────────────────
    const textCanvas = document.createElement("canvas");
    const tctx = textCanvas.getContext("2d");
    let w = 0;
    let h = 0;
    let dpr = 1;
    let cell = 5;
    let gw = 0;
    let gh = 0;
    let cur = new Float32Array(0);
    let prev = new Float32Array(0);
    let bytes = new Uint8Array(0);
    let running = false;
    let visible = true;
    let quiet = 0;
    let speaking = 0;
    let speakT = 0;
    let lastPointer = null;
    let greeted = false;

    function resize() {
        const rect = canvas.getBoundingClientRect();
        w = Math.max(1, Math.round(rect.width));
        h = Math.max(1, Math.round(rect.height));
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);

        cell = w < 700 ? 4 : 5;
        while ((w / cell) * (h / cell) > 70000) cell += 1;
        gw = Math.ceil(w / cell) + 2;
        gh = Math.ceil(h / cell) + 2;
        cur = new Float32Array(gw * gh);
        prev = new Float32Array(gw * gh);
        bytes = new Uint8Array(gw * gh).fill(128);
        gl.uniform2f(uTexel, 1 / gw, 1 / gh);
        uploadHeight();
        drawText();
    }

    // the name, drawn where the (transparent) heading sits in the page
    function drawText() {
        textCanvas.width = canvas.width;
        textCanvas.height = canvas.height;
        tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        tctx.clearRect(0, 0, w, h);

        const styles = getComputedStyle(document.body);
        applyColors(styles);
        tctx.fillStyle = styles.getPropertyValue("--water-ink").trim() || "#ece4d4";

        const origin = canvas.getBoundingClientRect();
        hero.querySelectorAll(".home__line").forEach((line) => {
            if (!line.textContent.trim()) return;
            const r = line.getBoundingClientRect();
            const cs = getComputedStyle(line);
            tctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            tctx.direction = cs.direction === "rtl" ? "rtl" : "ltr";
            if ("letterSpacing" in tctx) tctx.letterSpacing = cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing;
            tctx.textAlign = "start";
            tctx.textBaseline = "alphabetic";
            const m = tctx.measureText(line.textContent);
            const asc = m.fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.8;
            const desc = m.fontBoundingBoxDescent ?? parseFloat(cs.fontSize) * 0.2;
            const y = r.top - origin.top + (r.height - (asc + desc)) / 2 + asc;
            const x = (tctx.direction === "rtl" ? r.right : r.left) - origin.left;
            tctx.fillText(line.textContent, x, y);
        });

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, textTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas);
        render();
        document.body.classList.add("water-ready");
    }

    function applyColors(styles) {
        gl.uniform3fv(uDeep, hex(styles.getPropertyValue("--water-deep"), [0.03, 0.13, 0.16]));
        gl.uniform3fv(uShallow, hex(styles.getPropertyValue("--water-shallow"), [0.07, 0.25, 0.29]));
        gl.uniform3fv(uFoam, hex(styles.getPropertyValue("--water-foam"), [0.81, 0.93, 0.92]));
        gl.uniform1f(uSpec, document.body.classList.contains("dark-theme") ? 0.55 : 0.35);
    }

    // ── simulation ──────────────────────────────────────────────────
    function drop(px, py, amp, radius = 3) {
        if (!gw) return;
        const cx = Math.round(px / cell) + 1;
        const cy = Math.round(py / cell) + 1;
        const r2 = radius * radius;
        for (let y = -radius; y <= radius; y++) {
            for (let x = -radius; x <= radius; x++) {
                const d2 = x * x + y * y;
                if (d2 > r2) continue;
                const gx = cx + x;
                const gy = cy + y;
                if (gx < 1 || gy < 1 || gx >= gw - 1 || gy >= gh - 1) continue;
                cur[gy * gw + gx] += amp * (1 - d2 / r2);
            }
        }
        start();
    }

    function step() {
        let peak = 0;
        for (let y = 1; y < gh - 1; y++) {
            let i = y * gw + 1;
            for (let x = 1; x < gw - 1; x++, i++) {
                const v = ((cur[i - 1] + cur[i + 1] + cur[i - gw] + cur[i + gw]) * 0.5 - prev[i]) * DAMP;
                prev[i] = v;
                const a = v < 0 ? -v : v;
                if (a > peak) peak = a;
            }
        }
        const t = cur;
        cur = prev;
        prev = t;
        return peak;
    }

    function uploadHeight() {
        for (let i = 0; i < cur.length; i++) {
            const v = 128 + cur[i] * 30;
            bytes[i] = v < 0 ? 0 : v > 255 ? 255 : v;
        }
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, heightTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gw, gh, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
    }

    function render() {
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function frame(now) {
        if (!running) return;
        if (speaking) talk(now);
        const peak = step();
        uploadHeight();
        render();

        quiet = peak < 0.012 && !speaking ? quiet + 1 : 0;
        if (quiet > 24 || !visible) {
            cur.fill(0);
            prev.fill(0);
            uploadHeight();
            render();
            running = false;
            return;
        }
        requestAnimationFrame(frame);
    }

    function start() {
        if (running || !visible || reduceMotion.matches) return;
        running = true;
        quiet = 0;
        requestAnimationFrame(frame);
    }

    // ── the voice card talks into the water ────────────────────────
    const card = document.getElementById("call-card");
    function talk(now) {
        if (now - speakT < 95 || !card) return;
        speakT = now;
        const c = card.getBoundingClientRect();
        const o = canvas.getBoundingClientRect();
        const t = now / 1000;
        const envelope = Math.abs(Math.sin(t * 6.3) * Math.sin(t * 2.1 + 1.3));
        const rtl = getComputedStyle(card).direction === "rtl";
        const x = (rtl ? c.right + 14 : c.left - 14) - o.left;
        const y = c.top - o.top + c.height * (0.3 + 0.4 * Math.random());
        drop(x, y, 0.8 + envelope * 2.6, 2);
    }
    if (card) {
        const on = () => { speaking = 1; start(); };
        const off = () => { speaking = 0; };
        card.addEventListener("pointerenter", on);
        card.addEventListener("pointerleave", off);
        card.addEventListener("focus", on);
        card.addEventListener("blur", off);
    }

    // ── touch and pointer ──────────────────────────────────────────
    function local(e) {
        const o = canvas.getBoundingClientRect();
        return [e.clientX - o.left, e.clientY - o.top];
    }
    hero.addEventListener("pointermove", (e) => {
        if (reduceMotion.matches) return;
        const [x, y] = local(e);
        if (lastPointer) {
            const dx = x - lastPointer[0];
            const dy = y - lastPointer[1];
            const dist = Math.hypot(dx, dy);
            const n = Math.min(6, Math.ceil(dist / (cell * 2)));
            const amp = Math.min(1.1, 0.25 + dist / 60);
            for (let k = 1; k <= n; k++) {
                drop(lastPointer[0] + (dx * k) / n, lastPointer[1] + (dy * k) / n, amp / n + 0.12, 2);
            }
        }
        lastPointer = [x, y];
    }, { passive: true });
    hero.addEventListener("pointerleave", () => { lastPointer = null; });
    hero.addEventListener("pointerdown", (e) => {
        if (reduceMotion.matches || e.target.closest("a, button")) return;
        const [x, y] = local(e);
        drop(x, y, 4.2, 4);
        document.body.classList.add("water-touched");
    }, { passive: true });

    // one drop under the name when the page opens, so it reads as water
    function greet() {
        if (greeted || reduceMotion.matches) return;
        greeted = true;
        const line = hero.querySelector(".home__line");
        if (!line) return;
        const r = line.getBoundingClientRect();
        const o = canvas.getBoundingClientRect();
        setTimeout(() => drop(r.left - o.left + r.width * 0.32, r.top - o.top + r.height * 0.55, 5, 5), 500);
    }

    // ── lifecycle ──────────────────────────────────────────────────
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && speaking) start();
    }).observe(hero);

    document.addEventListener("visibilitychange", () => {
        visible = !document.hidden;
    });

    let resizeTimer = 0;
    new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(resize, 120);
    }).observe(hero);

    // theme and language both change classes on body
    const look = () => `${document.body.classList.contains("dark-theme")}|${document.body.classList.contains("rtl")}`;
    let lastLook = look();
    new MutationObserver(() => {
        const now = look();
        if (now === lastLook) return;
        lastLook = now;
        requestAnimationFrame(drawText);
    }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("content:rendered", () => requestAnimationFrame(() => { drawText(); greet(); }));

    (document.fonts?.ready ?? Promise.resolve()).then(() => {
        resize();
        if (document.body.dataset.rendered) greet();
    });
}

function link(gl, vsrc, fsrc) {
    const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, vsrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
}

function makeTexture(gl, unit) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
}

function hex(value, fallback) {
    const m = /^#?([0-9a-f]{6})$/i.exec((value || "").trim());
    if (!m) return fallback;
    const n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
