# Kota Blok 6.2 • Arena 3D dan ruang empat pemain

## Jika teman terkeluar

**Teman yang masih bermain** dapat membaca kode BLOK di sisi kiri layar, dekat Chat. Tekan **Salin kode** dan tempel ke pesan untuk teman yang terkeluar. Saat chat terbuka, tekan kode di bawah tulisan **Geser chat**. Untuk menyalin tautan lengkap, tekan **Ruang → Salin tautan**. Gunakan pesan di luar game karena pemain yang sudah keluar tidak bisa membaca chat ruang.

**Pemain yang terkeluar** membuka alamat game yang sama, menekan tombol online bergambar globe di halaman awal, lalu memilih **Masuk kembali · BLOK-…**. Kode dan nama terakhir tersimpan setelah koneksi berhasil jika browser mengizinkan penyimpanan lokal. Setelah masuk, tutup lobi dan tekan **Mulai Bermain**.

Jika tombol masuk kembali tidak muncul atau ingin berganti ruang, isi nama dan kode dari teman lalu tekan **Gabung Ruang**. Tombol **Buat Ruang** menghasilkan kode baru. Tautan undangan mengisi kode tujuan otomatis. Bandingkan kode aktif dengan milik teman.

- Gunakan browser dan perangkat lama agar UID anonim dan simpanan lokal tetap tersedia. Jangan menghapus data situs untuk memuat ulang game.
- Jika internet terganggu, tunggu pemulihan otomatis. Tombol bertuliskan kode dan **Lobi** membuka kembali panel koneksi. Mikrofon perlu dinyalakan lagi.
- Kode berlaku untuk masuk kembali ke ruang yang sama. Tidak ada reservasi slot, pemulihan posisi balap atau jaminan melanjutkan ronde yang sedang berlangsung. Jika penuh, tunggu satu slot kosong. Jika ronde sudah berjalan, ikut ronde berikutnya. Jika semua sudah keluar, kode yang sama bisa dipakai untuk berkumpul kembali.
- Bagikan kode hanya kepada teman yang akan bermain. Maksimal empat UID dalam satu ruang.

## Memindahkan chat

1. Ketika chat tertutup, tekan dan tahan bagian **💬 Chat**, lalu seret dengan jari atau mouse. Kode BLOK bergerak bersama tombol. Ketuk singkat untuk membuka.
2. Ketika chat terbuka, seret bagian judul **⠿ Geser chat**. Tekan ✕ untuk menutup. Isi pesan dapat digulir terpisah. Di HP, ketuk kolom pesan saat ingin mengetik.
3. Game membatasi posisi chat agar tidak menutupi joystick, Lompat, dan Turbo. Ruang gerak dapat lebih kecil di layar sempit. Posisi panel dan tombol disimpan terpisah untuk layar tegak dan mendatar jika penyimpanan lokal tersedia.

## Arena yang diperbarui

- Penonton di tribun bergerak, bendera berkibar, dan partikel muncul ketika skor bertambah. Avatar teman mengayunkan tangan dan kaki saat bergerak.
- Mobil memiliki spoiler, lampu belakang, efek turbo dan gerakan bodi saat menikung. Lintasan dilengkapi garis finis kotak-kotak.
- Pijakan parkour berikutnya menyala. Bola berputar dan memiliki bayangan. Festival memakai balon bergerak, bintang melayang, dan urutan ubin menyala.
- Semua pemain masuk kota dahulu. Tutup kuis, peta dan Studio. Pemain slot 1 memilih aktivitas untuk memulai bersama. Gunakan joystick atau WASD. Spasi atau Lompat menjalankan aksi arena. Pilih Keluar atau Esc untuk kembali ke kota.

## Pemasangan GitHub Pages

Pilih satu ZIP. Cadangkan repositori melalui **Code → Download ZIP**. Ekstrak ZIP terbaru di komputer.

**Sudah memasang Kota Blok 4 Pemain** — gunakan paket Update. Unggah kelima file berikut di folder yang sama dengan index.html lama melalui **Add file → Upload files**.

| File | Fungsi |
|---|---|
| index.html | Tombol kode, chat, masuk kembali dan pemuatan modul |
| room-ui.js | File baru untuk posisi chat, salin kode dan ruang terakhir |
| game.js | Lobi, karakter, animasi lingkungan dan kontrol |
| stage2.js | Arena dan efek 3D |
| style.css | Tampilan chat dan kode |

**Masih memakai versi dua pemain atau belum yakin** — gunakan paket Lengkap. Unggah seluruh isi ZIP termasuk folder assets. Pertahankan firebase-config.js dan rtc-config.js yang sudah disesuaikan. Jangan mengunggah ZIP sebagai pengganti index.html.

Pilih **Commit changes**. Setelah Pages selesai di Actions, buka kembali situs pada semua perangkat. Tekan Ctrl+F5 di komputer atau buka kembali tab di HP. Pastikan room-ui.js tersedia di folder yang sama dengan game.js. Jika versi lama masih tampil, lihat sumber halaman dan cari room-ui.js?v=6.2.

## Firebase

Jika Rules empat pemain yang lama sudah aktif, tidak ada perubahan Rules untuk 6.2. Jika belum, gunakan database.rules.json dalam paket Lengkap.

1. Buka [Firebase Console](https://console.firebase.google.com/). Cocokkan projectId dan databaseURL dengan firebase-config.js. Pastikan Authentication Anonymous aktif dan pertahankan login Admin.
2. Pilih Realtime Database → **Rules**. Jika terlihat Key dan Value, pindah dari Data ke Rules. Simpan salinan Rules aktif di Notepad.
3. Periksa bagian rooms → $roomId. Konfigurasi empat pemain memuat slot1 sampai slot4 pada aturan members, serta players, messages, voicePresence, voiceMesh dan features.
4. Jika database khusus game ini dengan aturan bawaan versi lama, salin isi database.rules.json lengkap ke editor Rules. Jika ada aturan khusus atau aplikasi lain, gabungkan dengan menjaga aturan tambahan. Periksa admins, gameContent dan playerProfiles. Jangan menghapus isi tab Data.
5. Setelah meninjau perubahan, tekan **Publish**. Mengunggah file JSON ke GitHub saja tidak mengubah Rules Firebase.

## Uji singkat

Gunakan dua perangkat, lalu tambah hingga empat. Pastikan semua melihat kode sama. Minta satu pemain menutup tab, salin kode dari perangkat lain dan uji masuk kembali. Coba geser chat mendekati joystick serta tombol aksi saat layar tegak dan mendatar. Coba gerak, lompat, turbo, suara, bangunan dan satu pertandingan bersama.

Pengujian paket menggunakan simulasi lokal dan Three.js bawaan. Tampilan grafis, kualitas sambungan internet, suara dan sentuhan pada perangkat fisik masih perlu diverifikasi.
