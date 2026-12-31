# Petualangan Kota Blok — Tahap 2
## Parkour, Sepak Bola, Festival Mini Games, Emote, dan Papan Skor

Pembaruan ini dibuat berdasarkan ZIP repository `petualangan-kota-blok-main` yang diunggah pengguna.

## Fitur dalam paket

1. **Parkour Challenge multiplayer** — 8 rintangan per sesi. Pemain memilih aksi LOMPAT, TURBO, atau MERUNDUK mengikuti urutan yang sama. Skor mempertimbangkan waktu dan kesalahan.
2. **Sepak Bola penalti 1 vs 1** — setiap pemain mendapat lima tendangan; pemain memilih arah kiri/tengah/kanan dan hasil kiper dihitung deterministik dari seed sesi agar kedua pemain menggunakan aturan yang sama.
3. **Festival Mini Games** — tiga permainan: Tangkap Bintang (15 detik), Kuis Kilat (5 soal hitung), dan Ingat Urutan (4 warna).
4. **Emote realtime** — 8 ekspresi dikirim ke teman satu ruang dan tampil sebagai pemberitahuan.
5. **Papan Skor Ruang** — menampilkan skor kedua pemain untuk sesi aktivitas yang sama.

## Cara update ke GitHub

1. Cadangkan repository terlebih dahulu: GitHub → Code → Download ZIP.
2. Ekstrak paket update Tahap 2.
3. Unggah dan timpa file berikut pada root repository:
   - `index.html`
   - `style.css`
   - `game.js`
4. Tambahkan file baru `stage2.js` ke root repository.
5. Jangan mengganti `firebase-config.js`, `rtc-config.js`, `multiplayer.js`, `admin.js`, `assets/`, maupun file konfigurasi lain.
6. Commit changes dan tunggu GitHub Pages selesai deploy.
7. Buka website dan lakukan hard refresh (`Ctrl + F5`).

## Firebase

Tahap 2 memakai API `publishFeature()` dan `watchFeature()` yang sudah tersedia pada multiplayer Tahap 1A. Fitur menulis data per UID pada:

`/rooms/{roomId}/features/{featureName}/{uid}`

Rules pada repository yang menjadi dasar paket ini sudah memiliki aturan `features` yang mengizinkan anggota ruang membaca serta hanya UID pemilik menulis node miliknya. **Tidak perlu mengubah Rules** jika aturan aktif Firebase Anda sudah mencakup jalur `rooms/$roomId/features` seperti pada `database.rules.json` di repository ini.

Jika Rules Firebase Anda masih versi sebelum Tahap 1A, terapkan Rules gabungan Tahap 1A terlebih dahulu. Jangan menambahkan `.write: true`.

Authentication Anonymous harus tetap aktif. Maksimal dua pemain tetap diberlakukan oleh sistem slot `slot1` dan `slot2`.

## Cara menggunakan

1. Player 1 membuat ruang online.
2. Player 2 bergabung menggunakan kode/tautan ruang.
3. Klik tombol **🎮 Aktivitas** pada toolbar.
4. Pilih Parkour, Sepak Bola, Festival, Emote, atau Papan Skor.
5. Player 1 (slot1/pembuat ruang) memulai sesi kompetisi. Player 2 akan menerima sesi yang sama secara otomatis dan memilih tab yang sesuai.
6. Kedua pemain bermain dari perangkat masing-masing. Progres dan skor dikirim ke Firebase secara terpisah per UID.

## Catatan batasan versi ini

- Mini-game Parkour, Sepak Bola Penalti, dan Festival pada pembaruan ini berjalan sebagai mini-game interaktif di panel Aktivitas, bukan arena fisika 3D penuh di dunia utama.
- Parkour adalah tantangan urutan aksi (8 rintangan), bukan simulasi tabrakan platform 3D.
- Sepak Bola adalah adu penalti 5 tendangan, belum berupa pertandingan lapangan dengan bola bebas dan fisika penuh.
- Papan Skor bersifat per ruang dan per sesi, belum menjadi leaderboard global permanen.
- Emote tampil sebagai notifikasi realtime di layar kedua pemain; animasi emote yang melekat pada model avatar 3D belum ditambahkan.
- Hadiah XP/koin permanen belum ditambahkan pada Tahap 2; itu direncanakan pada Tahap 4.

## Pengujian yang dilakukan pada paket

- `node --check` untuk `game.js`, `multiplayer.js`, `admin.js`, dan `stage2.js`.
- Validasi JSON `database.rules.json`.
- Pemeriksaan ID HTML duplikat.
- Pemeriksaan seluruh referensi script lokal.
- Pemeriksaan keseimbangan kurung kurawal CSS.

Pengujian langsung dua browser/perangkat dan koneksi Firebase proyek pengguna belum dapat dilakukan dari lingkungan ini. Lakukan pengujian dua perangkat setelah deploy.

## Jika aktivitas tidak tersambung

- Pastikan kedua pemain berada di kode ruang yang sama.
- Pastikan Firebase Authentication Anonymous aktif.
- Pastikan Rules aktif memuat jalur `rooms/$roomId/features`.
- Pastikan `multiplayer.js` lama dari Tahap 1A tetap ada dan memuat `publishFeature()` serta `watchFeature()`.
- Periksa Console browser (F12 → Console) untuk pesan error.
- Player 1/slot1 adalah pihak yang memulai sesi aktivitas.
