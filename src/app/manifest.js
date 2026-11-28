export default function manifest() {
    return {
        name: 'Slonest',
        short_name: 'Slonest',
        description: 'Jembatan transisi lembut dua layar untuk Ibu dan anak usia 6–12 tahun. Slow the scroll, bring out their best.',
        start_url: '/app',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#E4F7EE',
        theme_color: '#5E9A7A',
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
