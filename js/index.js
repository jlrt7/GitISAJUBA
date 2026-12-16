(function () {

    const carousel = document.querySelector(".campus-carousel");

    if (!carousel) {
        return;
    }

    const slides = Array.from(
        carousel.querySelectorAll(".carousel-slide")
    );
    const indicators = Array.from(
        carousel.querySelectorAll(".carousel-indicator")
    );
    const previousButton = carousel.querySelector(".carousel-previous");
    const nextButton = carousel.querySelector(".carousel-next");
    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    );

    if (
        slides.length < 2 ||
        indicators.length !== slides.length ||
        !previousButton ||
        !nextButton
    ) {
        console.error("El carrusel de inicio no tiene todos sus controles.");
        return;
    }

    let currentSlide = 0;
    let rotationTimer;

    function showSlide(index) {
        currentSlide = (index + slides.length) % slides.length;

        slides.forEach((slide, slideIndex) => {
            const isActive = slideIndex === currentSlide;

            slide.hidden = !isActive;
            slide.classList.toggle("is-active", isActive);
            indicators[slideIndex].classList.toggle("is-active", isActive);

            if (isActive) {
                indicators[slideIndex].setAttribute("aria-current", "true");
            } else {
                indicators[slideIndex].removeAttribute("aria-current");
            }
        });
    }

    function stopRotation() {
        window.clearInterval(rotationTimer);
        rotationTimer = undefined;
    }

    function startRotation() {
        stopRotation();

        if (reducedMotion.matches || document.hidden) {
            return;
        }

        rotationTimer = window.setInterval(() => {
            showSlide(currentSlide + 1);
        }, 6000);
    }

    previousButton.addEventListener("click", () => {
        showSlide(currentSlide - 1);
        startRotation();
    });

    nextButton.addEventListener("click", () => {
        showSlide(currentSlide + 1);
        startRotation();
    });

    indicators.forEach((indicator, index) => {
        indicator.addEventListener("click", () => {
            showSlide(index);
            startRotation();
        });
    });

    carousel.addEventListener("mouseenter", stopRotation);
    carousel.addEventListener("mouseleave", startRotation);
    carousel.addEventListener("focusin", stopRotation);
    carousel.addEventListener("focusout", event => {
        if (!carousel.contains(event.relatedTarget)) {
            startRotation();
        }
    });

    document.addEventListener("visibilitychange", startRotation);
    reducedMotion.addEventListener("change", startRotation);

    showSlide(0);
    startRotation();

})();

(function () {

    const carousel = document.querySelector(".instagram-carousel");

    if (!carousel) {
        return;
    }

    const track = carousel.querySelector(".instagram-accordion");
    const panels = Array.from(carousel.querySelectorAll(".instagram-panel"));
    const previousButton = carousel.querySelector(".instagram-previous");
    const nextButton = carousel.querySelector(".instagram-next");
    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    );

    if (
        !track ||
        panels.length < 2 ||
        panels.some(panel => !panel.querySelector("iframe")) ||
        !previousButton ||
        !nextButton
    ) {
        console.error("El carrusel de Instagram no tiene todos sus controles.");
        return;
    }

    let rotationTimer;
    let scrollFrame;

    function getStep() {
        const panel = panels[0];
        const styles = window.getComputedStyle(track);
        const gap = parseFloat(styles.columnGap) || 0;
        return panel.getBoundingClientRect().width + gap;
    }

    function loadVisiblePosts() {
        const step = getStep();
        const firstIndex = Math.max(0, Math.floor(track.scrollLeft / step));
        const visibleCount = Math.ceil(track.clientWidth / step) + 1;
        const lastIndex = Math.min(panels.length, firstIndex + visibleCount);

        panels.forEach((panel, index) => {
            const frame = panel.querySelector("iframe");
            const isNearViewport = index >= firstIndex && index < lastIndex;

            frame.tabIndex = isNearViewport ? 0 : -1;

            if (isNearViewport && frame.dataset.src) {
                frame.src = frame.dataset.src;
                delete frame.dataset.src;
            }
        });
    }

    function scrollOnePost(direction) {
        const step = getStep();
        const maxScroll = track.scrollWidth - track.clientWidth;
        const target = track.scrollLeft + step * direction;
        const left = target > maxScroll ? 0 : target < 0 ? maxScroll : target;

        track.scrollTo({
            left,
            behavior: reducedMotion.matches ? "auto" : "smooth"
        });
        loadVisiblePosts();
    }

    function stopRotation() {
        window.clearInterval(rotationTimer);
        rotationTimer = undefined;
    }

    function startRotation() {
        stopRotation();

        if (
            reducedMotion.matches ||
            document.hidden ||
            carousel.matches(":hover") ||
            carousel.contains(document.activeElement)
        ) {
            return;
        }

        rotationTimer = window.setInterval(() => {
            scrollOnePost(1);
        }, 4000);
    }

    previousButton.addEventListener("click", () => {
        scrollOnePost(-1);
        startRotation();
    });

    nextButton.addEventListener("click", () => {
        scrollOnePost(1);
        startRotation();
    });

    track.addEventListener("scroll", () => {
        window.cancelAnimationFrame(scrollFrame);
        scrollFrame = window.requestAnimationFrame(loadVisiblePosts);
    }, { passive: true });

    carousel.addEventListener("mouseenter", stopRotation);
    carousel.addEventListener("mouseleave", startRotation);
    carousel.addEventListener("focusin", stopRotation);
    carousel.addEventListener("focusout", event => {
        if (!carousel.contains(event.relatedTarget)) {
            startRotation();
        }
    });

    document.addEventListener("visibilitychange", startRotation);
    reducedMotion.addEventListener("change", startRotation);
    window.addEventListener("resize", loadVisiblePosts);

    loadVisiblePosts();
    startRotation();

})();
