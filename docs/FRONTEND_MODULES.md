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

Validasi terakhir yang terkonfirmasi sebelum perubahan guard BEI: GitHub Actions `Frontend CI` run #30 pada commit `d261fe2d722b178cc0ae01826aa59cdce466d962` berhasil menjalankan `npm ci` dan `npm run build`. Perubahan setelah commit tersebut wajib menunggu CI baru.

Frontend belum memiliki script lint, test runner, atau automated component test pada `package.json`. Pemeriksaan browser manual lintas route, akun dengan permission sesuai, tema terang/gelap, dan viewport mobile/tablet/desktop belum dikonfirmasi. PR tetap draft sampai pemeriksaan tersebut selesai.

Guard Dashboard BEI EOD menolak baris yang mengandung artefak marker merge-conflict pada nilai kolom dan menampilkan peringatan; ini perlindungan tampilan, bukan pengganti perbaikan file impor sumber.
