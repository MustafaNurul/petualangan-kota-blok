/*
 * Konfigurasi WebRTC untuk voice chat.
 * STUN publik di bawah membantu dua perangkat menemukan jalur koneksi langsung.
 * Jika voice chat gagal pada jaringan tertentu, tambahkan TURN server milik Anda
 * pada array iceServers. Jangan mengunggah kredensial TURN yang bersifat rahasia
 * ke repository publik; gunakan backend untuk memberikan kredensial TURN sementara.
 */
window.KOTA_BLOK_RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
    // Contoh TURN (ganti dengan layanan TURN Anda):
    // {
    //   urls: 'turn:turn.example.com:3478',
    //   username: 'USERNAME_TURN',
    //   credential: 'PASSWORD_TURN'
    // }
  ]
};
