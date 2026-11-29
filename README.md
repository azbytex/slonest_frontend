<div align="center">

<img src="public/icons/icon-512.png" alt="Slonest" width="120" />

# Slonest

**Slow the scroll, bring out their best.**

Aplikasi web dua layar untuk Ibu dan anak usia 6–12 tahun. Ibu mengirim ajakan jeda dari HP-nya, lalu HP anak menuntun anak menaruh HP dan mencari benda di sekitarnya.

![Next.js](https://img.shields.io/badge/Next.js-15-000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socketdotio)
![Tailwind](https://img.shields.io/badge/Tailwind-3-38BDF8?logo=tailwindcss&logoColor=fff)
![ONNX](https://img.shields.io/badge/YOLOv8n-ONNX%20Web-005CED?logo=onnx)
![Ollama](https://img.shields.io/badge/Ollama-qwen2.5%3A3b-000?logo=ollama)
![PWA](https://img.shields.io/badge/PWA-ready-5E9A7A)

*Techcomfest 2027 · Sub-Tema 3: Smart Lifestyle & Digital Wellbeing (SDG 3)*

<img src="public/images/simulasi_dual_phone_hd.png" alt="Simulasi dua layar Ibu dan Anak" width="720" />

</div>

---

## Latar Belakang

Aplikasi *parental control* pada umumnya memakai warna merah, ikon gembok, dan grafik pengawasan. Slonest memakai pendekatan *active parental mediation* dengan tampilan yang tenang:

- **Tanpa hukuman.** Slonest tidak menampilkan layar blokir, warna darurat, bunyi alarm, atau kalimat perintah.
- **Dua peran.** Ibu memegang kendali dari `/ibu` dengan satu tangan. Anak melihat `/anak` sebagai layar penuh yang mirip buku cerita.
- **Mode Gelap Total.** Saat anak tantrum, Ibu bisa meredupkan layar anak sepenuhnya dan menghentikan semua timer.
- **Data tetap di rumah.** Browser anak menjalankan deteksi benda lewat WebAssembly. Ollama di server lokal menulis ceritanya.

## Alur 4 Fase

| | Fase | Yang terjadi |
|---|---|---|
| <img src="public/images/step_01_ketuk.png" width="80" /> | **1. Ketuk** | Ibu mengirim sapaan ke HP anak. Kalau Ibu mengizinkan, anak boleh nego satu kali untuk tambahan 2 menit. |
| <img src="public/images/step_02_reda.png" width="80" /> | **2. Reda** | Anak melihat hitung mundur 1–3 menit. Selama itu aplikasi memuat model YOLO di latar belakang. |
| <img src="public/images/step_03_beralih.png" width="80" /> | **3. Beralih** | Anak memotret benda di sekitarnya. YOLOv8n mengenali bendanya, lalu si kungkang menulis cerita pendek tentang benda itu. |
| <img src="public/images/step_04_simpan.png" width="80" /> | **4. Simpan** | Anak menyimpan cerita dan foto ke **Buku Kenangan**, bersama satu pertanyaan untuk dibahas berdua dengan Ibu. |

## Arsitektur

```mermaid
flowchart LR
  subgraph Ibu["HP Ibu  /ibu"]
    I[Kontrol Ibu]
  end
  subgraph Anak["HP Anak  /anak"]
    A[Layar cerita]
    Y[YOLOv8n ONNX<br/>WASM di browser]
  end
  subgraph Server["server.mjs  (Next.js + Socket.IO)"]
    R[(Room state<br/>in-memory)]
    API["/api/story"]
    MEM["/api/memories"]
    PUSH["/api/push/*"]
    DB[(PostgreSQL<br/>pg)]
  end
  O[Ollama<br/>qwen2.5:3b]

  I <-- socket.io --> R
  A <-- socket.io --> R
  A --> Y
  A -- objectName --> API -- stream --> O
  A --> MEM --> DB
  I --> PUSH -. web push .-> A
```

Detail teknis:

- **Room 4 digit.** Ibu membuat room dan anak masuk dengan kode yang tampil di HP Ibu. Server memegang fase, timer nego, dan timer reda, lalu mengirim state terbaru ke kedua layar.
- **Deteksi tanpa NMS.** [`src/lib/yolo.js`](src/lib/yolo.js) memindai baris skor kelas 5–83 dari tensor `[1, 84, 8400]` dan melewati kelas `person` supaya tangan atau wajah anak tidak terdeteksi. [`coco-id.js`](src/lib/coco-id.js) menerjemahkan label COCO ke Bahasa Indonesia.
- **Batas waktu LLM 6 detik.** [`/api/story`](src/app/api/story/route.js) mengalirkan jawaban Ollama ke anak. Kalau Ollama mati atau melewati 6 detik, server mengirim cerita cadangan kata per kata, jadi anak tidak melihat pesan error.
- **Cadangan deteksi.** Kalau file model tidak ada atau anak menolak izin kamera, aplikasi memakai deteksi simulasi.
- **PWA.** Pengguna bisa memasang Slonest di layar utama, membuka shortcut Mode Ibu atau Mode Anak, dan menerima Web Push (VAPID).

## Halaman

| Rute | Fungsi |
|---|---|
| `/` | Pilih peran |
| `/app` | Launcher PWA (start URL) |
| `/ibu` | Mode Ibu: pairing, ketuk, pengaturan, mode gelap |
| `/anak` | Mode Anak: layar penuh tanpa distraksi |
| `/kenangan` | Buku Kenangan (galeri scrapbook) |
| `/simulasi` | Dua layar berdampingan di satu browser untuk demo dan testing |

## Menjalankan

**Prasyarat:** Node.js **20+**, npm, PostgreSQL (atau Docker untuk menjalankan PostgreSQL dan Ollama sekaligus).

```powershell
npm install
```

```powershell
Copy-Item .env.example .env
```

```powershell
npm run dev
```

Buka http://localhost:3000/simulasi untuk mencoba kedua layar sekaligus.

### Database PostgreSQL & LLM lokal (Docker)

```powershell
docker compose up -d
```

Perintah di atas menjalankan **PostgreSQL 16** (`slonest-postgres` di port `5432`) dan **Ollama** (`slonest-ollama` di port `11434`).

Untuk mengaktifkan cerita dari LLM lokal (opsional):

```powershell
docker exec slonest-ollama ollama pull qwen2.5:3b
```

Tanpa Ollama, Slonest memakai cerita cadangan bawaan.

### Deteksi benda dengan model asli (opsional)

Simpan hasil ekspor ONNX dari YOLOv8n di `public/models/yolov8n.onnx`. Runtime WASM sudah ada di `public/ort/`.

### Notifikasi push (opsional)

```powershell
npx web-push generate-vapid-keys
```

Isi `NEXT_PUBLIC_VAPID_PUBLIC_KEY` dan `VAPID_PRIVATE_KEY` di `.env`.

> Browser hanya mengizinkan kamera dan push notification lewat **HTTPS** atau `localhost`. Untuk mencoba di HP, pakai tunnel seperti ngrok atau Cloudflare Tunnel.

### Produksi

```powershell
npm run build
```

```powershell
$env:NODE_ENV='production'; node server.mjs
```

`npm start` menulis variabel lingkungan dengan sintaks Unix. Di Windows, pakai perintah di atas.

## Variabel Lingkungan

| Nama | Default | Keterangan |
|---|---|---|
| `PORT` | `3000` | Port server |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Alamat Ollama |
| `DATABASE_URL` | `postgresql://slonest:slonest@localhost:5432/slonest` | Connection string PostgreSQL Buku Kenangan |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | - | Kunci publik Web Push |
| `VAPID_PRIVATE_KEY` | - | Kunci privat Web Push |
| `VAPID_SUBJECT` | `mailto:hello@slonest.app` | Kontak VAPID |

## Struktur

```
server.mjs            Server HTTP + Socket.IO (state room, timer fase)
src/app/              Halaman App Router + API routes
src/components/       Layar Ibu, Anak, Mode Gelap, Buku Kenangan, dll.
src/lib/              YOLO, socket client, PostgreSQL, push store, audio & haptik
public/ort/           Runtime ONNX WebAssembly
public/sw.js          Service worker (PWA + push)
desain.md             Spesifikasi desain UI/UX lengkap
```

## Desain

Palet krem, hijau sage `#5E9A7A`, dan terakota `#E66E45`. Layar anak memakai **Nunito**, layar Ibu memakai **Plus Jakarta Sans**. Animasi berjalan 400–800 ms dengan easing `cubic-bezier(0.22, 1, 0.36, 1)`, tanpa efek *shake*, *flash*, atau *confetti*. Spesifikasi lengkap ada di [`desain.md`](desain.md).

## Batasan

- Server menyimpan state room dan langganan push di memori, jadi keduanya hilang saat server restart. Buku Kenangan tersimpan di PostgreSQL.
- Kode room 4 digit belum memakai autentikasi. Kode ini cukup untuk demo, tapi belum aman untuk produksi.

<div align="center">
<img src="public/images/sloth_waving_hero.webp" width="140" alt="" />
</div>
