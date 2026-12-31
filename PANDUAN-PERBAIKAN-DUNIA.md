# Petualangan Kota Blok — Perbaikan Cuaca, Voice Chat, Balapan, dan Aktivitas

Paket ini dibuat dari repository GitHub yang Anda unggah. Pembaruan mempertahankan Firebase, GitHub Pages, Admin, profil Tahap 3/4, Studio Blok, chat teks, dan sistem ruang maksimal dua pemain.

## File yang diperbarui

Paket Update berisi file yang harus ditimpa pada root repository:

- `game.js`
- `multiplayer.js`
- `stage2.js`
- `stage3.js`
- `style.css`
- `PANDUAN-PERBAIKAN-DUNIA.md`

`index.html` tidak perlu diganti. Tab Balap Mobil dibuat oleh `stage2.js` ketika panel Aktivitas dibuka.

Jangan menimpa `firebase-config.js`, `rtc-config.js`, `admin.js`, `stage4.js`, `database.rules.json`, atau `assets/art.png`.

## 1. Cara memasang pembaruan

1. Unduh dan ekstrak ZIP Update.
2. Buka repository `petualangan-kota-blok` di GitHub.
3. Pilih **Add file → Upload files**.
4. Unggah lima file kode (`game.js`, `multiplayer.js`, `stage2.js`, `stage3.js`, `style.css`) ke root repository dan timpa file lama.
5. Jangan mengunggah folder pembungkus ZIP.
6. Isi pesan commit, misalnya `Perbaikan cuaca voice chat dan aktivitas`.
7. Klik **Commit changes**.
8. Tunggu GitHub Pages selesai menerbitkan perubahan.
9. Buka game dan tekan `Ctrl + F5` pada komputer. Di HP, tutup tab game lalu buka kembali.

## 2. Cuaca dan waktu bersama

Setiap pemain dalam ruang yang sama sekarang boleh mengubah suasana.

Cara mengubah:
- Tekan tombol suasana di toolbar, atau tekan tombol `T` pada komputer.
- Buka menu **Dunia → Cuaca** dan pilih Siang Cerah, Senja, Malam, atau Hujan.
- Perubahan manual diterbitkan ke ruang Firebase. Perangkat teman menerima perubahan dan memperbarui langit, cahaya, kabut, lampu, serta efek hujan.
- Perubahan manual berlaku sekitar 30 menit, lalu kembali mengikuti siklus otomatis Asia/Jakarta.
- Jika dua pemain mengubah hampir bersamaan, perubahan terakhir berdasarkan cap waktu server Firebase yang dipakai.

Tidak ada Firebase Rules baru untuk fitur cuaca; pembaruan memakai jalur `rooms/{roomId}/features` yang sudah ada.

## 3. Voice chat dua arah

1. Kedua pemain bergabung ke kode ruang yang sama.
2. Keduanya membuka panel Chat.
3. Masing-masing menekan **Aktifkan Suara** dan mengizinkan mikrofon.
4. Tunggu sampai status menyatakan suara terhubung.
5. Jika browser HP tidak memutar audio otomatis, tekan tombol **Speaker Aktif** sekali lagi. Pembaruan ini memakai Web Audio untuk membantu membuka keluaran audio melalui tindakan pengguna dan menyediakan fallback elemen audio.
6. Pastikan volume perangkat tidak nol, tab tidak dibisukan, dan izin mikrofon diberikan untuk situs GitHub Pages.

### Batas jaringan dan TURN

WebRTC memakai STUN untuk mencoba koneksi langsung. Jaringan sekolah, kantor, hotspot, CGNAT, atau firewall tertentu dapat memblokir koneksi langsung. Jika status tetap gagal setelah percobaan ulang, jaringan tersebut mungkin memerlukan TURN relay. TURN membutuhkan layanan/akun dan kredensial dari penyedia. Jangan menaruh kredensial TURN permanen di repository publik; berikan kredensial sementara melalui backend yang aman.

`rtc-config.js` tetap dipertahankan. Jika Anda sudah mempunyai TURN yang aman, tambahkan server itu ke `iceServers` sesuai panduan penyedia layanan.

## 4. Balapan dan Aktivitas

Buka tombol **Aktivitas** setelah bergabung ke ruang online.

Tab yang tersedia:
- Parkour
- Balap Mobil
- Sepak Bola
- Festival
- Emote
- Skor

Player 1 (slot1) memulai satu sesi, lalu Player 2 (slot2) menerima sesi yang sama. Progres masing-masing pemain dikirim terpisah agar data tidak saling menimpa. Panel aktivitas memperbarui indikator lawan ketika data baru masuk.

Balap Mobil adalah mini-game arcade dalam panel Aktivitas: pilih jalur, tekan Gas, gunakan Turbo, dan hindari rintangan. Balapan Cincin tetap berlangsung di arena 3D utama; Player 1 mengirim jadwal mulai bersama dan Player 2 mengikuti jadwal yang sama.

Catatan: Balap Mobil pada versi ini belum menjadi kendaraan 3D yang dapat dikendarai di jalan kota. Mekanik kendaraan 3D penuh memerlukan tahap pengembangan tersendiri.

## 5. Studio Blok dan dunia

Studio Blok tetap memakai sinkronisasi objek per pemilik. Perubahan cuaca dibagikan ke seluruh ruang. Efek dunia yang sudah ada—siklus langit, cahaya matahari/bulan, lampu kota, kabut, hujan, percikan, dan permukaan jalan basah—tetap digunakan.

## 6. Apakah perlu memperbarui Firebase Rules?

Untuk repository yang sudah menggunakan Rules Tahap 4 dengan node `rooms/{roomId}/features`, **tidak perlu mengganti Firebase Rules**. Perubahan ini tidak menambah jalur database baru.

Jika muncul `Permission denied`, periksa bahwa Rules aktif memang Rules Tahap 4 dan bahwa kedua pemain berhasil memperoleh slot anggota ruang.

## 7. Checklist pengujian dua perangkat

1. Player 1 membuat ruang; Player 2 bergabung.
2. Player 1 mengubah cuaca ke Hujan. Pastikan perangkat Player 2 ikut hujan.
3. Player 2 mengubah suasana ke Malam. Pastikan perangkat Player 1 ikut malam.
4. Kedua pemain mengaktifkan mikrofon. Uji suara dua arah bergantian.
5. Jika audio tertahan, tekan Speaker Aktif sekali lagi pada perangkat yang tidak mendengar.
6. Buka Aktivitas. Pastikan tab Balap Mobil terlihat.
7. Player 1 memulai Parkour, Balap Mobil, Sepak Bola, dan Festival secara bergantian.
8. Pastikan Player 2 menerima sesi dan melihat progres lawan.
9. Uji Balap Cincin dari Player 1 dan pastikan Player 2 mulai dengan hitung mundur bersama.
10. Uji Studio Blok dengan menempatkan bangunan dari kedua perangkat.
11. Periksa Admin, soal, profil, toko, rumah, peliharaan, serta progres lama tetap tersedia.

## 8. Pemeriksaan yang sudah dilakukan

- `node --check` pada seluruh file JavaScript di proyek.
- Parsing JSON untuk `database.rules.json`.
- Pemeriksaan ID HTML duplikat.
- Pemeriksaan semua referensi file script lokal pada `index.html`.
- Pemeriksaan bahwa listener kandidat ICE offerer dan answerer membaca jalur lawan yang benar.

Pemeriksaan statis bukan pengganti uji dua perangkat melalui Firebase Anda. Keberhasilan WebRTC pada semua jenis jaringan tidak dapat dijamin tanpa TURN yang sesuai dan pengujian langsung.
