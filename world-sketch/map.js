(function () {
    "use strict";

    const app = document.getElementById("worldSketchApp");
    const status = document.getElementById("worldSketchStatus");
    if (!app || !status) return;

    let loading;
    const scriptCache = new Set();

    function loadScript(src) {
        if (scriptCache.has(src)) return Promise.resolve();
        return new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = src;
            script.onload = () => { scriptCache.add(src); resolve(); };
            script.onerror = () => reject(new Error(`Could not load ${src}`));
            document.head.appendChild(script);
        });
    }

    function startMap() {
        if (loading) return loading;
        status.hidden = false;
        status.textContent = "Loading the interactive map…";
        loading = loadScript("https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js")
            .then(() => loadScript("https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js"))
            .then(() => loadScript("/world-sketch/map-data.js"))
            .then(() => loadScript("/world-sketch/places.js"))
            .then(initMap)
            .then(() => { status.hidden = true; app.classList.add("is-ready"); })
            .catch((error) => {
                console.error("World Sketchbook map could not be initialized.", error);
                status.hidden = false;
                status.textContent = "The map could not load. Check your connection and refresh the page to try again.";
            });
        return loading;
    }

    function initMap() {
        const svg = d3.select(app.querySelector(".world-sketch-svg"));
        const panel = app.querySelector(".world-sketch-panel");
        const placeName = app.querySelector("#worldSketchPlaceName");
        const coordinates = app.querySelector("#worldSketchCoordinates");
        const view = app.querySelector("#worldSketchView");
        const sketchImage = app.querySelector("#worldSketchImage");
        const placeNav = app.querySelector("#worldSketchPlaceNav");
        const land = d3.select(app.querySelector("#worldSketchLand"));
        const pinsLayer = d3.select(app.querySelector("#worldSketchPins"));
        const projection = d3.geoNaturalEarth1();
        const path = d3.geoPath(projection);
        const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

        const areaNames = {
            "746 Higuera St": "San Luis Obispo",
            "Catedral de Barcelona": "Barcelona",
            "Avinguda de Gaudí": "Barcelona",
            "500 Ferry St": "Eugene",
            "Mount Angel Abbey Library": "Mount Angel"
        };
        const byArea = {};
        places.forEach((place) => (byArea[place.area || areaNames[place.name]] || (byArea[place.area || areaNames[place.name]] = [])).push(place));
        const groups = Object.entries(byArea).map(([name, list]) => ({
            name,
            list,
            index: 0,
            lat: d3.mean(list, (place) => place.lat),
            lon: d3.mean(list, (place) => place.lon)
        }));

        let transform = d3.zoomIdentity;
        let width = 0;
        let height = 0;
        let active = null;
        let activePin = null;
        const zoom = d3.zoom().scaleExtent([1, 60]).on("zoom", (event) => {
            transform = event.transform;
            land.attr("transform", transform);
            placePins();
        });
        svg.call(zoom);

        const countries = land.selectAll("path")
            .data(topojson.feature(world, world.objects.countries).features)
            .join("path");
        const rough = land.append("path").datum(topojson.feature(low, low.objects.countries));
        const detail = (showDetail) => {
            countries.style("display", showDetail ? null : "none");
            rough.style("display", showDetail ? "none" : null);
        };
        detail(false);
        zoom.on("start", () => detail(false)).on("end", () => detail(transform.k > 4));

        function placePins() {
            pins.select("text").style("display", transform.k >= 8 ? null : "none");
            pins.attr("transform", (group) => {
                const [x, y] = transform.apply(projection([group.lon, group.lat]));
                return `translate(${x},${y + (transform.k >= 8 ? group.dy || 0 : 0)})`;
            });
        }

        function moveTo(target) {
            svg.transition().duration(reducedMotion ? 0 : 1800).call(zoom.transform, target);
        }

        function openGroup(group) {
            active = group;
            const [x, y] = projection([group.lon, group.lat]);
            const isSmall = width <= 700;
            const centerX = isSmall ? width / 2 : (width - Math.min(width * 0.52, 600)) / 2;
            const centerY = isSmall ? height * 0.1 : height / 2;
            moveTo(d3.zoomIdentity.translate(centerX, centerY).scale(30).translate(-x, -y));
            showGroup(group);
            window.setTimeout(() => {
                if (active === group) {
                    panel.classList.add("is-open");
                    app.querySelector("#worldSketchBack").focus({ preventScroll: true });
                }
            }, reducedMotion ? 0 : 1200);
        }

        function showGroup(group) {
            const place = group.list[group.index];
            placeName.textContent = `${place.name}, ${place.city}`;
            coordinates.textContent = `${Math.abs(place.lat)}° ${place.lat < 0 ? "S" : "N"}, ${Math.abs(place.lon)}° ${place.lon < 0 ? "W" : "E"}`;
            const streetLink = document.createElement("a");
            streetLink.href = place.link || `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${place.lat},${place.lon}&heading=${place.heading}&pitch=${place.pitch}`;
            streetLink.target = "_blank";
            streetLink.rel = "noopener";
            streetLink.textContent = `Look around ${place.name} in 360° on Google Street View`;
            view.replaceChildren(streetLink);
            sketchImage.src = `/world-sketch/${place.img}`;
            sketchImage.alt = `Sketch made at ${place.name}`;
            placeNav.hidden = group.list.length < 2;
            placeNav.querySelector("span").textContent = `${group.index + 1} of ${group.list.length}`;
        }

        function stepGroup(step) {
            if (!active) return;
            active.index = (active.index + step + active.list.length) % active.list.length;
            showGroup(active);
        }

        function closePanel() {
            if (!active) return;
            active = null;
            view.replaceChildren();
            sketchImage.removeAttribute("src");
            panel.classList.remove("is-open");
            moveTo(d3.zoomIdentity);
            activePin?.focus({ preventScroll: true });
        }

        const pins = pinsLayer.selectAll("g")
            .data(groups)
            .join("g")
            .attr("class", "world-sketch-pin")
            .attr("tabindex", 0)
            .attr("role", "button")
            .attr("aria-label", (group) => `Open sketches from ${group.name}`)
            .on("click", (event, group) => { activePin = event.currentTarget; openGroup(group); })
            .on("keydown", (event, group) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    activePin = event.currentTarget;
                    openGroup(group);
                }
            });
        pins.append("circle").attr("class", "world-sketch-hit").attr("r", 22);
        pins.append("circle").attr("class", "world-sketch-ring").attr("r", 12);
        pins.append("circle").attr("r", 6);
        pins.append("text").attr("x", 18).attr("y", 5).text((group) => group.name);
        placePins();

        app.querySelector("#worldSketchPrev").addEventListener("click", () => stepGroup(-1));
        app.querySelector("#worldSketchNext").addEventListener("click", () => stepGroup(1));
        app.querySelector("#worldSketchBack").addEventListener("click", closePanel);
        app.addEventListener("keydown", (event) => {
            if (!active) return;
            if (event.key === "ArrowLeft") stepGroup(-1);
            if (event.key === "ArrowRight") stepGroup(1);
            if (event.key === "Escape" && !app.querySelector(".world-sketch-dialog").open) closePanel();
        });

        const dialog = app.querySelector(".world-sketch-dialog");
        const dialogImage = dialog.querySelector("img");
        function enlargeSketch() {
            dialogImage.src = sketchImage.src;
            dialogImage.alt = sketchImage.alt;
            dialog.showModal();
        }
        sketchImage.addEventListener("click", enlargeSketch);
        sketchImage.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                enlargeSketch();
            }
        });
        dialog.querySelector("button").addEventListener("click", () => dialog.close());
        dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });

        const modeButton = app.querySelector("#worldSketchMode");
        const isDark = () => app.dataset.theme
            ? app.dataset.theme === "dark"
            : matchMedia("(prefers-color-scheme: dark)").matches;
        function updateThemeButton() {
            const dark = isDark();
            const label = dark ? "Switch map to light mode" : "Switch map to dark mode";
            modeButton.setAttribute("aria-label", label);
            modeButton.title = label;
            modeButton.setAttribute("aria-pressed", String(dark));
            modeButton.innerHTML = dark
                ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="4"/><g><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></g></svg>'
                : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/></svg>';
        }
        try {
            const savedTheme = localStorage.getItem("world-sketch-theme");
            if (savedTheme === "light" || savedTheme === "dark") app.dataset.theme = savedTheme;
        } catch (error) { /* Storage may be disabled; theme toggle still works. */ }
        modeButton.addEventListener("click", () => {
            app.dataset.theme = isDark() ? "light" : "dark";
            updateThemeButton();
            try { localStorage.setItem("world-sketch-theme", app.dataset.theme); } catch (error) { /* Ignore storage restrictions. */ }
        });
        updateThemeButton();

        function resizeMap() {
            const rect = svg.node().getBoundingClientRect();
            width = rect.width;
            height = rect.height;
            if (!width || !height) return;
            projection.fitExtent([[10, 10], [width - 10, height - 10]], { type: "Sphere" });
            countries.attr("d", path);
            rough.attr("d", path);
            zoom.extent([[0, 0], [width, height]]);
            if (active) openGroup(active);
            else svg.call(zoom.transform, d3.zoomIdentity);
            placePins();
        }
        if ("ResizeObserver" in window) new ResizeObserver(resizeMap).observe(svg.node());
        else window.addEventListener("resize", resizeMap, { passive: true });
        resizeMap();
    }

    document.querySelectorAll('a[href="#world-sketchbook"]').forEach((link) => {
        link.addEventListener("click", startMap);
    });
    window.addEventListener("hashchange", () => {
        if (window.location.hash === "#world-sketchbook") startMap();
    });

    if (window.location.hash === "#world-sketchbook") {
        startMap();
    } else if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            observer.disconnect();
            startMap();
        }, { rootMargin: "400px 0px" });
        observer.observe(app);
    } else {
        startMap();
    }
})();
