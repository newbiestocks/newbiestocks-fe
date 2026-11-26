# Rekap API eksternal dan sumber data

Catatan serah terima berdasarkan kode dan dokumentasi proyek pada 25 November 2026. Status koneksi aktual perlu diperiksa kembali; dokumen ini bukan bukti provider sedang aktif. Rujukan utama: `../newbiestocks-be/README.md`, `../newbiestocks-be/docs/DEVELOPMENT_LOG.md`, dan `../idx-stock-analyzer-codex/PROJECT_CONTEXT.md`.

## Status per kebutuhan

| Kebutuhan | Kondisi saat ini | Yang belum ada / langkah lanjutan |
| --- | --- | --- |
| Berita | Adapter GDELT DOC tersedia; sinkronisasi manual atau worker opsional menyimpan judul dan tautan. | Koneksi nyata pernah gagal (`ConnectError`) dan belum terverifikasi. Worker belum diaktifkan menurut log. Verifikasi akses, kualitas hasil, ketentuan penggunaan dan operasional worker. Sentimen, pemetaan emiten, dan sinyal berita belum ada. |
| Harga saham historis | Impor CSV manual; data ditampilkan per sumber dengan status historis. | Belum ada provider harga otomatis terintegrasi. Pilih sumber yang mengizinkan penggunaan multi-user, cakupan IDX, riwayat dan frekuensi yang dibutuhkan; verifikasi lisensi dan batasnya. |
| Harga intraday/realtime, IHSG, breadth, sektor, volume dan movers | Data yang tersedia terbatas pada impor dan perhitungan dari data tersimpan. | Belum ada sumber otomatis yang menjamin cakupan atau realtime. Tentukan kebutuhan dan provider serta label keterlambatan berdasarkan jaminan sumber. |
| Master emiten | Simbol berasal dari data impor, bukan master resmi. | Pilih sumber berlisensi untuk identitas, validitas dan perubahan simbol; validasi daftar pantauan dan kecocokan emiten belum tersedia. |
| Fundamental dan dividen | Impor CSV manual berversi, dengan sumber dan waktu ketersediaan. | Belum ada sinkronisasi provider otomatis atau verifikasi nilai; pilih sumber dan pastikan waktu publikasi serta hak penggunaan. |
| Kalender ekonomi dan corporate actions | Impor CSV manual dengan sumber dan zona waktu. | Belum ada pembaruan atau verifikasi jadwal otomatis; pilih sumber dan periksa ulang tanggal pada sumber. |
| Berita global, komoditas dan indikator ekonomi | GDELT dapat dicari dengan query berita; cakupan bukan jaminan. | Belum ada provider data numerik komoditas/ekonomi terintegrasi atau pemetaan berita ke aset. Pilih sumber sesuai cakupan dan lisensi. |
| Kanal notifikasi eksternal | Notifikasi dalam aplikasi tersedia dengan opt-in. | Telegram dan WhatsApp belum tersedia; provider, biaya, persetujuan pengguna dan operasional belum ditentukan. |
| Broker dan transaksi riil | Paper trading memakai simulasi. | Integrasi broker dan eksekusi uang sungguhan di luar fase awal; jangan aktifkan tanpa keputusan eksplisit. |

Yahoo Finance/yfinance pernah dipertimbangkan untuk harga tetapi belum diaktifkan: catatan proyek menyebut batas penggunaan pribadi dan perlunya memeriksa hak penggunaan multi-user. Itu bukan persetujuan untuk memakainya. Pilihan provider lain belum ditetapkan; jangan menganggap daftar ini sebagai rekomendasi atau jaminan lisensi.

## Alur GDELT yang tersedia

1. Operator menjalankan `sync_news.py` sekali atau menjalankan satu proses `news_worker.py` secara terkelola. Proses ini memanggil GDELT dari backend, bukan dari browser atau setiap pembukaan halaman.
2. `app/modules/news/gdelt.py` mengirim GET ke `https://api.gdeltproject.org/api/v2/doc/doc` dengan `query`, `mode=ArtList`, `format=json`, `maxrecords=50`, `timespan=24h` dan `sort=DateDesc`. Query 2–200 karakter; respons dibatasi 2 MiB dan waktu tunggu dibatasi. Adapter hanya menyimpan metadata, bukan isi artikel.
3. `app/modules/news/repository.py` menyimpan hasil valid dan melewati URL duplikat. Pembatasan antarpercobaan minimal 30 detik dikoordinasikan lewat database; kegagalan mencatat status gagal tanpa menghapus histori lama.
4. Browser memanggil `GET /api/v1/news?limit=20&offset=0` melalui `src/services/news.js`. Endpoint membaca database, memerlukan sesi dan permission `news.view`, serta mengembalikan `data` dan `meta` termasuk `provider_status`. `limit` 1–100, `offset` minimal 0.

`source_seen_at` adalah waktu artikel teramati GDELT, bukan waktu publikasi; `fetched_at` waktu penyimpanan. Data tidak dijamin lengkap atau realtime. Status sinkronisasi kosong jika belum pernah dicoba; status sukses tidak menjamin cakupan lengkap.

## Menjalankan dan memeriksa

Pastikan backend, konfigurasi database dan migrasi sudah siap sesuai README backend. Dari folder `newbiestocks-be`:

```powershell
.\.venv\Scripts\python.exe sync_news.py "Indonesia saham"
# Opsional: satu worker terkelola, hentikan dengan Ctrl+C
.\.venv\Scripts\python.exe news_worker.py --query "Indonesia saham" --interval-minutes 15
```

Interval worker minimal lima menit; worker tidak dimulai otomatis oleh server. Periksa hasil terminal dan status di halaman berita atau respons endpoint setelah login. Jika gagal, periksa koneksi keluar, respons provider, query dan kesiapan database; jangan membagikan konfigurasi rahasia. Hasil nol dapat berarti tidak ada hasil valid atau semuanya sudah tersimpan, bukan bukti cakupan lengkap. Uji koneksi nyata belum dilakukan dalam penyusunan dokumen ini.

## Ketentuan untuk integrasi berikutnya

- Gunakan strategi Free First; provider berbayar, lisensi atau akses yang belum disetujui memerlukan keputusan pengguna. Periksa syarat terkini, kuota, redistribusi, penggunaan multi-user dan retensi sebelum aktivasi.
- Integrasikan melalui adapter backend yang dapat dikonfigurasi, dengan timeout, pembatasan frekuensi, penanganan kegagalan, cache dan ingestion terjadwal. Jangan taruh credential di frontend atau repository; jangan menghapus data lama saat provider gagal.
- Simpan provider, waktu pengambilan dan waktu sumber, status sinkronisasi serta label realtime/delayed/historical yang sesuai jaminan sumber. Jangan mencampur sumber secara diam-diam atau mengubah data kosong menjadi sinyal.
- Periksa autentikasi dan permission pada endpoint backend; data pribadi harus selalu dibatasi pemilik. Hindari perubahan kontrak API yang dipakai tanpa dokumentasi, kompatibilitas dan persetujuan.
- Untuk riset/backtest, catat waktu data benar-benar tersedia dan cegah look-ahead bias. Ukuran posisi tetap melewati risk engine deterministik; tidak ada order riil.
- Sebelum menyatakan integrasi selesai, verifikasi dengan sumber nyata yang diizinkan, uji kegagalan dan batas kuota, dan catat hasil serta keterbatasan di development log. Jangan jalankan test database pada database aplikasi.

Referensi implementasi dan ketentuan yang pernah dicatat proyek: [GDELT DOC API](https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/) dan [ketentuan GDELT](https://www.gdeltproject.org/about.html#termsofuse). Periksa ulang ketentuan sebelum penggunaan.

## Rekap tambahan untuk kesiapan aplikasi

Pemenuhan API saja tidak membuat aplikasi otomatis siap produksi. Daftar berikut adalah backlog awal berdasarkan konteks proyek, README dan development log, bukan hasil audit lengkap seluruh kode. Tetapkan spesifikasi dan kriteria penerimaan per fase sebelum menyatakan selesai; tidak ada persentase penyelesaian yang dapat dipastikan dari dokumen ini saja.

| Area | Pekerjaan dan verifikasi lanjutan |
| --- | --- |
| Lingkup dan prioritas | Bandingkan seluruh modul pada `PROJECT_CONTEXT.md` dengan implementasi aktual; buat daftar fitur dan kriteria penerimaan per fase, termasuk apa yang sengaja di luar cakupan. |
| Identitas dan akun | Lengkapi alur yang disepakati seperti reset sandi yang aman dan manajemen akun; uji masa berlaku, pencabutan, penyalahgunaan, dan pemulihan akses. Jangan mengirim password lewat chat atau log. |
| Keamanan dan multi-user | Audit autentikasi, permission backend, isolasi pemilik pada semua endpoint, origin/CSRF, rate limit, pengelolaan sesi dan secret. Lakukan security review dan uji akses lintas pengguna; sembunyikan menu hanya sebagai bantuan UI. |
| Data pasar | Selain provider, tentukan cakupan, kualitas, satuan, mata uang, kalender bursa, penyesuaian corporate action, penanganan data terlambat/koreksi, monitoring dan rekonsiliasi. Periksa hak penggunaan dan provenance tiap sumber. |
| Portofolio | Verifikasi pembatalan transaksi dan kas secara end-to-end; menurut log migrasi `020_portfolio_reversal` belum diterapkan saat dicatat. Periksa status migrasi sebelum digunakan. Lengkapi kebutuhan corporate actions, impor, rekonsiliasi dan audit sesuai spesifikasi; jangan mengubah data historis secara destruktif. |
| Paper trading dan risiko | Uji isolasi, idempotensi, transaksi paralel, fee, slippage, lot, kas dan batas risiko. Tentukan kebutuhan order tertunda, partial fill dan corporate actions; simulasi tidak menjamin hasil atau mengirim order riil. |
| Backtest | Tingkatkan cakupan data point-in-time, kalender, likuiditas, corporate actions, biaya dan penanganan bias sesuai ketersediaan data. Validasi hasil dengan kasus independen dan jelaskan asumsi; data impor terlambat tidak otomatis tersedia di masa lalu. |
| AI/ML dan rekomendasi | Registry/baseline masih untuk riset; belum ada inference, sinyal, model terkalibrasi, atau validasi walk-forward lengkap menurut log. Tentukan fitur, evaluasi out-of-sample, versi, monitoring drift, penjelasan dan aturan data hilang sebelum digunakan. Jangan menyebut score sebagai probabilitas. |
| Antarmuka | Periksa semua keadaan loading, kosong, error, berhasil dan akses ditolak; uji alur login dan seluruh halaman pada mode terang/gelap serta ukuran mobile, tablet dan desktop, termasuk overflow dan aksesibilitas. Build yang berhasil bukan bukti uji visual. |
| Pengujian | Buat matriks pengujian unit, integrasi dan end-to-end untuk alur kritis, permission dan isolasi. Uji browser, concurrency dan kegagalan provider yang belum diverifikasi. Gunakan hanya database test terisolasi yang disetujui, bukan database aplikasi. |
| Infrastruktur dan deployment | Siapkan konfigurasi production terpisah, HTTPS, cookie aman, reverse proxy/WebSocket, pengelolaan worker, logging tanpa secret, monitoring, alert, backup dan latihan restore. Uji migrasi serta rollback pada lingkungan terisolasi. |
| Operasional dan tata kelola | Tetapkan pemilik layanan, prosedur insiden, rotasi secret, retensi data, dokumentasi provider, batas penggunaan dan evaluasi biaya. Perbarui README dan development log setiap perubahan, serta catat verifikasi yang benar-benar dijalankan. |

Urutan yang disarankan: sepakati cakupan fase dan data yang sah; selesaikan keamanan dan isolasi; verifikasi alur portofolio/paper serta kualitas data; lanjutkan pengujian menyeluruh dan kesiapan operasional; kemudian kembangkan modul riset/AI sesuai hasil validasi. Status pada log adalah catatan saat ditulis, jadi kondisi saat ini harus diperiksa sebelum pekerjaan atau migrasi dijalankan.

## 2026-11-26 — pembaruan Market Intelligence (branch review)

- Branch-only work: `feat/market-data-coverage-ui`; belum di-merge.
- Halaman Market Intelligence menampilkan cakupan master emiten, jumlah emiten dengan histori harga, harga segar/usang, emiten yang sudah diproses, sinyal valid, NO SIGNAL, serta cakupan per sumber dan tanggal impor terakhir.
- Dashboard memakai endpoint coverage untuk menghitung BUY/HOLD/SELL/NO SIGNAL pada seluruh universe aktif, bukan sekadar jumlah dari preview maksimum 200 baris.
- Kolom confidence ditampilkan sebagai belum dikalibrasi bila backend mengembalikan null. Skor teknikal tidak dipresentasikan sebagai probabilitas.
- Backend endpoint baru yang digunakan: `GET /api/v1/market-intelligence/coverage?signal_date=YYYY-MM-DD`; memerlukan sesi dan permission `market.view`.
- Coverage bersifat faktual terhadap isi tabel master emiten yang diimpor. Jika CSV universe belum diverifikasi, angka tersebut tidak membuktikan cakupan seluruh IDX.
- Build, lint, test, browser visual review, migrasi dan query database belum dijalankan. Integrasi UI masih menunggu review lintas-repo dan validasi lokal.

## 2026-11-26 — hasil audit IDX dan kuota provider

- IDX Daftar Saham: `https://www.idx.co.id/id/data-pasar/data-saham/daftar-saham`. Snapshot halaman yang ditinjau menampilkan 944 entri dengan kode, nama perusahaan, dan papan pencatatan. Ini bukan CSV yang sudah diimpor; jumlah dapat berubah.
- Api.co.id Daily: provider menyatakan endpoint riwayat harian tersedia pada Free tier 500 hit/bulan dan batas 30 request/menit. Satu full pass untuk 944 emiten memerlukan sedikitnya 944 hit sebelum pagination/retry; kuota Free tidak mencukupi untuk full-universe harian.
- Yahoo Finance/yfinance: tetap hanya untuk riset/penggunaan personal opt-in, bukan feed multi-user default. Tidak ada izin redistribusi yang diasumsikan.
- Importer backend pada branch `feat/market-data-coverage-trust` mendukung kolom kode, nama emiten, dan papan pencatatan. Ia tidak mengambil harga secara default; Yahoo memerlukan flag eksplisit.
- Tidak ada provider harga otomatis dengan hak multi-user dan cakupan seluruh IDX yang sudah diverifikasi. Dashboard/Market Intelligence menampilkan coverage dari master CSV dan data tersimpan agar kekosongan tidak disamarkan.

## Status sinkronisasi provider

Backend pada branch `feat/market-data-coverage-trust` mencatat status provider harga melalui tabel `provider_sync` dan mengembalikan daftar provider dari endpoint status sistem. Komponen Status Data menampilkan status, waktu percobaan terakhir, dan waktu sukses terakhir untuk provider yang tercatat. Ini adalah status proses ingestion, bukan jaminan bahwa semua emiten atau seluruh rentang histori sudah tercakup.
