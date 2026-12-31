# Petualangan Kota Blok — Tahap 3

Tahap 3 menambahkan misi harian dan NPC, perburuan harta karun, rumah pribadi, peliharaan, serta cuaca otomatis. Tahap ini mempertahankan modul Stage 2 dan sistem Firebase/voice/chat/Admin yang sudah ada.

## Paket update
Upload/timpa file `index.html`, `style.css`, `game.js`, `multiplayer.js`, dan `database.rules.json`, lalu tambahkan `stage3.js`. Jangan menimpa `firebase-config.js`, `rtc-config.js`, `admin.js`, `stage2.js`, atau `assets/art.png`.

## Firebase Rules wajib diperbarui
Rules baru menambahkan `/playerProfiles/{uid}`. Data profil pribadi hanya bisa dibaca dan ditulis oleh UID yang sama. Data rumah ringkas untuk teman dikirim melalui `/rooms/{roomId}/features/s3-public/{uid}`, yang memakai aturan fitur ruang yang sudah ada.

1. Firebase Console → Realtime Database → Rules.
2. Salin seluruh isi `database.rules.json` dari paket ini.
3. Ganti rules aktif dan klik Publish.
4. Jangan membuka izin tulis untuk `/playerProfiles` atau `/admins` kepada publik.

## Penggunaan
1. Upload file pembaruan ke root repository GitHub Pages.
2. Perbarui Rules Firebase seperti langkah di atas.
3. Buka game dan masuk ke ruang online untuk sinkronisasi profil rumah dengan teman.
4. Klik tombol `🌍 Dunia`.
5. Buka tab Misi & NPC, Harta Karun, Rumah & Pet, atau Cuaca.

## Data dan privasi
- XP, koin, misi harian, rumah, dan peliharaan disimpan per UID.
- Ringkasan rumah dan peliharaan dibagikan hanya ke pemain lain di ruang multiplayer yang sama.
- Progres ekonomi adalah progres virtual sisi klien; belum anti-cheat berbasis server. Jangan gunakan untuk transaksi uang sungguhan.
- Cuaca memakai jadwal deterministik Asia/Jakarta. Player 1 (slot1) menerbitkan pilihan cuaca melalui fitur ruang `s3-weather`; Player 2 mengikuti nilai dari Player 1. Jika host belum tersedia, perangkat memakai jadwal lokal sebagai fallback. Engine 3D menerapkan preset siang, senja, malam, atau hujan, termasuk efek hujan yang sudah ada.
- Misi pribadi: temukan 2 peti, rawat peliharaan 2 kali, dan hias rumah. Misi bersama: kedua pemain menemukan total 4 peti.
- Peti harta karun berisi teka-teki edukatif yang direset tiap hari WIB untuk masing-masing pemain.

## Batasan tahap ini
- Rumah adalah rumah pribadi berbasis profil/koleksi; teman dapat melihat ringkasannya, bukan memasuki interior 3D yang dapat dijelajahi.
- NPC pemberi misi dan peti harta karun saat ini tersedia melalui panel Dunia, belum ditempatkan sebagai objek 3D interaktif di peta.
- Cuaca otomatis diterapkan pada suasana dunia 3D yang sudah didukung engine (siang/senja/malam/hujan); cuaca ditentukan oleh jam Asia/Jakarta.
- Belum ada backend server untuk memverifikasi koin/XP. Data hadiah bersifat virtual dan dapat dimodifikasi oleh pengguna yang menguasai browser-nya.

## Pemeriksaan paket
JavaScript diperiksa dengan `node --check`, JSON rules dengan parser JSON, serta referensi file dan ID HTML diperiksa secara statis. Pengujian end-to-end dua perangkat dan koneksi Firebase nyata tetap harus dilakukan setelah paket dipasang pada proyek Anda.
