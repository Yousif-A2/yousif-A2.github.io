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

    // the portrait is a cut-out WebP stored as base64 text, so it can be
    // committed like any other text file; if it can't load, show the full photo
    function loadPortrait() {
        const photo = document.querySelector(".home__photo[data-cutout]");
        if (!photo || photo.dataset.loaded) return;
        photo.dataset.loaded = "true";
        const plain = () => {
            photo.src = photo.dataset.fallback;
            photo.classList.add("home__photo--plain");
        };
        fetch(photo.dataset.cutout)
            .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
            .then((text) => {
                photo.onerror = plain;
                photo.src = `data:image/webp;base64,${text.replace(/\s+/g, "")}`;
            })
            .catch(plain);
    }

    document.addEventListener("content:rendered", render);
    document.addEventListener("DOMContentLoaded", () => {
        render();
        loadPortrait();
    });
})();
