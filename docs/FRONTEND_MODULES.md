# Modul tambahan NewbieStocks

Dokumen ini mencatat modul yang ditambahkan pada frontend dan batas integrasi backend yang ditemukan saat implementasi.

| Modul | Route | Integrasi | Status |
|---|---|---|---|
| Watchlist | `/watchlist` | `GET/POST/DELETE /api/v1/favorites` | Terhubung; backend mensyaratkan `favorite.manage`. |
| Trade Plan | `/trade-plan` | `GET /api/v1/market/sources`, `POST /api/v1/stocks/{symbol}/trading-plan` | Terhubung ke perhitungan ATR backend; tidak mengirim order. |
| Trading Journal | `/journal` | `GET /api/v1/portfolios/{id}/journal`, `PUT/DELETE /api/v1/portfolios/{id}/transactions/{transaction_id}/journal` | Riwayat transaksi plus catatan thesis, setup, eksekusi, emosi, pelajaran, dan tag yang tersimpan per transaksi. |
| Dividen & Pendapatan | `/dividends` | `GET /api/v1/portfolios/{id}/cash-entries`, `GET /api/v1/calendar` | Rekap dividen tunai manual dan peristiwa dividen dari kalender impor, dengan provenance. Bukan proyeksi atau feed dividen lengkap. |
| Alert & Notifikasi | `/notifications` | `/api/v1/notifications`, `/api/v1/notification-settings` | Riwayat dan pengaturan notifikasi dalam aplikasi; backend mensyaratkan `notification.manage`. |
| Corporate Action | `/corporate-actions` | `GET /api/v1/calendar` | Menampilkan subset peristiwa kalender impor yang cocok dengan kata kunci aksi korporasi, kategori, rentang tanggal, dan tautan provenance; bukan feed aksi korporasi lengkap. |

## Integritas tampilan dan batasan data

- Dashboard menolak nilai string yang berisi marker konflik Git pada preview pasar/sinyal. Nilai numerik atau tanggal yang tidak valid ditampilkan sebagai tanda pisah, bukan teks mentah; status waktu impor juga divalidasi sebelum diformat.
- Corporate Action dan kalender dividen membaca kalender yang sudah diimpor. Kategori di halaman Corporate Action adalah klasifikasi kata kunci judul, bukan feed BEI terstruktur; sumber dan waktu impor tetap ditampilkan.

## Batasan dan pekerjaan lanjutan

- Hak akses tetap diverifikasi backend. Menu frontend bukan kontrol keamanan.
- Endpoint notifikasi dan favorites memiliki permission khusus; pengguna tanpa permission akan menerima 403 dari backend.
- Corporate Action menggunakan data kalender yang sudah diimpor dan mempertahankan source/source_url/fetched_at. Klasifikasi frontend berbasis kata kunci hanya untuk penemuan; bukan skema event resmi lengkap. Cum/ex/record/payment dates, rasio, dan nilai hanya boleh ditampilkan setelah tersedia dari feed BEI terstruktur yang tervalidasi.
- Trading Journal menyimpan catatan teks dan tag per transaksi. Upload screenshot/lampiran belum didukung.
- Dividen menampilkan mutasi DIVIDEND manual serta peristiwa kalender yang cocok dengan kata kunci dividen; kalender tetap terbatas pada data yang sudah diimpor.
- Tidak ada real broker execution, provider berbayar, atau perubahan database pada pekerjaan frontend ini.

## Validasi

Validasi terakhir yang terkonfirmasi sebelum perubahan guard BEI: GitHub Actions `Frontend CI` run #30 pada commit `d261fe2d722b178cc0ae01826aa59cdce466d962` berhasil menjalankan `npm ci` dan `npm run build`. Perubahan setelah commit tersebut wajib menunggu CI baru.

Frontend belum memiliki script lint, test runner, atau automated component test pada `package.json`. Pemeriksaan browser manual lintas route, akun dengan permission sesuai, tema terang/gelap, dan viewport mobile/tablet/desktop belum dikonfirmasi. PR tetap draft sampai pemeriksaan tersebut selesai.

Guard Dashboard BEI EOD menolak baris yang mengandung artefak marker merge-conflict pada nilai kolom dan menampilkan peringatan; ini perlindungan tampilan, bukan pengganti perbaikan file impor sumber.
