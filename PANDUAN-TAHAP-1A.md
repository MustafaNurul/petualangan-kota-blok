# Petualangan Kota Blok — Tahap 1A: Fondasi Studio Blok Multiplayer

Paket ini dibuat dari ZIP repository yang Anda unggah. File lama tetap dipertahankan; perubahan utama:
- `multiplayer.js`: menambahkan `publishFeature()` dan `watchFeature()` untuk sinkronisasi data fitur per pemain dalam satu ruang.
- `game.js`: menyinkronkan bangunan Studio Blok milik masing-masing pemain ke pemain lain. Bangunan teman terlihat, tetapi pemain hanya dapat menghapus bangunannya sendiri. Data lokal pemain tetap disimpan di perangkatnya.
- `database.rules.json`: menambahkan aturan akses untuk `/rooms/{roomId}/features/{feature}/{uid}` agar hanya pemilik UID yang dapat menulis node miliknya dan hanya anggota ruang yang dapat membaca.

## Cara memasang
1. Cadangkan repository GitHub yang sekarang (Code → Download ZIP).
2. Unggah dan timpa `game.js` serta `multiplayer.js` dari paket ini di root repository.
3. Buka `database.rules.json` di paket ini, salin seluruh isinya.
4. Firebase Console → Realtime Database → Rules. Ganti rules dengan isi file tersebut, lalu tekan **Publish**.
5. GitHub → tunggu Pages selesai deploy.
6. Pada dua perangkat, buka versi website terbaru, masuk ke kode ruang yang sama, lalu aktifkan Studio Blok.
7. Player 1 tempatkan sebuah blok. Player 2 seharusnya melihat blok tersebut. Uji juga sebaliknya.

## Penting
- Jangan menghapus `firebase-config.js`, `rtc-config.js`, `admin.js`, `index.html`, `style.css`, `assets/`, atau file lama lainnya.
- Jangan mengganti konfigurasi Firebase dengan konfigurasi contoh.
- Pastikan Firebase Authentication Anonymous masih aktif karena multiplayer menggunakan autentikasi Firebase.
- Pastikan rules yang dipasang adalah gabungan rules lama + node `features` baru dari paket ini. File `database.rules.json` dalam paket ini sudah mempertahankan rules yang ada dan menambahkan aturan fitur.
- Bangunan dari pemain lain hanya terlihat saat berada di ruang yang sama. Setiap pemain menerbitkan snapshot bangunannya sendiri; ini mencegah snapshot Player 1 menimpa bangunan Player 2.
- Penghapusan massal pada Studio Blok hanya menghapus bangunan milik pemain yang menekan tombol.
- Maksimal objek lokal mengikuti batas game yang sudah ada.

## Status Tahap 1
**Selesai pada paket ini:** fondasi sinkronisasi fitur ruang dan Studio Blok lintas perangkat.

**Belum diklaim selesai:** gameplay balapan cincin multiplayer dan balapan mobil multiplayer. Game yang diunggah memiliki balapan cincin lokal, tetapi belum memiliki mode mobil multiplayer yang dapat langsung diubah menjadi balapan online tanpa membuat/menyesuaikan mekanik kendaraan dan lintasan. Kedua mode itu menjadi pekerjaan berikutnya setelah fondasi ini teruji di dua perangkat.

## Pemeriksaan
File JavaScript diperiksa dengan `node --check` dan JSON rules diperiksa dengan parser JSON. Pengujian langsung dua browser/perangkat belum dapat dilakukan dari sini.
