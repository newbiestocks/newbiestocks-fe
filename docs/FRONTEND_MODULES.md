# Modul tambahan NewbieStocks

Dokumen ini mencatat modul yang ditambahkan pada frontend dan batas integrasi backend yang ditemukan saat implementasi.

| Modul | Route | Integrasi | Status |
|---|---|---|---|
| Watchlist | `/watchlist` | `GET/POST/DELETE /api/v1/favorites` | Terhubung; backend mensyaratkan `favorite.manage`. |
| Trade Plan | `/trade-plan` | `GET /api/v1/market/sources`, `POST /api/v1/stocks/{symbol}/trading-plan` | Terhubung ke perhitungan ATR backend; tidak mengirim order. |
| Trading Journal | `/journal` | `GET /api/v1/portfolios`, `GET /api/v1/portfolios/{id}/transactions` | Tampilan riwayat ledger manual; bukan jurnal naratif/emosi transaksi. |
| Dividen & Pendapatan | `/dividends` | `GET /api/v1/portfolios/{id}/cash-entries` | Menampilkan entri DIVIDEND yang dicatat manual beserta referensi bukti. Bukan estimasi dividen emiten. |
| Alert & Notifikasi | `/notifications` | `/api/v1/notifications`, `/api/v1/notification-settings` | Riwayat dan pengaturan notifikasi dalam aplikasi; backend mensyaratkan `notification.manage`. |
| Corporate Action | `/corporate-actions` | Belum tersedia endpoint/ingestion aksi korporasi terstruktur | Halaman informasi batasan saja; tidak mengarang jadwal, cum/ex date, atau nilai. |

## Batasan dan pekerjaan lanjutan

- Hak akses tetap diverifikasi backend. Menu frontend bukan kontrol keamanan.
- Endpoint notifikasi dan favorites memiliki permission khusus; pengguna tanpa permission akan menerima 403 dari backend.
- Corporate Action memerlukan sumber resmi/berizin, provenance, skema event terstruktur (jenis aksi, issuer, announcement date, cum/ex/record/payment dates, ratio/cash value), importer tervalidasi, serta endpoint dengan user/market authorization. Belum ada provider atau data yang diaktifkan.
- Trading Journal saat ini adalah pembacaan transaksi ledger. Catatan alasan entry/exit, screenshot, tag setup, dan evaluasi belum didukung schema/backend.
- Dividen yang tampil hanya mutasi DIVIDEND manual di portofolio.
- Tidak ada real broker execution, provider berbayar, atau perubahan database pada pekerjaan frontend ini.

## Validasi

Build, lint, test, dan pemeriksaan browser belum dijalankan. Aturan repository mensyaratkan persetujuan eksplisit pengguna sebelum menjalankan test. Semua modul harus divalidasi pada akun dengan permission sesuai dan pada tema terang/gelap serta viewport mobile/desktop sebelum merge.
