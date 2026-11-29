import { Nunito, Plus_Jakarta_Sans } from 'next/font/google';
import { PwaPushRegistrar } from '@/components/PwaPushRegistrar';
import './globals.css';
const nunito = Nunito({
    subsets: ['latin'],
    variable: '--font-nunito',
    display: 'swap',
});
const plusJakartaSans = Plus_Jakarta_Sans({
    subsets: ['latin'],
    variable: '--font-jakarta',
    display: 'swap',
});
export const metadata = {
    title: 'Slonest — Slow the scroll, bring out their best.',
    description: 'Web App Anti-Doomscrolling Berbasis Komunikasi Emosional untuk Ibu dan Anak usia 6–12 tahun.',
    applicationName: 'Slonest',
    appleWebApp: {
        capable: true,
        statusBarStyle: 'default',
        title: 'Slonest',
    },
    icons: {
        icon: [
            { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
        apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    },
};
export const viewport = {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: '#5E9A7A',
};
// Material Symbols yang dipakai aplikasi, urut abjad (syarat Google Fonts icon_names)
const ICON_NAMES = [
    'arrow_forward', 'backspace', 'check', 'chevron_left', 'close', 'content_copy', 'delete',
    'devices', 'expand_more', 'install_mobile', 'menu_book', 'photo_camera', 'refresh',
    'settings', 'spa', 'star', 'visibility', 'visibility_off', 'wb_sunny',
].join(',');
export default function RootLayout({ children, }) {
    return (<html lang="id" className={`${nunito.variable} ${plusJakartaSans.variable}`}>
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600;700&display=swap" rel="stylesheet"/>
        {/* Hanya ikon yang dipakai (beberapa KB, bukan font penuh beberapa MB) agar cepat di WiFi ramai.
            Menambah ikon baru? Tambahkan namanya ke ICON_NAMES (urut abjad). */}
        <link href={`https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&icon_names=${ICON_NAMES}&display=block`} rel="stylesheet"/>
      </head>
      <body className="bg-surface-base text-text-primary font-sans antialiased selection:bg-accent-tenang-soft selection:text-text-primary">
        <PwaPushRegistrar />
        {children}
      </body>
    </html>);
}
