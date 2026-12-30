# Petualangan Kota Blok — GitHub Pages + Multiplayer Online

Game tetap di-host sebagai situs statis di **GitHub Pages**. Multiplayer lintas perangkat memakai **Firebase Authentication (Anonymous)** dan **Firebase Realtime Database** untuk menyinkronkan posisi serta karakter pemain dalam satu ruang.

## Isi folder

```text
Petualangan-Kota-Blok/
├── index.html
├── style.css
├── game.js
├── multiplayer.js
├── firebase-config.js
├── database.rules.json
├── assets/
│   └── art.png
└── README.md
```

## 1. Buat proyek Firebase

1. Buka [Firebase Console](https://console.firebase.google.com/) dan buat proyek baru.
2. Tambahkan aplikasi Web (ikon `</>`), lalu salin konfigurasi aplikasi web.
3. Pada **Authentication → Sign-in method**, aktifkan **Anonymous**.
4. Pada **Realtime Database**, buat database. Pilih lokasi yang dekat dengan mayoritas pemain; untuk Indonesia, pilih lokasi Asia Tenggara bila tersedia.
5. Salin URL Realtime Database yang tampil di konsol. URL tersebut harus sama persis dengan nilai `databaseURL`.

## 2. Isi konfigurasi Firebase

Buka `firebase-config.js`, lalu ganti nilai contoh dengan konfigurasi dari Firebase Console:

```js
window.KOTA_BLOK_FIREBASE_CONFIG = {
  apiKey: 'API_KEY_ANDA',
  authDomain: 'PROJECT_ID.firebaseapp.com',
  databaseURL: 'https://PROJECT_ID-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'PROJECT_ID',
  storageBucket: 'PROJECT_ID.firebasestorage.app',
  messagingSenderId: 'SENDER_ID',
  appId: 'APP_ID'
};
```

Gunakan nilai yang diberikan Firebase untuk proyek Anda; jangan menyalin contoh URL jika URL database proyek berbeda. Konfigurasi web Firebase dan API key yang digunakan di browser bukan service-account key. **Jangan** memasukkan private key, service-account JSON, atau rahasia server ke repositori.

## 3. Pasang aturan keamanan Realtime Database

1. Buka **Realtime Database → Rules** di Firebase Console.
2. Ganti aturan dengan isi file `database.rules.json`.
3. Klik **Publish**.

Aturan ini hanya mengizinkan pengguna yang sudah login anonim membaca daftar pemain, dan setiap pengguna hanya dapat menulis/menghapus data pemain miliknya sendiri. Maksimum 16 pemain per ruang. Jangan mengaktifkan aturan publik `read/write: true` untuk penggunaan umum.

## 4. Izinkan domain GitHub Pages

Di Firebase Console buka **Authentication → Settings → Authorized domains**. Tambahkan domain tempat game diterbitkan, misalnya:

- `USERNAME.github.io`
- domain kustom Anda, bila digunakan.

Ganti `USERNAME` dengan nama akun GitHub Anda. Pastikan juga domain lokal yang dipakai untuk pengujian sudah diizinkan.

## 5. Upload ke GitHub dan aktifkan Pages

1. Buat repository GitHub, misalnya `petualangan-kota-blok`.
2. Upload seluruh isi folder ini ke **root** repository (bukan folder pembungkus tambahan).
3. Buka **Settings → Pages**.
4. Pada **Build and deployment**, pilih **Deploy from a branch**.
5. Pilih branch `main` dan folder `/(root)`, lalu **Save**.
6. Tunggu proses publikasi GitHub Pages selesai. URL biasanya berbentuk `https://USERNAME.github.io/petualangan-kota-blok/`.

Panduan resmi: [GitHub Pages Quickstart](https://docs.github.com/en/pages/quickstart).

## 6. Cara bermain multiplayer

1. Buka situs game dari perangkat pertama.
2. Di layar pembuka, tekan tombol bergambar orang/online.
3. Masukkan nama pemain, lalu tekan **Buat Ruang**.
4. Tekan **Salin tautan** dan kirim kepada teman. Teman dapat membuka tautan itu di perangkat lain, atau memasukkan kode ruang secara manual.
5. Teman menekan **Gabung Ruang**. Setelah itu semua pemain memilih karakter dan menekan **Mulai Bermain**.
6. Avatar pemain lain akan muncul dan mengikuti pergerakan secara realtime.

## Cakupan sinkronisasi saat ini

- Avatar, nama, pilihan karakter, posisi, ketinggian, dan arah hadap pemain disinkronkan secara realtime.
- Status kehadiran pemain dihapus otomatis dari ruang ketika koneksi terputus.
- Setiap pemain tetap memiliki progres kuis, jumlah bintang, dan bangunan sendiri-sendiri. Objek bangunan dan progres misi belum disinkronkan antarperangkat.
- Versi ini adalah sinkronisasi posisi peer-to-room melalui Firebase, bukan simulasi server-authoritative. Jangan gunakan untuk kompetisi berhadiah atau data sensitif.

## Troubleshooting

- **Konfigurasi Firebase belum diisi**: lengkapi `firebase-config.js`.
- **Permission denied**: aktifkan Anonymous Authentication dan terbitkan aturan `database.rules.json`.
- **auth/unauthorized-domain**: tambahkan domain GitHub Pages pada Authorized domains.
- **URL database salah**: salin ulang `databaseURL` dari halaman Realtime Database.
- **Teman tidak muncul**: pastikan kedua perangkat membuka URL aplikasi yang sama dan kode ruang identik.
