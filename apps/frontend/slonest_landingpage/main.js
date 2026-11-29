/* Slonest Landing Page Interactions */

/* Pure 1.5s fade-in langsung ke halaman + silent preload semua gambar */
(function () {
  const allImages = [
    'assets/images/logo-slonest.webp',
    'assets/images/sloth_waving_hero.webp',
    'assets/images/hero_phone_splash_hd.webp',
    'assets/images/sloth_hanging.webp',
    'assets/images/sloth_hanging_open.webp',
    'assets/images/simulasi_dual_phone_hd.webp',
    'assets/images/step_01_ketuk.webp',
    'assets/images/step_02_reda.webp',
    'assets/images/step_03_beralih.webp',
    'assets/images/step_04_simpan.webp',
    'assets/images/bento_sloth_sleeping.webp',
    'assets/images/bento_sloth_peeking.webp',
    'assets/images/transisi_sloth_leaf.webp',
    'assets/images/cta_sloth_left.webp',
    'assets/images/cta_sloth_right.webp',
  ];

  function warmAllImages() {
    allImages.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  }

  function startSmoothFadeIn() {
    if (window.__slonestFadeFallback) {
      window.clearTimeout(window.__slonestFadeFallback);
    }
    warmAllImages();
    // Beri jeda singkat agar paint awal selesai pada opacity 0 sebelum fade 2.2s berjalan penuh
    window.setTimeout(() => {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          document.documentElement.classList.remove('is-fading-in');
        });
      });
    }, 120);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startSmoothFadeIn, { once: true });
  } else {
    startSmoothFadeIn();
  }
})();

let deferredPwaPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPwaPrompt = e;
});

async function openPwaBanner() {
  if (deferredPwaPrompt) {
    deferredPwaPrompt.prompt();
    await deferredPwaPrompt.userChoice;
    deferredPwaPrompt = null;
    return;
  }
  const toast = document.getElementById('pwa-toast');
  if (toast) {
    toast.classList.remove('hidden');
  }
}

function closePwaBanner() {
  const toast = document.getElementById('pwa-toast');
  if (toast) {
    toast.classList.add('hidden');
  }
}

/* Move yellow wavy underline cleanly on nav click */
(function () {
  const navLinks = document.querySelectorAll('[data-nav-link]');
  const underline = document.getElementById('nav-wavy-underline');
  if (!navLinks.length || !underline) return;

  function setActive(activeLink) {
    navLinks.forEach((link) => {
      const isTarget = link === activeLink;
      link.classList.toggle('text-on-surface', isTarget);
      link.classList.toggle('text-on-surface-muted', !isTarget);
    });
    activeLink.appendChild(underline);
  }

  navLinks.forEach((link) => {
    link.addEventListener('click', () => setActive(link));
  });
})();

/* Single-open smooth FAQ accordion */
(function () {
  const items = document.querySelectorAll('#faq-accordion .faq-item');
  if (!items.length) return;

  items.forEach((item) => {
    const trigger = item.querySelector('.faq-trigger');
    if (!trigger) return;

    trigger.addEventListener('click', () => {
      const willOpen = item.getAttribute('data-open') !== 'true';

      items.forEach((other) => {
        other.setAttribute('data-open', 'false');
        const otherBtn = other.querySelector('.faq-trigger');
        if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
      });

      if (willOpen) {
        item.setAttribute('data-open', 'true');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
  });
})();