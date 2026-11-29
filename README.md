<div align="center">

<img src="public/images/logo-slonest.jpg" alt="Slonest" width="120" />

# 🦥 Slonest

**Slow the scroll, bring out their best.**

Jembatan transisi lembut **dua layar** untuk Ibu & anak usia 6–12 tahun.
Bukan pemblokir, bukan alarm. Ini ajakan hangat untuk menaruh HP dan kembali ke dunia nyata.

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

## ✨ Kenapa Slonest?

Aplikasi *parental control* biasanya penuh warna merah, ikon gembok, dan grafik pengawasan. Slonest sengaja tidak begitu. Kami memakai pendekatan **active parental mediation** dengan *Calm UI*:

- 🌉 **Jembatan, bukan hukuman.** Tidak ada layar blokir, warna darurat, atau kalimat perintah.
- 📱📱 **Dua peran, dua layar.** HP Ibu jadi remote yang empatik, HP Anak terasa seperti buku cerita.
- 🌑 **Tahu kapan harus mundur.** Saat anak tantrum, layar bisa menghilang total (*Mode Gelap*) supaya yang bicara adalah pelukan Ibu.
- 🔒 **Privasi dulu.** Deteksi benda jalan **di perangkat anak** (WebAssembly), cerita dibuat oleh LLM **lokal** via Ollama.

## 🔄 Alur 4 Fase

| | Fase | Apa yang terjadi |
|---|---|---|
| <img src="public/images/step_01_ketuk.png" width="80" /> | **1. Ketuk** | Ibu mengirim sapaan lembut ke HP anak. Anak boleh **nego** sekali (+2 menit) kalau Ibu mengizinkan. |
| <img src="public/images/step_02_reda.png" width="80" /> | **2. Reda** | Hitung mundur 1–3 menit yang menenangkan. Di belakang layar, model YOLO dimuat diam-diam. |
| <img src="public/images/step_03_beralih.png" width="80" /> | **3. Beralih** | Anak memotret benda nyata di sekitarnya. YOLOv8n mengenali bendanya, si kungkang menulis cerita mini tentang benda itu. |
| <img src="public/images/step_04_simpan.png" width="80" /> | **4. Simpan** | Cerita + foto masuk ke **Buku Kenangan**, lengkap dengan satu pertanyaan obrolan untuk Ibu & anak. |

Kapan saja Ibu bisa menekan **Mode Gelap Total**: layar anak langsung redup, semua timer berhenti.

## 🧠 Arsitektur

```mermaid
flowchart LR
  subgraph Ibu["📱 HP Ibu  /ibu"]
    I[Kontrol empatik]
  end
  subgraph Anak["📱 HP Anak  /anak"]
    A[Layar cerita]
    Y[YOLOv8n ONNX<br/>WASM di browser]
  end
  subgraph Server["🖥️ server.mjs  (Next.js + Socket.IO)"]
    R[(Room state<br/>in-memory)]
    API["/api/story"]
    MEM["/api/memories"]
    PUSH["/api/push/*"]
    DB[(SQLite<br/>node:sqlite)]
  end
  O[🦙 Ollama<br/>qwen2.5:3b]

  I <-- socket.io --> R
  A <-- socket.io --> R
  A --> Y
  A -- objectName --> API -- stream --> O
  A --> MEM --> DB
  I --> PUSH -. web push .-> A
```

**Yang menarik di balik layar:**

- **Room 4 digit.** Ibu membuat room, anak masuk dengan kode yang tampil di HP Ibu. Fase, timer nego, dan timer reda semuanya dikendalikan server lalu disiarkan ke kedua layar.
- **Deteksi tanpa NMS.** [`src/lib/yolo.js`](src/lib/yolo.js) hanya memindai baris skor kelas 5–83 dari tensor `[1, 84, 8400]` dan sengaja melewati kelas `person`, supaya tangan atau wajah anak tidak ikut terdeteksi. Label COCO diterjemahkan ke Bahasa Indonesia ([`coco-id.js`](src/lib/coco-id.js)).
- **Circuit breaker LLM.** [`/api/story`](src/app/api/story/route.js) men-*stream* jawaban Ollama. Kalau Ollama mati atau lebih dari 6 detik, cerita cadangan dikirim kata per kata, jadi anak tidak pernah melihat error.
- **Gagal dengan anggun.** Model YOLO tidak ada? Kamera ditolak? Aplikasi tetap jalan dengan deteksi simulasi.
- **PWA penuh.** Bisa di-*install*, punya shortcut Mode Ibu / Mode Anak, dan mendukung Web Push (VAPID).

## 🗺️ Halaman

| Rute | Fungsi |
|---|---|
| `/` | Pilih peran |
| `/app` | Launcher PWA (start URL) |
| `/ibu` | Mode Ibu: pairing, ketuk, pengaturan, mode gelap |
| `/anak` | Mode Anak: layar penuh tanpa distraksi |
| `/kenangan` | Buku Kenangan (galeri scrapbook) |
| `/simulasi` | Dua layar berdampingan di satu browser, untuk demo & testing |

## 🚀 Menjalankan

**Prasyarat:** Node.js **22.5+** (memakai `node:sqlite` bawaan), npm, dan opsional Docker untuk Ollama.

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

### Opsional: cerita dari LLM lokal

```powershell
docker compose up -d
```

```powershell
docker exec slonest-ollama ollama pull qwen2.5:3b
```

Tanpa Ollama, Slonest tetap memakai cerita cadangan bawaan.

### Opsional: deteksi benda sungguhan

Taruh model YOLOv8n hasil ekspor ONNX di `public/models/yolov8n.onnx`. Runtime WASM-nya sudah tersedia di `public/ort/`.

### Opsional: notifikasi push

```powershell
npx web-push generate-vapid-keys
```

Isi `NEXT_PUBLIC_VAPID_PUBLIC_KEY` dan `VAPID_PRIVATE_KEY` di `.env`.

> 📲 Kamera dan push notification butuh **HTTPS** (atau `localhost`). Untuk mencoba di HP sungguhan, pakai tunnel seperti ngrok atau Cloudflare Tunnel.

### Produksi

```powershell
npm run build
```

```powershell
$env:NODE_ENV='production'; node server.mjs
```

(`npm start` memakai sintaks env ala Unix, jadi di Windows jalankan perintah di atas.)

## ⚙️ Variabel Lingkungan

| Nama | Default | Keterangan |
|---|---|---|
| `PORT` | `3000` | Port server |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Alamat Ollama |
| `SQLITE_DB_PATH` | `./data/slonest.db` | Lokasi database Buku Kenangan |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | - | Kunci publik Web Push |
| `VAPID_PRIVATE_KEY` | - | Kunci privat Web Push |
| `VAPID_SUBJECT` | `mailto:hello@slonest.app` | Kontak VAPID |

## 📁 Struktur

```
server.mjs            Server HTTP + Socket.IO (state room, timer fase)
src/app/              Halaman App Router + API routes
src/components/       Layar Ibu, Anak, Mode Gelap, Buku Kenangan, dll.
src/lib/              YOLO, socket client, SQLite, push store, audio & haptik
public/ort/           Runtime ONNX WebAssembly
public/sw.js          Service worker (PWA + push)
desain.md             Spesifikasi desain UI/UX lengkap
```

## 🎨 Desain

Palet krem, hijau sage `#5E9A7A`, dan terakota lembut `#E66E45`. Font **Nunito** untuk anak dan **Plus Jakarta Sans** untuk Ibu. Animasi pelan dengan easing `cubic-bezier(0.22, 1, 0.36, 1)`, tanpa *shake*, *flash*, atau *confetti*. Detail lengkap ada di [`desain.md`](desain.md).

## ⚠️ Batasan yang Perlu Diketahui

- State room dan langganan push disimpan **di memori**, jadi hilang saat server restart. Hanya Buku Kenangan yang tersimpan di SQLite.
- Kode room 4 digit tanpa autentikasi. Cukup untuk demo, belum untuk produksi.

<div align="center">
<img src="public/images/sloth_waving_hero.webp" width="140" alt="" />

Dibuat dengan 💚 untuk keluarga Indonesia.
</div>
