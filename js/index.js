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
