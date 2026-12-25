/* ============================================================
   Page behaviour: reveals, nav state, menu, copy email.
   ============================================================ */

(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- reveal on scroll ---------- */
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.12 }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
  }

  /* ---------- nav: theme over light sections, hide during the intro ---------- */
  const nav = document.getElementById('nav');
  const intro = document.getElementById('intro');
  const themed = Array.from(document.querySelectorAll('[data-nav]'));

  /* ---------- work cards: the next card shades the one it covers ---------- */
  const cards = Array.from(document.querySelectorAll('[data-card]'));

  function shadeCards() {
    cards.forEach((card, i) => {
      const next = cards[i + 1];
      if (!next) {
        card.style.setProperty('--shade', '0');
        return;
      }
      const a = card.getBoundingClientRect();
      const b = next.getBoundingClientRect();
      if (!a.height) return;
      const covered = (a.top + a.height - b.top) / a.height;
      card.style.setProperty('--shade', Math.max(0, Math.min(1, covered * 0.6)).toFixed(3));
    });
  }

  function onScroll() {
    const y = window.scrollY;
    const introH = intro ? intro.offsetHeight : 0;
    document.body.classList.toggle('is-at-intro', y < introH - window.innerHeight * 0.55);

    const probe = 16 + nav.offsetHeight / 2;
    let light = false;
    themed.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top <= probe && r.bottom >= probe) light = el.dataset.nav === 'light';
    });
    nav.classList.toggle('is-light', light);
    shadeCards();
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /* ---------- active nav link ---------- */
  const sections = ['about', 'skills', 'work', 'education', 'certificates', 'contact'].map((id) => document.getElementById(id)).filter(Boolean);
  const navLinks = Array.from(document.querySelectorAll('.nav-links a'));

  if ('IntersectionObserver' in window && sections.length) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + entry.target.id));
        });
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 }
    );
    sections.forEach((s) => spy.observe(s));
  }

  /* ---------- mobile menu ---------- */
  const menuBtn = document.getElementById('navMenu');
  const sheet = document.getElementById('menuSheet');

  function closeMenu() {
    sheet.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }
  function openMenu() {
    sheet.hidden = false;
    menuBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }
  if (menuBtn && sheet) {
    menuBtn.addEventListener('click', () => (sheet.hidden ? openMenu() : closeMenu()));
    sheet.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') closeMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !sheet.hidden) closeMenu();
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 900 && !sheet.hidden) closeMenu();
    });
  }


  /* ---------- lightbox for figures and certificates ---------- */
  const lb = document.getElementById('lightbox');
  if (lb) {
    const lbImg = document.getElementById('lightboxImg');
    const lbCap = document.getElementById('lightboxCap');
    const lbClose = document.getElementById('lightboxClose');
    const lbOpen = document.getElementById('lightboxOpen');

    function openLb(btn) {
      lbImg.src = btn.dataset.full;
      lbImg.alt = btn.dataset.cap || '';
      lbCap.textContent = btn.dataset.cap || '';
      lbOpen.href = btn.dataset.full;
      lb.hidden = false;
      lb.classList.add('is-open');
      document.body.classList.add('is-lightbox');
      lbClose.focus();
    }
    function closeLb() {
      lb.classList.remove('is-open');
      lb.hidden = true;
      lbImg.src = '';
      document.body.classList.remove('is-lightbox');
    }

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-full]');
      if (btn) {
        e.preventDefault();
        openLb(btn);
        return;
      }
      if (e.target === lb || e.target.closest('#lightboxClose')) closeLb();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && lb.classList.contains('is-open')) closeLb();
    });
  }

  /* ---------- copy email ---------- */
  const copyBtn = document.getElementById('copyMail');
  if (copyBtn) {
    const label = copyBtn.textContent;
    copyBtn.addEventListener('click', async () => {
      const mail = copyBtn.dataset.mail;
      try {
        await navigator.clipboard.writeText(mail);
        copyBtn.textContent = 'Copied';
      } catch (e) {
        window.location.href = 'mailto:' + mail;
      }
      setTimeout(() => (copyBtn.textContent = label), 1800);
    });
  }
})();
