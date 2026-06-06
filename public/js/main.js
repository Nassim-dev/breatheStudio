(function () {
  'use strict';

  const toggle = document.querySelector('.nav-toggle');
  const nav = document.querySelector('.nav--mobile') || document.querySelector('.nav');

  const setNavState = function (open) {
    nav.classList.toggle('is-open', open);
    nav.setAttribute('aria-hidden', String(!open));
    document.body.classList.toggle('nav-is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  };

  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      setNavState(!nav.classList.contains('is-open'));
    });

    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () { setNavState(false); });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        setNavState(false);
        toggle.focus();
      }
    });
  }

  const reveal = function () {
    const els = document.querySelectorAll('.section, .hero__content, .card, .team-card, .feature');
    if (!('IntersectionObserver' in window) || !els.length) return;
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.style.opacity = '1';
          entry.target.style.transform = 'translateY(0)';
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    els.forEach(function (el) {
      el.style.opacity = '0';
      el.style.transform = 'translateY(12px)';
      el.style.transition = 'opacity 700ms ease, transform 700ms ease';
      io.observe(el);
    });
  };

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    reveal();
  }

  const header = document.querySelector('.site-header');
  if (header) {
    const SCROLL_THRESHOLD = 24;
    const updateHeader = function () {
      header.classList.toggle('is-scrolled', window.scrollY > SCROLL_THRESHOLD);
    };
    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });
  }
})();
