'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const NAV_ITEMS = [
  { id: 'beranda', href: '#', label: 'Beranda' },
  { id: 'simulasi', href: '#simulasi', label: 'Simulasi' },
  { id: 'cara-kerja', href: '#cara-kerja', label: 'Cara Kerja' },
  { id: 'untuk-ibu', href: '#untuk-ibu', label: 'Untuk Ibu' },
  { id: 'faq', href: '#faq', label: 'FAQ' },
];

const FAQ_ITEMS = [
  {
    q: 'Bagaimana Slonest menangani TikTok atau YouTube Shorts?',
    a: 'Slonest tidak memblokir aplikasi secara paksa. Saat Ibu mengetuk tombol jeda dari Layar Ibu, Layar Anak menampilkan transisi lembut yang mengajak anak menuntaskan satu video terakhir lalu beralih ke misi dunia nyata.',
  },
  {
    q: 'Apakah kamera deteksi benda aman dan menjaga privasi keluarga?',
    a: 'Sangat aman. Semua pengenalan benda di fase Beralih berjalan seratus persen lokal di perangkat anak tanpa kuota AI dan tanpa mengirim gambar ke server luar.',
  },
  {
    q: 'Bagaimana cara memasang Slonest (PWA) di HP Ibu dan anak?',
    a: 'Cukup buka halaman Slonest di Chrome atau Safari, lalu ketuk "Pasang App (PWA)" atau "Tambahkan ke Layar Utama". Tidak perlu mengunduh lewat toko aplikasi dan langsung siap dipakai.',
  },
  {
    q: 'Bagaimana jika anak tetap merengek saat waktu habis?',
    a: 'Anak dapat menekan tombol Nego 2 Menit (1x) sebagai ruang kompromi yang adil. Jika emosi masih tinggi, Ibu bisa mengaktifkan Mode Gelap Total agar layar sunyi seketika.',
  },
];

const PRELOAD_IMAGES = [
  '/landing/logo-slonest.webp',
  '/landing/sloth_waving_hero.webp',
  '/landing/hero_phone_splash_hd.webp',
  '/landing/sloth_hanging.webp',
  '/landing/sloth_hanging_open.webp',
  '/landing/simulasi_dual_phone_hd.webp',
  '/landing/step_01_ketuk.webp',
  '/landing/step_02_reda.webp',
  '/landing/step_03_beralih.webp',
  '/landing/step_04_simpan.webp',
  '/landing/bento_sloth_sleeping.webp',
  '/landing/bento_sloth_peeking.webp',
  '/landing/transisi_sloth_leaf.webp',
  '/landing/cta_sloth_left.webp',
  '/landing/cta_sloth_right.webp',
];

export function LandingPageClient() {
  const router = useRouter();
  const [fadingIn, setFadingIn] = useState(true);
  const [activeNav, setActiveNav] = useState('beranda');
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [pwaToastOpen, setPwaToastOpen] = useState(false);
  const [installDone, setInstallDone] = useState(false);

  // Silent preload all landing WebP assets & run smooth 2.2s fade-in
  useEffect(() => {
    PRELOAD_IMAGES.forEach((src) => {
      const img = new window.Image();
      img.decoding = 'async';
      img.src = src;
    });

    const reveal = () => {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setFadingIn(false);
        });
      });
    };

    const startTimer = window.setTimeout(reveal, 120);
    const safetyTimer = window.setTimeout(() => setFadingIn(false), 900);

    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(safetyTimer);
    };
  }, []);

  // Capture native beforeinstallprompt & standalone mode
  useEffect(() => {
    const standaloneMatch = window.matchMedia('(display-mode: standalone)').matches;
    const iosStandalone = Boolean(window.navigator.standalone);
    setIsStandalone(standaloneMatch || iosStandalone);

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setInstallDone(true);
      setPwaToastOpen(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handlePwaClick = async () => {
    if (isStandalone) {
      router.push('/app');
      return;
    }

    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setDeferredPrompt(null);
          setIsStandalone(true);
          setInstallDone(true);
        }
        setPwaToastOpen(true);
        return;
      } catch {
        // Fallback to gentle guidance toast + /app shortcut
      }
    }

    setPwaToastOpen(true);
  };

  const handleToggleFaq = (index) => {
    setOpenFaqIndex((prev) => (prev === index ? -1 : index));
  };

  return (
    <div className="bg-surface text-on-surface font-body antialiased selection:bg-butter-yellow-tint selection:text-on-butter-yellow-tint">
      <div
        id="slonest-app-shell"
        className={`landing-fade-shell min-h-screen bg-surface flex flex-col${fadingIn ? ' is-fading-in' : ''}`}
      >
        {/* 1. Airy Minimal Top Navbar */}
        <header className="w-full bg-surface sticky top-0 z-30">
          <div className="max-w-screen-2xl mx-auto px-gutter-lg md:px-12 lg:px-16 xl:px-24 py-gutter-md md:py-gutter-lg flex items-center justify-between gap-gutter-md md:gap-gutter-lg">
            <a
              href="#"
              aria-label="Slonest Beranda"
              onClick={() => setActiveNav('beranda')}
              className="flex items-center gap-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-blue rounded-full pr-gutter-sm"
            >
              <div className="w-10 h-10 md:w-11 md:h-11 shrink-0 flex items-center justify-center">
                <img
                  src="/landing/logo-slonest.webp"
                  alt="Logo Slonest kungkang di dalam sarang"
                  fetchPriority="high"
                  decoding="async"
                  className="w-full h-full object-contain scale-[2.15] translate-y-1 mix-blend-multiply"
                />
              </div>
              <span className="font-headline text-headline-sm md:text-headline-md text-on-surface tracking-tight">
                Slonest
              </span>
            </a>

            {/* Mobile Quick Action Pill */}
            <a
              href="#simulasi"
              className="md:hidden inline-flex items-center rounded-full bg-sky-blue-tint text-on-sky-blue-tint px-4 py-1.5 font-body text-label-sm"
            >
              Lihat Simulasi
            </a>

            {/* Desktop Navigation Links */}
            <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-gutter-xl">
              {NAV_ITEMS.map((item) => {
                const isActive = activeNav === item.id;
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    onClick={() => setActiveNav(item.id)}
                    className={`relative font-body text-label-lg transition-colors duration-state-change ${
                      isActive ? 'text-on-surface' : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive ? (
                      <svg
                        width="46"
                        height="6"
                        viewBox="0 0 46 6"
                        fill="none"
                        aria-hidden="true"
                        className="absolute left-1/2 -translate-x-1/2 -bottom-2.5"
                      >
                        <path
                          d="M1 3.5C5 1 9 5.5 13 3.5C17 1.5 21 5.5 25 3.5C29 1.5 33 5.5 37 3.5C40 2 43 4 45 3.5"
                          stroke="#F7C948"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                      </svg>
                    ) : null}
                  </a>
                );
              })}
            </nav>
          </div>
        </header>

        <main className="flex-1">
          {/* 2. Pok Pok Style Asymmetric Hero Split */}
          <section className="pt-gutter-lg pb-12 md:py-16 lg:py-12 lg:min-h-[calc(100vh-84px)] lg:flex lg:items-center bg-surface overflow-hidden">
            <div className="w-full max-w-screen-2xl mx-auto px-gutter-lg md:px-12 lg:px-16 xl:px-24">
              <div className="flex flex-col lg:flex-row items-center justify-between gap-gutter-xl lg:gap-12 xl:gap-16">
                {/* Left Column */}
                <div className="w-full lg:max-w-xl xl:max-w-2xl flex flex-col items-start gap-gutter-md md:gap-gutter-lg">
                  <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance">
                    Tutup layar dengan tenang, tanpa air mata.
                  </h1>

                  <p className="font-body text-body-md md:text-body-lg text-on-surface-muted text-pretty max-w-lg">
                    Jembatan transisi lembut dua layar untuk Ibu dan anak usia 6–12 tahun.
                  </p>

                  {/* App Install Badges Row */}
                  <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs md:pt-0">
                    <button
                      type="button"
                      onClick={handlePwaClick}
                      className="inline-flex items-center gap-gutter-sm rounded-sm bg-on-surface text-surface px-3.5 py-2 md:px-4 md:py-2.5 transition-transform duration-state-change hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-blue focus-visible:ring-offset-2"
                    >
                      <span className="material-symbols-outlined text-body-md md:text-body-lg text-surface" aria-hidden="true">
                        install_mobile
                      </span>
                      <span className="font-body text-label-sm md:text-label-lg text-surface">
                        Pasang App (PWA)
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePwaClick}
                      className="inline-flex items-center gap-gutter-sm rounded-sm bg-on-surface text-surface px-3.5 py-2 md:px-4 md:py-2.5 transition-transform duration-state-change hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-blue focus-visible:ring-offset-2"
                    >
                      <span className="material-symbols-outlined text-body-md md:text-body-lg text-surface" aria-hidden="true">
                        devices
                      </span>
                      <span className="font-body text-label-sm md:text-label-lg text-surface">
                        Android &amp; iOS
                      </span>
                    </button>
                  </div>

                  {/* 5-Star Trust Row */}
                  <div className="flex items-center gap-gutter-sm">
                    <div className="flex items-center gap-0.5 text-butter-yellow shrink-0" aria-hidden="true">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <span
                          key={idx}
                          className="material-symbols-outlined text-body-md md:text-body-lg"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          star
                        </span>
                      ))}
                    </div>
                    <span className="font-body text-label-sm text-on-surface-muted">
                      Privat di perangkat, gratis untuk keluarga
                    </span>
                  </div>
                </div>

                {/* Right Column: Animated Waving Sloth + Phone Splash Screen */}
                <div className="w-full lg:w-auto relative flex items-end justify-center lg:justify-end gap-0 pt-gutter-sm md:pt-0 shrink-0">
                  <div className="w-44 sm:w-60 md:w-72 lg:w-80 xl:w-[360px] shrink-0 -mr-10 sm:-mr-14 md:-mr-16 lg:-mr-20 mb-1 relative z-10 pointer-events-none">
                    <img
                      src="/landing/sloth_waving_hero.webp"
                      alt="Animasi kungkang Slonest melambaikan tangan di samping layar"
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-auto block"
                    />
                  </div>

                  <div className="w-52 sm:w-64 md:w-72 lg:w-[350px] xl:w-[390px] shrink-0 relative z-0">
                    <img
                      src="/landing/hero_phone_splash_hd.webp"
                      alt="Layar aplikasi Slonest menampilkan kungkang di dalam sarang dengan motto Slow the scroll, bring out their best."
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-auto block object-contain"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2B. Two-Screen Device Showcase */}
          <section id="simulasi" className="py-gutter-xl md:py-16 lg:py-20 bg-surface">
            <div className="max-w-screen-2xl mx-auto px-gutter-lg md:px-12 lg:px-16 xl:px-24 flex flex-col items-center">
              <div className="w-40 md:w-64 lg:w-80 mx-auto -mb-5 md:-mb-8 lg:-mb-10 relative z-10 pointer-events-none animate-sloth-hang">
                <div className="relative w-full">
                  <img
                    src="/landing/sloth_hanging.webp"
                    alt="Kungkang Slonest menggantung santai sambil berkedip di atas ilustrasi dua layar"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto block"
                  />
                  <img
                    src="/landing/sloth_hanging_open.webp"
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto block absolute inset-0 animate-sloth-blink-overlay"
                  />
                </div>
              </div>

              <div className="w-full max-w-4xl lg:max-w-5xl xl:max-w-6xl mx-auto">
                <img
                  src="/landing/simulasi_dual_phone_hd.webp"
                  alt="Ilustrasi interaksi dua layar HP Ibu Mode Ibu dan HP Anak Mode Anak Slonest"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-auto block"
                />
              </div>
            </div>
          </section>

          {/* 3. Winding Storybook Journey */}
          <section id="cara-kerja" className="py-14 md:py-section bg-surface overflow-hidden">
            <div className="max-w-screen-2xl mx-auto px-gutter-lg md:px-12 lg:px-16 xl:px-24">
              <div className="max-w-2xl mx-auto text-center flex flex-col items-center gap-gutter-md mb-12 md:mb-16">
                <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
                  Empat langkah pelan, tanpa paksaan.
                </h2>
              </div>

              <div className="relative flex flex-col gap-12 md:gap-20">
                <svg viewBox="0 0 800 1020" fill="none" aria-hidden="true" className="hidden md:block absolute inset-0 w-full h-full pointer-events-none">
                  <path
                    d="M140 210 C 180 285, 520 230, 580 285 C 740 340, 740 440, 580 485 C 420 530, 220 490, 140 560 C 30 630, 40 730, 180 765 C 340 800, 480 770, 560 820"
                    stroke="#646B75"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray="7 9"
                  />
                </svg>

                {/* Step 1 */}
                <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-gutter-md md:gap-16 lg:gap-24 items-center">
                  <div className="md:col-span-6 flex justify-center">
                    <img
                      src="/landing/step_01_ketuk.webp"
                      alt="Kaki kungkang mengetuk sinyal jeda di layar ponsel"
                      loading="lazy"
                      decoding="async"
                      className="w-56 md:w-80 h-auto object-contain"
                    />
                  </div>
                  <div className="md:col-span-6 flex flex-col items-center text-center md:items-start md:text-left gap-gutter-md md:gap-3">
                    <div className="flex items-center gap-gutter-sm md:gap-3">
                      <span className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-on-surface text-surface font-headline text-label-lg inline-flex items-center justify-center shrink-0">
                        1
                      </span>
                      <h3 className="font-headline text-headline-sm md:text-headline-md text-on-surface">
                        • Ketuk Pelan
                      </h3>
                    </div>
                    <p className="font-body text-body-md md:text-body-lg text-on-surface-muted text-pretty max-w-md">
                      Ibu mengirim sinyal jeda halus dari HP-nya ke layar anak tanpa perlu berteriak.
                    </p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-gutter-md md:gap-16 lg:gap-24 items-center">
                  <div className="md:col-span-6 order-2 md:order-1 flex flex-col items-center text-center md:items-end md:text-right gap-gutter-md md:gap-3">
                    <div className="flex items-center gap-gutter-sm md:gap-3">
                      <span className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-on-surface text-surface font-headline text-label-lg inline-flex items-center justify-center shrink-0">
                        2
                      </span>
                      <h3 className="font-headline text-headline-sm md:text-headline-md text-on-surface">
                        • Waktu Reda
                      </h3>
                    </div>
                    <p className="font-body text-body-md md:text-body-lg text-on-surface-muted text-pretty max-w-md">
                      Layar meredup bertahap dan melambat, mengajak emosi anak melandai dengan tenang.
                    </p>
                  </div>
                  <div className="md:col-span-6 order-1 md:order-2 flex justify-center">
                    <img
                      src="/landing/step_02_reda.webp"
                      alt="Bayi kungkang tertidur tenang di atas daun mint"
                      loading="lazy"
                      decoding="async"
                      className="w-64 md:w-96 h-auto object-contain"
                    />
                  </div>
                </div>

                {/* Step 3 */}
                <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-gutter-md md:gap-16 lg:gap-24 items-center">
                  <div className="md:col-span-6 flex justify-center">
                    <img
                      src="/landing/step_03_beralih.webp"
                      alt="Bayi kungkang memegang kamera biru memotret benda nyata menjadi cerita berbintang"
                      loading="lazy"
                      decoding="async"
                      className="w-56 md:w-80 h-auto object-contain"
                    />
                  </div>
                  <div className="md:col-span-6 flex flex-col items-center text-center md:items-start md:text-left gap-gutter-md md:gap-3">
                    <div className="flex items-center gap-gutter-sm md:gap-3">
                      <span className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-on-surface text-surface font-headline text-label-lg inline-flex items-center justify-center shrink-0">
                        3
                      </span>
                      <h3 className="font-headline text-headline-sm md:text-headline-md text-on-surface">
                        • Beralih
                      </h3>
                    </div>
                    <p className="font-body text-body-md md:text-body-lg text-on-surface-muted text-pretty max-w-md">
                      Kamera HP terbuka untuk memotret benda nyata di sekitar rumah, lalu otomatis diubah jadi cerita mini.
                    </p>
                  </div>
                </div>

                {/* Step 4 */}
                <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-gutter-md md:gap-16 lg:gap-24 items-center">
                  <div className="md:col-span-6 order-2 md:order-1 flex flex-col items-center text-center md:items-end md:text-right gap-gutter-md md:gap-3">
                    <div className="flex items-center gap-gutter-sm md:gap-3">
                      <span className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-on-surface text-surface font-headline text-label-lg inline-flex items-center justify-center shrink-0">
                        4
                      </span>
                      <h3 className="font-headline text-headline-sm md:text-headline-md text-on-surface">
                        • Simpan
                      </h3>
                    </div>
                    <p className="font-body text-body-md md:text-body-lg text-on-surface-muted text-pretty max-w-md">
                      Sesi bermain tersimpan manis sebagai galeri kenangan cerita milik Ibu dan anak.
                    </p>
                  </div>
                  <div className="md:col-span-6 order-1 md:order-2 flex justify-center">
                    <img
                      src="/landing/step_04_simpan.webp"
                      alt="Buku kenangan terbuka berisi foto polaroid hangat Ibu dan anak kungkang"
                      loading="lazy"
                      decoding="async"
                      className="w-64 md:w-96 h-auto object-contain"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Bento Value Grid */}
          <section id="untuk-ibu" className="py-14 md:py-section bg-surface">
            <div className="max-w-screen-2xl mx-auto px-gutter-lg md:px-12 lg:px-16 xl:px-24">
              <div className="max-w-3xl mx-auto text-center mb-gutter-xl md:mb-16">
                <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
                  Yang anak suka. Yang Ibu butuhkan.
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-10 xl:gap-12 items-stretch">
                {/* Left Tall Dark Card */}
                <article className="lg:col-span-6 relative rounded-lg bg-on-surface text-surface pt-gutter-lg px-gutter-lg md:pt-gutter-xl md:px-gutter-xl pb-0 flex flex-col justify-between gap-gutter-lg">
                  <div className="flex items-start justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs md:gap-gutter-sm max-w-xs">
                      <h3 className="font-headline text-headline-sm md:text-headline-md text-surface">
                        Mode Gelap Total
                      </h3>
                      <p className="font-body text-body-md text-surface/80 text-pretty">
                        Layar anak sunyi seketika saat emosi memuncak.
                      </p>
                    </div>
                    <div className="w-12 h-7 md:w-14 md:h-8 rounded-full bg-mint-meadow p-1 flex items-center justify-end shrink-0" aria-hidden="true">
                      <span className="w-5 h-5 md:w-6 md:h-6 rounded-full bg-surface" />
                    </div>
                  </div>

                  <div className="relative md:mt-gutter-md flex items-end justify-between gap-gutter-sm md:gap-gutter-md">
                    <p className="font-body text-label-sm md:text-body-md text-surface/80 pb-gutter-lg md:pb-gutter-xl w-28 md:w-44 shrink-0">
                      Layar HP anak redup &amp; tenang
                    </p>

                    <div className="relative flex-1 flex justify-end md:justify-end pr-2 md:pr-8">
                      <div className="w-44 md:w-56 rounded-t-xl bg-on-surface border-t-4 border-x-4 border-on-surface-muted/30 pt-2.5 md:pt-3 px-3 md:px-4 pb-16 md:pb-20 flex flex-col items-center gap-2 md:gap-3">
                        <span className="w-12 h-3 md:w-16 md:h-4 rounded-full bg-on-surface-muted/25" aria-hidden="true" />
                        <div className="flex flex-col items-center gap-0.5 md:gap-1 pt-1">
                          <span className="font-headline text-headline-lg md:text-display-lg text-surface/80 md:text-surface/75 tabular-nums">
                            20.15
                          </span>
                          <span className="font-body text-label-sm md:text-body-md text-surface/75">
                            Waktunya Jeda
                          </span>
                        </div>
                      </div>
                      <img
                        src="/landing/bento_sloth_sleeping.webp"
                        alt="Bayi kungkang tertidur tenang di samping layar ponsel redup"
                        loading="lazy"
                        decoding="async"
                        className="animate-bento-breathe absolute bottom-0 md:-bottom-2 right-1 md:-right-2 w-24 md:w-32 h-auto object-contain pointer-events-none"
                      />
                    </div>
                  </div>
                </article>

                {/* Right Stacked Column */}
                <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
                  <article className="relative rounded-lg bg-surface-soft p-gutter-lg md:p-gutter-xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-gutter-md md:gap-gutter-lg mt-8 lg:mt-0">
                    <img
                      src="/landing/bento_sloth_peeking.webp"
                      alt="Bayi kungkang mengintip ramah di sudut kanan atas kartu"
                      loading="lazy"
                      decoding="async"
                      className="animate-bento-peek absolute -top-10 right-4 w-20 md:-top-12 md:right-6 md:w-28 h-auto object-contain pointer-events-none z-10"
                    />

                    <div className="flex flex-col gap-gutter-xs md:gap-gutter-sm max-w-xs pr-16 sm:pr-0">
                      <h3 className="font-headline text-headline-sm md:text-headline-md text-on-surface">
                        Nego 2 Menit (1x)
                      </h3>
                      <p className="font-body text-body-md text-on-surface-muted text-pretty">
                        Memberi waktu untuk menyelesaikan satu video/aktivitas.
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-gutter-sm sm:pt-6 shrink-0">
                      <svg viewBox="0 0 64 40" fill="none" aria-hidden="true" className="hidden sm:block w-14 h-9 text-on-surface-muted/70 mr-4">
                        <path
                          d="M32 38 C32 26, 26 16, 18 8 M32 38 C34 24, 42 14, 50 10 M32 28 C24 24, 16 24, 10 26 M32 22 C40 20, 48 22, 54 24"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                        <ellipse cx="16" cy="7" rx="4" ry="2.2" transform="rotate(-35 16 7)" stroke="currentColor" strokeWidth="1.4" />
                        <ellipse cx="51" cy="9" rx="4" ry="2.2" transform="rotate(30 51 9)" stroke="currentColor" strokeWidth="1.4" />
                        <ellipse cx="9" cy="26" rx="3.8" ry="2" transform="rotate(-15 9 26)" stroke="currentColor" strokeWidth="1.4" />
                        <ellipse cx="55" cy="24" rx="3.8" ry="2" transform="rotate(15 55 24)" stroke="currentColor" strokeWidth="1.4" />
                      </svg>

                      <div className="inline-flex items-center gap-gutter-sm rounded-full bg-on-surface p-1.5 pl-4">
                        <span className="font-headline text-headline-sm text-surface tabular-nums">01:42</span>
                        <span className="inline-flex items-center rounded-full bg-warm-coral text-on-warm-coral px-3 md:px-3.5 py-1 md:py-1.5 font-body text-label-sm">
                          2 Menit Lagi
                        </span>
                      </div>
                    </div>
                  </article>

                  <article className="rounded-lg bg-surface-soft p-gutter-lg md:p-gutter-xl grid grid-cols-1 sm:grid-cols-2 divide-y divide-on-surface/10 sm:divide-y-0 gap-gutter-lg flex-1">
                    <div className="pb-gutter-lg sm:pb-0 flex flex-col justify-between gap-gutter-sm sm:gap-gutter-md sm:pr-gutter-md sm:border-r sm:border-on-surface/10">
                      <div className="flex flex-col gap-gutter-sm">
                        <h3 className="font-headline text-headline-sm text-on-surface">
                          Privat di Perangkat
                        </h3>
                        <p className="font-body text-body-md text-on-surface-muted text-pretty">
                          Semua aman di HP anak tanpa internet.
                        </p>
                      </div>
                      <span className="inline-flex self-start items-center rounded-full bg-surface text-on-surface-muted px-3 py-1 font-body text-label-sm">
                        100% Lokal • 0 KB Cloud
                      </span>
                    </div>

                    <div className="pt-gutter-lg sm:pt-0 flex flex-col justify-between gap-gutter-sm sm:gap-gutter-md sm:pl-gutter-sm">
                      <div className="flex flex-col gap-gutter-sm">
                        <h3 className="font-headline text-headline-sm text-on-surface">
                          Bukan Blokir Paksa
                        </h3>
                        <p className="font-body text-body-md text-on-surface-muted text-pretty">
                          Membangun kesepakatan lewat sapaan hangat.
                        </p>
                      </div>
                      <div className="inline-flex items-center gap-gutter-sm">
                        <span className="w-2.5 h-2.5 rounded-full bg-mint-meadow shrink-0" aria-hidden="true" />
                        <span className="font-body text-label-sm text-on-surface-muted">
                          Kesepakatan Aktif
                        </span>
                      </div>
                    </div>
                  </article>
                </div>
              </div>
            </div>
          </section>

          {/* 5. Why Emotional Transition Works */}
          <section className="py-14 md:py-section bg-surface">
            <div className="max-w-screen-2xl mx-auto px-gutter-lg md:px-12 lg:px-16 xl:px-24">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl lg:gap-16 xl:gap-24 items-center">
                <div className="lg:col-span-5 lg:border-r lg:border-on-surface/10 lg:pr-16 flex flex-col items-start gap-gutter-md md:gap-gutter-lg">
                  <div className="flex flex-col gap-gutter-md">
                    <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
                      Mengapa transisi emosi lebih berhasil.
                    </h2>
                    <p className="font-body text-body-md md:text-body-lg text-on-surface-muted text-pretty">
                      Memutus layar secara tiba-tiba memicu reaksi bertahan. Jembatan emosi memberi ruang anak untuk berhenti dengan sadar.
                    </p>
                  </div>
                  <div className="w-full flex justify-center pt-gutter-sm">
                    <img
                      src="/landing/transisi_sloth_leaf.webp"
                      alt="Bayi kungkang tertidur tenang di atas daun mint bersama bintang pastel"
                      loading="lazy"
                      decoding="async"
                      className="w-60 md:w-80 h-auto object-contain"
                    />
                  </div>
                </div>

                <div className="lg:col-span-7 flex flex-col divide-y divide-on-surface/10">
                  <div className="pb-gutter-lg md:pb-gutter-xl flex items-start gap-gutter-md md:gap-gutter-xl">
                    <span className="inline-flex items-center justify-center rounded-md bg-warm-coral-tint text-on-warm-coral-tint px-3 py-1 md:px-3.5 md:py-1.5 font-headline text-headline-sm md:text-headline-md tabular-nums shrink-0">
                      01
                    </span>
                    <div className="flex flex-col gap-gutter-xs">
                      <h3 className="font-headline text-headline-sm text-on-surface">
                        Mengurangi reaksi defensif
                      </h3>
                      <p className="font-body text-body-md text-on-surface-muted text-pretty">
                        Anak merasa dihargai dan didengar, bukan sekadar diperintah.
                      </p>
                    </div>
                  </div>

                  <div className="py-gutter-lg md:py-gutter-xl flex items-start gap-gutter-md md:gap-gutter-xl">
                    <span className="inline-flex items-center justify-center rounded-md bg-mint-meadow-tint text-on-mint-meadow-tint px-3 py-1 md:px-3.5 md:py-1.5 font-headline text-headline-sm md:text-headline-md tabular-nums shrink-0">
                      02
                    </span>
                    <div className="flex flex-col gap-gutter-xs">
                      <h3 className="font-headline text-headline-sm text-on-surface">
                        Menurunkan lonjakan stimulasi
                      </h3>
                      <p className="font-body text-body-md text-on-surface-muted text-pretty">
                        Layar melambat bertahap agar emosi anak sempat melandai.
                      </p>
                    </div>
                  </div>

                  <div className="pt-gutter-lg md:pt-gutter-xl flex items-start gap-gutter-md md:gap-gutter-xl">
                    <span className="inline-flex items-center justify-center rounded-md bg-sky-blue-tint text-on-sky-blue-tint px-3 py-1 md:px-3.5 md:py-1.5 font-headline text-headline-sm md:text-headline-md tabular-nums shrink-0">
                      03
                    </span>
                    <div className="flex flex-col gap-gutter-xs">
                      <h3 className="font-headline text-headline-sm text-on-surface">
                        Menjaga kedekatan Ibu dan anak
                      </h3>
                      <p className="font-body text-body-md text-on-surface-muted text-pretty">
                        Transisi ditutup dengan obrolan nyata tanpa drama rebut HP.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 6. Clean Minimal FAQ Accordion (Single-open smooth) */}
          <section id="faq" className="py-14 md:py-section bg-surface">
            <div className="max-w-5xl mx-auto px-gutter-lg md:px-12 lg:px-16">
              <div className="text-center mb-gutter-xl md:mb-12">
                <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
                  Pertanyaan Ibu
                </h2>
              </div>

              <div className="flex flex-col gap-gutter-md">
                {FAQ_ITEMS.map((item, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div
                      key={item.q}
                      className="faq-item rounded-lg bg-surface-soft px-gutter-lg py-gutter-md md:px-gutter-xl md:py-gutter-lg"
                      data-open={isOpen ? 'true' : 'false'}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => handleToggleFaq(idx)}
                        className="faq-trigger w-full flex items-center justify-between gap-gutter-md text-left cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-blue rounded-sm"
                      >
                        <span className="font-headline text-headline-sm text-on-surface">
                          {item.q}
                        </span>
                        <span className="faq-chevron material-symbols-outlined text-on-surface-muted shrink-0" aria-hidden="true">
                          expand_more
                        </span>
                      </button>
                      <div className="faq-panel">
                        <div className="faq-panel-inner">
                          <p className="pt-gutter-sm md:pt-gutter-md font-body text-body-md text-on-surface-muted text-pretty">
                            {item.a}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 7. Airy Centered Footer CTA */}
          <section className="relative pt-14 pb-20 md:py-section bg-surface overflow-hidden">
            <div className="absolute left-0 bottom-2 md:bottom-auto md:top-1/2 md:-translate-y-1/2 w-20 md:w-28 lg:w-36 pointer-events-none">
              <img
                src="/landing/cta_sloth_left.webp"
                alt="Bayi kungkang melambai ramah dari sisi kiri"
                loading="lazy"
                decoding="async"
                className="animate-sloth-sway w-full h-auto object-contain block"
              />
            </div>
            <div className="absolute right-0 bottom-2 md:bottom-auto md:top-1/2 md:-translate-y-1/2 w-24 md:w-32 lg:w-44 pointer-events-none">
              <img
                src="/landing/cta_sloth_right.webp"
                alt="Bayi kungkang bersantai di dahan kecil di sisi kanan"
                loading="lazy"
                decoding="async"
                className="animate-sloth-peek w-full h-auto object-contain block"
              />
            </div>

            <div className="relative z-10 max-w-4xl mx-auto px-gutter-lg md:px-10 text-center flex flex-col items-center gap-gutter-lg">
              <h2 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-xs md:max-w-none">
                Siap memulai jeda tanpa drama?
              </h2>
            </div>
          </section>
        </main>

        {/* Soft Sky-Blue Footer */}
        <footer className="bg-sky-blue-tint text-on-sky-blue-tint py-gutter-lg md:py-gutter-xl">
          <div className="max-w-screen-2xl mx-auto px-gutter-lg md:px-12 lg:px-16 xl:px-24 flex flex-col sm:flex-row items-center justify-between gap-gutter-xs sm:gap-gutter-lg">
            <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start text-center sm:text-left gap-gutter-xs sm:gap-gutter-md">
              <span className="font-headline text-headline-sm md:text-headline-md text-on-surface">
                Slonest
              </span>
              <span className="font-body text-label-sm md:text-body-md text-on-sky-blue-tint">
                Slow the scroll, bring out their best.
              </span>
            </div>
          </div>
        </footer>
      </div>

      {/* Gentle PWA Install Toast + Shortcut to /app */}
      {pwaToastOpen ? (
        <div className="fixed bottom-4 left-4 right-4 md:left-auto md:bottom-6 md:right-6 z-40 md:max-w-sm rounded-lg bg-sky-blue-tint text-on-sky-blue-tint p-gutter-lg flex flex-col gap-gutter-md shadow-calm">
          <div className="flex items-start justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-headline text-headline-sm text-on-surface">
                {installDone ? 'Slonest siap dipasang!' : 'Pasang Slonest di HP'}
              </p>
              <p className="font-body text-body-md text-on-sky-blue-tint">
                {installDone
                  ? 'Buka aplikasi sekarang atau langsung jalankan dari ikon di layar utama HP.'
                  : 'Ketuk ikon Bagikan (Safari) atau Menu Chrome lalu pilih "Tambahkan ke Layar Utama".'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPwaToastOpen(false)}
              aria-label="Tutup petunjuk pasang PWA"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-surface text-on-surface shrink-0"
            >
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          <Link
            href="/app"
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-sage-green text-white px-4 py-2.5 font-headline text-label-lg transition-transform duration-state-change hover:scale-[1.01] active:scale-[0.98]"
          >
            <span>Buka Slonest App</span>
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      ) : null}
    </div>
  );
}
