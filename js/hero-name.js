// The hero heading is the name, one word per line, in the page's language.
// It lives here instead of the content files because the water in
// js/water.js draws each line where it sits.
(() => {
    function render() {
        const lang = document.documentElement.lang === "ar" ? "ar" : "en";

        const title = document.getElementById("home-name");
        if (title) {
            const words = (title.dataset[`name${lang === "ar" ? "Ar" : "En"}`] || "").split("|").filter(Boolean);
            if (words.length && title.textContent !== words.join("")) {
                title.replaceChildren(...words.map((word) => {
                    const line = document.createElement("span");
                    line.className = "home__line";
                    line.textContent = word;
                    return line;
                }));
            }
        }

        const hint = document.getElementById("water-hint");
        if (hint && hint.dataset[lang]) hint.textContent = hint.dataset[lang];
    }

    // on a dark page the full photo fades into the background; on a light
    // page its dark studio can't fade away, so the portrait switches to the
    // cut-out (stored as base64 text, since it's committed like a text file)
    let cutout = null;

    function syncPortrait() {
        const photo = document.querySelector(".home__photo");
        if (!photo) return;
        if (!photo.dataset.full) photo.dataset.full = photo.getAttribute("src");
        const light = !document.body.classList.contains("dark-theme");
        const useCut = light && cutout;
        const src = useCut ? cutout : photo.dataset.full;
        if (photo.getAttribute("src") !== src) photo.setAttribute("src", src);
        photo.classList.toggle("home__photo--cut", Boolean(useCut));
    }

    function loadCutout() {
        fetch("Assets/img/portrait-cutout.txt")
            .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
            .then((text) => {
                cutout = `data:image/webp;base64,${text.replace(/\s+/g, "")}`;
                syncPortrait();
            })
            .catch(() => {});
        new MutationObserver(syncPortrait).observe(document.body, { attributes: true, attributeFilter: ["class"] });
        syncPortrait();
    }

    document.addEventListener("content:rendered", render);
    document.addEventListener("DOMContentLoaded", () => {
        render();
        loadCutout();
    });
})();
