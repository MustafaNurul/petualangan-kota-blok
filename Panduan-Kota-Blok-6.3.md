# Kota Blok 6.3 • Warna pakaian, chat dan tampilan layar

## 1. Pilih satu paket

- Jika game Anda sudah versi Arena 6.2, pilih **Update**. Empat file situs yang berubah adalah index.html, game.js, room-ui.js dan style.css. Unggah semuanya bersamaan.
- Jika belum yakin versi yang terpasang, pilih **Lengkap**. Isinya mencakup game, tujuh arena, Studio Blok, Admin, multiplayer empat pemain dan aset. Pertahankan firebase-config.js dan rtc-config.js yang sudah Anda sesuaikan sendiri.

## 2. Pasang di GitHub Pages

1. Buka repositori situs. Gunakan Code → Download ZIP untuk mencadangkan versi lama.
2. Ekstrak ZIP 6.3. Di GitHub, masuk ke folder tempat index.html game lama berada.
3. Klik Add file → Upload files. Untuk Update, unggah empat file situs di atas. Untuk Lengkap, unggah isi hasil ekstraksi termasuk folder assets. Jangan mengunggah ZIP sebagai pengganti index.html.
4. Klik Commit changes dan tunggu proses Pages selesai di Actions. Buka kembali game di semua perangkat. Pada komputer tekan Ctrl+F5. Di HP tutup tab dan buka lagi. Hindari menghapus data situs agar progres lokal, warna dan identitas pemain tetap tersimpan.
5. Pastikan tombol 👕 muncul di layar awal. Bila versi lama masih tampil, buka sumber halaman dan cari game.js?v=6.3.

Jika Rules versi empat pemain 6.2 sudah terpasang, biarkan tetap seperti semula. Warna pemain dikirim melalui jalur features yang sudah ada. Tidak perlu membuat Key di tab Data. Jika Anda masih menggunakan Rules dua pemain, periksa petunjuk Firebase di bagian akhir.

## 3. Mengganti pakaian

1. Pilih Ameera atau Alvarezy di layar awal. Tekan 👕 di kelompok tombol bagian kanan. Saat sudah bermain, gunakan 👕 pada deretan menu atas kota.
2. Pilih warna **Baju** dan **Celana** secara terpisah. Setiap bagian memiliki 12 pilihan. Tekan kotak warna di samping judul untuk memilih warna lain dari perangkat.
3. Lihat pratinjau 3D. **Putar** memperlihatkan sisi belakang atau depan. **Pakai warna** menerapkan pilihan. **✕** membatalkan perubahan. Untuk kembali ke warna asli, tekan **Warna awal**, lalu **Pakai warna**.
4. Warna disimpan terpisah untuk kedua karakter dalam browser jika penyimpanan lokal tersedia. Berpindah perangkat tidak otomatis memindahkan pilihan. Pemain yang berada di ruang yang sama dapat melihat warna karakter aktif setelah diterapkan. Pemain lain perlu memakai versi 6.3 juga. Saat sedang bertanding, kembali ke kota dahulu untuk membuka menu pakaian.

## 4. Chat dan kode BLOK

- Saat chat tertutup, hanya ikon 💬 dan tanda pesan baru yang muncul. Geser ikon untuk memindahkannya. Ketuk sekali untuk membuka chat.
- Tekan **Salin kode** di bawah judul **Geser chat** untuk menyalin kode BLOK. Kirim kepada teman yang terkeluar melalui pesan di luar game. Jika browser menolak akses papan klip, baca kode di panel chat dan ketik secara manual.
- Seret bagian judul panel untuk memindahkan chat. Posisi tombol dan panel tersimpan terpisah untuk layar tegak dan mendatar. Jika papan ketik HP memenuhi layar, tutup papan ketik setelah mengirim pesan.
- Untuk masuk kembali, buka menu online bergambar globe di layar awal. Pilih **Masuk kembali** atau ketik kode teman dan tekan **Gabung Ruang**. Slot harus tersedia. Ronde yang sudah dimulai tidak otomatis dipulihkan.

## 5. Layar HP, tablet dan komputer

Game mengikuti ukuran area tampilan, perubahan orientasi dan mode layar penuh. Menu atas dapat menjadi dua baris dan memakai ikon pada layar sempit. Peta kecil disembunyikan pada layar sangat pendek. Tombol Peta tetap tersedia di kota. Panel warna dapat digulir jika ruang vertikal terbatas.

## 6. Jika masih memakai Rules dua pemain

1. Unduh paket Lengkap. Buka [Firebase Console](https://console.firebase.google.com/) dan cocokkan proyek serta databaseURL dengan firebase-config.js. Pastikan Authentication Anonymous aktif.
2. Pilih Realtime Database → Rules. Cadangkan Rules lama di Notepad. Jangan ubah data admins.
3. Bandingkan dengan database.rules.json dari paket Lengkap. Periksa members dengan slot1 sampai slot4, players, voicePresence, voiceMesh, messages dan features di bawah rooms → $roomId. Pertahankan gameContent, admins, playerProfiles dan aturan lain milik Anda.
4. Untuk database khusus game dengan aturan bawaan lama, salin seluruh isi database.rules.json ke editor Rules lalu periksa dan tekan Publish. Jika ada aturan khusus, gabungkan dahulu. Mengunggah file JSON ke GitHub saja tidak menerbitkan Rules.

## 7. Uji setelah pemasangan

Buka satu ruang di dua perangkat. Ubah warna pemain pertama dan periksa tampilan di perangkat kedua. Tutup chat, putar layar, buka chat lagi dan coba salin kode. Uji Lompat dan Turbo. Pemeriksaan paket ini memakai simulasi lokal. Tampilan grafis, audio dan koneksi Firebase aktif belum diuji langsung pada perangkat fisik.
