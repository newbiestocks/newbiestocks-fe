# Keputusan teknis dan prioritas Newbiestocks

Tanggal: 25 November 2026. Menanggapi `REKAP_BELUM_DIKERJAKAN.md` dari folder Downloads. Ini adalah **rekomendasi keputusan untuk pemilik proyek dan AI pelaksana**, bukan bukti persetujuan biaya, perubahan kontrak, migrasi database, atau pengujian yang sebelumnya dilarang. Status implementasi dalam rekap adalah snapshot; periksa kode dan lingkungan sebelum bertindak.

## Arah produk

1. Target fase berikutnya: aplikasi multi-user untuk informasi, portofolio manual dan paper trading, dengan data historis berlisensi. Jangan mengejar realtime atau real trading sebagai syarat fase ini.
2. Free First. Gunakan impor manual yang memiliki hak penggunaan sampai provider otomatis yang cocok benar-benar terverifikasi. Jangan memakai Yahoo/yfinance sebagai sumber aplikasi multi-user hanya karena mudah diakses.
3. Aplikasi belum siap untuk produksi publik. Keamanan, integritas ledger, pengujian dan pemulihan data menjadi syarat sebelum peluncuran.
4. Hormati permintaan yang dicatat di rekap: jangan jalankan test dan jangan membuat database/schema test sampai pengguna mengubah instruksi tersebut. Konsekuensinya, klaim siap produksi tetap tertunda. Jangan gunakan database aplikasi untuk test.

## Keputusan per topik

| Topik | Keputusan yang disarankan | Syarat sebelum penerapan atau status selesai |
| --- | --- | --- |
| Migrasi 020 dan 021 | **Tunda penerapan ke database aplikasi.** Periksa revisi aktual dan isi migrasi secara read-only, bukan mengasumsikan log masih mutakhir. | Siapkan backup dan verifikasi restore di lingkungan terisolasi yang disetujui, telaah downgrade dan risiko, lalu minta persetujuan migrasi yang konkret. Tanpa izin lingkungan terisolasi, pekerjaan validasi tetap tertahan. |
| Pembatalan portofolio dan paper | Pertahankan pencatatan pembalik dan audit; jangan menghapus histori. Prioritaskan pemeriksaan LIFO, idempotensi dan konkurensi. | Uji hanya setelah pengguna mengizinkan pengujian dan menyediakan/menyetujui lingkungan terisolasi. Perlakukan fungsi sebagai belum tervalidasi sampai itu selesai. |
| Build dan UI | Gunakan build sebagai pemeriksaan kompilasi; selanjutnya verifikasi visual dan alur di browser pada light/dark serta mobile hingga desktop lebar. | Pada sesi sebelumnya `npm.cmd run build` berhasil di workspace Windows setelah pemulihan file; itu tidak memverifikasi perubahan di checkout AI lain atau tampilan browser. Larangan test tetap berlaku; jangan menganggap build sebagai uji visual. |
| Harga IDX, IHSG, breadth, sektor, volume, movers dan master emiten | Mulai dari data historis harian dan master emiten; prioritaskan ketepatan identitas, provenance dan izin multi-user. Intraday/realtime menyusul setelah kebutuhan dan sumber terjamin. | Belum memilih provider: bandingkan sumber resmi/berlisensi berdasarkan cakupan IDX, historis, frekuensi, biaya, kuota, redistribusi dan koreksi. Persetujuan eksplisit diperlukan untuk sumber berbayar atau akses/lisensi yang belum disetujui. |
| Fundamental, dividen, kalender dan corporate actions | Pertahankan impor manual dengan sumber dan timestamp; pilih otomatisasi setelah sumber berlisensi dan format point-in-time jelas. | Validasi satuan, waktu publikasi, koreksi dan tanggal efektif sebelum pemakaian dalam analisis/backtest. |
| Komoditas dan indikator ekonomi | Tunda integrasi hingga kebutuhan indikator dan frekuensi ditentukan; beri status tidak tersedia pada data kosong. | Evaluasi sumber, lisensi dan coverage sebelum memilih. |
| GDELT | Pertahankan adapter berita yang ada. Verifikasi koneksi dan ketentuan terlebih dahulu; worker tetap opsional dan satu instans terkelola. | Hasil nyata, penanganan kegagalan dan status sinkronisasi harus terverifikasi sebelum mengklaim berfungsi. Jangan membuat sentimen atau rekomendasi otomatis dari satu berita. |
| Telegram dan WhatsApp | Tunda; pakai notifikasi in-app opt-in yang ada. | Tetapkan kebutuhan, persetujuan per pengguna, biaya dan provider terlebih dahulu; provider berbayar memerlukan persetujuan. |
| Real broker | Di luar fase awal; jangan implementasikan order riil. | Hanya berubah melalui keputusan eksplisit dan perancangan ulang yang disetujui. |
| Grafik TradingView | Tunda dependency baru; gunakan grafik yang sudah tersedia selama memenuhi kebutuhan fase ini. | Jika diperlukan kemudian, tinjau lisensi, manfaat, biaya dan dampak sebelum persetujuan dependency. |
| Strategi backtest | Pertahankan SMA 5/20 yang ada; utamakan validasi point-in-time, biaya dan asumsi. | Strategi baru dan perubahan kontrak API memerlukan spesifikasi, kompatibilitas, dokumentasi dan persetujuan. |
| Email dan akun | Prioritaskan desain verifikasi email dan reset sandi aman sebelum produksi publik; rancang respons registrasi yang tidak membocorkan keberadaan akun. | Pilih penyedia email, batas gratis/biaya, alur produk dan pengelolaan secret; perubahan perilaku API perlu kompatibilitas dan persetujuan. Jangan mengklaim 409 sudah diperbaiki. |
| AI/ML | Tetap berstatus riset; jangan tampilkan baseline sebagai prediksi atau rekomendasi tervalidasi. | Tentukan data dan evaluasi out-of-sample/walk-forward, kalibrasi, provenance, aturan data hilang dan versi; sizing tetap melalui risk engine deterministik. |
| Audit S1, S5–S9 | Tangani sebelum produksi sesuai risiko: konfigurasi proxy tepercaya dan uji rate limit; desain anti-enumerasi dan reset; evaluasi pembatasan per akun serta dampak locking; rancang pembersihan sesi dengan retensi dan audit yang sesuai. | Temuan adalah laporan snapshot, bukan hasil audit ulang. Jangan mempercayai forwarded headers dari sembarang IP; uji staging setelah proxy tersedia. Pembersihan data memerlukan kebijakan retensi dan peninjauan dampak. |
| Staging dan operasional | Siapkan staging terpisah, HTTPS, cookie aman, reverse proxy/WebSocket, hak minimum, backup terenkripsi, latihan restore, monitoring dan penanggung jawab layanan. | Uji login dari IP berbeda, koneksi/reconnect dan batas WebSocket yang benar berdasarkan konfigurasi kode terkini. Jangan menganggap angka pada snapshot sudah berlaku tanpa pemeriksaan. |
| Frontend refactor | Kerjakan inkremental setelah fungsi kritis stabil; gunakan composable/komponen yang sudah ada dan pecah file besar bila jelas manfaatnya. | Verifikasi file tersedia di checkout aktif; jangan melakukan migrasi massal hanya demi konsistensi, dan pertahankan perilaku serta token tema. |

## Urutan pelaksanaan

1. **Inventarisasi aman:** periksa checkout aktif, revisi Alembic saat ini secara read-only, status file dan fitur; cocokkan rekap dengan kode. Catat perbedaan tanpa mengubah database.
2. **Lindungi ledger dan akses:** susun rencana backup/restore dan migrasi, telaah permission serta isolasi; prioritaskan desain keamanan akun. Jangan menerapkan migrasi atau melakukan test yang dilarang.
3. **Pilih data:** tentukan cakupan historis IDX dan master emiten, lalu bandingkan kandidat provider beserta bukti hak penggunaan dan biaya. Verifikasi GDELT di jaringan yang sesuai.
4. **Verifikasi dan staging:** setelah izin yang diperlukan tersedia, uji isolasi, reversal dan alur browser; lakukan latihan backup/restore, security review dan uji proxy.
5. **Kembangkan bertahap:** kerjakan fitur dan refactor berdasarkan prioritas yang disepakati; AI/ML dan realtime mengikuti kesiapan data dan validasi.

## Keputusan pemilik yang masih diperlukan

- Apakah larangan menjalankan test serta membuat database/schema test tetap berlaku? Tanpa perubahan instruksi ini, pengujian ledger, isolasi dan kesiapan produksi tidak dapat diselesaikan.
- Setelah rencana backup, restore dan migrasi disiapkan: apakah migrasi yang teridentifikasi boleh diterapkan ke database aplikasi? Persetujuan harus berdasarkan revisi dan risiko aktual.
- Berapa cakupan data IDX yang diperlukan pada fase pertama (historis harian, panjang histori dan daftar emiten), dan apakah ada anggaran jika tidak tersedia sumber gratis yang memenuhi lisensi?
- Email verifikasi/reset: siapa yang menyediakan layanan pengiriman dan apakah biaya bila melewati batas gratis diperbolehkan? Rancangan perubahan API perlu ditinjau sebelum implementasi.
- Siapa pemilik staging, backup dan operasional, serta kapan target penggunaan publik? Tanpa jawaban ini kesiapan operasional tidak bisa dinyatakan selesai.

Tidak ada migrasi, tes, koneksi provider atau perubahan aplikasi yang dilakukan saat menyusun keputusan ini. Dokumen ini disimpan di frontend karena direktori backend berada di luar area tulis sesi; development log backend belum diperbarui.

## Pembaruan hasil audit sumber data — 26 November 2026

- Halaman resmi IDX **Daftar Saham**: `https://www.idx.co.id/id/data-pasar/data-saham/daftar-saham`. Saat ditinjau, halaman menampilkan 944 entri dengan kode, nama perusahaan, dan papan pencatatan. Jumlah ini dinamis; CSV resmi belum diunduh atau diimpor ke database.
- Importer backend pada branch `feat/market-data-coverage-trust` sudah disiapkan untuk membaca kode, nama emiten, tanggal pencatatan, jumlah saham tercatat, papan pencatatan, serta menyimpan URL sumber. Migration 027 menambahkan kolom tanggal dan jumlah saham; belum dijalankan. Ini belum membuktikan isi CSV lengkap atau data harga tersedia.
- Api.co.id menyebut endpoint Daily tersedia pada Free tier 500 hit/bulan. Satu permintaan per 944 emiten saja sudah melebihi kuota untuk satu full-universe pass. Perlu sumber/kuota lain atau pengambilan bertahap; jangan menyatakan cakupan harian penuh.
- Yahoo Finance/yfinance tetap dibatasi ke opt-in riset/penggunaan personal; jangan jadikan feed multi-user atau redistribusi tanpa hak yang sesuai.
- Backend branch menambahkan coverage API dan deduplikasi satu sinyal per emiten. Frontend branch menambahkan panel coverage dan hitungan global dashboard.
- Belum ada sumber harga otomatis yang hak penggunaan multi-user dan cakupan seluruh emiten IDX-nya sudah diverifikasi. Sampai itu tersedia, simbol tanpa data harus tetap NO SIGNAL.
- Perubahan berada di branch terpisah dan belum dibuat PR/di-merge. Tidak ada migrasi, build, test, browser test, data sync, provider request, atau training yang dijalankan.

### Keputusan yang tetap tertunda

1. Sediakan/download CSV terbaru dari IDX dan verifikasi row count, duplikasi, nama, papan, serta tanggal sumber sebelum import.
2. Tentukan apakah data harga akan memakai sumber berlisensi, kuota API gratis terbatas untuk subset, atau impor manual. Jangan aktifkan paket berbayar tanpa persetujuan eksplisit.
3. Konfigurasikan dan operasikan scheduler hanya setelah sumber harga dan feed berita yang sah tersedia.
4. Produksi ML tetap ditahan sampai data point-in-time, walk-forward validation, biaya transaksi, kalibrasi, dan backtest dapat dilakukan.

- News page now displays deterministic headline sentiment labels/scores and issuer/approved sector tags, with compact filters for sentiment and ticker. The UI explicitly explains that sentiment is a title-keyword heuristic, not ML or fact verification. Backend enrichment uses the issuer master and approved effective IDX-IC classifications; unmatched headlines stay visible without tags.

- News page now shows separate GDELT/RSS provider sync indicators from API metadata, in addition to the legacy GDELT summary KPI. Provider status reflects collection attempts, not article freshness or source completeness.

- Market Intelligence and Dashboard disclosures now explain that the heuristic score combines technical/fundamental components with 10% headline sentiment when recent relevant news exists; missing news is not imputed. Registry UI displays balanced accuracy, F1, and whether walk-forward accuracy beats the majority baseline. None of these metrics imply calibrated predictions or production readiness.

- Market Intelligence signal details now offer an ATR(14) trading-plan calculator. Users enter a planned entry and optionally a peak price; the UI displays stop loss, trailing-stop activation/current level, three take-profit targets, ATR/risk percentage, and overlays all levels on the stored historical price chart. It does not execute orders or auto-fill an entry recommendation. The calculation is a heuristic and its limitations are disclosed.


- Market Intelligence now includes a market-breadth panel with advancers/decliners, average issuer change, share above SMA20/SMA50, price coverage, and IDX-IC sector strength. The backend chooses one available stored price source (preferring Api.co.id, then Yahoo Finance) and refuses to label the regime when price coverage or the SMA20 sample is insufficient. This is issuer breadth, not an IHSG forecast.
- Historical Market Intelligence inputs now share the fixed 20:45 WIB publication cutoff. Price, news fetch time, headline observation time, and approved sector classification must all be available by that cutoff to reduce look-ahead leakage.
