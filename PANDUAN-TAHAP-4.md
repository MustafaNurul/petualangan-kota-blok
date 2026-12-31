# Panduan Tahap 4 — Level, XP, Koin, Toko, Koleksi, dan Medali

Tahap 4 menambahkan ekonomi pemain ke profil pribadi yang sudah dibuat pada Tahap 3.

## Fitur
- Level dihitung dari total XP: setiap 100 XP menaikkan satu level.
- XP dan koin tetap terpisah untuk setiap UID pemain.
- Toko kostum: Set Penjelajah, Baju Astronaut, Kostum Pahlawan, Penjaga Hutan.
- Koleksi kendaraan: Kart Awal, Mobil Balap Merah, Buggy Biru, Skuter Ceria.
- Toko dekorasi rumah memakai katalog dekorasi yang tersimpan di profil rumah Tahap 3.
- Barang yang dimiliki dapat dipilih/dipakai pada profil.
- Medali otomatis: Langkah Pertama, Bintang Parkour, Jago Penalti, Bintang Festival, Pembeli Pertama, Kolektor Hebat, Penemu Harta, Level 5, Level 10.
- Hadiah dari aktivitas Tahap 2 diberikan sekali per sesi untuk tiap pemain. Batas hadiah aktivitas adalah 5 sesi per hari per pemain.

## Cara memasang
1. Cadangkan repository GitHub dengan Code → Download ZIP.
2. Ekstrak ZIP pembaruan Tahap 4.
3. Unggah dan timpa file berikut pada root repository:
   - `index.html`
   - `style.css`
   - `stage2.js`
   - `stage3.js`
4. Tambahkan file baru `stage4.js` ke root repository.
5. `README.md` dan `PANDUAN-TAHAP-4.md` boleh diperbarui sebagai dokumentasi.
6. Jangan menimpa `firebase-config.js`, `rtc-config.js`, `multiplayer.js`, `admin.js`, `game.js`, `stage2.js` dari paket yang tidak termasuk update, atau folder `assets/` secara sembarangan. Gunakan tepat file yang tercantum di atas.
7. Tunggu GitHub Pages selesai deploy, lalu buka situs dengan hard refresh (Ctrl+F5).

## Firebase
Tidak diperlukan perubahan Rules untuk Tahap 4 apabila Rules Tahap 3 sudah aktif. Tahap 4 memperluas object profil yang sudah disimpan di `playerProfiles/{uid}`. Rules Tahap 3 sudah memberikan akses hanya kepada UID pemilik dan memvalidasi field dasar `version`, `xp`, `coins`, `daily`, `house`, serta `pet`; field tambahan `inventory`, `equipped`, `stats`, dan `medals` berada di dalam object profil yang sama.

Jangan ganti `firebase-config.js` atau menghapus data `playerProfiles` yang sudah ada. Profil lama akan dinormalisasi dan diberi default inventaris saat dibaca.

## Uji coba
1. Masuk ke game sebagai pemain.
2. Bergabung ke ruang online jika ingin menguji hadiah aktivitas multiplayer.
3. Buka **Dunia** → **Toko & Koleksi**.
4. Periksa Level, XP, dan saldo koin.
5. Beli satu kostum yang terjangkau; saldo harus berkurang dan barang berubah menjadi dimiliki.
6. Pilih barang yang sudah dimiliki; status pilihan harus berubah.
7. Buka tab Dekorasi; beli satu dekorasi lalu periksa tab Rumah & Pet pada panel Dunia.
8. Selesaikan Parkour (8 langkah), adu penalti (5 tendangan), atau mini-game Festival. Hadiah yang memenuhi syarat diberikan sekali untuk sesi itu.
9. Buka Medali dan periksa pencapaian yang sudah diperoleh.
10. Muat ulang browser dan pastikan profil tetap tersimpan.
11. Masuk dengan UID pemain kedua dan pastikan saldo serta inventaris kedua pemain berbeda.

## Catatan batasan dan keamanan
- Kostum dan kendaraan pada versi ini adalah item koleksi/profil yang dapat dipilih. Penerapan skin pada model 3D dan kendaraan yang benar-benar dapat dikendarai membutuhkan integrasi visual dan mode balap mobil tersendiri.
- Hadiah aktivitas divalidasi di sisi klien berdasarkan hasil mini-game. Ini mencegah klaim ganda biasa pada sesi yang sama dan membatasi hadiah harian, tetapi bukan anti-cheat kuat terhadap pemain yang memodifikasi browser. Untuk ekonomi kompetitif yang tahan manipulasi, hadiah harus dihitung oleh backend tepercaya.
- Pemeriksaan sintaks dan struktur lokal bukan pengganti tes langsung pada Firebase, GitHub Pages, dan dua perangkat nyata.
