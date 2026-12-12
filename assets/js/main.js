/* =========================================================
   AEROFEB — interactions
   Works without GSAP/Lenis (graceful fallback).
   ========================================================= */

/* ----- EDIT THESE: contact details ----- */
const CONFIG = {
  email: 'aerofebofficial@gmail.com',
  whatsapp: '923234757004',            // country code + number, digits only
  formEndpoint: '',                    // optional: e.g. Formspree URL 'https://formspree.io/f/xxxx' — if empty the form opens the visitor's email app
  social: {
    instagram: '',                     // TODO: full profile URLs
    behance: '',
    linkedin: ''
  }
};

(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);
  const body = document.body;

  /* ---------- Fresh start on every load: top of the page, hero animation from the beginning ---------- */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo(0, 0);

  /* ---------- Config into DOM ---------- */
  $$('.js-year').forEach(el => (el.textContent = new Date().getFullYear()));
  $$('.js-email').forEach(a => { a.href = 'mailto:' + CONFIG.email; a.textContent = CONFIG.email; });
  $$('.js-whatsapp').forEach(a => {
    if (CONFIG.whatsapp) a.href = 'https://wa.me/' + CONFIG.whatsapp.replace(/\D/g, '');
    else a.closest('li')?.remove();
  });
  $$('.js-social').forEach(a => {
    const url = CONFIG.social[a.dataset.key];
    if (url) a.href = url; else a.remove();
  });
  if (!$('.footer__social a')) $('.footer__social')?.remove();

  /* ---------- Smooth scroll (Lenis) ---------- */
  let lenis = null;
  if (window.Lenis && !reduceMotion) {
    lenis = new window.Lenis({ lerp: 0.11, wheelMultiplier: 1, touchMultiplier: 1, smoothWheel: true }); // responsive, not floaty
    if (hasGSAP) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(time => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  const scrollToTarget = (target) => {
    if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.1 });
    else (typeof target === 'number' ? window.scrollTo({ top: target, behavior: reduceMotion ? 'auto' : 'smooth' }) : target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }));
  };
  $$('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const el = $(id);
      if (!el) return;
      e.preventDefault();
      closeMenu();
      scrollToTarget(id === '#top' ? 0 : el);
      history.replaceState(null, '', id === '#top' ? location.pathname : id);
    });
  });

  /* ---------- Hero animation (client CAD video) ----------
     One file per visitor: the 4K master only on large high-density screens with a fast connection,
     otherwise the Full HD encode. Plays once, muted, and holds the assembled frame. */
  const heroVideo = $('.hero__video');
  const startHeroVideo = () => {
    const v = heroVideo;
    if (!v || v.dataset.started) return;
    v.dataset.started = '1';
    if (reduceMotion) { v.poster = v.dataset.posterEnd; return; }
    const conn = navigator.connection || {};
    const devW = Math.max(screen.width, screen.height) * (window.devicePixelRatio || 1);
    const fast = !conn.saveData && (conn.downlink === undefined ? true : conn.downlink >= 15);
    const use4k = devW >= 2560 && window.innerWidth >= 1200 && fast;
    let playing = false;
    const play = () => {
      if (playing || document.hidden) return;
      playing = true;
      v.play().catch(() => { playing = false; v.poster = v.dataset.posterEnd; });
    };
    v.addEventListener('canplaythrough', play);
    v.addEventListener('ended', () => { v.pause(); }); // stays on the assembled frame
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !v.ended && v.readyState >= 3) play(); else if (document.hidden && !v.ended) { v.pause(); playing = false; } });
    v.src = use4k ? v.dataset.src4k : v.dataset.src;
    v.load();
    // if the 4K file is slow to buffer, fall back to Full HD rather than keep the visitor waiting
    if (use4k) setTimeout(() => { if (!playing && v.readyState < 4) { v.src = v.dataset.src; v.load(); } }, 3500);
  };
  if (heroVideo) heroVideo.preload = 'auto';

  /* ---------- Loader ---------- */
  const loader = $('.loader');
  const countEl = $('.js-count');
  const barEl = $('.loader__bar span');
  let loadDone = false;
  const finishLoading = () => {
    if (body.classList.contains('is-ready')) return;
    loader?.classList.add('is-done');
    body.classList.remove('is-loading');
    window.scrollTo(0, 0); lenis?.scrollTo(0, { immediate: true, force: true }); // fresh start, even if the browser restored a position
    body.classList.add('is-ready');
    setTimeout(startHeroVideo, 500);
    lenis?.start();
    if (hasGSAP) setTimeout(() => ScrollTrigger.refresh(), 200);
  };
  if (loader && !reduceMotion) {
    body.classList.add('is-loading');
    lenis?.stop();
    window.addEventListener('load', () => (loadDone = true));
    const start = performance.now();
    const minTime = 1400, maxTime = 4500;
    const tick = (now) => {
      const t = now - start;
      // progress eases to 90% while waiting, then 100% when loaded
      const target = loadDone && t > minTime ? 1 : Math.min(.9, t / (minTime * 1.2));
      const cur = parseFloat(barEl.dataset.p || 0);
      const next = cur + (target - cur) * 0.12;
      barEl.dataset.p = next;
      barEl.style.transform = `scaleX(${next})`;
      countEl.textContent = Math.round(next * 100);
      if ((next > .995 && loadDone) || t > maxTime) {
        countEl.textContent = '100'; barEl.style.transform = 'scaleX(1)';
        setTimeout(finishLoading, 180);
      } else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } else {
    loader?.remove();
    finishLoading();
  }

  /* ---------- Mobile menu ---------- */
  const toggle = $('.nav__toggle');
  const menu = $('#menu');
  function openMenu() {
    menu.hidden = false;
    void menu.offsetWidth; // reflow so the transition runs
    menu.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Close menu');
    lenis?.stop(); body.style.overflow = 'hidden';
  }
  function closeMenu() {
    if (!menu || menu.hidden) return;
    menu.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
    lenis?.start(); body.style.overflow = '';
    setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 800);
  }
  toggle?.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()));

  /* ---------- Nav state + progress + scroll-driven text ---------- */
  const nav = $('#nav');
  const progress = $('.progress span');
  const words = setupWords($('.js-words')); // null when no word-fill paragraph exists
  const processLine = $('.process__line span');
  let lastY = window.scrollY;

  function setupWords(el) {
    if (!el) return null;
    const parts = el.textContent.trim().split(/\s+/);
    el.innerHTML = parts.map(w => `<span class="w">${w}</span>`).join(' ');
    return { el, spans: $$('.w', el) };
  }

  function onScroll() {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const max = document.documentElement.scrollHeight - vh;
    if (progress) progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

    nav.classList.toggle('is-scrolled', y > 40);
    const menuOpen = menu && !menu.hidden;
    if (!menuOpen) nav.classList.toggle('is-hidden', y > vh * 0.9 && y > lastY + 2);
    if (y < lastY - 2) nav.classList.remove('is-hidden');
    lastY = y;

    if (words) {
      const r = words.el.getBoundingClientRect();
      const p = reduceMotion ? 1 : clamp((vh * 0.85 - r.top) / (r.height + vh * 0.25));
      const lit = Math.round(p * words.spans.length);
      words.spans.forEach((s, i) => s.classList.toggle('is-on', i < lit));
    }
    if (processLine) {
      const r = processLine.parentElement.getBoundingClientRect();
      const p = reduceMotion ? 1 : clamp((vh * 0.9 - r.top) / (vh * 0.55));
      processLine.style.transform = `scaleX(${p})`;
    }
  }
  if (lenis) lenis.on('scroll', onScroll);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* active nav link */
  const navLinks = $$('.nav__links a');
  const sectIO = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) navLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + en.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['work', 'services', 'process', 'faq'].forEach(id => { const s = document.getElementById(id); if (s) sectIO.observe(s); });

  /* ---------- Reveal on view ---------- */
  const revealIO = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const el = en.target;
      const sibs = Array.from(el.parentElement.children).filter(c => c.classList.contains('reveal'));
      const idx = Math.max(0, sibs.indexOf(el));
      el.style.transitionDelay = Math.min(idx * 70, 420) + 'ms';
      el.classList.add('is-in');
      revealIO.unobserve(el);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  $$('.reveal').forEach(el => (reduceMotion ? el.classList.add('is-in') : revealIO.observe(el)));

  /* ---------- 360 showcase ---------- */
  const frames = $$('.showcase__frames img');
  const steps = $$('.showcase__steps li');
  const frameNo = $('.js-frame');
  let currentFrame = 0;
  function setFrame(i) {
    if (i === currentFrame) return;
    currentFrame = i;
    frames.forEach((f, k) => f.classList.toggle('is-active', k === i));
    steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
    if (frameNo) frameNo.textContent = String(i + 1).padStart(2, '0');
  }
  // preload all frames so swaps are instant
  frames.forEach(f => { f.loading = 'eager'; });

  let workST = null; // desktop horizontal-scroll tween (its .scrollTrigger drives the portfolio)
  /* ---------- GSAP scroll scenes ---------- */
  if (hasGSAP && !reduceMotion) {
    gsap.registerPlugin(ScrollTrigger);

    // Hero: pinned — product + giant word first, headline reveals as you scroll
    document.documentElement.classList.add('has-scene');
    const heroTl = gsap.timeline({
      scrollTrigger: { trigger: '.hero', start: 'top top', end: () => '+=' + window.innerHeight * 1.4, pin: '.hero__stage', scrub: 0.8 }
    });
    heroTl
      .fromTo('.hero__intro', { opacity: 1, y: 0 }, { opacity: 0, y: -16, duration: 0.2, ease: 'none', immediateRender: false }, 0)
      .to('.hero__word', { yPercent: 30, opacity: 0, duration: 0.4, ease: 'power1.in' }, 0)
      .to('.hero__media', { scale: 1.06, duration: 1, ease: 'none' }, 0)
      .to('.hero__dim', { opacity: 1, duration: 0.5, ease: 'none' }, 0.2)
      .fromTo('.hero__eyebrow', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.2, ease: 'power2.out' }, 0.38)
      .fromTo('.hero__title .line-mask > span', { yPercent: 115 }, { yPercent: 0, stagger: 0.07, duration: 0.32, ease: 'power3.out' }, 0.42)
      .fromTo(['.hero__sub', '.hero__ctas'], { opacity: 0, y: 26 }, { opacity: 1, y: 0, stagger: 0.06, duration: 0.24, ease: 'power2.out' }, 0.66)
      .to({}, { duration: 0.2 });

    // What-we-do image drift
    gsap.fromTo('.intro__media', { y: 60 }, { y: -40, ease: 'none', scrollTrigger: { trigger: '.intro__media', start: 'top bottom', end: 'bottom top', scrub: true } });

    // Showcase pin + frame scrub
    ScrollTrigger.create({
      trigger: '.showcase',
      start: 'top top',
      end: () => '+=' + window.innerHeight * 1.8,
      pin: '.showcase__pin',
      pinSpacing: true,
      scrub: true,
      onUpdate: self => setFrame(Math.min(frames.length - 1, Math.floor(self.progress * frames.length * 0.999)))
    });
    gsap.fromTo('.showcase__frames', { scale: .95 }, { scale: 1.03, ease: 'none', scrollTrigger: { trigger: '.showcase', start: 'top top', end: () => '+=' + window.innerHeight * 1.8, scrub: true } });
    gsap.fromTo('.showcase__word', { xPercent: 12 }, { xPercent: -12, ease: 'none', scrollTrigger: { trigger: '.showcase', start: 'top bottom', end: () => '+=' + window.innerHeight * 3.4, scrub: true } });

    // Section titles subtle skew/parallax
    $$('.contact__word').forEach(el => gsap.fromTo(el, { xPercent: -42 }, { xPercent: -58, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top bottom', end: 'bottom top', scrub: true } }));
    gsap.fromTo('.footer__huge', { yPercent: 40 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });

    // Refresh after images/fonts settle
    window.addEventListener('load', () => ScrollTrigger.refresh());
    let refreshT;
    $$('.work__track img').forEach(img => img.addEventListener('load', () => { clearTimeout(refreshT); refreshT = setTimeout(() => ScrollTrigger.refresh(), 200); }));
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
  } else if (frames.length) {
    // Fallback: auto-rotate frames when visible
    let timer = null;
    const io = new IntersectionObserver(([en]) => {
      clearInterval(timer);
      if (en.isIntersecting && !reduceMotion) timer = setInterval(() => setFrame((currentFrame + 1) % frames.length), 1800);
    });
    io.observe($('.showcase'));
  }

  /* ---------- Work cards: colour when centred (touch) ---------- */
  if (!finePointer) {
    const track = $('.work__track');
    const cardIO = new IntersectionObserver(entries => {
      entries.forEach(en => en.target.classList.toggle('is-center', en.intersectionRatio > 0.7));
    }, { root: track, threshold: [0, 0.7, 1] });
    $$('.card').forEach(c => cardIO.observe(c));
  }

  /* ---------- Hero mouse parallax ---------- */
  if (finePointer && !reduceMotion) {
    const layers = $$('[data-parallax-mouse]');
    let mx = 0, my = 0, cx = 0, cy = 0;
    window.addEventListener('mousemove', e => { mx = e.clientX / window.innerWidth - .5; my = e.clientY / window.innerHeight - .5; }, { passive: true });
    (function loop() {
      cx += (mx - cx) * 0.06; cy += (my - cy) * 0.06;
      if (window.scrollY < window.innerHeight) {
        layers.forEach(l => { const d = +l.dataset.parallaxMouse; l.style.translate = `${cx * d}px ${cy * d}px`; });
      }
      requestAnimationFrame(loop);
    })();
  }

  /* ---------- Custom cursor ---------- */
  const cursor = $('.cursor');
  if (cursor && finePointer && !reduceMotion) {
    let x = -100, y = -100, tx = -100, ty = -100;
    window.addEventListener('mousemove', e => { tx = e.clientX; ty = e.clientY; cursor.classList.add('is-visible'); }, { passive: true });
    document.addEventListener('mouseleave', () => cursor.classList.remove('is-visible'));
    (function loop() {
      x += (tx - x) * 0.2; y += (ty - y) * 0.2;
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      requestAnimationFrame(loop);
    })();
    document.addEventListener('mouseover', e => {
      // portfolio images keep the plain cursor (no "View" bubble)
      const onCard = e.target.closest('.card__btn');
      const link = e.target.closest('a, button, summary, input, textarea, select, label');
      cursor.classList.toggle('is-link', !onCard && !!link);
    });
  } else cursor?.remove();

  /* ---------- Magnetic buttons ---------- */
  if (finePointer && !reduceMotion) {
    $$('[data-magnetic]').forEach(btn => {
      btn.addEventListener('mousemove', e => {
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - r.left - r.width / 2) * 0.22;
        const dy = (e.clientY - r.top - r.height / 2) * 0.32;
        btn.style.transform = `translate(${dx}px, ${dy}px)`;
      });
      btn.addEventListener('mouseleave', () => (btn.style.transform = ''));
    });
  }

  /* ---------- Services: sticky showcase driven by scroll (desktop) ---------- */
  const svcScroll = $('.svc-scroll');
  const svcSlides = $$('.svc');
  const svcBtns = $$('.svc-nav button');
  const svcNo = $('.js-svc-no');
  const svcBar = $('.svc-bar span');
  const desktopMQ = window.matchMedia('(min-width: 901px)');
  let svcIndex = 0;
  const svcNo2 = $('.js-svc-no2');
  const svcBar2 = $('.svc-ctrl__bar span');
  function setSvc(i) {
    if (i === svcIndex) return;
    svcIndex = i;
    svcSlides.forEach((s, k) => s.classList.toggle('is-active', k === i));
    svcBtns.forEach((b, k) => b.classList.toggle('is-active', k === i));
    const no = String(i + 1).padStart(2, '0');
    if (svcNo) svcNo.textContent = no;
    if (svcNo2) svcNo2.textContent = no;
  }
  function svcProgress() {
    if (!svcScroll) return;
    const r = svcScroll.getBoundingClientRect();
    const span = r.height - window.innerHeight;
    const p = clamp(-r.top / (span || 1));
    setSvc(Math.min(svcSlides.length - 1, Math.floor(p * svcSlides.length)));
    if (svcBar) svcBar.style.transform = `scaleY(${p})`;
    if (svcBar2) svcBar2.style.transform = `scaleX(${p})`;
  }
  if (lenis) lenis.on('scroll', svcProgress);
  window.addEventListener('scroll', svcProgress, { passive: true });
  window.addEventListener('resize', svcProgress);
  svcProgress();
  // portfolio progress line (narrow screens; desktop is scroll-driven)
  const workTrack = $('.work__track');
  const workBar = $('.work__bar span');
  if (workTrack && workBar) {
    const updWork = () => {
      if (workBar) workBar.style.transform = `scaleX(${Math.max(0.08, (workTrack.scrollLeft + workTrack.clientWidth) / workTrack.scrollWidth)})`;
    };
    workTrack.addEventListener('scroll', updWork, { passive: true });
    window.addEventListener('resize', updWork);
    updWork();
  }

  // Desktop: the portfolio strip scrolls sideways only while the cursor is over it.
  // Once it reaches either end the wheel goes back to scrolling the page, so nobody is forced through it.
  if (workTrack && finePointer) {
    const wideMQ = window.matchMedia('(min-width: 901px)');
    const word = $('.work__word');
    let target = null, raf = 0;
    const step = () => {
      const cur = workTrack.scrollLeft, d = target - cur;
      if (Math.abs(d) < 1) { workTrack.scrollLeft = target; target = null; raf = 0; return; }
      workTrack.scrollLeft = cur + Math.sign(d) * Math.max(1, Math.abs(d) * 0.16);
      raf = requestAnimationFrame(step);
    };
    workTrack.addEventListener('wheel', e => {
      if (!wideMQ.matches || e.ctrlKey) return;
      const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const d = raw * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? workTrack.clientWidth : 1);
      const max = workTrack.scrollWidth - workTrack.clientWidth;
      const base = target ?? workTrack.scrollLeft;
      if ((d > 0 && base >= max - 1) || (d < 0 && base <= 1)) return; // at an end: let the page scroll on
      e.preventDefault(); e.stopPropagation(); // keep Lenis from also scrolling the page
      target = clamp(base + d, 0, max);
      if (!raf) raf = requestAnimationFrame(step);
    }, { passive: false });
    if (word) workTrack.addEventListener('scroll', () => {
      const max = workTrack.scrollWidth - workTrack.clientWidth || 1;
      word.style.transform = `translate(${-30 * workTrack.scrollLeft / max}%, -50%)`;
    }, { passive: true });
  }

  // portfolio side arrows: jump card-by-card (desktop moves the pinned scroll, phones scroll the strip)
  const workArrowPrev = $('.work__arrow--prev');
  const workArrowNext = $('.work__arrow--next');
  if (workTrack && workArrowPrev && workArrowNext) {
    const items = $$('.work__track > .card, .work__track > .work__end');
    const st = () => (workST && workST.scrollTrigger) || null;
    const range = () => { const t = st(); return t ? t.end - t.start : workTrack.scrollWidth - workTrack.clientWidth; };
    const pos = () => { const t = st(); return t ? clamp(window.scrollY - t.start, 0, range()) : workTrack.scrollLeft; };
    const go = x => {
      x = clamp(x, 0, range());
      const t = st();
      if (t) scrollToTarget(t.start + x + 1);
      else workTrack.scrollTo({ left: x, behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    const stops = () => { const pad = parseFloat(getComputedStyle(workTrack).paddingLeft) || 0; return items.map(el => Math.max(0, el.offsetLeft - pad)); };
    workArrowNext.addEventListener('click', () => { const p = pos(); const n = stops().find(x => x > p + 8); go(n === undefined ? range() : n); });
    workArrowPrev.addEventListener('click', () => { const p = pos(); const n = stops().reverse().find(x => x < p - 8); go(n === undefined ? 0 : n); });
    const updArrows = () => { const p = pos(), r = range(), last = r; workArrowPrev.classList.toggle('is-hidden', p < 6); workArrowNext.classList.toggle('is-hidden', p > last - 6); };
    window.addEventListener('scroll', updArrows, { passive: true });
    if (lenis) lenis.on('scroll', updArrows);
    workTrack.addEventListener('scroll', updArrows, { passive: true });
    window.addEventListener('resize', updArrows);
    updArrows();
  }

  const svcTarget = i => {
    const r = svcScroll.getBoundingClientRect();
    return window.scrollY + r.top + (r.height - window.innerHeight) * ((i + 0.5) / svcSlides.length);
  };
  const svcGo = i => {
    if (lenis) lenis.scrollTo(svcTarget(i), { duration: 0.85 });
    else window.scrollTo({ top: svcTarget(i), behavior: reduceMotion ? 'auto' : 'smooth' });
  };
  svcBtns.forEach((b, i) => b.addEventListener('click', () => svcGo(i)));

  // One wheel gesture = one service. At the first/last service the wheel scrolls the page on as normal.
  if (svcScroll && svcSlides.length) {
    const inSvc = () => { const r = svcScroll.getBoundingClientRect(); return r.top <= 2 && r.bottom >= window.innerHeight - 2; };
    let lockUntil = 0, gestureStart = 0, lastWheel = 0;
    window.addEventListener('wheel', e => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || !inSvc()) return;
      const dir = Math.sign(e.deltaY);
      const next = svcIndex + dir;
      if (next < 0 || next >= svcSlides.length) return;
      e.preventDefault(); e.stopPropagation(); // Lenis must not scroll the page as well
      const now = performance.now();
      const newGesture = now - lastWheel > 180; // a pause means a fresh flick, not trackpad momentum
      lastWheel = now;
      if (now < lockUntil || (!newGesture && now - gestureStart < 1200)) return;
      gestureStart = now; lockUntil = now + 750;
      svcGo(next);
    }, { passive: false, capture: true });
    // touch screens: settle on the nearest service when the swipe ends
    if (!finePointer) {
      let t, touching = false;
      const settle = () => { clearTimeout(t); t = setTimeout(() => { if (!touching && inSvc() && Math.abs(window.scrollY - svcTarget(svcIndex)) > 4) svcGo(svcIndex); }, 200); };
      window.addEventListener('touchstart', () => { touching = true; clearTimeout(t); }, { passive: true });
      window.addEventListener('touchend', () => { touching = false; settle(); }, { passive: true });
      window.addEventListener('scroll', settle, { passive: true });
    }
  }

  /* ---------- Lightbox ---------- */
  const lb = $('#lightbox');
  const lbImg = $('img', lb);
  const lbCap = $('.lightbox__cap', lb);
  let lastFocus = null;
  function openLB(btn) {
    lastFocus = btn;
    const thumb = $('img', btn);
    lbImg.src = btn.dataset.full;
    lbImg.alt = thumb.alt;
    lbCap.textContent = btn.closest('figure').querySelector('figcaption')?.childNodes[1]?.textContent.trim() || thumb.alt;
    lb.hidden = false;
    void lb.offsetWidth;
    lb.classList.add('is-open');
    lenis?.stop(); body.style.overflow = 'hidden';
    $('.lightbox__close', lb).focus();
  }
  function closeLB() {
    if (lb.hidden) return;
    lb.classList.remove('is-open');
    lenis?.start(); body.style.overflow = '';
    setTimeout(() => { lb.hidden = true; lbImg.removeAttribute('src'); }, 350);
    lastFocus?.focus({ preventScroll: true });
  }
  $$('.card__btn').forEach(b => b.addEventListener('click', () => openLB(b)));
  lb.addEventListener('click', e => { if (e.target === lb || e.target.closest('.lightbox__close')) closeLB(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeLB(); closeMenu(); }
    if (e.key === 'Tab' && !lb.hidden) { e.preventDefault(); $('.lightbox__close', lb).focus(); }
  });

  /* ---------- FAQ: one open at a time ---------- */
  const faqs = $$('.faq__list details');
  faqs.forEach(d => d.addEventListener('toggle', () => {
    if (d.open) faqs.forEach(o => { if (o !== d) o.open = false; });
    if (hasGSAP) ScrollTrigger.refresh();
  }));

  /* ---------- Quote form ---------- */
  const form = $('#quote-form');
  const status = $('.form__status', form);
  form?.addEventListener('submit', async e => {
    e.preventDefault();
    let ok = true;
    $$('input, textarea, select', form).forEach(f => {
      const valid = f.checkValidity() && f.value.trim() !== '';
      f.closest('.field').classList.toggle('is-error', !valid);
      if (!valid) ok = false;
    });
    if (!ok) { status.textContent = 'Please fill in all fields with a valid email.'; return; }

    const data = Object.fromEntries(new FormData(form));
    const btn = $('button[type="submit"]', form);

    if (CONFIG.formEndpoint) {
      btn.disabled = true; status.textContent = 'Sending…';
      try {
        const res = await fetch(CONFIG.formEndpoint, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error(res.status);
        form.reset(); status.textContent = 'Thank you! We\'ll get back to you shortly.';
      } catch {
        status.textContent = 'Something went wrong. Please email us directly at ' + CONFIG.email;
      } finally { btn.disabled = false; }
      return;
    }

    const subject = `Quote request — ${data.service}`;
    const bodyText = `Name: ${data.name}\nEmail: ${data.email}\nService: ${data.service}\n\n${data.message}`;
    window.location.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;
    status.textContent = 'Opening your email app… If nothing happens, write to ' + CONFIG.email;
  });
  $$('input, textarea, select', form).forEach(f => f.addEventListener('input', () => f.closest('.field').classList.remove('is-error')));
})();
