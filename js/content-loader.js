(() => {
    const LANG_STORAGE_KEY = "portfolio-language";
    const LANG_CONFIG = {
        en: {
            file: "content.json",
            dir: "ltr",
            toggleLabel: "العربية",
            ariaLabel: "Switch to Arabic"
        },
        ar: {
            file: "content-ar.json",
            dir: "rtl",
            toggleLabel: "English",
            ariaLabel: "التبديل إلى الإنجليزية"
        }
    };
    const XLINK_NS = "http://www.w3.org/1999/xlink";
    let currentLanguage = "en";
    let isLoading = false;

    document.addEventListener("DOMContentLoaded", initializeLocalization);

    async function initializeLocalization() {
        const savedLanguage = localStorage.getItem(LANG_STORAGE_KEY);
        if (savedLanguage && LANG_CONFIG[savedLanguage]) {
            currentLanguage = savedLanguage;
        }

        applyLanguageAttributes(currentLanguage);
        setupLanguageToggle();
        await loadContentFor(currentLanguage);
    }

    function setupLanguageToggle() {
        const toggle = document.getElementById("language-toggle");
        if (!toggle) return;

        toggle.addEventListener("click", () => {
            const nextLanguage = currentLanguage === "en" ? "ar" : "en";
            switchLanguage(nextLanguage);
        });

        updateLanguageToggle();
    }

    async function switchLanguage(lang) {
        if (!LANG_CONFIG[lang] || lang === currentLanguage) return;
        localStorage.setItem(LANG_STORAGE_KEY, lang);
        currentLanguage = lang;
        applyLanguageAttributes(currentLanguage);
        updateLanguageToggle();
        await loadContentFor(currentLanguage);
    }

    async function loadContentFor(lang) {
        const config = LANG_CONFIG[lang] ?? LANG_CONFIG.en;
        isLoading = true;
        try {
            const response = await fetch(`data/${config.file}`, {
                cache: "no-store"
            });
            if (!response.ok) {
                throw new Error(`Request failed with status ${response.status}`);
            }
            const data = await response.json();
            if (lang !== currentLanguage) {
                return;
            }
            renderContent(data, lang);
        } catch (error) {
            console.error("Failed to load site content:", error);
            if (lang !== "en") {
                isLoading = false;
                currentLanguage = "en";
                applyLanguageAttributes("en");
                updateLanguageToggle();
                await loadContentFor("en");
                return;
            }
        } finally {
            isLoading = false;
        }
    }

    function renderContent(data, lang) {
        if (!data) return;

        populateNavigation(data);
        populateHome(data.home);
        populateAbout(data.about);
        populateSkills(data.skills);
        populateQualification(data.qualification);
        populateServices(data.services);
        populateCTA(data.cta);
        populateProjects(data.projects);
        populateRecognition(data.recognition);
        populatePosts(data.posts, lang);
        populateContact(data.contact);
        populateFooter(data.footer);
        populateScrollUp(data.scrollUp);
        populateVoiceAgentFab(data.voiceAgent);

        applyLanguageAttributes(lang);
        updateLanguageToggle();

        watchLogoFallbacks();
        document.body.dataset.rendered = "true";
        document.dispatchEvent(new CustomEvent("content:rendered"));

        if (typeof window.resetPortfolioUI === "function") {
            window.resetPortfolioUI();
        } else if (typeof window.initializePortfolioUI === "function") {
            window.initializePortfolioUI();
        }

        initSwipers();

        // Initialize Vanilla Tilt on the newly created cards
        if (typeof VanillaTilt !== "undefined") {
            VanillaTilt.init(document.querySelectorAll(".bento-card"), {
                max: 4,
                speed: 400,
                glare: true,
                "max-glare": 0.2,
                scale: 1.02
            });
        }
    }

    function populateCallCard(voiceAgent) {
        if (!voiceAgent) return;
        [["call-card-title", "cardTitle"], ["call-card-meta", "cardMeta"], ["call-card-hint", "cardHint"], ["call-card-button", "cardButton"]].forEach(([id, key]) => {
            const el = document.getElementById(id);
            if (el && voiceAgent[key]) el.textContent = voiceAgent[key];
        });
        const wave = document.querySelector(".call-card__wave");
        if (wave && !wave.childElementCount) {
            // A recorded-looking voice line: fixed values so it reads the same on every visit
            const levels = [3, 5, 9, 14, 10, 6, 12, 20, 26, 18, 9, 5, 8, 15, 22, 30, 24, 14, 8, 4, 6, 11, 17, 13, 7, 4, 3, 6, 10, 16, 21, 15, 9, 5, 3, 4, 8, 12, 7, 4];
            const step = 240 / levels.length;
            levels.forEach((h, i) => {
                const r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
                r.setAttribute("x", (i * step + step * 0.25).toFixed(2));
                r.setAttribute("y", (20 - h / 2 * 1.2).toFixed(2));
                r.setAttribute("width", (step * 0.5).toFixed(2));
                r.setAttribute("height", Math.max(2, h * 1.2).toFixed(2));
                r.setAttribute("rx", "1");
                wave.appendChild(r);
            });
        }
    }

    function populateVoiceAgentFab(voiceAgent) {
        populateCallCard(voiceAgent);
        const fabLabel = document.getElementById("voice-agent-fab-label");
        if (fabLabel && voiceAgent?.fabLabel) {
            fabLabel.textContent = voiceAgent.fabLabel;
        }
        const ctaBtn = document.getElementById("voice-agent-cta");
        if (ctaBtn && voiceAgent?.ctaLabel) {
            const span = ctaBtn.querySelector("span");
            if (span) span.textContent = voiceAgent.ctaLabel;
        }
    }

    function populateNavigation(data) {
        const logo = document.getElementById("nav-logo");
        const navMenu = document.getElementById("nav-menu");

        if (data.site?.title) {
            document.title = data.site.title;
        }

        if (logo) {
            // the dot "Y" mark replaces the written name; the name stays for screen readers
            const label = data.site?.logoText || "Yousif Alnasser";
            logo.setAttribute("aria-label", label);
            logo.setAttribute("title", label);
            logo.setAttribute("href", "#home");
        }

        if (!navMenu || !Array.isArray(data.navigation)) return;

        const existingAnchors = Array.from(navMenu.querySelectorAll("a"));

        data.navigation.forEach((link, index) => {
            if (!link?.id || !link?.label) return;

            let anchor = existingAnchors[index];
            if (!anchor) {
                anchor = document.createElement("a");
                if (index === 0) {
                    anchor.classList.add("active-link");
                }
                navMenu.appendChild(anchor);
            }

            anchor.href = `#${link.id}`;

            let name = anchor.querySelector(".nav__name");
            if (!name) {
                name = document.createElement("div");
                name.className = "nav__name";
                anchor.insertBefore(name, anchor.firstChild);
            }
            name.textContent = link.label;

            const existingIcon = anchor.querySelector(".nav__icon");
            if (existingIcon) {
                existingIcon.remove();
            }

            const newIcon = createIconElement(link.icon ?? "", link.label);
            newIcon.classList.add("nav__icon");
            anchor.appendChild(newIcon);
        });

        // Remove any leftover anchors if navigation data shrank
        if (existingAnchors.length > data.navigation.length) {
            existingAnchors.slice(data.navigation.length).forEach((anchor) => {
                if (anchor.parentElement === navMenu) {
                    anchor.remove();
                }
            });
        }
    }

    function populateHome(home) {
        if (!home) return;

        const socials = document.getElementById("home-social");
        if (socials) {
            socials.innerHTML = "";
            (home.socialLinks ?? []).forEach((item) => {
                if (!item?.url) return;
                const anchor = document.createElement("a");
                anchor.href = item.url;
                anchor.target = "_blank";
                anchor.rel = "noopener";
                anchor.className = "home__social-icon";

                const icon = createIconElement(item.icon ?? "", item.label);
                anchor.appendChild(icon);
                socials.appendChild(anchor);
            });
        }

        const homeImage = document.getElementById("home-image");
        if (homeImage && home.image?.src) {
            homeImage.setAttributeNS(XLINK_NS, "href", home.image.src);
        }
        const homePortrait = document.getElementById("home-portrait");
        if (homePortrait && home.image?.src) {
            homePortrait.src = home.image.src;
            homePortrait.alt = home.image.alt ?? "";
        }

        const homeTitle = document.getElementById("home-title");
        if (homeTitle && home.title) {
            homeTitle.textContent = home.title;
        }

        const homeSubtitle = document.getElementById("home-subtitle");
        if (homeSubtitle && home.subtitle) {
            homeSubtitle.textContent = home.subtitle;
        }

        const homeDescription = document.getElementById("home-description");
        if (homeDescription && home.description) {
            homeDescription.textContent = home.description;
        }

        // a short line of proof under the buttons: one figure, one plain label each
        const proof = document.getElementById("home-proof");
        if (proof) {
            proof.innerHTML = "";
            (home.proof ?? []).forEach((item) => {
                if (!item?.value) return;
                const li = document.createElement("li");
                li.className = "home__proof-item";
                const value = document.createElement("strong");
                value.className = "home__proof-value";
                value.textContent = item.value;
                const label = document.createElement("span");
                label.className = "home__proof-label";
                label.textContent = item.label ?? "";
                li.append(value, label);
                proof.appendChild(li);
            });
            proof.hidden = !proof.children.length;
        }

        const cta = document.getElementById("home-cta");
        if (cta && home.cta) {
            cta.href = home.cta.href ?? "#contact";
            const label = document.getElementById("home-cta-label");
            const icon = document.getElementById("home-cta-icon");
            if (label && home.cta.label) {
                label.textContent = home.cta.label;
            }
            if (icon) {
                icon.className = `button__icon ${home.cta.icon ?? ""}`.trim();
            }
        }

        const scrollAnchor = document.getElementById("home-scroll");
        if (scrollAnchor && home.scroll) {
            scrollAnchor.href = home.scroll.href ?? "#about";
            const mouseIcon = document.getElementById("home-scroll-mouse");
            const scrollLabel = document.getElementById("home-scroll-label");
            const arrowIcon = document.getElementById("home-scroll-arrow");
            if (mouseIcon) {
                mouseIcon.className = `home__scroll-mouse ${home.scroll.mouseIcon ?? ""}`.trim();
            }
            if (scrollLabel && home.scroll.label) {
                scrollLabel.textContent = home.scroll.label;
            }
            if (arrowIcon) {
                arrowIcon.className = `home__scroll-arrow ${home.scroll.arrowIcon ?? ""}`.trim();
            }
        }
    }

    function populateAbout(about) {
        if (!about) return;

        const title = document.getElementById("about-title");
        if (title && about.title) {
            title.textContent = about.title;
        }

        const subtitle = document.getElementById("about-subtitle");
        if (subtitle && about.subtitle) {
            subtitle.textContent = about.subtitle;
        }

        const image = document.getElementById("about-image");
        if (image && about.image?.src) {
            image.src = about.image.src;
            image.alt = about.image.alt ?? "";
        }

        const description = document.getElementById("about-description");
        if (description && about.description) {
            description.textContent = about.description;
        }

        const infoContainer = document.getElementById("about-info");
        if (infoContainer) {
            infoContainer.innerHTML = "";
            (about.stats ?? []).forEach((stat) => {
                if (!stat?.value || !stat?.label) return;
                const wrapper = document.createElement("div");
                const value = document.createElement("span");
                value.className = "about__info-title";
                value.textContent = stat.value;
                const label = document.createElement("span");
                label.className = "about__info-name";
                stat.label.split("\n").forEach((line, i, arr) => {
                    label.appendChild(document.createTextNode(line));
                    if (i < arr.length - 1) label.appendChild(document.createElement("br"));
                });
                wrapper.appendChild(value);
                wrapper.appendChild(label);
                infoContainer.appendChild(wrapper);
            });
        }

        const buttonsContainer = document.getElementById("about-buttons");
        if (buttonsContainer) {
            buttonsContainer.innerHTML = "";
            (about.buttons ?? []).forEach((button) => {
                if (!button?.label || !button?.href) return;
                const anchor = document.createElement("a");
                anchor.href = button.href;
                anchor.className = "button button--flex";
                if (button.download) {
                    anchor.setAttribute("download", "");
                }
                if (button.target) {
                    anchor.target = button.target;
                    anchor.rel = "noopener";
                }
                anchor.textContent = button.label;

                const icon = document.createElement("i");
                icon.className = `button__icon ${button.icon ?? ""}`.trim();
                anchor.appendChild(icon);
                buttonsContainer.appendChild(anchor);
            });
        }
    }

    function populateSkills(skills) {
        const titleEl = document.getElementById("skills-title");
        if (titleEl && skills?.title) {
            titleEl.textContent = skills.title;
        }

        const subtitleEl = document.getElementById("skills-subtitle");
        if (subtitleEl && skills?.subtitle) {
            subtitleEl.textContent = skills.subtitle;
        }

        const container = document.getElementById("skills-container");
        if (!container) return;

        const groups = Array.isArray(skills?.groups)
            ? skills.groups
            : Array.isArray(skills)
            ? skills
            : [];

        container.innerHTML = "";

        groups.forEach((group) => {
            if (!group?.title) return;

            const content = document.createElement("div");
            content.className = `skills__content ${group.isOpen ? "skills__open" : "skills__close"}`.trim();

            const header = document.createElement("div");
            header.className = "skills__header";

            const icon = document.createElement("i");
            icon.className = `${group.icon ?? ""} skills__icon`.trim();

            const titlesWrapper = document.createElement("div");
            const title = document.createElement("h1");
            title.className = "skills__title";
            title.textContent = group.title;
            titlesWrapper.appendChild(title);

            if (group.subtitle) {
                const subtitle = document.createElement("span");
                subtitle.className = "skills__subtitle";
                subtitle.textContent = group.subtitle;
                titlesWrapper.appendChild(subtitle);
            }

            const arrow = document.createElement("i");
            arrow.className = "uil uil-angle-down skills__arrow";

            header.appendChild(icon);
            header.appendChild(titlesWrapper);
            header.appendChild(arrow);
            content.appendChild(header);

            const list = document.createElement("div");
            list.className = "skills__list grid";

            (group.items ?? []).forEach((item) => {
                if (!item?.name) return;
                const data = document.createElement("div");
                data.className = "skills__data";

                const dataTitle = document.createElement("div");
                dataTitle.className = "skills__title";
                const name = document.createElement("h3");
                name.className = "skills__name";
                name.textContent = item.name;
                dataTitle.appendChild(name);

                const bar = document.createElement("div");
                bar.className = "skills__bar";

                const percentage = document.createElement("span");
                percentage.className = "skills__precentage";
                if (typeof item.percentage === "number") {
                    percentage.style.width = `${item.percentage}%`;
                } else {
                    percentage.style.width = "100%";
                }

                bar.appendChild(percentage);
                data.appendChild(dataTitle);
                data.appendChild(bar);
                list.appendChild(data);
            });

            content.appendChild(list);
            container.appendChild(content);
        });
    }

    function populateQualification(qualification) {
        if (!qualification) return;

        const tabsContainer = document.getElementById("qualification-tabs");
        const contentContainer = document.getElementById("qualification-content");
        if (!tabsContainer || !contentContainer) return;

        const titleEl = document.getElementById("qualification-title");
        if (titleEl && qualification.title) {
            titleEl.textContent = qualification.title;
        }

        const subtitleEl = document.getElementById("qualification-subtitle");
        if (subtitleEl && qualification.subtitle) {
            subtitleEl.textContent = qualification.subtitle;
        }

        tabsContainer.innerHTML = "";
        contentContainer.innerHTML = "";

        (qualification.tabs ?? []).forEach((tab, index) => {
            if (!tab?.id || !tab?.label) return;

            const tabButton = document.createElement("div");
            tabButton.className = "qualification__button button-flex";
            if (index === 0) {
                tabButton.classList.add("qualification__active");
            }
            tabButton.dataset.target = `#${tab.id}`;

            // one quiet line icon per tab, from the same set as the rest of the site
            const iconWrapper = document.createElement("i");
            const lineIcon = tab.id === "work" ? "uil-briefcase-alt" : "uil-graduation-cap";
            iconWrapper.className = `qualification__icon uil ${lineIcon}`;
            iconWrapper.setAttribute("aria-hidden", "true");
            tabButton.appendChild(iconWrapper);
            tabButton.append(tab.label);
            tabsContainer.appendChild(tabButton);

            const content = document.createElement("div");
            content.className = "qualification__content";
            if (index === 0) {
                content.classList.add("qualification__active");
            }
            content.dataset.content = "";
            content.id = tab.id;

            const entries = qualification.entries?.[tab.id] ?? [];
            const entryHtml = entries
                .map((entry, entryIndex) => {
                    const infoHtml = createQualificationInfoHtml(entry);
                    const hasLine = entryIndex !== entries.length - 1;
                    const timelineHtml =
                        `<div>` +
                        `<span class="qualification__rounder"></span>` +
                        (hasLine ? `<span class="qualification__line"></span>` : "") +
                        `</div>`;

                    if (entry.alignment === "right") {
                        return (
                            `<div class="qualification__data">` +
                            `<div></div>` +
                            timelineHtml +
                            `<div>${infoHtml}</div>` +
                            `</div>`
                        );
                    }

                    return (
                        `<div class="qualification__data">` +
                        `<div class="left-qualification">${infoHtml}</div>` +
                        timelineHtml +
                        `<div></div>` +
                        `</div>`
                    );
                })
                .join("");

            content.innerHTML = entryHtml;
            contentContainer.appendChild(content);
        });
    }

    // organisation logos sit on a small light badge so every brand colour reads in both themes;
    // the name stays as the image's alt text and tooltip, so screen readers and hover still get it
    function orgLogoHtml(logo, name, extraClass = "", names = null) {
        const list = (Array.isArray(logo) ? logo : [logo]).filter(Boolean);
        if (!list.length) return "";
        const label = escapeHtml(name ?? "");
        if (list.length > 1) {
            // several organisations: each logo carries its own name
            const imgs = list
                .map((src, i) => `<img src="${escapeHtml(src)}" alt="${escapeHtml(names?.[i] ?? "")}" loading="lazy" decoding="async" />`)
                .join("");
            return `<span class="org-logo ${extraClass}" title="${label}" data-name="${label}">${imgs}</span>`;
        }
        // one organisation: the badge is a single named image
        return `<span class="org-logo ${extraClass}" title="${label}" data-name="${label}" role="img" aria-label="${label}"><img src="${escapeHtml(list[0])}" alt="" loading="lazy" decoding="async" /></span>`;
    }

    // if a logo file ever fails to load, show the organisation's name instead of a broken image
    function watchLogoFallbacks(root = document) {
        root.querySelectorAll(".org-logo img:not([data-watched])").forEach((img) => {
            img.dataset.watched = "1";
            const fallback = () => {
                const badge = img.closest(".org-logo");
                if (!badge || badge.dataset.fellBack) return;
                badge.dataset.fellBack = "1";
                // award corners just drop the badge; elsewhere the organisation's name takes its place
                if (badge.classList.contains("award__logo")) badge.remove();
                else badge.replaceWith(document.createTextNode(badge.dataset.name || ""));
            };
            img.addEventListener("error", fallback, { once: true });   // load errors fire after this script finishes, so the listener is in time
        });
    }

    function createQualificationInfoHtml(entry) {
        const parts = [];

        if (entry?.title) {
            parts.push(
                `<h3 class="qualification__title">${escapeHtml(entry.title)}</h3>`
            );
        }

        if (entry?.subtitle && entry?.logo) {
            const extra = entry.orgExtra ? `<span class="org-extra">${escapeHtml(entry.orgExtra)}</span>` : "";
            parts.push(`<span class="qualification__subtitle qualification__org">${orgLogoHtml(entry.logo, entry.subtitle)}${extra}</span>`);
        } else if (entry?.subtitle) {
            parts.push(
                `<span class="qualification__subtitle">${escapeHtml(entry.subtitle)}</span>`
            );
        }

        if (entry?.period) {
            parts.push(
                `<div class="qualification__calendar"><i class="uil uil-calendar-alt"></i>${escapeHtml(entry.period)}</div>`
            );
        }

        return parts.join("");
    }

    function populateServices(services) {
        const titleEl = document.getElementById("services-title");
        if (titleEl && services?.title) {
            titleEl.textContent = services.title;
        }

        const subtitleEl = document.getElementById("services-subtitle");
        if (subtitleEl && services?.subtitle) {
            subtitleEl.textContent = services.subtitle;
        }

        const container = document.getElementById("services-container");
        if (!container) return;

        const items = Array.isArray(services?.items)
            ? services.items
            : Array.isArray(services)
            ? services
            : [];

        container.innerHTML = "";

        if (services?.layout === "roles") {
            renderRoles(container, items);
            return;
        }

        // one line figure per service, drawn by js/craft.js: agents route, data plots, apps stack in layers
        const figures = ["relay", "plot", "exploded"];

        items.forEach((service, index) => {
            if (!service?.title) return;

            const content = document.createElement("div");
            content.className = "services__content";

            const figure = document.createElement("div");
            figure.className = "services__figure";
            figure.dataset.figure = figures[index % figures.length];
            figure.setAttribute("aria-hidden", "true");
            content.appendChild(figure);

            const header = document.createElement("div");
            const icon = document.createElement("i");
            icon.className = `${service.icon ?? ""} services__icon`.trim();
            const title = document.createElement("h3");
            title.className = "services__title";
            title.textContent = service.title;

            header.appendChild(icon);
            header.appendChild(title);

            const button = document.createElement("span");
            button.className = "button button--flex button--small button--link services__button";
            button.textContent = "View More";
            const buttonIcon = document.createElement("i");
            buttonIcon.className = "uil uil-arrow-right button__icon";
            button.appendChild(buttonIcon);

            const modal = document.createElement("div");
            modal.className = "services__modal";
            const modalContent = document.createElement("div");
            modalContent.className = "services__modal-content";

            const modalTitle = document.createElement("h4");
            modalTitle.className = "services__modal-title";
            modalTitle.textContent = service.modalTitle ?? service.title;

            const modalClose = document.createElement("i");
            modalClose.className = "uil uil-times services__modal-close";

            const featuresList = document.createElement("ul");
            featuresList.className = "services__modal-services grid";
            (service.features ?? []).forEach((feature) => {
                if (!feature) return;
                const item = document.createElement("li");
                item.className = "services__modal-service";
                const check = document.createElement("i");
                check.className = "uil uil-check services__modal-icon";
                const text = document.createElement("p");
                text.textContent = feature;
                item.appendChild(check);
                item.appendChild(text);
                featuresList.appendChild(item);
            });

            modalContent.appendChild(modalTitle);
            modalContent.appendChild(modalClose);
            modalContent.appendChild(featuresList);
            modal.appendChild(modalContent);

            content.appendChild(header);
            content.appendChild(button);
            content.appendChild(modal);

            container.appendChild(content);
        });
    }

    // "Build, Lead, Teach": every role is open on the page, no modal to click into
    function renderRoles(container, items) {
        container.classList.add("roles");
        items.forEach((role) => {
            if (!role?.title) return;
            const row = document.createElement("article");
            row.className = "role";

            const title = document.createElement("h3");
            title.className = "role__title";
            title.textContent = role.title;

            const body = document.createElement("div");
            body.className = "role__body";

            const lead = document.createElement("p");
            lead.className = "role__lead";
            lead.textContent = role.lead ?? "";

            const list = document.createElement("ul");
            list.className = "role__points";
            (role.features ?? []).forEach((point) => {
                const li = document.createElement("li");
                li.textContent = point;
                list.appendChild(li);
            });

            const tags = document.createElement("ul");
            tags.className = "role__tags";
            (role.proof ?? []).forEach((tag) => {
                const li = document.createElement("li");
                li.textContent = tag;
                tags.appendChild(li);
            });

            body.append(lead, list, tags);
            row.append(title, body);
            container.appendChild(row);
        });
    }

    function populateRecognition(recognition) {
        const section = document.getElementById("recognition");
        if (!section) return;
        if (!recognition) {
            section.hidden = true;
            return;
        }
        section.hidden = false;

        const setText = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.textContent = text ?? "";
        };
        setText("recognition-title", recognition.title);
        setText("recognition-subtitle", recognition.subtitle);
        setText("recognition-awards-title", recognition.awardsTitle);
        setText("recognition-research-title", recognition.researchTitle);
        setText("recognition-creds-title", recognition.credsTitle);

        const awards = document.getElementById("recognition-awards");
        if (awards) {
            awards.innerHTML = "";
            (recognition.awards ?? []).forEach((award, i) => {
                const li = document.createElement("li");
                li.className = i === 0 ? "award award--lead" : "award";
                const rank = document.createElement("span");
                rank.className = "award__rank";
                rank.textContent = award.rank ?? "";
                const title = document.createElement("h4");
                title.className = "award__title";
                title.textContent = award.title ?? "";
                const detail = document.createElement("p");
                detail.className = "award__detail";
                detail.textContent = award.detail ?? "";
                const date = document.createElement("span");
                date.className = "award__date";
                date.textContent = award.date ?? "";
                li.append(rank, title, detail, date);
                if (award.logo) li.insertAdjacentHTML("beforeend", orgLogoHtml(award.logo, award.org ?? award.title, "org-logo--sm award__logo"));
                awards.appendChild(li);
            });
        }

        const research = document.getElementById("recognition-research");
        if (research) {
            research.innerHTML = "";
            (recognition.research ?? []).forEach((paper) => {
                const li = document.createElement("li");
                li.className = "research__item";
                const meta = document.createElement("span");
                meta.className = "research__meta";
                if (paper.logo) {
                    meta.innerHTML = orgLogoHtml(paper.logo, paper.venue, "org-logo--sm") + `<span>${escapeHtml(paper.date ?? "")}</span>`;
                } else {
                    meta.textContent = [paper.venue, paper.date].filter(Boolean).join(", ");
                }
                const title = document.createElement(paper.url ? "a" : "h4");
                title.className = "research__title";
                title.textContent = paper.title ?? "";
                if (paper.url) {
                    title.href = paper.url;
                    title.target = "_blank";
                    title.rel = "noopener";
                }
                const detail = document.createElement("p");
                detail.className = "research__detail";
                detail.textContent = paper.detail ?? "";
                li.append(meta, title, detail);
                research.appendChild(li);
            });
        }

        const creds = document.getElementById("recognition-creds");
        if (creds) {
            creds.innerHTML = "";
            (recognition.creds ?? []).forEach((cred) => {
                const li = document.createElement("li");
                li.className = "cred";
                const title = document.createElement("span");
                title.className = "cred__title";
                title.textContent = cred.title ?? "";
                const issuer = document.createElement("span");
                issuer.className = "cred__issuer";
                if (cred.logo) issuer.innerHTML = orgLogoHtml(cred.logo, cred.issuer, "org-logo--sm", cred.logoNames);
                else issuer.textContent = cred.issuer ?? "";
                const date = document.createElement("span");
                date.className = "cred__date";
                date.textContent = cred.date ?? "";
                li.append(title, issuer, date);
                creds.appendChild(li);
            });
        }
    }

    // latest posts come from data/posts.json, one file for both languages,
    // so it can be refreshed on its own without touching the page content
    let postsCache = null;
    async function populatePosts(posts, lang) {
        const section = document.getElementById("posts");
        if (!section) return;
        if (!posts) {
            section.hidden = true;
            return;
        }
        section.hidden = false;

        const titleEl = document.getElementById("posts-title");
        const subtitleEl = document.getElementById("posts-subtitle");
        if (titleEl) titleEl.textContent = posts.title ?? "";
        if (subtitleEl) subtitleEl.textContent = posts.subtitle ?? "";

        const follow = document.getElementById("posts-follow");
        if (follow) {
            follow.innerHTML = "";
            (posts.follow ?? []).forEach((link) => {
                const a = document.createElement("a");
                a.className = "button button--ghost posts__follow-link";
                a.href = link.url;
                a.target = "_blank";
                a.rel = "noopener";
                const icon = document.createElement("i");
                icon.className = link.icon ?? "";
                icon.setAttribute("aria-hidden", "true");
                a.append(icon, document.createTextNode(link.label ?? ""));
                follow.appendChild(a);
            });
        }

        const grid = document.getElementById("posts-grid");
        if (!grid) return;
        try {
            // live posts from the server (Buffer), or the saved snapshot when the server can't reach it
            postsCache =
                postsCache ??
                (await fetch("/api/posts")
                    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
                    .catch(() => fetch("data/posts.json", { cache: "no-cache" }).then((r) => r.json())));
        } catch {
            grid.innerHTML = "";
            return;
        }

        const dateFormat = new Intl.DateTimeFormat(lang === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
        const names = { linkedin: "LinkedIn", x: "X" };
        const icons = { linkedin: "uil uil-linkedin-alt", x: "icon-x" };

        grid.innerHTML = "";
        (postsCache.items ?? []).slice(0, 3).forEach((item) => {
            // older snapshots had one post per item; newer ones have one topic with a link per network
            const links = item.links ?? (item.platform ? { [item.platform]: item.url } : {});
            const networks = ["linkedin", "x"].filter((n) => n in links);

            const card = document.createElement("article");
            card.className = "post";

            const head = document.createElement("div");
            head.className = "post__head";
            networks.forEach((n) => {
                const icon = document.createElement("i");
                icon.className = `${icons[n]} post__icon`;
                icon.setAttribute("aria-hidden", "true");
                head.appendChild(icon);
            });
            const date = document.createElement("time");
            date.className = "post__date";
            date.dateTime = item.date;
            date.textContent = dateFormat.format(new Date(`${item.date}T12:00:00`));
            head.appendChild(date);
            card.appendChild(head);

            if (item.image) {
                const img = document.createElement("img");
                img.className = "post__image";
                img.src = item.image;
                img.alt = "";
                img.loading = "lazy";
                img.decoding = "async";
                img.addEventListener("error", () => img.remove());
                card.appendChild(img);
            }

            const text = document.createElement("p");
            text.className = "post__text";
            text.dir = "auto";
            text.textContent = item.text;
            card.appendChild(text);

            const actions = document.createElement("div");
            actions.className = "post__actions";
            networks.forEach((n) => {
                const profile = (posts.follow ?? []).find((f) => f.url.includes(n === "x" ? "x.com" : "linkedin"));
                const a = document.createElement("a");
                a.className = "post__link";
                a.href = links[n] || profile?.url || "#";
                a.target = "_blank";
                a.rel = "noopener";
                const icon = document.createElement("i");
                icon.className = icons[n];
                icon.setAttribute("aria-hidden", "true");
                a.append(icon, document.createTextNode(posts.read?.[n] ?? names[n]));
                actions.appendChild(a);
            });
            card.appendChild(actions);
            grid.appendChild(card);
        });
    }

    function populateCTA(cta) {
        if (!cta) return;
        const title = document.getElementById("cta-title");
        if (title && cta.title) {
            title.textContent = cta.title;
        }
        const description = document.getElementById("cta-description");
        if (description && cta.description) {
            description.textContent = cta.description;
        }
        const button = document.getElementById("cta-button");
        if (button && cta.button) {
            button.href = cta.button.href ?? "#contact";
            const label = document.getElementById("cta-button-label");
            const icon = document.getElementById("cta-button-icon");
            if (label && cta.button.label) {
                label.textContent = cta.button.label;
            }
            if (icon) {
                icon.className = `project__icon button__icon ${cta.button.icon ?? ""}`.trim();
            }
        }
    }

    function populateProjects(projects) {
        if (!projects) return;

        const title = document.getElementById("projects-title");
        if (title && projects.title) {
            title.textContent = projects.title;
        }

        const subtitle = document.getElementById("projects-subtitle");
        if (subtitle) {
            subtitle.innerHTML = "";
            if (projects.subtitle?.heading) {
                subtitle.append(projects.subtitle.heading);
                subtitle.appendChild(document.createElement("br"));
            }
            if (projects.subtitle?.cta) {
                const ctaText = document.createElement("span");
                ctaText.textContent = projects.subtitle.cta.text ?? "";
                const link = document.createElement("a");
                link.href = projects.subtitle.cta.href ?? "#";
                link.target = "_blank";
                link.rel = "noopener";
                link.className = "home__social-icon";
                const icon = document.createElement("i");
                icon.className = projects.subtitle.cta.icon ?? "";
                link.appendChild(icon);
                ctaText.append(" ");
                ctaText.appendChild(link);
                subtitle.appendChild(ctaText);
            }
        }

        const tabsContainer = document.getElementById("projects-tabs");
        const sectionContainer = document.getElementById("projects-section");
        if (!tabsContainer || !sectionContainer) return;

        tabsContainer.innerHTML = "";
        sectionContainer.innerHTML = "";

        // all projects on one map: the work reads as one body, so there are no tabs
        tabsContainer.hidden = true;
        tabsContainer.style.display = "none";

        const allProjects = (projects.tabs ?? [])
            .flatMap((tab) => projects.groups?.[tab.id] ?? [])
            .filter((p) => p?.title);

        const content = document.createElement("div");
        content.className = "projects__content projects__active";
        content.dataset.contentP = "";
        content.id = "all-projects";

        // wide screens: a fixed map of the work; small screens: the same projects as a list
        content.appendChild(createProjectMap(allProjects));

        const list = document.createElement("div");
        list.className = "project-list";
        allProjects.forEach((project) => {
            const row = createProjectRow(project);
            if (row) list.appendChild(row);
        });
        content.appendChild(list);
        sectionContainer.appendChild(content);

        // Clean up Option 1 cursor tracker
        const previewCursor = document.getElementById("cursor-preview");
        if (previewCursor) previewCursor.remove();

        // Inject Side Panel if it doesn't exist
        let sidePanel = document.getElementById("project-side-panel");
        if(!sidePanel) {
            const overlay = document.createElement("div");
            overlay.id = "panel-overlay";
            overlay.className = "panel-overlay";
            document.body.appendChild(overlay);

            sidePanel = document.createElement("div");
            sidePanel.id = "project-side-panel";
            sidePanel.className = "project-side-panel";
            sidePanel.innerHTML = `
                <div class="panel-glass">
                    <button id="close-panel-btn" class="close-panel-btn"><i class="uil uil-times"></i></button>
                    <img id="panel-img" src="" alt="" class="panel-img"/>
                    <h3 id="panel-title" class="panel-title"></h3>
                    <div id="panel-tags" class="project-tags"></div>
                    <p id="panel-desc" class="panel-desc"></p>
                    <a id="panel-btn" class="button button--flex button--small bento-button" href="#" target="_blank">Visit</a>
                </div>
            `;
            document.body.appendChild(sidePanel);
            
            const closePanel = () => {
                sidePanel.classList.remove("open");
                overlay.classList.remove("open");
                document.querySelectorAll(".star-node").forEach(n => n.classList.remove("active"));
            };

            document.getElementById("close-panel-btn").addEventListener("click", closePanel);
            overlay.addEventListener("click", closePanel);
        }
    }

    // Removed createProjectBentoBox as the Neural Galaxy is now universally displayed.

    // Fixed positions (percent of the board) so the map is the same on every visit and labels never collide
    const MAP_LAYOUTS = {
        1: [[50, 46]],
        2: [[30, 40], [70, 56]],
        3: [[20, 34], [52, 62], [82, 30]],
        4: [[16, 30], [44, 66], [70, 26], [88, 70]],
        5: [[14, 28], [38, 68], [56, 24], [76, 66], [90, 26]],
        6: [[12, 26], [34, 66], [50, 22], [66, 64], [86, 24], [88, 78]],
        7: [[12, 22], [30, 62], [48, 20], [62, 70], [80, 24], [90, 72], [12, 84]],
        8: [[12, 20], [32, 54], [50, 18], [68, 52], [88, 20], [14, 84], [50, 86], [86, 84]],
        9: [[12, 18], [44, 14], [80, 20], [26, 50], [60, 48], [88, 54], [12, 84], [44, 86], [76, 84]],
        13: [[9, 14], [30, 20], [51, 13], [72, 19], [92, 14], [19, 50], [41, 54], [62, 47], [83, 52], [9, 84], [30, 80], [51, 86], [72, 81]],
        14: [[9, 14], [30, 20], [51, 13], [72, 19], [92, 14], [19, 50], [41, 54], [62, 47], [83, 52], [9, 84], [30, 80], [51, 86], [72, 81], [92, 85]]
    };

    // Height of the board in viewBox units for three rows; more rows make the board taller
    const MAP_ROW_HEIGHT = 560 / 3;

    // Beyond the fixed layouts, keep the same hand-placed look: rows alternate between
    // a long and a short row, offset by half a step, and every node sits a little high or low
    function mapLayout(count) {
        if (MAP_LAYOUTS[count]) return { points: MAP_LAYOUTS[count], rows: 3 };
        const long = count > 20 ? 6 : 5;
        const rowSizes = [];
        for (let left = count, k = 0; left > 0; k++) {
            const size = Math.min(left, k % 2 === 0 ? long : long - 1);
            rowSizes.push(size);
            left -= size;
        }
        const rows = rowSizes.length;
        const step = 84 / (long - 1);
        const wobble = [0, 5, -1, 4, 0, 5];
        const points = [];
        rowSizes.forEach((size, r) => {
            const y = rows === 1 ? 50 : 12 + (r * 76) / (rows - 1);
            const start = 50 - ((size - 1) * step) / 2;
            for (let c = 0; c < size; c++) {
                const lift = (wobble[c % wobble.length] - 2) * (3 / rows);
                points.push([start + c * step, y + lift]);
            }
        });
        return { points, rows };
    }

    // join each node to its two nearest neighbours, measured in board units
    function mapEdges(points, w = 1000, h = 560) {
        const seen = new Set();
        const edges = [];
        points.forEach((p, i) => {
            points
                .map((q, j) => ({ j, d: Math.hypot(((p[0] - q[0]) * w) / 100, ((p[1] - q[1]) * h) / 100) }))
                .filter((o) => o.j !== i)
                .sort((a, b) => a.d - b.d)
                .slice(0, 2)
                .forEach(({ j }) => {
                    const key = i < j ? `${i}-${j}` : `${j}-${i}`;
                    if (seen.has(key)) return;
                    seen.add(key);
                    edges.push([Math.min(i, j), Math.max(i, j)]);
                });
        });
        return edges;
    }

    function createProjectMap(groupProjects) {
        const SVG_NS = "http://www.w3.org/2000/svg";
        const W = 1000;
        const { points, rows } = mapLayout(groupProjects.length);
        const H = Math.round(MAP_ROW_HEIGHT * Math.max(3, rows));

        const board = document.createElement("div");
        board.className = "project-map";
        board.style.aspectRatio = `${W} / ${H}`;

        const edges = mapEdges(points, W, H);

        const svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("class", "project-map__lines");
        svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
        svg.setAttribute("aria-hidden", "true");

        edges.forEach(([a, b], k) => {
            const [x1, y1] = [points[a][0] * W / 100, points[a][1] * H / 100];
            const [x2, y2] = [points[b][0] * W / 100, points[b][1] * H / 100];
            // a gentle bow, always to the same side, so the map reads as drawn by hand once
            const mx = (x1 + x2) / 2 + (y2 - y1) * 0.12;
            const my = (y1 + y2) / 2 - (x2 - x1) * 0.12;
            const path = document.createElementNS(SVG_NS, "path");
            path.setAttribute("d", `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
            path.setAttribute("pathLength", "1");
            path.setAttribute("class", "project-map__edge");
            path.dataset.a = a;
            path.dataset.b = b;
            path.style.setProperty("--i", k);
            svg.appendChild(path);
        });

        const pulse = document.createElementNS(SVG_NS, "circle");
        pulse.setAttribute("r", "4");
        pulse.setAttribute("class", "project-map__pulse");
        svg.appendChild(pulse);
        board.appendChild(svg);

        groupProjects.forEach((project, i) => {
            const node = document.createElement("button");
            node.type = "button";
            node.className = "project-map__node";
            node.style.left = `${points[i][0]}%`;
            node.style.top = `${points[i][1]}%`;
            node.style.setProperty("--i", i);
            node.dataset.index = i;

            const thumb = document.createElement("span");
            thumb.className = "project-map__thumb";
            const src = project.images?.[0]?.src;
            if (src) {
                const img = document.createElement("img");
                img.src = src;
                img.alt = "";
                img.loading = "lazy";
                thumb.appendChild(img);
            }

            const label = document.createElement("span");
            label.className = "project-map__label";
            label.textContent = project.title;

            node.append(thumb, label);
            node.addEventListener("click", () => openProjectPanel(project));
            board.appendChild(node);
        });

        return board;
    }

    function createProjectRow(project) {
        if (!project?.title) return null;
        const row = document.createElement("button");
        row.type = "button";
        row.className = "project-row";

        const media = document.createElement("div");
        media.className = "project-row__media";
        const src = project.images?.[0]?.src;
        if (src) {
            const img = document.createElement("img");
            img.src = src;
            img.alt = project.images[0].alt ?? "";
            img.loading = "lazy";
            media.appendChild(img);
        }

        const body = document.createElement("div");
        body.className = "project-row__body";
        const title = document.createElement("h3");
        title.className = "project-row__title";
        title.textContent = project.title;
        const desc = document.createElement("p");
        desc.className = "project-row__desc";
        desc.textContent = project.description ?? "";
        body.append(title, desc);

        if (project.tags?.length) {
            const tags = document.createElement("div");
            tags.className = "project-row__tags";
            tags.textContent = project.tags.join(" · ");
            body.appendChild(tags);
        }

        const arrow = document.createElement("i");
        arrow.className = "uil uil-arrow-right project-row__arrow";
        arrow.setAttribute("aria-hidden", "true");

        row.append(media, body, arrow);
        row.addEventListener("click", () => openProjectPanel(project));
        return row;
    }

    function createStarNode(project, idx, totalNodes) {
        const node = document.createElement("div");
        node.className = "star-node";
        
        // Randomize float animation
        node.style.animationDelay = `${(Math.random() * 2).toFixed(2)}s`;

        // Mathematical dynamic layout ensuring no overlap
        const safeTotal = Math.max(1, totalNodes);
        const cols = Math.ceil(Math.sqrt(safeTotal));
        const rows = Math.ceil(safeTotal / cols);
        const col = idx % cols;
        const row = Math.floor(idx / cols);

        const cellWidth = 100 / cols;
        const cellHeight = 100 / rows;
        const baseX = (col + 0.5) * cellWidth;
        const baseY = (row + 0.5) * cellHeight;

        // Jitter to make it look organic and non-grid-like
        // Limits jitter to +-30% of the cell bounds to guarantee no overlap between cells
        const jitterX = (Math.random() - 0.5) * (cellWidth * 0.6);
        const jitterY = (Math.random() - 0.5) * (cellHeight * 0.6);

        node.style.top = `${baseY + jitterY}%`;
        node.style.left = `${baseX + jitterX}%`;

        const icon = document.createElement("div");
        icon.className = "star-icon";
        const i = document.createElement("i");
        i.className = "uil uil-brain";
        icon.appendChild(i);
        
        const label = document.createElement("div");
        label.className = "star-label";
        label.textContent = project.title;

        node.appendChild(icon);
        node.appendChild(label);
        
        node.addEventListener("click", () => {
             document.querySelectorAll(".star-node").forEach(n => n.classList.remove("active"));
             node.classList.add("active");
             openProjectPanel(project);
        });

        return node;
    }

    function drawNeuralLinesPercent(nodes, svgCanvas) {
        svgCanvas.innerHTML = "";
        const points = nodes.map(n => {
            return {
                x: parseFloat(n.style.left),
                y: parseFloat(n.style.top)
            };
        });

        for (let i = 0; i < points.length; i++) {
            let distances = [];
            for (let j = 0; j < points.length; j++) {
                if (i === j) continue;
                let d = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
                distances.push({idx: j, dist: d});
            }
            distances.sort((a,b) => a.dist - b.dist);
            
            // Connect to 2 closest neighbors for a net
            const edgesToDraw = Math.min(2, distances.length);
            for (let k = 0; k < edgesToDraw; k++) {
                const target = points[distances[k].idx];
                const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
                // +1.5% to roughly center point on the icon
                line.setAttribute("x1", `${points[i].x + 1.5}%`);
                line.setAttribute("y1", `${points[i].y + 1.5}%`);
                line.setAttribute("x2", `${target.x + 1.5}%`);
                line.setAttribute("y2", `${target.y + 1.5}%`);
                line.classList.add("neural-path");
                svgCanvas.appendChild(line);
            }
        }
    }

    function openProjectPanel(project) {
        const panel = document.getElementById("project-side-panel");
        const overlay = document.getElementById("panel-overlay");
        if(!panel) return;
        
        document.getElementById("panel-title").textContent = project.title;
        document.getElementById("panel-desc").textContent = project.description || "";
        
        const tagsContainer = document.getElementById("panel-tags");
        tagsContainer.innerHTML = "";
        if (project.tags && project.tags.length > 0) {
            project.tags.forEach(t => {
                const tag = document.createElement("span");
                tag.className = "project-tag";
                tag.textContent = t;
                tagsContainer.appendChild(tag);
            });
        }
        
        const imgEl = document.getElementById("panel-img");
        if (project.images && project.images.length > 0 && project.images[0].src) {
             imgEl.src = project.images[0].src;
             imgEl.style.display = "block";
        } else {
             imgEl.style.display = "none";
        }

        const btn = document.getElementById("panel-btn");
        if (project.cta?.label && project.cta?.href) {
             btn.textContent = project.cta.label;
             btn.href = project.cta.href;
             btn.innerHTML = `${project.cta.label} <i class="button__icon ${project.cta.icon || ''}"></i>`;
             btn.style.display = "inline-flex";
        } else {
             btn.style.display = "none";
        }

        panel.classList.add("open");
        if (overlay) overlay.classList.add("open");
    }

    function createProjectMedia(images) {
        if (!images.length) return null;

        if (images.length === 1) {
            const image = images[0];
            if (!image?.src) return null;
            const img = document.createElement("img");
            img.src = image.src;
            img.alt = image.alt ?? "";
            img.className = "project__img";
            return img;
        }

        const gallery = document.createElement("div");
        gallery.className = "project__media";
        images.forEach((image) => {
            if (!image?.src) return;
            const img = document.createElement("img");
            img.src = image.src;
            img.alt = image.alt ?? "";
            img.className = "project__img";
            if (image.style) {
                Object.entries(image.style).forEach(([prop, value]) => {
                    img.style[prop] = value;
                });
            }
            gallery.appendChild(img);
        });
        return gallery;
    }

    function initSwipers() {
        if (typeof Swiper === "undefined") return;

        document.querySelectorAll(".mySwiper").forEach((swiperEl) => {
            const nextEl = swiperEl.querySelector(".swiper-button-next");
            const prevEl = swiperEl.querySelector(".swiper-button-prev");
            const paginationEl = swiperEl.querySelector(".swiper-pagination");

            new Swiper(swiperEl, {
                effect: "cards",
                grabCursor: true,
                spaceBetween: 30,
                centeredSlides: true,
                autoplay: {
                    delay: 5000,
                    disableOnInteraction: false,
                },
                pagination: {
                    el: paginationEl,
                    clickable: true,
                    dynamicBullets: true,
                },
                navigation: {
                    nextEl,
                    prevEl,
                },
            });
        });
    }

    function populateContact(contact) {
        if (!contact) return;

        const title = document.getElementById("contact-title");
        if (title && contact.title) {
            title.textContent = contact.title;
        }
        const subtitle = document.getElementById("contact-subtitle");
        if (subtitle && contact.subtitle) {
            subtitle.textContent = contact.subtitle;
        }

        const cardsContainer = document.getElementById("contact-cards");
        if (cardsContainer) {
            cardsContainer.innerHTML = "";
            (contact.cards ?? []).forEach((card) => {
                if (!card?.title || !card?.value) return;
                const info = document.createElement("div");
                info.className = "contact__information";
                const icon = document.createElement("i");
                icon.className = `${card.icon ?? ""} contact__icon`.trim();
                const content = document.createElement("div");
                const cardTitle = document.createElement("h3");
                cardTitle.className = "contact__title";
                cardTitle.textContent = card.title;
                const value = document.createElement("span");
                value.className = "contact__subtitle";
                value.textContent = card.value;
                content.appendChild(cardTitle);
                content.appendChild(value);
                info.appendChild(icon);
                info.appendChild(content);
                cardsContainer.appendChild(info);
            });
        }

        const socialsContainer = document.getElementById("contact-socials");
        if (socialsContainer) {
            socialsContainer.innerHTML = "";
            (contact.socialLinks ?? []).forEach((item) => {
                if (!item?.url) return;
                const anchor = document.createElement("a");
                anchor.href = item.url;
                anchor.target = "_blank";
                anchor.rel = "noopener";
                anchor.className = "home__social-icon";
                const icon = createIconElement(item.icon ?? "", item.label);
                anchor.appendChild(icon);
                socialsContainer.appendChild(anchor);
            });
        }

        const placeholders = contact.form?.placeholders ?? {};
        setInputPlaceholder("name", placeholders.name);
        setInputPlaceholder("email", placeholders.email);
        setInputPlaceholder("project", placeholders.project);
        setInputPlaceholder("message", placeholders.message);

        const submitButton = document.getElementById("contact-submit");
        if (submitButton && contact.form?.button) {
            const label = document.getElementById("contact-submit-label");
            const icon = document.getElementById("contact-submit-icon");
            if (label && contact.form.button.label) {
                label.textContent = contact.form.button.label;
            }
            if (icon) {
                icon.className = `button__icon ${contact.form.button.icon ?? ""}`.trim();
            }
        }
    }

    function setInputPlaceholder(id, value) {
        if (!value) return;
        const element = document.getElementById(id);
        if (element) {
            element.setAttribute("placeholder", value);
        }
    }

    function populateFooter(footer) {
        if (!footer) return;

        const title = document.getElementById("footer-title");
        if (title && footer.title) {
            title.textContent = footer.title;
        }

        const subtitle = document.getElementById("footer-subtitle");
        if (subtitle && footer.subtitle) {
            subtitle.textContent = footer.subtitle;
        }

        const linksContainer = document.getElementById("footer-links");
        if (linksContainer) {
            linksContainer.innerHTML = "";
            (footer.links ?? []).forEach((link) => {
                if (!link?.href || !link?.label) return;
                const item = document.createElement("li");
                const anchor = document.createElement("a");
                anchor.href = link.href;
                anchor.className = "footer__link";
                anchor.textContent = link.label;
                item.appendChild(anchor);
                linksContainer.appendChild(item);
            });
        }

        const socialsContainer = document.getElementById("footer-socials");
        if (socialsContainer) {
            socialsContainer.innerHTML = "";
            (footer.socials ?? []).forEach((social) => {
                if (!social?.url) return;
                const anchor = document.createElement("a");
                anchor.href = social.url;
                anchor.target = "_blank";
                anchor.rel = "noopener";
                anchor.className = "footer__social";
                const icon = createIconElement(social.icon ?? "", social.label);
                anchor.appendChild(icon);
                socialsContainer.appendChild(anchor);
            });
        }

        const copy = document.getElementById("footer-copy");
        if (copy && footer.copy) {
            copy.textContent = footer.copy;
        }
    }

    function populateScrollUp(scrollUp) {
        const scrollUpElement = document.getElementById("scroll-up");
        const icon = document.getElementById("scroll-up-icon");
        if (!scrollUpElement || !icon) return;

        icon.className = `scrollup__icon ${scrollUp?.icon ?? "uil uil-arrow-up"}`.trim();
        scrollUpElement.href = "#home";
    }

    function isExternalLink(url) {
        return /^https?:\/\//i.test(url);
    }

    function escapeHtml(value) {
        if (value == null) return "";
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function createIconElement(iconClass, altText) {
        if (iconClass === "hf-icon") {
            const svgNS = "http://www.w3.org/2000/svg";
            const svg = document.createElementNS(svgNS, "svg");
            svg.setAttribute("xmlns", svgNS);
            svg.setAttribute("viewBox", "0 0 32 32");
            svg.classList.add("hf-icon");
            svg.setAttribute("role", "img");
            svg.setAttribute("aria-label", altText || "Hugging Face");

            const path1 = document.createElementNS(svgNS, "path");
            path1.setAttribute("fill", "currentColor");
            path1.setAttribute(
                "d",
                "M3 15.9989C3 12.3286 4.10595 9.08911 6.23462 6.77759 8.35088 4.47956 11.5681 3 15.9989 3 20.4296 3 23.6469 4.47956 25.7631 6.77759 27.8918 9.08911 28.9978 12.3286 28.9978 15.9989 28.9978 16.4191 28.9833 16.8338 28.9544 17.242 29.2831 17.4208 29.5561 17.6892 29.7406 18.0143 30.1586 18.0645 30.537 18.2435 30.8348 18.5106 30.9437 17.691 30.9978 16.8516 30.9978 15.9989 30.9978 11.9378 29.7715 8.17785 27.2343 5.42276 24.6848 2.65419 20.9026 1 15.9989 1 11.0952 1 7.313 2.65419 4.76342 5.42276 2.22626 8.17785 1 11.9378 1 15.9989 1 16.8522 1.05414 17.6922 1.1632 18.5124 1.46131 18.2443 1.84042 18.0646 2.25935 18.0143 2.44347 17.6899 2.71568 17.422 3.04346 17.2431 3.01453 16.8345 3 16.4195 3 15.9989ZM12.668 28.6862C12.1997 29.368 11.558 29.9215 10.8065 30.283 12.3643 30.749 14.0973 30.9978 15.9989 30.9978 17.9011 30.9978 19.6345 30.7489 21.1927 30.2825 20.4414 29.921 19.7999 29.3675 19.3317 28.6858 18.3081 28.8894 17.1979 28.9978 15.9989 28.9978 14.8006 28.9978 13.691 28.8895 12.668 28.6862Z"
            );

            const path2 = document.createElementNS(svgNS, "path");
            path2.setAttribute("fill", "currentColor");
            path2.setAttribute(
                "d",
                "M7.88777 13.3378C7.85818 13.3576 7.82895 13.3784 7.80012 13.4 7.0845 13.9367 6.83097 14.8609 7.11241 15.6623 6.79435 15.8756 6.4117 16 6 16 4.89543 16 4 15.1046 4 14 4 12.8954 4.89543 12 6 12 6.87248 12 7.61448 12.5587 7.88777 13.3378ZM24.8878 15.6625C25.1693 14.861 24.9158 13.9367 24.2001 13.4 24.1712 13.3783 24.1419 13.3576 24.1123 13.3377 24.3856 12.5586 25.1276 12 26 12 27.1046 12 28 12.8954 28 14 28 15.1046 27.1046 16 26 16 25.5884 16 25.2058 15.8757 24.8878 15.6625ZM9.34896 9.41252C9.13971 9.64051 9.02964 9.94359 8.98156 10.1909 8.87614 10.733 8.3512 11.087 7.80907 10.9816 7.26694 10.8762 6.91291 10.3513 7.01833 9.80913 7.10696 9.35329 7.32826 8.65637 7.87551 8.06013 8.45269 7.4313 9.31564 7 10.4999 7 11.6955 7 12.562 7.45218 13.1357 8.08196 13.6799 8.6794 13.9062 9.37398 13.9852 9.82891 14.0797 10.373 13.7152 10.8908 13.171 10.9853 12.6269 11.0797 12.1092 10.7152 12.0147 10.1711 11.9804 9.97368 11.8753 9.66826 11.6572 9.42878 11.4685 9.22165 11.1417 9 10.4999 9 9.84698 9 9.52829 9.21714 9.34896 9.41252ZM20.3492 9.41252C20.1399 9.64051 20.0299 9.94359 19.9818 10.1909 19.8764 10.733 19.3514 11.087 18.8093 10.9816 18.2672 10.8762 17.9132 10.3513 18.0186 9.80913 18.1072 9.35329 18.3285 8.65637 18.8758 8.06013 19.4529 7.4313 20.3159 7 21.5002 7 22.6957 7 23.5623 7.45218 24.1359 8.08196 24.6802 8.6794 24.9064 9.37398 24.9854 9.82891 25.0799 10.373 24.7154 10.8908 24.1713 10.9853 23.6271 11.0797 23.1094 10.7152 23.0149 10.1711 22.9807 9.97368 22.8756 9.66826 22.6574 9.42878 22.4687 9.22165 22.1419 9 21.5002 9 20.8472 9 20.5285 9.21714 20.3492 9.41252ZM8.40006 14.2C8.84189 13.8686 9.46869 13.9582 9.80006 14.4 10.0981 14.7973 11.7922 16.5 16.0001 16.5 20.2079 16.5 21.9021 14.7973 22.2001 14.4 22.5314 13.9582 23.1582 13.8686 23.6001 14.2 24.0419 14.5314 24.1314 15.1582 23.8001 15.6 23.0981 16.536 20.7922 18.5 16.0001 18.5 11.2079 18.5 8.90206 16.536 8.20006 15.6 7.86869 15.1582 7.95823 14.5314 8.40006 14.2ZM28.9903 19.1395C29.0293 18.8617 28.9519 18.5692 28.7527 18.3415 28.389 17.9259 27.7572 17.8838 27.3416 18.2474L23.5792 21.5396 23.5001 21.5C23.5001 21.0871 23.538 20.7122 23.572 20.375 23.6617 19.4874 23.7249 18.8624 23 18.5 21.6621 17.8312 21.0483 20.0635 20.6367 22.2433 20.5431 22.7391 20.3171 23.1975 20.0649 23.6345 18.7349 25.9384 19.9991 28.2493 21.0001 29 22.7889 30.3417 24.5001 30 26.0001 29 26.9076 28.3951 28.6346 27.1802 29.9273 26.2634 30.4897 25.8645 30.5563 25.0562 30.0688 24.5687 29.7292 24.2291 29.2104 24.1449 28.7808 24.3597L28.6552 24.4225 30.6403 22.7682C31.0646 22.4147 31.1219 21.7841 30.7683 21.3598 30.538 21.0835 30.1902 20.9628 29.8584 21.01L30.1509 20.7593C30.5702 20.3998 30.6188 19.7685 30.2594 19.3492 29.9383 18.9747 29.4004 18.8959 28.9903 19.1395ZM3.01052 19.1395C2.97151 18.8617 3.04896 18.5692 3.24818 18.3415 3.61186 17.9259 4.24363 17.8838 4.65926 18.2474L8.42168 21.5396 8.50076 21.5C8.50076 21.0871 8.46287 20.7121 8.42881 20.375 8.33914 19.4874 8.27599 18.8624 9.00081 18.5 10.3388 17.8312 10.9526 20.0635 11.3641 22.2433 11.4577 22.7391 11.6837 23.1975 11.936 23.6345 13.2659 25.9384 12.0018 28.2493 11.0008 29 9.21191 30.3417 7.50072 30 6.00072 29 5.09329 28.3951 3.36623 27.1802 2.07355 26.2634 1.51116 25.8645 1.44454 25.0562 1.93207 24.5687 2.27167 24.2291 2.79046 24.1449 3.22002 24.3597L3.34567 24.4225 1.36057 22.7682C.936296 22.4147.878972 21.7841 1.23254 21.3598 1.46283 21.0835 1.81065 20.9628 2.14244 21.01L1.84997 20.7593C1.43064 20.3998 1.38208 19.7685 1.7415 19.3492 2.06253 18.9747 2.60047 18.8959 3.01052 19.1395Z"
            );

            svg.appendChild(path1);
            svg.appendChild(path2);
            return svg;
        }

        const icon = document.createElement("i");
        if (iconClass) {
            icon.className = iconClass;
        }
        if (altText) {
            icon.setAttribute("aria-label", altText);
            icon.setAttribute("role", "img");
        }
        return icon;
    }

    function applyLanguageAttributes(lang) {
        const config = LANG_CONFIG[lang] ?? LANG_CONFIG.en;
        document.documentElement.lang = lang;
        document.documentElement.dir = config.dir;
        document.body.classList.toggle("rtl", config.dir === "rtl");
    }

    function updateLanguageToggle() {
        const toggle = document.getElementById("language-toggle");
        if (!toggle) return;
        const config = LANG_CONFIG[currentLanguage] ?? LANG_CONFIG.en;
        toggle.setAttribute("aria-label", config.ariaLabel);
        toggle.setAttribute("title", config.toggleLabel);
        toggle.dataset.lang = currentLanguage;
    }
})();
