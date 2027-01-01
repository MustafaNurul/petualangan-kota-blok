# Panduan Login Admin dan Edit Materi — Petualangan Kota Blok

Fitur Admin memungkinkan administrator mengganti nama keenam pos, nama NPC, ikon NPC, kategori, kalimat pengantar, teks bacaan, pertanyaan, empat pilihan jawaban, jawaban benar, dan pembahasan. Lokasi pos serta model 3D NPC tidak diubah.

## 1. Update file di GitHub

Upload dan timpa file berikut pada root repository:

- `index.html`
- `style.css`
- `game.js`
- `admin.js` (file baru)
- `database.rules.json`
- `README.md`
- `PANDUAN-ADMIN.md`

Jangan menimpa `firebase-config.js`, `rtc-config.js`, `multiplayer.js`, atau `assets/art.png` jika file yang sudah ada berisi konfigurasi dan versi multiplayer terakhir Anda.

## 2. Aktifkan login Email/Password

1. Buka Firebase Console: https://console.firebase.google.com/
2. Pilih proyek Firebase Petualangan Kota Blok.
3. Buka **Authentication** → **Sign-in method** (atau **Sign-in providers**).
4. Aktifkan **Email/Password**, lalu klik **Save**.
5. Tetap biarkan **Anonymous** aktif. Pemain biasa masih menggunakan login anonim untuk multiplayer.

## 3. Buat akun admin

1. Buka Authentication → **Users**.
2. Klik **Add user**.
3. Masukkan email admin dan password yang kuat.
4. Klik **Add user**.
5. Cari akun yang baru dibuat dan salin nilai **UID**.

Tidak ada menu pendaftaran admin di website. Akun dibuat oleh pemilik proyek melalui Firebase Console. Jangan gunakan akun admin bersama untuk anak/pemain.

## 4. Daftarkan UID sebagai admin di Realtime Database

Aturan keamanan memakai daftar role di `/admins`. Hanya UID yang terdaftar dengan nilai boolean `true` yang dapat menyimpan materi.

Pada Firebase Console:

1. Buka **Realtime Database** → tab **Data**.
2. Tambahkan node root bernama `admins`.
3. Di dalam `admins`, tambahkan child yang namanya sama persis dengan UID admin.
4. Atur nilainya menjadi boolean `true` (bukan teks/string `"true"`).

Struktur contohnya:

```json
{
  "admins": {
    "SALIN_UID_ADMIN_DI_SINI": true
  }
}
```

Jangan menambahkan `.write` terbuka pada path `/admins`. File Rules hanya mengizinkan admin membaca entri UID miliknya sendiri dan tidak memberikan izin tulis dari website kepada siapa pun pada daftar admin.

## 5. Publish Realtime Database Rules

1. Buka **Realtime Database** → **Rules**.
2. Buka file `database.rules.json` dari paket pembaruan ini.
3. Salin seluruh isi file dan timpa seluruh isi Rules lama di Firebase Console.
4. Klik **Publish**.

Rules versi ini mempertahankan jalur multiplayer yang sudah ada dan menambahkan:

- `/admins/{uid}`: user yang login hanya dapat membaca status role miliknya sendiri; tidak ada izin tulis dari klien.
- `/gameContent/stations`: dapat dibaca publik agar semua pemain memperoleh soal terkini, tetapi hanya UID yang terdaftar di `/admins/{uid}` dengan nilai `true` yang boleh menulis.

Rules diterapkan di server Firebase. Mengunggah file JSON ke GitHub saja tidak memperbarui Rules aktif.

## 6. Login ke panel Admin

1. Buka website Petualangan Kota Blok.
2. Klik tombol **Admin** (ikon perkakas) pada bar atas.
3. Masukkan email dan password akun admin yang dibuat pada langkah 3.
4. Klik **Masuk sebagai Admin**.
5. Jika akun benar tetapi muncul pesan bahwa UID belum terdaftar, periksa langkah 4 dan pastikan nilai di database adalah boolean `true`.

Akun admin menggunakan Firebase Authentication Email/Password pada aplikasi Firebase terpisah agar sesi pemain anonim untuk multiplayer tidak diganti.

## 7. Mengedit nama pos dan soal

Setelah berhasil login:

1. Pada **Pilih pos yang akan diedit**, pilih satu dari enam pos.
2. Ubah **Nama pos (judul)** untuk nama yang terlihat di peta dan panel kuis.
3. Ubah **Nama warga/NPC**, ikon, kategori, atau pengantar bila diperlukan.
4. Pilih nomor soal (1–5).
5. Ubah teks bacaan (opsional), pertanyaan, pilihan A–D, jawaban benar, dan pembahasan.
6. Pindah ke pos/soal lain bila ingin melakukan perubahan berikutnya. Isian sebelumnya akan disimpan sementara di formulir sampai tombol simpan ditekan.
7. Klik **Simpan Semua Perubahan**.
8. Tunggu status berhasil disimpan.
9. Klik **Muat Ulang Game** atau refresh halaman untuk menerapkan perubahan pada papan nama 3D, peta, dan kuis.

Setiap pos tetap memiliki 5 soal. Setiap soal wajib memiliki 4 pilihan, satu jawaban benar, dan pembahasan. Teks bacaan boleh dikosongkan jika soal tidak memerlukannya. Gunakan `{nama}` pada kalimat pengantar jika ingin menyisipkan nama karakter pemain.

## 8. Jika gagal login atau menyimpan

- `auth/operation-not-allowed`: Email/Password belum diaktifkan.
- `auth/invalid-credential`: email/password salah, atau akun belum dibuat.
- `Permission denied`: UID belum ada pada `/admins`, nilainya bukan boolean `true`, atau Rules belum di-Publish.
- `Konfigurasi Firebase belum diisi`: isi `firebase-config.js` dengan konfigurasi Web App dan database URL proyek Anda.
- Perubahan tersimpan tetapi belum terlihat di game: refresh halaman; konten dibaca saat game dimulai.

## 9. Keamanan

- Jangan membuat tombol pendaftaran admin publik.
- Jangan menyimpan password di source code atau GitHub.
- Jangan memberikan akses admin kepada pemain biasa.
- Jangan mengizinkan klien menulis ke `/admins`.
- Jangan mengunggah Service Account JSON atau private key Admin SDK ke repository.
- Jika akun admin tidak lagi diperlukan, hapus akun tersebut dari Authentication dan hapus entri UID dari `/admins`.

Fitur admin mengedit konten game saja. Sistem ini tidak mengubah posisi bangunan, bentuk lingkungan, progres lokal pemain, atau skor multiplayer yang sudah ada.
