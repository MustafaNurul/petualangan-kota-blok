# Petualangan Kota Blok 7.0
## Memasang dua mode multiplayer dan kota yang lebih luas

Satu situs bisa dipakai untuk dua jenis ruang. Pilih saat membuat ruang. Pemain yang bergabung cukup memasukkan kode lengkap.

| Mode | Batas termasuk pembuat | Kode contoh | Komunikasi |
| --- | --- | --- | --- |
| Teman | 4 orang | BLOK-7K2P9M | Teks dan suara opsional |
| Kelas | 30 orang | KELAS-7K2P9M | Teks saja |

Jika guru ikut bermain, tersedia 29 tempat untuk siswa. Jika 30 siswa yang bermain, salah satu siswa membuat ruang. Setiap orang bisa bermain dari perangkat masing-masing. Gunakan nama panggilan dan bagikan kode hanya kepada peserta.

## 1. Pilih satu ZIP dan buat cadangan

- Sudah memakai versi 6.3 dengan pilihan warna baju dan celana? Gunakan **Kota-Blok-7.0-Update.zip**.
- Versi lebih lama atau belum yakin? Gunakan **Kota-Blok-7.0-Lengkap.zip**. Semua tahap sudah tergabung.
- Di GitHub buka repositori game, pilih **Code → Download ZIP**. Simpan cadangan tersebut terpisah. Ekstrak paket 7.0.
- Pertahankan firebase-config.js dan rtc-config.js milik situs Anda jika pernah mengubahnya. Pastikan projectId serta databaseURL di firebase-config.js menunjuk proyek dan Realtime Database yang akan diperbarui. Jangan menaruh kunci privat server di situs.

## 2. Pasang aturan Firebase terlebih dahulu

Aturan 6.3 belum menyediakan classRooms. Mengunggah file JSON ke GitHub saja belum mengaktifkannya.

1. Buka [Firebase Console](https://console.firebase.google.com/) dan pilih proyek game yang sesuai dengan projectId.
2. Buka **Build → Authentication → Sign-in method**. Pastikan **Anonymous** aktif. Pertahankan metode login Admin yang sudah dipakai.
3. Buka **Build → Realtime Database**. Cocokkan alamat database dengan databaseURL dalam konfigurasi game.
4. Di bagian atas database pilih **Rules** atau **Aturan**. Jika Anda melihat pohon data, tombol +, Key dan Value, Anda sedang berada di **Data**. Pindah ke tab **Rules** di sebelahnya.
5. Klik editor aturan, tekan **Ctrl+A** lalu **Ctrl+C**. Tempel di Notepad dan simpan sebagai cadangan sebelum mengubah apa pun.
6. Dari folder hasil ekstraksi klik kanan **database.rules.json → Open with → Notepad**. File terpisah Rules-Kota-Blok-7.0.json berisi aturan yang sama. Pilih salah satu. Salin seluruh isi dari kurung kurawal pertama sampai terakhir.
7. Untuk proyek yang hanya menggunakan aturan bawaan game, kembali ke editor **Rules**, tekan **Ctrl+A** lalu **Ctrl+V**. Periksa bahwa terlihat rooms, classRooms, admins, gameContent, dan playerProfiles. Tekan **Publish** atau **Publikasikan**. Jika proyek memiliki aturan khusus atau dipakai aplikasi lain, gabungkan hanya cabang rooms dan classRooms di dalam rules dengan mempertahankan aturan khusus Anda. Periksa apakah ada izin baca atau tulis umum di atas cabang tersebut yang membuka akses lebih luas.
8. Tunggu sampai aturan tersimpan. Tidak perlu membuat slot1 hingga slot30, features atau kode ruang satu per satu. Game menulis data saat pemain bergabung dan beraktivitas. UID Admin yang sudah ada di Data tetap dipakai.

Mode Teman memakai rooms. Mode Kelas memakai classRooms dan tidak menyediakan jalur voiceMesh atau voicePresence. Kode dengan awalan KELAS- kini dikhususkan untuk Mode Kelas. Jika pernah membuat ruang lama dengan awalan itu, buat ruang Teman baru.

## 3. Perbarui GitHub Pages

1. Di GitHub buka folder yang berisi index.html lama, lalu **Add file → Upload files**.
2. Untuk paket Update, unggah **index.html, style.css, game.js, multiplayer.js, stage2.js dan stage3.js** sekaligus. Biarkan file lain dari 6.3 tetap ada.
3. Untuk paket Lengkap, unggah seluruh file situs hasil ekstraksi dan folder **assets** di tingkat yang sama dengan index.html. Pastikan **assets/art.png** tersedia. Gunakan konfigurasi proyek Anda. File panduan dan aturan tidak perlu disertakan di situs.
4. Pilih **Commit changes** dan periksa proses Pages di **Actions**. Jika baru memasang Pages, pilih **Settings → Pages** dan gunakan cabang serta folder tempat index.html berada.
5. Setelah proses selesai, buka alamat HTTPS game. Di komputer tekan **Ctrl+F5**. Di HP tutup tab dan buka ulang. Hindari menghapus data situs karena kemajuan lokal dapat ikut hilang.
6. Tekan ikon dua orang pada layar awal. Dua pilihan yang terlihat seharusnya **Mode Teman** dan **Mode Kelas**. Gunakan versi baru di semua perangkat.

## 4. Mulai bersama

1. Pembuat mengisi nama, lalu menekan salah satu mode. Tombol mode langsung membuat ruang. Tunggu sampai kode terlihat.
2. Pemain lain membuka ikon dua orang, mengisi nama, memasukkan kode termasuk tanda hubung, lalu memilih **Gabung dengan kode**. Menekan tombol mode lagi akan membuat ruang lain.
3. Semua pemain menutup lobi, memilih karakter, lalu menekan **Mulai Bermain**. Cek jumlah pemain di lobi. Pemain di slot 1 memulai aktivitas setelah semua masuk kota dan keluar dari Studio atau lomba lain. Nomor slot bisa berbeda dari urutan kedatangan.
4. Buka chat untuk menyalin kode. Pemain yang terkeluar dapat menggunakan kode yang sama selama tersedia tempat. Jika slot 1 kosong, minta pembuat masuk kembali sebelum memulai aktivitas berikutnya.
5. Di Mode Teman, setiap peserta yang ingin berbicara membuka chat, menekan **Aktifkan Suara**, dan mengizinkan mikrofon. Uji suara dua arah. Koneksi antarjaringan tertentu mungkin membutuhkan konfigurasi TURN yang sesuai. Di Mode Kelas kontrol suara disembunyikan dan game tidak meminta akses mikrofon. Efek suara permainan masih bisa terdengar.
6. Untuk berganti mode, keluar dari aktivitas, buka **Chat → Ruang**, buat ruang baru dan bagikan kode barunya. Peserta lain bergabung memakai kode itu.

## 5. Jelajahi kota

Buka **Peta** atau tekan **M**. Pilih tombol **Pergi** pada salah satu tujuan. Setiap pemain memilih tujuan sendiri. Titik ungu menunjukkan teman di kota.

| Kawasan | Lokasi | Yang dapat dijelajahi |
| --- | --- | --- |
| Kawasan Menara | Barat laut | Gedung bertingkat dan jalan lebar |
| Kebun Jeruk | Utara | Deretan pohon buah |
| Pasar Pelangi | Barat | Kios beratap warna-warni |
| Lapangan Hijau | Barat daya | Lapangan dengan dua gawang |
| Kampung Pesisir | Selatan | Deretan rumah warna-warni |

Untuk pertandingan sepak bola dengan skor, buka **Aktivitas → Sepak Bola**. Lapangan Hijau adalah area jelajah. Pusat kota, enam pos soal dan dermaga tetap di lokasi lama. Coba letakkan satu balok memakai Studio di kawasan baru, lalu minta teman di ruang yang sama melihatnya. Bangunan dikirim per pemilik yang sedang terhubung.

## 6. Periksa sebelum dipakai di kelas

- Coba dua perangkat dahulu, lalu naikkan jumlahnya secara bertahap. Periksa gerakan, pesan, blok, dan awal lomba. Pantau pemakaian data Firebase. Mode Kelas mengurangi frekuensi pengiriman posisi dan menyembunyikan avatar jauh. Mendekatlah untuk melihat detail.
- Jika muncul **Permission denied**, cocokkan proyek, databaseURL, login Anonymous dan aturan yang sudah dipublikasikan. Pastikan classRooms sejajar dengan rooms. Jangan membuka akses publik untuk mengatasi kesalahan.
- Jika terlihat tombol suara di Mode Kelas, periksa awalan kode dan pastikan semua perangkat memuat versi 7.0. Jika ruang penuh, tunggu pemain keluar atau buat ruang kedua.
- Jika teman tertinggal saat lomba dimulai, pastikan ia sudah menekan Mulai Bermain sebelum slot 1 memulai ronde baru. Jika permainan tersendat, uji dengan peserta lebih sedikit dan periksa jaringan.
- Untuk kembali ke versi sebelumnya, cadangkan pekerjaan terbaru, pulihkan berkas situs lama dan aturan lama yang sesuai. Biarkan isi tab Data tetap utuh.

## Batas pengujian

Simulasi lokal mencakup 4 dan 30 pemain, batas kursi, penolakan mikrofon kelas, enam pasangan koneksi suara tiruan, tujuh arena, sinkronisasi objek, dan lima tujuan baru. Ekspresi aturan diperiksa secara lokal. Pengujian belum meliputi publikasi Firebase, tampilan browser nyata, suara langsung atau 30 perangkat fisik secara bersamaan.
