// ==============================
// SCROLL ANIMATIONS + 3D CARD TILT
// ==============================
(() => {
    const root    = document.documentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------- Scroll progress + hero depth ----------
    const bar  = document.getElementById('scroll-progress');
    const hero = document.getElementById('hero-depth');
    const wide = matchMedia('(min-width: 1024px)');
    let queued = false;

    function onScroll() {
        queued = false;
        const max = root.scrollHeight - innerHeight;
        bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;

        // The hero tips back into the screen as the visitor leaves it
        if (reduced) return;
        const p = wide.matches ? Math.min(1, scrollY / innerHeight) : 0;
        hero.style.transform = p
            ? `perspective(1200px) translateY(${p * 60}px) translateZ(${p * -260}px) rotateX(${p * 22}deg)`
            : '';
        hero.style.opacity = 1 - p * 0.9;
    }
    const queue = () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(onScroll);
    };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    onScroll();

    // ---------- Highlight the current section in the nav ----------
    const links = [...document.querySelectorAll('nav a[href^="#"]')];
    const spy = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            links.forEach((a) => {
                const on = a.hash === '#' + entry.target.id;
                a.classList.toggle('text-sysBlue', on);
                if (on) a.setAttribute('aria-current', 'true');
                else a.removeAttribute('aria-current');
            });
        });
    }, { rootMargin: '-50% 0px -50% 0px' });
    links.forEach((a) => spy.observe(document.querySelector(a.hash)));

    if (reduced) return;

    // ---------- Reveal on scroll ----------
    root.classList.add('anim');
    const reveal = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            reveal.unobserve(entry.target);
            entry.target.classList.add('is-visible');
            // Draw the radar chart in as its panel arrives (radar lives in script.js)
            if (entry.target.querySelector('#skillRadar') && radar) {
                radar.reset();
                radar.update();
            }
        });
    }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.reveal').forEach((el) => reveal.observe(el));

    // ---------- 3D tilt that follows the mouse ----------
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    document.querySelectorAll('[data-tilt]').forEach((el) => {
        const strength = Number(el.dataset.tilt) || 8;
        el.addEventListener('pointermove', (e) => {
            const r = el.parentElement.getBoundingClientRect();
            const x = (e.clientX - r.left) / r.width;
            const y = (e.clientY - r.top) / r.height;
            el.style.setProperty('--ry', `${(x - 0.5) * 2 * strength}deg`);
            el.style.setProperty('--rx', `${(0.5 - y) * 2 * strength}deg`);
            el.style.setProperty('--gx', `${x * 100}%`);
            el.style.setProperty('--gy', `${y * 100}%`);
        });
        el.addEventListener('pointerleave', () => {
            el.style.setProperty('--rx', '0deg');
            el.style.setProperty('--ry', '0deg');
        });
    });
})();
