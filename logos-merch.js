(function () {
    "use strict";

    const section = document.getElementById("logos-merch");
    const viewer = document.getElementById("logosMerchViewer");
    const status = document.getElementById("logosMerchStatus");
    if (!section || !viewer || !status) return;

    const total = viewer.querySelectorAll(".logos-merch-page").length;
    let initialized = false;
    let libraryPromise = null;

    function loadPageFlip() {
        if (window.St && window.St.PageFlip) return Promise.resolve();
        if (libraryPromise) return libraryPromise;
        libraryPromise = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://cdn.jsdelivr.net/npm/page-flip@2.0.7/dist/js/page-flip.browser.js";
            script.onload = resolve;
            script.onerror = () => reject(new Error("Could not load the page-flip library."));
            document.head.appendChild(script);
        });
        return libraryPromise;
    }

    async function initialize() {
        if (initialized) return;
        initialized = true;
        status.hidden = false;
        status.classList.remove("is-error");
        status.textContent = "Loading the Logos & Merch diary…";

        try {
            await loadPageFlip();
            const book = document.getElementById("logosMerchBook");
            const shift = document.getElementById("logosMerchShift");
            const count = document.getElementById("logosMerchCount");
            const previous = document.getElementById("logosMerchPrev");
            const next = document.getElementById("logosMerchNext");
            const flip = new window.St.PageFlip(book, {
                width: 772,
                height: 500,
                size: "stretch",
                minWidth: 320,
                maxWidth: 600,
                minHeight: 180,
                maxHeight: 389,
                showCover: true,
                usePortrait: true,
                maxShadowOpacity: 0.4,
                flippingTime: 800
            });

            flip.loadFromHTML(book.querySelectorAll(".logos-merch-page"));

            function syncControls() {
                const index = flip.getCurrentPageIndex();
                const landscape = flip.getOrientation() === "landscape";
                shift.classList.toggle("cover", landscape && index === 0);
                const last = landscape && index > 0 ? Math.min(index + 2, total) : index + 1;
                count.textContent = (last > index + 1 ? `${index + 1}–${last}` : String(index + 1)) + ` of ${total}`;
                previous.disabled = index === 0;
                next.disabled = last >= total;
            }

            flip.on("flip", syncControls);
            flip.on("changeOrientation", syncControls);
            previous.addEventListener("click", () => flip.flipPrev());
            next.addEventListener("click", () => flip.flipNext());
            viewer.addEventListener("keydown", (event) => {
                if (event.key === "ArrowRight") { event.preventDefault(); flip.flipNext(); }
                if (event.key === "ArrowLeft") { event.preventDefault(); flip.flipPrev(); }
            });
            syncControls();
            status.hidden = true;
            viewer.classList.add("is-ready");
        } catch (error) {
            console.error("The Logos & Merch diary could not be initialized.", error);
            status.textContent = "The page-flip diary could not load. Check your connection and refresh the page to try again.";
            status.classList.add("is-error");
        }
    }

    document.querySelectorAll('a[href="#logos-merch"]').forEach((link) => {
        link.addEventListener("click", initialize);
    });
    window.addEventListener("hashchange", () => {
        if (window.location.hash === "#logos-merch") initialize();
    });

    if (window.location.hash === "#logos-merch") {
        initialize();
    } else if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            observer.disconnect();
            initialize();
        }, { rootMargin: "350px 0px" });
        observer.observe(section);
    } else {
        initialize();
    }
})();
