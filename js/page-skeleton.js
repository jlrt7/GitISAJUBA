(() => {
    const root = document.documentElement;
    const body = document.body;

    if (!body || !root.classList.contains('page-skeleton-loading')) {
        return;
    }

    const startedAt = performance.now();
    const minimumDuration = 300;
    const maximumDuration = 10000;
    let pendingFetches = 0;
    let pageLoaded = document.readyState === 'complete';
    let removed = false;
    let completionTimer;

    const skeleton = document.createElement('div');
    skeleton.className = 'page-skeleton';
    skeleton.setAttribute('role', 'status');
    skeleton.setAttribute('aria-label', 'Cargando página');
    skeleton.innerHTML = `
        <div class="page-skeleton__header" aria-hidden="true">
            <span class="page-skeleton__block page-skeleton__brand"></span>
            <span class="page-skeleton__nav">
                <span class="page-skeleton__block"></span>
                <span class="page-skeleton__block"></span>
                <span class="page-skeleton__block"></span>
                <span class="page-skeleton__block"></span>
                <span class="page-skeleton__block"></span>
            </span>
            <span class="page-skeleton__block page-skeleton__menu"></span>
        </div>
        <main class="page-skeleton__main" aria-hidden="true">
            <span class="page-skeleton__block page-skeleton__title"></span>
            <span class="page-skeleton__block page-skeleton__line"></span>
            <span class="page-skeleton__block page-skeleton__line page-skeleton__line--short"></span>
            <div class="page-skeleton__cards">
                <span class="page-skeleton__block page-skeleton__card"></span>
                <span class="page-skeleton__block page-skeleton__card"></span>
            </div>
            <span class="page-skeleton__block page-skeleton__wide"></span>
        </main>`;

    body.prepend(skeleton);
    body.setAttribute('aria-busy', 'true');

    const originalFetch = window.fetch;

    if (typeof originalFetch === 'function') {
        window.fetch = function (...args) {
            if (pageLoaded || removed) {
                return originalFetch.apply(window, args);
            }

            pendingFetches += 1;
            let request;

            try {
                request = originalFetch.apply(window, args);
            } catch (error) {
                pendingFetches -= 1;
                finishWhenReady();
                throw error;
            }

            return request.then(
                response => {
                    pendingFetches -= 1;
                    finishWhenReady();
                    return response;
                },
                error => {
                    pendingFetches -= 1;
                    finishWhenReady();
                    throw error;
                }
            );
        };
    }

    function removeSkeleton() {
        if (removed) return;
        removed = true;
        clearTimeout(completionTimer);
        skeleton.remove();
        body.removeAttribute('aria-busy');
        root.classList.remove('page-skeleton-loading');

        if (typeof originalFetch === 'function') {
            window.fetch = originalFetch;
        }
    }

    function finishWhenReady(force = false) {
        if (removed || (!force && (!pageLoaded || pendingFetches > 0))) {
            return;
        }

        const remaining = Math.max(
            0,
            minimumDuration - (performance.now() - startedAt)
        );

        clearTimeout(completionTimer);
        completionTimer = setTimeout(removeSkeleton, remaining);
    }

    window.addEventListener('load', () => {
        pageLoaded = true;
        finishWhenReady();
    }, { once: true });

    if (pageLoaded) {
        finishWhenReady();
    }

    setTimeout(() => finishWhenReady(true), maximumDuration);
})();
