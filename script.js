/* ==========================================================================
   Rashmi Bhatia — Portfolio interactions
   ========================================================================== */

(function () {
    "use strict";

    const header = document.getElementById("siteHeader");
    const navToggle = document.getElementById("navToggle");
    const navLinks = document.getElementById("navLinks");
    const toTop = document.getElementById("toTop");
    const lightbox = document.getElementById("lightbox");
    const lightboxImg = document.getElementById("lightboxImg");
    const lightboxCaption = document.getElementById("lightboxCaption");
    const lightboxClose = document.getElementById("lightboxClose");
    const lightboxPrev = document.getElementById("lightboxPrev");
    const lightboxNext = document.getElementById("lightboxNext");
    const scrollProgress = document.getElementById("scrollProgress");

    /* --- Header scroll state + back-to-top ------------------------------ */
    function onScroll() {
        header.classList.toggle("is-scrolled", window.scrollY > 30);
        if (scrollProgress) {
            const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
            const progress = maxScroll > 0 ? Math.min(100, (window.scrollY / maxScroll) * 100) : 0;
            scrollProgress.style.width = progress + "%";
            scrollProgress.setAttribute("aria-valuenow", String(Math.round(progress)));
        }
        if (toTop) {
            const show = window.scrollY > 700;
            toTop.classList.toggle("visible", show);
            toTop.hidden = false;
        }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (toTop) {
        toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    }

    /* --- Chapter navigation: scroll, click, or keyboard ------------------ */
    const chapters = Array.from(document.querySelectorAll("section[id]"));
    const chapterLabel = (section, index) => {
        if (section.id === "top") return "Cover";
        const heading = section.querySelector(".course-title, .huge-heading, .section-label, .world-sketch-title");
        return heading ? heading.textContent.replace(/\s+/g, " ").trim().replace(/:$/, "") : `Page ${index + 1}`;
    };
    const chapterRail = document.createElement("nav");
    chapterRail.className = "chapter-rail";
    chapterRail.setAttribute("aria-label", "Portfolio pages");
    const chapterLinks = [];

    chapters.forEach((section, index) => {
        const label = chapterLabel(section, index);
        const railLink = document.createElement("a");
        railLink.className = "chapter-dot";
        railLink.href = "#" + section.id;
        railLink.setAttribute("aria-label", `Page ${String(index + 1).padStart(2, "0")}: ${label}`);
        railLink.title = label;
        railLink.innerHTML = `<span class="chapter-dot-number">${String(index + 1).padStart(2, "0")}</span><span class="chapter-dot-label">${label}</span>`;
        chapterRail.appendChild(railLink);
        chapterLinks.push(railLink);

        let pager = section.querySelector(":scope > .chapter-pager");
        if (!pager) {
            pager = document.createElement("nav");
            pager.className = "chapter-pager";
            pager.setAttribute("aria-label", `Navigate from ${label}`);
            const previous = chapters[index - 1];
            const next = chapters[index + 1];
            pager.innerHTML = `
                ${previous ? `<a class="chapter-pager-link chapter-previous" href="#${previous.id}"><span class="pager-direction">Previous</span><span class="pager-title">${chapterLabel(previous, index - 1)}</span></a>` : `<span class="chapter-pager-spacer"></span>`}
                ${next ? `<a class="chapter-pager-link chapter-next" href="#${next.id}"><span class="pager-direction">Next</span><span class="pager-title">${chapterLabel(next, index + 1)}</span><span class="pager-arrow" aria-hidden="true">&rarr;</span></a>` : `<a class="chapter-pager-link chapter-next" href="#top"><span class="pager-direction">Back to</span><span class="pager-title">Cover</span><span class="pager-arrow" aria-hidden="true">&uarr;</span></a>`}
            `;
            section.appendChild(pager);
        }
    });
    document.body.appendChild(chapterRail);

    function updateChapterState() {
        const marker = Math.min(window.innerHeight * 0.4, 320);
        let current = chapters.findIndex((section) => {
            const rect = section.getBoundingClientRect();
            return rect.top <= marker && rect.bottom > marker;
        });
        if (current < 0) current = window.scrollY < 40 ? 0 : chapters.length - 1;
        chapterLinks.forEach((link, index) => {
            link.classList.toggle("is-active", index === current);
            if (index === current) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
        });
        chapterRail.classList.toggle("is-visible", window.scrollY > 160 && current > 0);
    }
    window.addEventListener("scroll", updateChapterState, { passive: true });
    updateChapterState();

    document.addEventListener("keydown", (event) => {
        if (event.altKey && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            const marker = window.scrollY + window.innerHeight * 0.42;
            let current = chapters.findIndex((section) => {
                const box = section.getBoundingClientRect();
                return box.top + window.scrollY <= marker && box.bottom + window.scrollY > marker;
            });
            if (current < 0) current = 0;
            const target = chapters[Math.max(0, Math.min(chapters.length - 1, current + (event.key === "ArrowDown" ? 1 : -1)))];
            target?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    });

    /* --- Mobile nav ------------------------------------------------------ */
    navToggle.addEventListener("click", () => {
        const open = header.classList.toggle("menu-open");
        navToggle.setAttribute("aria-expanded", open ? "true" : "false");
        document.body.style.overflow = open ? "hidden" : "";
    });

    navLinks.addEventListener("click", (e) => {
        if (e.target.closest("a") && header.classList.contains("menu-open")) {
            header.classList.remove("menu-open");
            navToggle.setAttribute("aria-expanded", "false");
            document.body.style.overflow = "";
        }
    });

    /* --- Studio project slideshows -------------------------------------- */
    document.querySelectorAll(".projects-grid[data-project-slideshow]").forEach((slideshow) => {
        const slides = Array.from(slideshow.querySelectorAll(".project-card[data-src]"));
        if (slides.length < 2) return;

        slideshow.setAttribute("aria-roledescription", "carousel");
        const controls = document.createElement("div");
        controls.className = "slideshow-controls";
        controls.innerHTML = `
            <button type="button" class="slideshow-previous" aria-label="Previous slide">&#8592;</button>
            <span class="slideshow-count" aria-live="polite"></span>
            <button type="button" class="slideshow-next" aria-label="Next slide">&#8594;</button>
        `;
        slideshow.appendChild(controls);

        const count = controls.querySelector(".slideshow-count");
        let current = 0;

        function showSlide(index) {
            current = (index + slides.length) % slides.length;
            slides.forEach((slide, i) => {
                const active = i === current;
                slide.hidden = !active;
                slide.classList.toggle("is-current", active);
                slide.setAttribute("aria-hidden", String(!active));
                slide.setAttribute("aria-label", `Slide ${i + 1} of ${slides.length}: ${slide.dataset.cap || slide.querySelector("h3")?.textContent || "Project image"}`);
            });
            count.textContent = `${String(current + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
        }

        controls.querySelector(".slideshow-previous").addEventListener("click", () => showSlide(current - 1));
        controls.querySelector(".slideshow-next").addEventListener("click", () => showSlide(current + 1));
        slideshow.addEventListener("keydown", (event) => {
            if (event.key === "ArrowLeft") { event.preventDefault(); showSlide(current - 1); }
            if (event.key === "ArrowRight") { event.preventDefault(); showSlide(current + 1); }
        });

        let touchStartX = null;
        slideshow.addEventListener("touchstart", (event) => { touchStartX = event.changedTouches[0].clientX; }, { passive: true });
        slideshow.addEventListener("touchend", (event) => {
            if (touchStartX === null) return;
            const distance = event.changedTouches[0].clientX - touchStartX;
            if (Math.abs(distance) > 48) showSlide(current + (distance < 0 ? 1 : -1));
            touchStartX = null;
        }, { passive: true });

        showSlide(0);
    });

    /* --- Reveal on scroll ------------------------------------------------ */
    // Add .reveal to dynamic grid items
    const revealTargets = document.querySelectorAll(
        ".project-card, .studio-index-card, .art-piece, .zine-cover-card, .zine-content-card, .timeline-item, .course-detail-item"
    );
    revealTargets.forEach((el) => el.classList.add("reveal"));

    // Observe every .reveal element (including ones manually added in HTML)
    const allReveal = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(
            (entries, obs) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("in");
                        obs.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.05, rootMargin: "0px 0px -6% 0px" }
        );
        allReveal.forEach((el) => io.observe(el));
    } else {
        allReveal.forEach((el) => el.classList.add("in"));
    }

    /* --- Animated counters ----------------------------------------------- */
    const statNums = document.querySelectorAll(".stat-num[data-count]");
    function animateCount(el) {
        const target = parseFloat(el.dataset.count);
        const decimal = parseInt(el.dataset.decimal || "0", 10);
        const suffix = el.dataset.suffix || "";
        const dur = 1200;
        const start = performance.now();
        function tick(now) {
            const p = Math.min((now - start) / dur, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            const val = target * eased;
            el.textContent = val.toFixed(decimal) + (p === 1 ? suffix : "");
            if (p < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    }
    if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const statIO = new IntersectionObserver(
            (entries, obs) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        animateCount(entry.target);
                        obs.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.4 }
        );
        statNums.forEach((s) => statIO.observe(s));
    }

    /* --- Lightbox -------------------------------------------------------- */
    let activeGallery = [];
    let galleryIndex = 0;
    let lightboxReturnFocus = null;

    function renderLightbox() {
        const item = activeGallery[galleryIndex];
        if (!item) return;
        lightboxImg.src = item.src;
        lightboxImg.alt = item.alt || item.caption || "Portfolio project image";
        lightboxCaption.textContent = activeGallery.length > 1
            ? `${item.caption || item.alt || "Project image"} · ${String(galleryIndex + 1).padStart(2, "0")} / ${String(activeGallery.length).padStart(2, "0")}`
            : (item.caption || item.alt || "");
        lightbox.classList.toggle("is-single", activeGallery.length < 2);
    }

    function openLightbox(items, index, trigger) {
        activeGallery = items;
        galleryIndex = index;
        lightboxReturnFocus = trigger;
        lightbox.classList.add("active");
        document.body.style.overflow = "hidden";
        renderLightbox();
        lightboxClose.focus();
    }

    function stepLightbox(delta) {
        if (activeGallery.length < 2) return;
        galleryIndex = (galleryIndex + delta + activeGallery.length) % activeGallery.length;
        renderLightbox();
    }

    function closeLightbox() {
        lightbox.classList.remove("active");
        document.body.style.overflow = "";
        lightboxImg.src = "";
        lightboxReturnFocus?.focus();
    }

    const galleryItems = Array.from(document.querySelectorAll(".project-card[data-src], .art-piece[data-src]"));
    galleryItems.forEach((el) => {
        const group = el.closest(".projects-grid, .art-gallery") || document;
        const items = Array.from(group.querySelectorAll(".project-card[data-src], .art-piece[data-src]"))
            .map((item) => ({
                src: item.getAttribute("data-src"),
                caption: item.getAttribute("data-cap") || item.querySelector("h3")?.textContent.trim() || "",
                alt: item.querySelector("img")?.getAttribute("alt") || "",
                trigger: item
            }));
        const index = items.findIndex((item) => item.trigger === el);
        el.addEventListener("click", () => openLightbox(items, index, el));
        el.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openLightbox(items, index, el);
            }
        });
        if (el.classList.contains("project-card") || el.classList.contains("art-piece")) {
            el.setAttribute("tabindex", "0");
            el.setAttribute("role", "button");
        }
    });

    lightboxClose.addEventListener("click", closeLightbox);
    lightboxPrev.addEventListener("click", () => stepLightbox(-1));
    lightboxNext.addEventListener("click", () => stepLightbox(1));
    lightbox.addEventListener("click", (e) => {
        if (e.target === lightbox) closeLightbox();
    });
    document.addEventListener("keydown", (e) => {
        if (!lightbox.classList.contains("active")) return;
        if (e.key === "Escape") closeLightbox();
        if (e.key === "ArrowLeft") stepLightbox(-1);
        if (e.key === "ArrowRight") stepLightbox(1);
    });

    /* --- Active nav highlighting ----------------------------------------- */
    const navAnchors = Array.from(document.querySelectorAll(".nav-links a[href^='#']"));
    const navSections = navAnchors
        .map((a) => ({ a, sec: document.getElementById(a.getAttribute("href").slice(1)) }))
        .filter((x) => x.sec);

    if ("IntersectionObserver" in window && navSections.length) {
        const navIO = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        const match = navSections.find((s) => s.sec === entry.target);
                        if (match) {
                            navAnchors.forEach((a) => a.classList.remove("active"));
                            match.a.classList.add("active");
                        }
                    }
                });
            },
            { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
        );
        navSections.forEach((s) => navIO.observe(s.sec));
    }

    /* --- Image right-click protection (kept light) ----------------------- */
    document.querySelectorAll("img").forEach((img) => {
        img.addEventListener("contextmenu", (e) => e.preventDefault());
        img.setAttribute("draggable", "false");
    });
})();
