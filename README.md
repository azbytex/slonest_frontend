<div align="center">

<img src="apps/frontend/public/icons/icon-512.png" alt="Slonest Logo" width="100" />

# Slonest

### Slow the scroll, bring out their best.

**A healthier digital habit starts with a meaningful pause.**

Slonest adalah aplikasi digital wellbeing yang menghubungkan Ibu dan anak melalui pengalaman interaktif untuk mengubah waktu layar menjadi kesempatan bereksplorasi di dunia nyata.

<br />

<a href="https://slonestfrontend-production.up.railway.app/"><strong>Explore Live Demo →</strong></a>

<br />

**TECHCOMFEST 2027**

*Sub-Tema 3 · Smart Lifestyle & Digital Wellbeing · SDG 3*

<img src="apps/frontend/public/images/mockup_triple_phone.png" alt="Slonest Dual Phone Showcase" width="850" />

![Next.js](https://img.shields.io/badge/Next.js-15-111111?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=111111)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-111111?logo=socketdotio)
![YOLOv8n](https://img.shields.io/badge/YOLOv8n-ONNX-005CED)
![PWA](https://img.shields.io/badge/PWA-Ready-5E9A7A)

</div>

---

## About the Project

Di tengah meningkatnya penggunaan perangkat digital, anak membutuhkan lebih dari sekadar pembatasan waktu layar. Mereka juga membutuhkan pendampingan untuk membangun kebiasaan digital yang lebih seimbang.

**Slonest** mengusung pendekatan *Active Parental Mediation* dengan menghadirkan pengalaman jeda yang tidak bersifat memaksa. Melalui kolaborasi dua perangkat, Ibu dapat mengajak anak meninggalkan layar sejenak dan menemukan pengalaman baru di lingkungan sekitarnya.


## How It Works

Empat fase sederhana yang mengubah waktu layar menjadi pengalaman eksplorasi dunia nyata.

<table width="100%" cellpadding="16" cellspacing="0">
  <thead>
    <tr>
      <th width="155" align="center">THE JOURNEY</th>
      <th align="left">EXPERIENCE</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center" valign="middle">
        <img src="apps/frontend/public/images/step_01_ketuk.png" width="100" alt="Ketuk" />
        <br />
        <strong>01 · KETUK</strong>
      </td>
      <td valign="middle">
        <strong>The Invitation</strong>
        <br /><br />
        Ibu mengirim ajakan jeda ke perangkat anak secara real-time. Anak dapat merespons dan, jika diizinkan, meminta tambahan waktu satu kali.
      </td>
    </tr>
    <tr>
      <td align="center" valign="middle">
        <img src="apps/frontend/public/images/step_02_reda.png" width="100" alt="Reda" />
        <br />
        <strong>02 · REDA</strong>
      </td>
      <td valign="middle">
        <strong>The Transition</strong>
        <br /><br />
        Hitung mundur memberikan waktu bagi anak untuk bersiap meninggalkan aktivitas digital dengan transisi yang lebih tenang.
      </td>
    </tr>
    <tr>
      <td align="center" valign="middle">
        <img src="apps/frontend/public/images/step_03_beralih.png" width="100" alt="Beralih" />
        <br />
        <strong>03 · BERALIH</strong>
      </td>
      <td valign="middle">
        <strong>The Exploration</strong>
        <br /><br />
        Anak memotret benda di sekitarnya. YOLOv8n mengenali objek, kemudian AI mengubahnya menjadi cerita interaktif.
      </td>
    </tr>
    <tr>
      <td align="center" valign="middle">
        <img src="apps/frontend/public/images/step_04_simpan.png" width="100" alt="Simpan" />
        <br />
        <strong>04 · SIMPAN</strong>
      </td>
      <td valign="middle">
        <strong>The Memory</strong>
        <br /><br />
        Foto dan cerita disimpan dalam Buku Kenangan, dilengkapi pertanyaan reflektif untuk membangun interaksi bersama Ibu.
      </td>
    </tr>
  </tbody>
</table>


## Key Features

| Fitur | Deskripsi |
|---|---|
| **Dual Screen Experience** | Menghubungkan perangkat Ibu dan anak secara real-time. |
| **Smart Object Detection** | Mengenali benda di sekitar menggunakan YOLOv8n langsung di browser. |
| **AI Storytelling** | Mengubah objek yang ditemukan menjadi cerita pendek menggunakan Qwen 2.5. |
| **Digital Wellbeing Control** | Mengatur waktu jeda, negosiasi tambahan waktu, dan Mode Gelap Total. |
| **Memory Book** | Menyimpan foto, cerita, dan pertanyaan reflektif. |
| **Progressive Web App** | Mendukung instalasi aplikasi dan notifikasi web push. |

## Technology Stack

<table width="100%">
  <tbody>
    <tr>
      <td width="30%"><strong>Frontend</strong></td>
      <td>Next.js 15, React 19, Tailwind CSS 3</td>
    </tr>
    <tr>
      <td><strong>Real-time</strong></td>
      <td>Socket.IO 4</td>
    </tr>
    <tr>
      <td><strong>Computer Vision</strong></td>
      <td>YOLOv8n, ONNX Runtime Web, WebAssembly</td>
    </tr>
    <tr>
      <td><strong>Artificial Intelligence</strong></td>
      <td>Ollama, Qwen 2.5:3b</td>
    </tr>
    <tr>
      <td><strong>Database</strong></td>
      <td>PostgreSQL 16</td>
    </tr>
    <tr>
      <td><strong>Application</strong></td>
      <td>PWA, Web Push, VAPID</td>
    </tr>
  </tbody>
</table>

## Repository Structure

This repository is a monorepo (npm workspaces + Turborepo):

| Workspace | Description |
|---|---|
| [`apps/frontend`](apps/frontend) | Next.js PWA: landing page, Parent & Child modes, `/simulasi`, Memory Book |
| [`apps/backend`](apps/backend) | Fastify + Socket.IO + PostgreSQL (Drizzle) API |
| [`apps/ai`](apps/ai) | FastAPI story service (Ollama Qwen 2.5) and YOLOv8n ONNX export |
| [`packages/contracts`](packages/contracts) | Shared Socket.IO event contracts |

See [docs/monorepo.md](docs/monorepo.md) for the full workspace guide.

## Getting Started

### Requirements

- Node.js 22.12+
- npm
- Docker (optional, for PostgreSQL and Ollama)
- Python 3.12+ and [uv](https://docs.astral.sh/uv/) (only for `apps/ai`)

**1. Clone the repository**

```bash
git clone <repository-url>
cd slonest
```

**2. Install dependencies**

```bash
npm install
```

**3. Configure environment**

```powershell
Copy-Item apps/frontend/.env.example apps/frontend/.env
```

**4. Start supporting services**

```bash
docker compose up -d
```

**5. Run the application**

```bash
npm run dev:frontend
```

Open `http://localhost:3000/simulasi` to experience both Parent and Child modes in one browser.

---

<div align="center">

<img src="apps/frontend/public/images/sloth_waving_hero.webp" alt="Slonest Mascot" width="120" />

### A little pause. A bigger connection.

**Slonest**

*Because the best moments happen beyond the screen.*

<a href="https://slonestfrontend-production.up.railway.app/"><strong>Visit Slonest Live Demo →</strong></a>

</div>
