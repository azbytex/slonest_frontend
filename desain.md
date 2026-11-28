# Dokumen Spesifikasi Desain UI/UX — Slonest PWA

**Nama Produk:** Slonest (Web App Anti-Doomscrolling Berbasis Komunikasi Emosional)  
**Target Pengguna:** Ibu & Anak (Usia 6–12 Tahun)  
**Target Ajang:** Techcomfest 2027 — Sub-Tema 3: *Smart Lifestyle & Digital Wellbeing* (SDG 3)  
**Platform:** Progressive Web App (PWA) — Next.js App Router + Tailwind CSS + Socket.IO  

---

## 1. Filosofi Desain & Identitas Visual

Desain **Slonest** dibangun untuk menerjemahkan pendekatan *active parental mediation* menjadi antarmuka yang tenang, hangat, dan tidak menghakimi (*Calm UI*). Aplikasi ini secara sadar menolak pola desain aplikasi *parental control* konvensional yang penuh warna merah, ikon gembok, maupun grafik pengawasan.

### 1.1 Empat Prinsip Inti
1. **Jembatan, Bukan Hukuman:** Tidak ada layar blokir, warna merah darurat (`#FF0000`), bunyi alarm keras, atau kalimat bernada perintah. Semua sinyal jeda disampaikan secara lembut.
2. **Kontras Peran 2 Layar:**
   - **Mode Ibu (`/ibu`):** Ergonomis untuk penggunaan satu tangan (*thumb-zone*), ringkas, cepat dipahami, dan fokus pada kendali empatik.
   - **Mode Anak (`/anak`):** Layar penuh tanpa distraksi (*zero chrome*), terasa seperti buku cerita interaktif, dengan elemen visual besar yang ramah jari anak usia 6–12 tahun.
3. **Menghormati Batas Teknologi:** Saat emosi anak memuncak (tantrum), antarmuka harus berani menghilang total (*Mode Gelap Total*) agar interaksi kembali ke pelukan dan kehadiran fisik ibu.
4. **Konsisten dengan Landing Page:** Menurunkan langsung identitas visual landing page **Slonest**—palet hangat krem/hijau sage/terakota lembut, sudut membulat organik, serta karakter maskot kungkang (*sloth*).

## 2. Sistem Desain (*Design Tokens*)

### 2.1 Palet Warna
- `surface-base`: `#F9FAF8`
- `surface-card`: `#FFFFFF`
- `surface-sky`: `#DCEEF8`
- `accent-ketuk`: `#E66E45`
- `accent-ketuk-hover`: `#D45D35`
- `accent-tenang`: `#5E9A7A`
- `accent-tenang-soft`: `#DFF0E5`
- `text-primary`: `#1F2933`
- `text-secondary`: `#52606D`
- `text-muted`: `#8294A5`
- `border-soft`: `#E4EAE6`
- `emergency-dark`: `#121518`
- `emergency-surface`: `#1E242B`

### 2.2 Tipografi
- **Display / Ramah Anak / Cerita / Timer**: `Nunito` (600, 700, 800)
- **UI & Kontrol Ibu**: `Plus Jakarta Sans` (500, 600, 700)

### 2.3 Prinsip Animasi & Gerak
- **Kurva Easing**: `cubic-bezier(0.22, 1, 0.36, 1)` (`ease-out` melambat halus)
- **Durasi**: `400ms–800ms`
- **Larangan Gerak**: Tidak ada *shake*, *flash/blink*, *bounce* cepat, atau *confetti* berlebihan.

