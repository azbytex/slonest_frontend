'use client';

/**
 * Cadangan terakhir jika layout utama ikut error. Tidak bergantung pada CSS
 * aplikasi, jadi tetap tampil walau stylesheet gagal dimuat.
 */
export default function GlobalError({ reset }) {
  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 32,
          textAlign: 'center',
          fontFamily: 'system-ui, sans-serif',
          background: '#E4F7EE',
          color: '#1F2A24',
        }}
      >
        <h1 style={{ fontSize: 22, margin: 0 }}>Ups, Slonest perlu dimuat ulang</h1>
        <p style={{ margin: 0, maxWidth: 320, lineHeight: 1.5 }}>
          Kenangan yang sudah tersimpan tetap aman.
        </p>
        <button
          type="button"
          onClick={() => (reset ? reset() : window.location.reload())}
          style={{
            border: 0,
            borderRadius: 999,
            padding: '14px 28px',
            background: '#5E9A7A',
            color: '#fff',
            fontSize: 16,
            fontWeight: 700,
          }}
        >
          Muat Ulang
        </button>
      </body>
    </html>
  );
}
