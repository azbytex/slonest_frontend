/**
 * Pindahkan kenangan lama (dibuat sebelum ada kunci keluarga) ke satu keluarga.
 *
 * Pakai kode pemulihan dari HP Ibu (Pengaturan Mode Ibu → Kode Pemulihan):
 *   npm run memories:claim -w slonest-pwa -- XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX
 *
 * Tanpa argumen, script hanya menampilkan jumlah kenangan lama (tidak mengubah apa pun).
 * Butuh DATABASE_URL (atau PGHOST/PGUSER/...) yang sama dengan server.
 */
import { createHash } from 'node:crypto';
import pg from 'pg';

const raw = process.argv[2] || '';
const key = raw.toLowerCase().replace(/[^a-f0-9]/g, '');

const pool = new pg.Pool(
  process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.PGHOST || 'localhost',
        port: Number(process.env.PGPORT || 5432),
        user: process.env.PGUSER || 'slonest',
        password: process.env.PGPASSWORD || 'slonest',
        database: process.env.PGDATABASE || 'slonest',
      }
);

try {
  await pool.query(
    "ALTER TABLE memories ADD COLUMN IF NOT EXISTS family_id TEXT NOT NULL DEFAULT ''"
  );
  const { rows } = await pool.query("SELECT COUNT(*)::int AS n FROM memories WHERE family_id = ''");
  const legacyCount = rows[0].n;

  if (!raw) {
    console.log(`Kenangan lama tanpa keluarga: ${legacyCount}`);
    console.log('Jalankan lagi dengan kode pemulihan untuk memindahkannya.');
  } else if (!/^[a-f0-9]{32}$/.test(key)) {
    console.error('Kode pemulihan tidak valid (harus 32 huruf/angka).');
    process.exitCode = 1;
  } else {
    const familyId = createHash('sha256').update(key).digest('hex');
    const res = await pool.query("UPDATE memories SET family_id = $1 WHERE family_id = ''", [familyId]);
    console.log(`OK: ${res.rowCount} kenangan lama dipindahkan ke keluarga ini.`);
  }
} catch (err) {
  console.error('Gagal:', err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
