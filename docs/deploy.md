# Deploy Slonest ke Server Pribadi

Panduan ini menjalankan Slonest di **satu server Ubuntu** dengan Docker. Semua milik
Slonest terkumpul rapi di satu folder:

```
~/app/slonest/            ← kode Slonest (git clone)
~/app/slonest/backups/    ← backup database (diabaikan git)
```

Begitu login ke server: `cd app` → `cd slonest`.

| Layanan | Fungsi | Terbuka ke internet? |
|---|---|---|
| `app` | Aplikasi Slonest (Next.js + Socket.IO) | Tidak, hanya lewat reverse proxy |
| `postgres` | Database Buku Kenangan | Tidak |
| `ollama` | AI cerita (`qwen2.5:3b`, CPU) | Tidak |
| `caddy` *(Opsi A saja)* | HTTPS otomatis + reverse proxy | Ya, port 80 & 443 |

Spesifikasi yang sudah diperhitungkan: **disk 100 GB, RAM 8 GB, tanpa GPU**.
Perkiraan RAM: Ollama ~3–4 GB, aplikasi ~0,5–1 GB, PostgreSQL ~0,5 GB.

**Pilih salah satu cara pemasangan:**

- **Opsi A — server kosong / khusus Slonest:** Caddy mengurus HTTPS otomatis.
- **Opsi B — server sudah punya Nginx untuk website lain** (mis. VPS Hostinger
  `slonestapp.my.id`): Nginx tetap jalan, Slonest ditambahkan di sampingnya.

---

## 0. Yang harus disiapkan dulu

1. **Server Ubuntu** (22.04 / 24.04) yang bisa diakses lewat SSH / browser terminal.
2. **Domain** dengan **A record mengarah ke IP publik server**.
   HTTPS wajib: tanpa HTTPS, kamera dan notifikasi tidak jalan di HP.
3. Port **80 dan 443** terbuka di firewall penyedia server.

## 1. Docker (install hanya kalau belum ada)

```bash
docker --version || curl -fsSL https://get.docker.com | sudo sh
```

## 2. Swap & firewall (cek dulu, jangan asal jalankan)

```bash
swapon --show        # kalau sudah ada isinya, LEWATI pembuatan swap
sudo ufw status      # lihat apakah firewall sudah dipakai
```

Buat swap 4 GB **hanya jika** `swapon --show` kosong:

```bash
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

Firewall: kalau `ufw status` **sudah `active`**, cukup pastikan 80/443 diizinkan:

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

Kalau `ufw` masih `inactive` **dan server menjalankan website/layanan lain**, jangan
langsung `ufw enable` — port layanan lain bisa ikut terblokir. Biarkan saja
(firewall penyedia server sudah cukup) atau atur bersama pemilik layanan lain.

## 3. Ambil kode

```bash
mkdir -p ~/app
cd ~/app
git clone https://github.com/azbytex/slonest_frontend.git slonest
cd slonest
mkdir -p backups
```

Kalau repo private, isi password dengan **Personal Access Token GitHub**.

## 4. Isi konfigurasi

```bash
cd ~/app/slonest
cp deploy/.env.production.example deploy/.env.production
chmod 600 deploy/.env.production
openssl rand -hex 24          # salin hasilnya
nano deploy/.env.production
```

Isi minimal:

- `POSTGRES_PASSWORD` — hasil `openssl rand -hex 24`
- `DOMAIN` — domain dari langkah 0 (contoh sudah terisi `slonestapp.my.id`)

Simpan: `Ctrl+O`, `Enter`, keluar `Ctrl+X`. File ini berisi rahasia dan diabaikan git.

## 5. Perintah singkat `slonest`

Agar tidak perlu mengetik perintah Docker yang panjang. Jalankan **salah satu**
sesuai opsi yang dipilih:

**Opsi A (Caddy):**

```bash
echo "alias slonest='sudo docker compose --project-directory ~/app/slonest -f ~/app/slonest/docker-compose.prod.yml --env-file ~/app/slonest/deploy/.env.production'" >> ~/.bashrc
source ~/.bashrc
```

**Opsi B (Nginx yang sudah ada):**

```bash
echo "alias slonest='sudo docker compose --project-directory ~/app/slonest -f ~/app/slonest/docker-compose.prod.yml -f ~/app/slonest/deploy/docker-compose.nginx.yml --env-file ~/app/slonest/deploy/.env.production'" >> ~/.bashrc
source ~/.bashrc
```

---

## Opsi A: server kosong (Caddy)

```bash
slonest up -d --build
slonest ps
curl https://DOMAIN-KAMU/api/health     # {"status":"ok","database":"ok",...}
```

Caddy otomatis meminta sertifikat HTTPS. Selesai — lanjut ke [Cek akhir](#cek-akhir).

---

## Opsi B: pakai Nginx yang sudah ada

**1. Pilih port aplikasi yang kosong**

```bash
sudo ss -ltnp | grep :3000
```

Kalau **ada isinya** (port dipakai aplikasi lain), pakai port lain, mis. `3100`:

```bash
sudo ss -ltnp | grep :3100        # harus kosong
cd ~/app/slonest
sed -i 's/^APP_HOST_PORT=.*/APP_HOST_PORT=3100/' deploy/.env.production
grep APP_HOST_PORT deploy/.env.production
```

Di langkah berikutnya, ganti `3000` dengan port yang kamu pilih.

**2. Jalankan Slonest (tanpa Caddy)**

```bash
slonest up -d --build
slonest ps
curl http://127.0.0.1:3000/api/health   # ganti 3000 jika memakai port lain
```

Aplikasi hanya terbuka di `127.0.0.1` (dalam server), tidak langsung ke internet.

**3. Pasang site Nginx**

```bash
sudo cp ~/app/slonest/deploy/nginx/slonestapp.my.id.conf /etc/nginx/sites-available/
# Hanya jika memakai port selain 3000 (contoh 3100):
sudo sed -i 's#127.0.0.1:3000#127.0.0.1:3100#' /etc/nginx/sites-available/slonestapp.my.id.conf
grep proxy_pass /etc/nginx/sites-available/slonestapp.my.id.conf
sudo ln -s /etc/nginx/sites-available/slonestapp.my.id.conf /etc/nginx/sites-enabled/
sudo nginx -t                    # WAJIB "syntax is ok" sebelum lanjut
sudo systemctl reload nginx      # reload, bukan restart: website lain tidak terputus
```

Kalau `nginx -t` gagal, **jangan reload**. Hapus link-nya
(`sudo rm /etc/nginx/sites-enabled/slonestapp.my.id.conf`) lalu periksa pesan error-nya.

**4. HTTPS dengan Certbot**

```bash
certbot --version || sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d slonestapp.my.id --redirect
```

Certbot menambahkan HTTPS ke site Slonest saja dan memperpanjang sertifikat otomatis.

---

## Cek akhir

```bash
curl https://DOMAIN-KAMU/api/health
slonest logs ollama-pull        # model AI (~2 GB) selesai diunduh?
```

Selama model belum selesai diunduh, aplikasi tetap jalan dan memakai cerita cadangan.

Dari laptop (folder project), jalankan smoke test ke server:

```bash
BASE_URL=https://DOMAIN-KAMU npm run test:smoke -w slonest-pwa
```

Semua harus `PASS`. Data tes otomatis dihapus.

---

## Notifikasi ke HP Anak (Ketuk Jeda & Mode Gelap)

Agar HP Anak tetap menerima peringatan dari Ibu walau sedang membuka TikTok /
YouTube, server butuh kunci VAPID. Cukup sekali (kunci dibuat di server sendiri):

```bash
cd ~/app/slonest
KEYS=$(slonest exec -T app node -e "const k=require('web-push').generateVAPIDKeys(); console.log(k.publicKey+' '+k.privateKey)")
PUB=${KEYS% *}; PRIV=${KEYS#* }
sed -i "s|^NEXT_PUBLIC_VAPID_PUBLIC_KEY=.*|NEXT_PUBLIC_VAPID_PUBLIC_KEY=$PUB|; s|^VAPID_PRIVATE_KEY=.*|VAPID_PRIVATE_KEY=$PRIV|" deploy/.env.production
grep -c "^VAPID_PRIVATE_KEY=." deploy/.env.production   # harus 1
slonest up -d app
```

Jangan ganti kunci ini lagi setelah dipakai; kalau diganti, setiap HP Anak harus
membuka Slonest sekali agar langganannya diperbarui otomatis.

Di HP Anak, ketuk **Aktifkan Nada** lalu izinkan notifikasi. Catatan:

- **Android (Chrome):** langsung bisa. Pastikan notifikasi Chrome tidak dimatikan
  dan Chrome tidak dibatasi penghemat baterai.
- **iPhone (iOS 16.4+):** wajib pasang Slonest ke Layar Utama dulu (Bagikan →
  Tambahkan ke Layar Utama) lalu buka dari ikon itu.
- Suara memakai suara notifikasi bawaan HP; Mode Gelap memakai getar lebih panjang
  dan tetap di layar sampai disentuh.
- Aplikasi web tidak bisa menggelapkan layar aplikasi lain; layar gelap tampil saat
  anak membuka Slonest dari notifikasi.

Setelah Ibu menekan Ketuk Jeda / Mode Gelap, layar Ibu menampilkan apakah
notifikasi terkirim ke HP Anak.

## Perintah harian (bisa dari folder mana pun)

| Perlu apa | Perintah |
|---|---|
| Lihat status | `slonest ps` |
| Lihat log aplikasi | `slonest logs -f app` |
| Cek model AI | `slonest logs ollama-pull` |
| Update (di luar jam demo) | `cd ~/app/slonest && git pull && slonest up -d --build app` |
| Matikan sementara | `slonest stop` |
| Nyalakan lagi | `slonest start` |

## Backup & restore database

```bash
# Backup (salin juga sesekali ke laptop)
slonest exec -T postgres pg_dump -U slonest slonest | gzip > ~/app/slonest/backups/backup-$(date +%F).sql.gz

# Restore
gunzip -c ~/app/slonest/backups/backup-YYYY-MM-DD.sql.gz | slonest exec -T postgres psql -U slonest slonest
```

Backup di `~/app/slonest/backups/` ikut hilang jika folder `~/app/slonest` dihapus,
jadi simpan salinannya di tempat lain juga.

## Checklist hari demo

- [ ] `curl https://DOMAIN-KAMU/api/health` → `"status":"ok"`
- [ ] Smoke test `SEMUA LOLOS` (jalankan pagi hari sebelum demo)
- [ ] `slonest logs ollama-pull` menunjukkan model sudah terunduh
- [ ] Coba 3–5 HP sungguhan di WiFi lokasi: pairing → ketuk → foto → simpan → Buku Kenangan
- [ ] **Jangan** update / restart server selama demo berlangsung (semua sesi akan terputus)

## Kalau ada masalah

| Gejala | Cek |
|---|---|
| Situs tidak bisa dibuka / HTTPS gagal | A record domain sudah ke IP server? Port 80/443 terbuka? Opsi A: `slonest logs caddy`; Opsi B: `sudo nginx -t`, `sudo tail /var/log/nginx/error.log` |
| `/api/health` → `"database":"down"` | `slonest logs postgres`, `POSTGRES_PASSWORD` terisi? |
| Cerita selalu cerita cadangan | Model sudah terunduh? `slonest logs ollama` |
| HP Ibu & Anak tidak tersambung | Dibuka lewat `https://`? Kodenya 4 digit dari layar Ibu? |

## Menghapus Slonest dari server

```bash
slonest down -v          # ⚠️ menghapus database & semua kenangan — backup dulu
# Opsi B saja:
sudo rm /etc/nginx/sites-enabled/slonestapp.my.id.conf /etc/nginx/sites-available/slonestapp.my.id.conf
sudo systemctl reload nginx
# Terakhir:
rm -rf ~/app/slonest
```
