# Telemedicine Chat System — Hybrid Client-Server & WebSocket Architecture

Purwarupa sistem penelitian skripsi:

> **"Implementasi Aplikasi Chat Telemedicine untuk Konsultasi Kesehatan Menggunakan Arsitektur Jaringan Hybrid Berbasis Client-Server dan WebSocket"**

---

## 1. Ringkasan Arsitektur

Sistem membandingkan dua mode komunikasi konsultasi kesehatan (1 Dokter ↔ 1 Pasien) secara terkontrol:

| Komponen | Mode A — Hybrid (`CHAT_MODE=hybrid`) | Mode B — WebSocket Only (`CHAT_MODE=websocket_only`) |
|---|---|---|
| **Namespace Socket.IO** | `/hybrid` (Blok 2) | `/ws-only` (Blok 3) |
| **Pengiriman Pesan Real-Time** | Socket.IO (`message:send`, `message:new`, `message:ack`, `message:received`) | Socket.IO (`message:send`, `message:new`, `message:ack`, `message:received`) |
| **Persistensi Pesan** | PostgreSQL (sebelum ACK dikirim ke pengirim) | PostgreSQL (untuk evaluasi konsistensi penelitian) |
| **Pemulihan Setelah Reconnect** | **Aktif** — mengambil pesan tertinggal melalui REST API (`GET /api/v1/conversations/:id/messages/sync?after_sequence=...`) | **Nonaktif** — tidak memanggil REST sync; pesan yang terlewat selama offline tidak dipulihkan otomatis |
| **Idempotensi & Urutan** | UUID (`client_message_id`) + `sequence_number` atomik per percakapan | UUID (`client_message_id`) + `sequence_number` atomik per percakapan |
| **Instrumentasi Penelitian** | Log JSON terstruktur di `experiment_logs` | Log JSON terstruktur di `experiment_logs` |

---

## 2. Struktur Direktori

```
telemedicine-chat/
├── backend/
│   ├── config/          # Konfigurasi env, Prisma client, OpenAPI/Swagger
│   ├── controllers/     # Controller REST API
│   ├── experiment/      # Structured JSON logger & metrics calculator (K, Violations, Recovery Time)
│   ├── middleware/      # JWT auth, RBAC, Zod validation, error handler
│   ├── prisma/          # Schema PostgreSQL, migrasi Prisma, seed data fiktif
│   ├── repositories/    # Akses database terisolasi & transaksi atomik
│   ├── routes/          # Definisi endpoint /api/v1/*
│   ├── services/        # Business logic & mode isolation
│   ├── tests/           # Unit tests (Argon2id, log sanitization, metrics, Swagger)
│   ├── websocket/       # Blok 2 (/hybrid) & Blok 3 (/ws-only) Socket.IO handlers
│   ├── apiServer.js     # Entrypoint Blok 1 (REST API)
│   ├── wsServer.js      # Entrypoint Blok 2 & 3 (WebSocket Service)
│   └── devServer.js     # Entrypoint gabungan untuk pengembangan lokal
├── frontend/
│   └── src/
│       ├── assets/
│       ├── components/  # ChatRoomView, StatCard, Badge, Modal
│       ├── context/     # AuthContext, ToastContext
│       ├── hooks/       # useTelemedChat (Hybrid sync vs WS-Only isolation)
│       ├── layouts/     # Responsive role-based Sidebar & Navbar
│       ├── pages/       # Public, Admin (incl. Research Dashboard), Doctor, Patient
│       ├── routes/      # ProtectedRoute & RBAC redirect
│       └── services/    # Axios client (in-memory JWT + cookie refresh) & deviceId
├── nginx/               # Reverse proxy HTTPS/WSS + auto self-signed SSL entrypoint
├── simulator/           # Skrip simulasi Node.js terpisah (7 skenario uji + laporan)
├── docker-compose.yml   # Orkestrasi 5 layanan (postgres, rest-api, websocket-service, frontend, nginx)
└── .env.example
```

---

## 3. Menjalankan dengan Docker Compose (Produksi / VPS)

1. Salin berkas konfigurasi environment:
   ```bash
   cp .env.example .env
   ```
   Sesuaikan kredensial PostgreSQL dan secret JWT di `.env`.

2. Jalankan seluruh layanan (PostgreSQL, REST API, WebSocket Service, Frontend, Nginx HTTPS/WSS):
   ```bash
   docker compose up -d --build
   ```
   Container `rest-api` otomatis menjalankan `npx prisma migrate deploy` dan `node prisma/seed.js` saat startup.

3. Akses aplikasi:
   - **Web App (HTTPS/WSS)**: `https://localhost` (terima self-signed certificate pada browser untuk pengujian lokal)
   - **Swagger / OpenAPI Docs**: `https://localhost/api-docs`

---

## 4. Akun Uji Penelitian (Data Fiktif)

Semua pengguna bawaan menggunakan kata sandi `TelemedResearch!2026` (di-hash dengan Argon2id):

| Peran | Email |
|---|---|
| **Admin / Peneliti** | `admin@telemed-research.local` |
| **Dokter 1** | `doctor1@telemed-research.local` |
| **Dokter 2** | `doctor2@telemed-research.local` |
| **Dokter 3** | `doctor3@telemed-research.local` |
| **Pasien 1** | `patient1@telemed-research.local` |
| **Pasien 2** | `patient2@telemed-research.local` |

> **Catatan Data DEMO:** Seed awal menyertakan sepasang eksperimen bertanda `isDemo: true` (`[DEMO] Baseline ...`) agar grafik Research Dashboard langsung terisi untuk demonstrasi, dan dapat difilter keluar dari data penelitian sesungguhnya.

---

## 5. Menjalankan Simulator Penelitian

Pastikan layanan backend sudah berjalan, lalu jalankan skrip simulasi dari direktori `simulator/`:

```bash
cd simulator
npm install

# Jalankan seluruh 7 skenario pada mode Hybrid dan WebSocket Only secara berurutan:
node index.js --compare --scenario all --api-url https://localhost/api/v1 --ws-url https://localhost

# Atau uji skenario tertentu (misal Skenario 4: Client Offline Recovery):
node index.js --compare --scenario 4 --messages 8 --offline-ms 2500

# Simulasi restart container WebSocket pada Skenario 6:
node index.js --compare --scenario 6 --restart-cmd "docker compose restart websocket-service"
```

Laporan hasil simulasi otomatis tersimpan di `simulator/reports/` dalam format `.json` dan `.md`.

---

## 6. Menjalankan Pengujian Backend & Pengembangan Lokal

```bash
# Backend tests (Argon2id, log redaction, metrics calculation, OpenAPI spec)
cd backend
npm install
npm test

# Frontend build verification
cd ../frontend
npm install
npm run build
```

---

## 7. Spesifikasi Event Socket.IO

- **Namespace Hybrid**: `/hybrid`
- **Namespace WebSocket Only**: `/ws-only`

Event yang diimplementasikan:
- `connection:authenticate` -> `connection:authenticated`
- `message:send` -> `message:ack` (dengan Socket.IO ACK callback setelah tersimpan di PostgreSQL) + `message:new`
- `message:received` (receipt per `device_id`)
- `connection:ping` -> `connection:pong`
- `connection:reconnected`
- `connection:error`

---

## 8. Metrik Evaluasi Skripsi

1. **Consistency ($K$)**:
   $$K = \frac{\text{Jumlah pesan identik pada pengirim, penerima, dan database}}{\text{Jumlah pesan unik yang dikirim}} \times 100\%$$
   Memisahkan pesan tertunda saat offline vs pesan yang gagal pulih setelah reconnect.
2. **Message Order**:
   Menghitung pelanggaran urutan (*out-of-order*, *duplicate*, *missing sequence*, dan *late delivery*).
3. **Recovery Time**:
   $$\text{Recovery Time} = t_{\text{recovery\_completed}} - t_{\text{disruption}}$$
   Diukur menggunakan timestamp server yang konsisten.
