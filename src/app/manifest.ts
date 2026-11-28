import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Slonest',
    short_name: 'Slonest',
    description:
      'Jembatan transisi lembut dua layar untuk Ibu dan anak usia 6–12 tahun. Slow the scroll, bring out their best.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F9FAF8',
    theme_color: '#F9FAF8',
    lang: 'id',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Mode Ibu',
        short_name: 'Mode Ibu',
        url: '/ibu',
      },
      {
        name: 'Mode Anak',
        short_name: 'Mode Anak',
        url: '/anak',
      },
    ],
  };
}
