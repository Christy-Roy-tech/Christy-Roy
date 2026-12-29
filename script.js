/* ==========================================================================
   CHRISTY ROY PORTFOLIO — MAIN ORCHESTRATION (GSAP + Lenis + HUD Controls)
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined';
  const hasScrollTrigger = typeof window.ScrollTrigger !== 'undefined';

  if (hasGSAP && hasScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
  }

  /* ── 1. SMOOTH SCROLL (LENIS) ── */
  let lenis = null;
  if (!reducedMotion && typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true
    });
    if (hasGSAP && hasScrollTrigger) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(time => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = time => { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }

  // Smooth anchor scrolling across Lenis & native
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      const id = link.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      closeMobileDrawer();
      if (lenis) lenis.scrollTo(target, { offset: -64 });
      else target.scrollIntoView({ behavior: 'smooth' });
      if (window.PixelSFX) window.PixelSFX.blip();
    });
  });

  /* ── 2. NON-BLOCKING 16-BIT BIOS TOAST & HERO ASSEMBLY ── */
  const bootToast = document.getElementById('boot-toast');
  const bootBar = document.getElementById('boot-bar-fill');

  if (hasGSAP && !reducedMotion) {
    gsap.from('.reveal-hero', {
      y: 20,
      opacity: 0,
      duration: 0.5,
      stagger: 0.055,
      ease: 'steps(8)',
      clearProps: 'transform,opacity'
    });
    gsap.from('.hero-backdrop-word span', {
      scale: 1.05,
      opacity: 0,
      duration: 0.65,
      ease: 'power2.out'
    });
  }

  if (bootToast && bootBar) {
    if (reducedMotion || !hasGSAP) {
      bootToast.style.display = 'none';
    } else {
      gsap.timeline()
        .to(bootBar, { width: '100%', duration: 1.1, ease: 'steps(10)' })
        .to(bootToast, {
          opacity: 0,
          y: -10,
          duration: 0.3,
          delay: 0.6,
          ease: 'steps(4)',
          onComplete: () => { bootToast.style.display = 'none'; }
        });
    }
  }

  /* ── 3. SCROLL REVEALS & PROGRESS BAR ── */
  const progressBar = document.getElementById('scroll-progress');
  const header = document.getElementById('header');

  const onScroll = () => {
    const scrollY = window.scrollY;
    if (header) header.classList.toggle('is-scrolled', scrollY > 40);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max > 0 && progressBar) {
      progressBar.style.width = `${(scrollY / max) * 100}%`;
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const animEls = Array.from(document.querySelectorAll('.anim-up'));
  const revealVisibleInView = () => {
    const vh = window.innerHeight || 900;
    for (const el of animEls) {
      if (el.classList.contains('is-visible')) continue;
      const r = el.getBoundingClientRect();
      if (r.top < vh + 100) {
        el.classList.add('is-visible');
      }
    }
  };

  if (reducedMotion) {
    animEls.forEach(el => el.classList.add('is-visible'));
  } else {
    const revealIO = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealIO.unobserve(entry.target);
        }
      });
    }, { threshold: 0.02, rootMargin: '120px 0px' });

    animEls.forEach(el => revealIO.observe(el));
    if (lenis) lenis.on('scroll', revealVisibleInView);
    window.addEventListener('scroll', revealVisibleInView, { passive: true });
    window.addEventListener('hashchange', () => setTimeout(revealVisibleInView, 60));
    revealVisibleInView();
  }

  /* ── 4. ACTIVE NAV PILL HIGHLIGHTING ── */
  const navLinks = document.querySelectorAll('.nav-pill__link');
  const sections = document.querySelectorAll('section[id]');

  const secObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.getAttribute('id');
        navLinks.forEach(l => {
          l.classList.toggle('is-active', l.dataset.nav === id);
        });
      }
    });
  }, { rootMargin: '-35% 0px -55% 0px' });

  sections.forEach(s => secObserver.observe(s));

  /* ── 5. MOBILE DRAWER ── */
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const mobileDrawerClose = document.getElementById('mobile-drawer-close');

  function openMobileDrawer() {
    if (!mobileDrawer) return;
    mobileDrawer.classList.add('is-open');
    mobileDrawer.setAttribute('aria-hidden', 'false');
    if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', 'true');
  }
  function closeMobileDrawer() {
    if (!mobileDrawer) return;
    mobileDrawer.classList.remove('is-open');
    mobileDrawer.setAttribute('aria-hidden', 'true');
    if (mobileMenuBtn) mobileMenuBtn.setAttribute('aria-expanded', 'false');
  }

  if (mobileMenuBtn) mobileMenuBtn.addEventListener('click', openMobileDrawer);
  if (mobileDrawerClose) mobileDrawerClose.addEventListener('click', closeMobileDrawer);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeMobileDrawer();
  });

  /* ── 6. PROJECT DOMAIN FILTERING ── */
  const filterBtns = document.querySelectorAll('.filter-btn');
  const projCards = document.querySelectorAll('.proj-card');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.filter;
      filterBtns.forEach(b => b.classList.remove('is-active'));
      btn.classList.add('is-active');

      projCards.forEach(card => {
        const match = cat === 'all' || card.dataset.category === cat;
        card.classList.toggle('is-hidden', !match);
      });

      if (hasScrollTrigger) ScrollTrigger.refresh();
      if (window.PixelSFX) window.PixelSFX.confirm();
    });
  });

  /* ── 7. FLOATING BOTTOM HUD DOCK CONTROLS ── */
  const hudRes = document.getElementById('hud-res');
  const updateRes = () => {
    if (hudRes) hudRes.textContent = `${window.innerWidth}×${window.innerHeight}`;
  };
  updateRes();
  window.addEventListener('resize', updateRes, { passive: true });

  const togglePixelBtn = document.getElementById('toggle-pixel');
  if (togglePixelBtn) {
    togglePixelBtn.addEventListener('click', () => {
      const on = document.body.classList.toggle('fx-pixel-on');
      togglePixelBtn.classList.toggle('is-on', on);
      if (window.PixelSFX) window.PixelSFX.blip();
    });
  }

  const toggleSfxBtn = document.getElementById('toggle-sfx');
  const sfxIcon = document.getElementById('sfx-icon');
  const sfxLabel = document.getElementById('sfx-label');
  if (toggleSfxBtn && window.PixelSFX) {
    toggleSfxBtn.addEventListener('click', () => {
      const next = !window.PixelSFX.enabled;
      window.PixelSFX.enabled = next;
      toggleSfxBtn.classList.toggle('is-on', next);
      if (sfxLabel) sfxLabel.textContent = next ? 'SFX: ON' : 'SFX: OFF';
      if (sfxIcon) {
        sfxIcon.className = next ? 'pixelart-icons-font-volume-2' : 'pixelart-icons-font-volume-x';
      }
      if (next) window.PixelSFX.confirm();
    });
  }

  // Subtle SFX on interactive buttons/links when SFX is toggled on
  document.querySelectorAll('.btn-px, .proj-link, .hud-cta').forEach(el => {
    el.addEventListener('mouseenter', () => {
      if (window.PixelSFX) window.PixelSFX.blip();
    });
  });

  /* ── 8. COPY EMAIL BUTTON ── */
  const copyBtn = document.getElementById('copy-email-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText('christyroy123roy687@gmail.com');
        copyBtn.textContent = 'COPIED!';
        if (window.PixelSFX) window.PixelSFX.confirm();
        setTimeout(() => { copyBtn.textContent = 'COPY'; }, 2000);
      } catch {
        copyBtn.textContent = 'MAILTO';
      }
    });
  }

  /* ── 9. CONTACT FORM ASYNC SUBMISSION ── */
  const form = document.getElementById('contact-form');
  const submitBtn = document.getElementById('submit-btn');
  const feedback = document.getElementById('form-feedback');

  if (form && submitBtn && feedback) {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      submitBtn.disabled = true;
      submitBtn.querySelector('span').textContent = 'TRANSMITTING...';
      feedback.classList.remove('is-error');
      feedback.textContent = '';

      try {
        const res = await fetch(form.action, {
          method: 'POST',
          body: new FormData(form),
          headers: { Accept: 'application/json' }
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        form.reset();
        feedback.textContent = '[ACK] TRANSMISSION RECEIVED — I WILL REPLY SHORTLY.';
        if (window.PixelSFX) window.PixelSFX.success();
      } catch {
        feedback.classList.add('is-error');
        feedback.textContent = '[ERR] TRANSMISSION FAILED — EMAIL CHRISTYROY123ROY687@GMAIL.COM';
      } finally {
        submitBtn.disabled = false;
        submitBtn.querySelector('span').textContent = 'SEND TRANSMISSION';
      }
    });
  }
});
