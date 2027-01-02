# Petualangan Kota Blok • Arena Kota 3D • 4 pemain

Gunakan paket **Lengkap** jika belum pernah memasang pembaruan atau belum yakin versi yang terpasang. Paket **Update** untuk situs yang sudah menggunakan Tahap 5. Pilih salah satu saja.

## 1. Sebelum memasang

1. Di Windows, klik kanan ZIP lalu pilih Extract All. Buka folder hasil ekstraksi.
2. Unduh salinan situs lama melalui GitHub → repositori game → Code → Download ZIP. Simpan terpisah.
3. Beri tahu teman agar menutup versi lama sebelum pergantian. Semua pemain perlu memakai versi yang sama, terutama untuk suara dan aktivitas.
4. Progres lama di profil tetap dipertahankan. Tombol Dunia, misi harian, rumah, peliharaan dan harta karun tidak lagi tampil. Kuis pendidikan di kota tetap tersedia. Toko, XP, koin, medali dan tombol waktu tetap ada. Jangan hapus stage3.js atau stage4.js.

## 2. Perbarui Firebase terlebih dahulu

1. Buka [Firebase Console](https://console.firebase.google.com/) dan pilih proyek yang sama dengan projectId pada firebase-config.js. Cocokkan juga databaseURL.
2. Buka Authentication → Sign-in method. Pastikan Anonymous aktif untuk pemain. Pertahankan metode login Admin lama.
3. Buka Build → Realtime Database. Jika melihat Key dan Value, klik tab **Rules** atau **Aturan** di bagian atas. Biarkan tab Data beserta admins dan rooms apa adanya.
4. Klik di editor Rules. Tekan Ctrl+A dan Ctrl+C lalu simpan dengan Notepad sebagai rules-lama.txt.
5. Klik kanan database.rules.json dari ZIP terbaru, pilih Open with → Notepad. Cari slot4, features dan voiceMesh dengan Ctrl+F untuk memastikan file benar.
6. Jika database khusus game ini dan aturan lama sama dengan bawaan game, salin seluruh isi file JSON, termasuk kurung pertama dan terakhir. Di editor Rules Firebase tekan Ctrl+A lalu Ctrl+V. Jika belum pernah memasang fitur sebelumnya, file ini juga memuat playerProfiles, admins dan gameContent.
7. Jika database memuat aplikasi lain atau Rules khusus, pertahankan aturan lain. Bandingkan seluruh bagian rooms → $roomId dengan paket. Pembaruan mencakup members, players, messages, voicePresence, voiceMesh dan features. Periksa juga playerProfiles di bawah rules. Jangan hanya menambah slot3 dan slot4. Jalur voiceCalls lama diganti voiceMesh. Jangan menghapus data Admin, membuka akses publik, atau mengganti nama variabel berawalan $.
8. Periksa hasil di editor lalu tekan **Publish**. Buka kembali tab Rules untuk memastikan slot4 dan voiceMesh tersimpan. Panduan resmi tersedia di [Firebase](https://firebase.google.com/docs/rules/manage-deploy).
9. Tidak perlu membuat Key atau Value secara manual. Setelah empat pemain benar-benar masuk, periksa tab Data → rooms → kode ruang huruf kecil → members. Akan terlihat slot1 sampai slot4. Data bangunan muncul di features → buildings → UID masing-masing. Jalur voiceMesh muncul ketika ada panggilan aktif.

## 3. Unggah ke GitHub Pages

1. Buka repositori dan masuk ke folder yang berisi index.html yang diterbitkan oleh Pages.
2. Pilih Add file → Upload files. Unggah isi folder hasil ekstraksi. Jangan unggah ZIP atau folder pembungkusnya.
3. Untuk Update, unggah tujuh file situs berikut sekaligus. Gunakan index.html, style.css, multiplayer.js, game.js, stage2.js, stage3.js dan stage4.js.
4. Untuk Lengkap, sertakan juga admin.js, firebase-config.js, rtc-config.js dan folder assets. Pertahankan konfigurasi Firebase serta RTC yang sudah disesuaikan di situs Anda. File database.rules.json boleh disimpan di repositori sebagai salinan. Penerbitan Rules tetap dilakukan melalui Firebase.
5. Pilih Commit changes. Tunggu sampai proses GitHub Pages pada Actions berhasil. Semua pemain membuka alamat yang sama dan memuat ulang. Gunakan Ctrl+F5 pada komputer. Hindari menghapus data situs agar UID anonim serta simpanan lokal tetap ada.
6. Ciri versi baru adalah tombol Toko menggantikan Dunia, menu Aktivitas berisi tujuh pilihan dan indikator pemain memakai /4.

## 4. Cara bermain bersama

1. Pemain pertama membuka Main Bareng Online, mengisi nama, lalu membuat ruang baru.
2. Tiga teman menggunakan perangkat atau profil browser berbeda untuk masuk dengan kode yang sama. Dua tab dari satu profil browser dapat memakai UID yang sama.
3. Tunggu 4/4. Semua pemain memilih karakter dan menekan Mulai Bermain. Tutup kuis, peta, Studio dan pertandingan lama sebelum memulai ronde.
4. Pemain slot 1 membuka Aktivitas lalu memilih permainan. Pemain yang sudah masuk kota mengikuti hitung mundur. Pemain yang datang terlambat menunggu ronde selanjutnya. Jika slot 1 keluar, minta pemain bergabung kembali untuk mengisi slot itu sebelum memulai ronde grup baru.
5. Gunakan WASD, tombol panah atau joystick. Tekan Spasi atau tombol Lompat untuk aksi. Tombol Keluar atau Esc mengembalikan karakter ke lokasi semula. Arena 3D dibuat sementara di atas kota supaya tidak menggusur bangunan. Balap Cincin tetap memakai jalur kota asli.

| Aktivitas | Cara bermain |
|---|---|
| Balap Mobil | Tahan W atau dorong joystick ke depan. A/D untuk setir, S untuk rem dan mundur. Belok kiri mengikuti lintasan 12 gerbang. Tekan Lompat untuk turbo. |
| Parkour Atap | Lari dan lompat dari tepi ke 8 pijakan bernomor. Jika jatuh, kembali ke pijakan terakhir. |
| Sepak Bola | Dekati bola untuk menggiring. Tekan Lompat untuk menendang ke arah hadap bola dari posisi karakter. Pemain dibagi bergantian ke tim biru dan merah. Empat pemain menjadi 2 lawan 2, tiga pemain menjadi 2 lawan 1. Waktu 90 detik. Pemain pertama menyinkronkan bola. |
| Adu Penalti | Gerakkan penanda ke kiri atau kanan. Tekan Lompat untuk menembak melewati kiper. Lima kesempatan per pemain. |
| Buru Bintang | Berlari menyentuh 12 bintang sebelum waktu habis. |
| Kuis Gerbang | Baca soal dan berdiri di ubin jawaban pilihanmu. Ada 5 soal. |
| Ingat Urutan | Hafalkan empat warna di awal dan injak ubin sesuai urutan. |

Emote tersedia di bawah pilihan aktivitas. Papan skor menampilkan progres pemain. Hadiah ekonomi tetap dibatasi lima sesi yang memenuhi syarat per hari. Warna mobil ditentukan oleh urutan peserta, sementara kendaraan toko tetap menjadi koleksi profil.

## 5. Studio Blok dan suara

- Buka Studio Blok setelah kembali ke kota. Setiap pemain dapat membuat hingga 120 objek. Jenis, posisi, warna dan rotasi dikirim ke pemain lain dalam ruang yang sama. Hanya pemilik yang dapat menghapus objeknya sendiri.
- Bangunan disimpan secara lokal pada perangkat pembuat. Teman melihatnya selama pemilik berada di ruang yang sama. Saat pemilik keluar, bangunan menghilang dari tampilan teman. Saat pemilik kembali dari browser yang sama, bangunan dikirim lagi. Ini belum menjadi kota permanen yang disimpan bersama setelah semua keluar.
- Semua peserta yang ingin berbicara harus menekan Aktifkan Suara dan mengizinkan mikrofon. Dengan empat pemain, setiap perangkat membuat maksimal tiga sambungan suara. Gunakan headset. Jika suara tertahan, sentuh layar atau matikan lalu hidupkan Speaker. Setelah koneksi internet terputus, aktifkan kembali mikrofon.
- Jika suara hanya bermasalah saat berbeda jaringan, konfigurasi bawaan STUN mungkin memerlukan layanan TURN. Jangan menyimpan kredensial permanen TURN di GitHub publik.

## 6. Pemeriksaan setelah pemasangan

- Uji empat pemain dan pastikan UID kelima ditolak. Jika pemain ketiga gagal, periksa Rules aktif, slot dan versi situs.
- Keempat pemain menaruh objek berbeda. Ubah warna, putar dan hapus satu objek. Pastikan tiga pemilik lain tidak kehilangan objek. Uji keluar dan masuk kembali.
- Uji chat teks, suara bergantian, perubahan cuaca, balap cincin dan pertandingan 2 lawan 2.
- Periksa saldo masing-masing, kuis kota dan Admin setelah muat ulang. Jika ada permission denied, periksa databaseURL, Authentication, dan Rules yang diterbitkan. Jangan reset progres.
- Untuk pemulihan, unggah kembali cadangan situs dan publikasikan Rules lama dari rules-lama.txt. Jangan mengimpor file Rules sebagai data.

Pemeriksaan lokal memakai Three.js bawaan game serta simulasi data dan sambungan. Browser grafis, kualitas audio nyata, beban HP dan Firebase produksi belum diuji langsung.
