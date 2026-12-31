# Petualangan Kota Blok — Multiplayer 2 Pemain, Chat Teks & Suara

Versi ini menambahkan komunikasi dua arah untuk **maksimal dua pemain dalam satu ruang**:

- Avatar dan pergerakan disinkronkan melalui Firebase Realtime Database.
- Chat teks realtime tetap menggunakan Firebase Realtime Database.
- Voice chat memakai WebRTC audio peer-to-peer. Firebase hanya dipakai untuk signaling (menukar offer, answer, dan ICE candidates), bukan mengangkut audio.
- Mikrofon selalu mati saat awal masuk. Setiap pemain harus menekan **Aktifkan Suara** dan menyetujui izin mikrofon sendiri.
- Tombol tersedia untuk mute/unmute mikrofon, menyalakan/mematikan speaker, dan mengakhiri voice chat.
- Dua slot keanggotaan `slot1` dan `slot2` diklaim memakai transaksi Firebase. Pemain ketiga akan ditolak oleh Rules/database.

## Isi folder

```text
Petualangan-Kota-Blok/
├── index.html
├── style.css
├── game.js
├── multiplayer.js
├── firebase-config.js
├── rtc-config.js
├── database.rules.json
├── README.md
└── assets/
    └── art.png
```

## 1. Buat proyek Firebase

1. Buka [Firebase Console](https://console.firebase.google.com/) dan buat proyek.
2. Tambahkan aplikasi Web (ikon `</>`), lalu salin konfigurasi aplikasi web.
3. Buka **Authentication → Sign-in method** dan aktifkan **Anonymous**.
4. Buka **Realtime Database** dan buat database. Untuk pemain Indonesia, pilih lokasi Asia Tenggara bila tersedia. Lokasi database tidak dapat diubah setelah dibuat.
5. Salin URL Realtime Database yang tampil di konsol.

## 2. Isi `firebase-config.js`

Ganti nilai contoh di `firebase-config.js` dengan nilai Web App Configuration dan URL database milik Anda. Pastikan `databaseURL` sama persis dengan URL pada halaman Realtime Database.

```js
window.KOTA_BLOK_FIREBASE_CONFIG = {
  apiKey: 'API_KEY_ANDA',
  authDomain: 'PROJECT_ID.firebaseapp.com',
  databaseURL: 'URL_REALTIME_DATABASE_ANDA',
  projectId: 'PROJECT_ID',
  storageBucket: 'STORAGE_BUCKET_ANDA',
  messagingSenderId: 'SENDER_ID',
  appId: 'APP_ID'
};
```

Jangan memasukkan Service Account JSON, Admin SDK private key, password, atau kredensial server ke repositori publik. Firebase Web App config memang digunakan oleh browser; keamanan data tetap ditentukan oleh Authentication dan Realtime Database Rules.

## 3. Aktifkan Anonymous Authentication

1. Firebase Console → **Authentication**.
2. Klik **Get started** bila diminta.
3. Buka tab **Sign-in method** / **Sign-in providers**.
4. Pilih **Anonymous**.
5. Aktifkan **Enable**, lalu klik **Save**.

Pemain tidak perlu membuat akun manual. Game akan membuat sesi login anonim ketika pemain masuk ke ruang online.

## 4. Buat Realtime Database dan pasang Rules terbaru

1. Firebase Console → **Realtime Database** → **Create Database**.
2. Buat database dalam mode **Locked**.
3. Setelah database dibuat, buka tab **Rules**.
4. Buka file `database.rules.json` dari folder proyek ini.
5. Salin seluruh isinya dan tempel untuk menggantikan Rules lama.
6. Klik **Publish**.

Rules ini lebih baru daripada Rules untuk fitur chat teks saja. Rules baru mengatur:

- Dua slot pemain (`members/slot1` dan `members/slot2`).
- Setiap UID hanya bisa menggunakan slot miliknya dan menulis data pemainnya sendiri.
- Chat teks hanya dapat dibaca/ditulis oleh anggota ruang.
- Status mikrofon pemain di `voicePresence`.
- Signaling WebRTC di `voiceCalls`, dengan offerer dan answerer dibatasi pada dua anggota ruang.

**Penting:** jangan menggabungkan potongan Rules lama dan baru. Ganti seluruh isi editor dengan isi `database.rules.json`, lalu Publish. Rules database diterapkan di server; menyunting file lokal/GitHub saja tidak mengubah Rules Firebase.

## 5. Izinkan domain GitHub Pages

1. Firebase Console → **Authentication → Settings**.
2. Cari **Authorized domains**.
3. Tambahkan domain GitHub Pages Anda, misalnya `USERNAME.github.io`.
4. Masukkan nama domain saja—jangan sertakan `https://` atau `/nama-repository/`.
5. Tambahkan domain kustom juga jika game memakai domain sendiri.

GitHub Pages menggunakan HTTPS. Akses mikrofon melalui `getUserMedia()` membutuhkan secure context (HTTPS atau localhost) dan izin pengguna.

## 6. Konfigurasi STUN/TURN untuk voice chat

File `rtc-config.js` sudah disertakan dan dimuat dari `index.html`. Konfigurasi awal berisi STUN server publik untuk membantu perangkat menemukan jalur peer-to-peer.

- STUN sering cukup untuk banyak kombinasi jaringan.
- Beberapa jaringan sekolah, kantor, hotspot, atau operator seluler memakai NAT/firewall yang membatasi koneksi langsung.
- Jika voice chat terus berstatus menghubungkan atau gagal pada jaringan tertentu, siapkan TURN server dan tambahkan `urls`, `username`, serta `credential` pada `rtc-config.js`.
- Jangan menaruh kredensial TURN permanen di repository publik. Untuk penggunaan publik, buat backend kecil untuk menerbitkan kredensial TURN sementara/terbatas.

Contoh bentuk konfigurasi TURN (ganti dengan data dari penyedia TURN Anda):

```js
window.KOTA_BLOK_RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    {
      urls: 'turn:TURN_HOST_ANDA:3478',
      username: 'USERNAME_TURN',
      credential: 'KREDENSIAL_TURN'
    }
  ]
};
```

Konfigurasi default memakai STUN saja; voice chat tidak dijamin berhasil pada semua jaringan tanpa TURN. Audio tidak direkam atau disimpan oleh game ini. Audio dikirim melalui koneksi WebRTC langsung antarpemain bila jalur peer-to-peer berhasil.

## 7. Upload ke GitHub Pages

1. Buat repository GitHub.
2. Upload **isi folder proyek** ke root repository, bukan ZIP sebagai satu file.
3. Pastikan `index.html`, `style.css`, `game.js`, `multiplayer.js`, `firebase-config.js`, `rtc-config.js`, `database.rules.json`, dan folder `assets/` berada di root yang sama.
4. GitHub → **Settings → Pages**.
5. Pilih **Deploy from a branch**, branch `main`, folder `/(root)`, lalu **Save**.
6. Tunggu sampai situs diterbitkan.

## 8. Cara bermain dan mengaktifkan suara

1. Perangkat Player 1 membuka game dan memilih **Buat Ruang**.
2. Player 1 membagikan tautan/kode ruang kepada Player 2.
3. Player 2 membuka tautan tersebut dan memilih **Gabung Ruang**.
4. Jika dua slot sudah terisi, pemain berikutnya akan mendapat pesan **Ruang penuh**.
5. Buka panel **Chat**. Chat teks langsung dapat digunakan oleh kedua pemain.
6. Player 1 menekan **Aktifkan Suara** dan menyetujui izin mikrofon.
7. Player 2 juga menekan **Aktifkan Suara** dan menyetujui izin mikrofon.
8. Setelah keduanya mengaktifkan mikrofon dan jaringan berhasil bernegosiasi, suara tersambung.
9. Gunakan **Mute Mikrofon** untuk membisukan suara keluar, **Speaker Aktif/Mati** untuk mengatur suara masuk, dan **Akhiri Suara** untuk mematikan mikrofon serta panggilan.

### Tombol voice chat

| Tombol | Fungsi |
|---|---|
| Aktifkan Suara | Meminta izin mikrofon dan mulai voice chat |
| Mute Mikrofon | Mematikan/mengaktifkan audio mikrofon Anda |
| Speaker Aktif/Mati | Membisukan/mengaktifkan suara teman |
| Akhiri Suara | Mengakhiri voice chat dan melepas mikrofon |

Mikrofon tidak pernah aktif otomatis hanya karena pemain masuk ke ruang. Kedua peserta harus mengaktifkannya secara sadar.

## Batasan dan catatan keamanan

- Maksimal dua UID pemain aktif per ruang. Slot dikelola lewat transaksi database dan dilepas saat koneksi terputus melalui `onDisconnect`.
- Batas ini mengontrol keanggotaan pemain pada klien game; sistem ini bukan anti-cheat atau server-authoritative game backend.
- Voice chat hanya mengirim audio; tidak ada video dan tidak ada perekaman percakapan.
- Koneksi suara peer-to-peer dapat gagal pada jaringan tertentu jika TURN tidak tersedia.
- TURN berbayar atau server TURN sendiri dapat menimbulkan biaya transfer data.
- Chat teks masih memerlukan moderasi tambahan (filter kata kasar, report/block, dan anti-spam server-side) sebelum dipakai luas oleh anak-anak.
- Gunakan ruang privat yang dibagikan kepada teman/kelas tepercaya dan dengan pengawasan guru/orang tua. Jangan membagikan alamat rumah, nomor telepon, nama sekolah secara rinci, kata sandi, atau informasi pribadi saat mengobrol.

## Troubleshooting

- **Ruang penuh**: dua slot sedang dipakai. Minta salah satu pemain keluar atau gunakan kode ruang baru.
- **Izin mikrofon ditolak**: buka izin situs di browser, izinkan Microphone, muat ulang, kemudian tekan Aktifkan Suara.
- **Mikrofon tidak ditemukan**: periksa mikrofon/headset dan pilihan input audio pada perangkat.
- **Suara terus menghubungkan**: pastikan kedua pemain sudah mengaktifkan suara. Coba jaringan lain; jika tetap gagal, konfigurasi TURN mungkin diperlukan.
- **Suara hanya satu arah**: periksa izin mikrofon pada kedua perangkat dan status Speaker.
- **`auth/operation-not-allowed`**: aktifkan Anonymous pada Authentication.
- **`auth/unauthorized-domain`**: tambahkan domain GitHub Pages pada Authorized domains.
- **`Permission denied`**: pastikan seluruh Rules terbaru dari `database.rules.json` sudah ditempel dan di-Publish.
- **Chat teks tidak berjalan**: cek `databaseURL`, Anonymous Authentication, dan Rules `messages`.
- **Pemain lain tidak muncul**: pastikan kedua perangkat memakai kode ruang yang sama dan kedua slot belum terisi oleh pemain lain.

## 9. Login Admin untuk mengelola materi

Versi ini juga memiliki panel Admin untuk mengubah nama keenam pos, nama NPC, pengantar, teks bacaan, 30 pertanyaan, empat opsi jawaban, kunci jawaban, dan pembahasan. Posisi bangunan dan model NPC 3D tetap mengikuti konfigurasi bawaan game.

1. Aktifkan **Email/Password** di Firebase Authentication; jangan matikan Anonymous karena pemain tetap memakainya.
2. Buat akun admin melalui Authentication → Users → Add user. Tidak ada pendaftaran admin dari halaman game.
3. Salin UID akun admin, lalu tambahkan data `/admins/{UID}` bernilai boolean `true` pada Realtime Database melalui Firebase Console.
4. Publish ulang `database.rules.json` yang sudah memuat bagian `admins` dan `gameContent`.
5. Upload `admin.js`, `index.html`, `style.css`, `game.js`, `database.rules.json`, dan dokumen panduan admin ke GitHub. Jangan menimpa `firebase-config.js`.
6. Buka game → tombol **Admin** → login dengan email dan password admin.
7. Pilih pos dan nomor soal, edit isinya, lalu klik **Simpan Semua Perubahan**. Muat ulang game agar seluruh papan nama dan soal versi terbaru tampil.

Panduan terperinci tersedia pada `PANDUAN-ADMIN.md`. Hak tulis admin diperiksa oleh Firebase Realtime Database Rules, bukan hanya oleh tampilan browser.

## Tahap 2 — Aktivitas Multiplayer

Pembaruan ini menambahkan `stage2.js` untuk Parkour Challenge, Sepak Bola Penalti 1 vs 1, Festival Mini Games, Emote realtime, dan Papan Skor ruang. Lihat `PANDUAN-TAHAP-2.md` untuk pemasangan dan batasan versi. Tahap 2 memakai jalur `rooms/{roomId}/features` yang sudah disediakan Firebase Rules Tahap 1A.


## Tahap 3 — Misi, Harta Karun, Rumah, Peliharaan, dan Cuaca

Lihat `PANDUAN-TAHAP-3.md`. Modul baru `stage3.js` membuka menu Dunia melalui tombol 🌍. Progres pemain disimpan per UID pada `/playerProfiles/{uid}`; ringkasan rumah/peliharaan dibagikan dalam ruang melalui fitur `s3-public`. Cuaca otomatis mengikuti jadwal Asia/Jakarta.


## Tahap 4 — Ekonomi, Toko, Koleksi, dan Medali

Pembaruan Tahap 4 menambahkan tab **Toko & Koleksi** di panel **Dunia**. Data XP, koin, inventaris, barang terpasang, statistik, dan medali disimpan bersama profil pribadi pemain yang sudah digunakan Tahap 3. Tidak diperlukan node Firebase baru atau perubahan Rules untuk paket ini karena Rules profil sudah membatasi akses berdasarkan UID dan memvalidasi struktur dasar profil.

- Level: 100 XP per level.
- Koin dan XP tetap pribadi per UID.
- Toko menyediakan kostum, koleksi kendaraan, dan dekorasi rumah.
- Pembelian diperiksa terhadap katalog dan saldo sebelum disimpan.
- Medali diberikan otomatis berdasarkan pencapaian.
- Hadiah aktivitas multiplayer diberikan sekali per sesi dan maksimal lima hadiah aktivitas per hari.

Catatan: pemilihan kostum/kendaraan tersimpan sebagai koleksi profil; model karakter 3D dan kendaraan yang dapat dikendarai memerlukan integrasi visual/gameplay tersendiri. Hadiah ekonomi berjalan di sisi klien dan belum merupakan sistem anti-cheat server-authoritative.
