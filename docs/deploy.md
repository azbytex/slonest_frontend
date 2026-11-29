# Deploy Slonest ke Server Pribadi

Panduan ini menjalankan semuanya di **satu server** dengan Docker:

| Layanan | Fungsi | Terbuka ke internet? |
|---|---|---|
| `caddy` | HTTPS otomatis (Let's Encrypt) + reverse proxy | Ya, port 80 & 443 |
| `app` | Aplikasi Slonest (Next.js + Socket.IO) | Tidak, hanya lewat Caddy |
| `postgres` | Database Buku Kenangan | Tidak |
| `ollama` | AI cerita (`qwen2.5:3b`, CPU) | Tidak |

Spesifikasi yang sudah diperhitungkan: **disk 100 GB, RAM 8 GB, tanpa GPU**.
Perkiraan pemakaian RAM: Ollama ~3–4 GB, aplikasi ~0,5–1 GB, PostgreSQL ~0,5 GB, Caddy ~0,1 GB.

> **Server sudah punya Nginx untuk website lain?** (mis. VPS Hostinger `slonestapp.my.id`)
> Jangan matikan Nginx — ikuti **[Opsi B: pakai Nginx yang sudah ada](#opsi-b-pakai-nginx-yang-sudah-ada)**
> di bawah. Langkah 0–3 tetap sama, hanya langkah 4 yang berbeda.

---

## 0. Yang harus disiapkan dulu

1. **Server Linux** (disarankan Ubuntu 22.04 / 24.04) yang bisa diakses lewat SSH.
2. **Domain** (mis. `slonest.namadomain.id`) dengan **A record mengarah ke IP publik server**.
   HTTPS wajib: tanpa HTTPS, kamera dan notifikasi tidak jalan di HP.
3. Port **80 dan 443** terbuka di firewall penyedia server.

## 1. Install Docker (sekali saja)

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER   # lalu logout & login lagi
docker compose version          # pastikan muncul versinya
```

## 2. Firewall & swap (sekali saja)

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable

# Swap 4 GB sebagai cadangan RAM agar tidak crash saat ramai
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 3. Ambil kode & isi konfigurasi

```bash
git clone https://github.com/azbytex/slonest_frontend.git slonest
cd slonest
cp deploy/.env.production.example deploy/.env.production
nano deploy/.env.production
```

Isi minimal:

- `DOMAIN` — domain dari langkah 0
- `POSTGRES_PASSWORD` — buat dengan `openssl rand -hex 24`

`deploy/.env.production` berisi rahasia dan sudah diabaikan git. Jangan di-commit.

## 4. Jalankan

```bash
docker compose -f docker-compose.prod.yml --env-file deploy/.env.production up -d --build
```

Build pertama memakan beberapa menit. Model AI (~2 GB) diunduh otomatis oleh
layanan `ollama-pull`; pantau dengan:

```bash
docker compose -f docker-compose.prod.yml --env-file deploy/.env.production logs -f ollama-pull
```

Selama model belum selesai diunduh, aplikasi tetap jalan dan memakai cerita cadangan.

## 5. Cek

```bash
docker compose -f docker-compose.prod.yml --env-file deploy/.env.production ps
curl https://DOMAIN-KAMU/api/health
# {"status":"ok","database":"ok",...}
```

Lalu dari laptop (folder project), jalankan smoke test ke server:

```bash
BASE_URL=https://DOMAIN-KAMU npm run test:smoke -w slonest-pwa
```

Semua harus `PASS`. Data tes otomatis dihapus.

---

## Opsi B: pakai Nginx yang sudah ada

Untuk server yang sudah menjalankan Nginx (website lain tetap jalan). Caddy tidak
dipakai; Nginx yang menangani HTTPS lewat Certbot dan meneruskan ke Slonest.

**1. Cek port 3000 belum dipakai aplikasi lain**

```bash
sudo ss -ltnp | grep :3000
```

Kalau ada isinya, isi `APP_HOST_PORT` dengan port lain (mis. `3100`) di
`deploy/.env.production`, dan ganti `proxy_pass http://127.0.0.1:3000` di
`deploy/nginx/slonestapp.my.id.conf` dengan port yang sama.

**2. Jalankan Slonest (tanpa Caddy)**

```bash
docker compose -f docker-compose.prod.yml -f deploy/docker-compose.nginx.yml \
  --env-file deploy/.env.production up -d --build
curl http://127.0.0.1:3000/api/health   # harus {"status":"ok",...}
```

Aplikasi hanya terbuka di `127.0.0.1` (dalam server), tidak langsung ke internet.

**3. Pasang site Nginx**

```bash
sudo cp deploy/nginx/slonestapp.my.id.conf /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/slonestapp.my.id.conf /etc/nginx/sites-enabled/
sudo nginx -t                    # WAJIB "syntax is ok" sebelum lanjut
sudo systemctl reload nginx      # reload, bukan restart: website lain tidak terputus
```

Kalau `nginx -t` gagal, **jangan reload**. Hapus link-nya
(`sudo rm /etc/nginx/sites-enabled/slonestapp.my.id.conf`) lalu kirim pesan error-nya.

**4. HTTPS dengan Certbot**

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d slonestapp.my.id --redirect
```

Certbot menambahkan HTTPS ke site Slonest saja dan memperpanjang sertifikat otomatis.

**5. Cek dari luar**

```bash
curl https://slonestapp.my.id/api/health
```

Perintah `docker compose` lain di panduan ini (logs, update, backup) untuk Opsi B
cukup ditambah `-f deploy/docker-compose.nginx.yml` setelah `-f docker-compose.prod.yml`.

---

## Checklist hari demo

- [ ] `curl https://DOMAIN-KAMU/api/health` → `"status":"ok"`
- [ ] Smoke test `SEMUA LOLOS` (jalankan pagi hari sebelum demo)
- [ ] `docker compose ... logs ollama-pull` menunjukkan model sudah terunduh
- [ ] Coba 3–5 HP sungguhan di WiFi lokasi: pairing → ketuk → foto → simpan → Buku Kenangan
- [ ] **Jangan** update / restart server selama demo berlangsung (semua sesi akan terputus)

## Update aplikasi (di luar jam demo)

```bash
cd slonest
git pull
docker compose -f docker-compose.prod.yml --env-file deploy/.env.production up -d --build app
```

## Backup & restore database

```bash
# Backup (simpan file .sql.gz di tempat lain, mis. laptop)
docker compose -f docker-compose.prod.yml --env-file deploy/.env.production exec -T postgres \
  pg_dump -U slonest slonest | gzip > backup-$(date +%F).sql.gz

# Restore
gunzip -c backup-YYYY-MM-DD.sql.gz | docker compose -f docker-compose.prod.yml \
  --env-file deploy/.env.production exec -T postgres psql -U slonest slonest
```

## Kalau ada masalah

| Gejala | Cek |
|---|---|
| Situs tidak bisa dibuka / HTTPS gagal | A record domain sudah ke IP server? Port 80/443 terbuka? `docker compose ... logs caddy` |
| `/api/health` → `"database":"down"` | `docker compose ... logs postgres`, `POSTGRES_PASSWORD` terisi? |
| Cerita selalu cerita cadangan | Model sudah terunduh? `docker compose ... logs ollama` |
| HP Ibu & Anak tidak tersambung | Pastikan dibuka lewat `https://` dan kodenya 4 digit dari layar Ibu |

Log aplikasi: `docker compose -f docker-compose.prod.yml --env-file deploy/.env.production logs -f app`
