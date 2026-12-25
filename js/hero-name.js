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

    document.addEventListener("content:rendered", render);
    document.addEventListener("DOMContentLoaded", render);
})();
