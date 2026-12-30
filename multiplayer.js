/*
 * Petualangan Kota Blok — Multiplayer Online
 * Transport: Firebase Authentication (anonymous) + Realtime Database.
 * Players can meet across phones, tablets and computers using a shared room code.
 */
(function (global) {
  'use strict';

  const MAX_NAME_LENGTH = 24;
  const MAX_ROOM_LENGTH = 16;
  const PUBLISH_INTERVAL_MS = 100;

  function cleanRoom(value) {
    return String(value || 'KOTA-BLOK')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, MAX_ROOM_LENGTH) || 'kota-blok';
  }

  function cleanName(value) {
    return String(value || 'Pemain').trim().replace(/[<>]/g, '').slice(0, MAX_NAME_LENGTH) || 'Pemain';
  }

  function validFirebaseConfig(config) {
    if (!config || typeof config !== 'object') return false;
    const required = ['apiKey', 'authDomain', 'databaseURL', 'projectId', 'appId'];
    return required.every((key) => {
      const value = config[key];
      return typeof value === 'string' && value.trim() && !/ISI_|YOUR_|GANTI_/i.test(value);
    });
  }

  class KotaBlokMultiplayer {
    constructor(options) {
      options = options || {};
      this.room = cleanRoom(options.room);
      this.playerName = cleanName(options.playerName);
      this.characterId = options.characterId === 'ameera' ? 'ameera' : 'alvarezy';
      this.playerId = null;
      this.connected = false;
      this.serverConnected = false;
      this.stopping = false;
      this.firebaseApp = null;
      this.database = null;
      this.auth = null;
      this.roomRef = null;
      this.playersRef = null;
      this.myRef = null;
      this.connectionRef = null;
      this.connectionHandler = null;
      this.playersHandler = null;
      this.listeners = new Map();
      this.lastState = {
        name: this.playerName,
        characterId: this.characterId,
        x: 0,
        y: 0,
        z: 6.2,
        rotationY: 0,
        updatedAt: Date.now()
      };
      this.lastPublishAt = 0;
      this.firstConnectionResolve = null;
      this.firstConnectionReject = null;
      this.firstConnectionPromise = null;
      this.connectPromise = null;
      this.registeringPresence = false;
    }

    on(eventName, callback) {
      if (typeof callback !== 'function') return () => {};
      if (!this.listeners.has(eventName)) this.listeners.set(eventName, new Set());
      this.listeners.get(eventName).add(callback);
      return () => this.off(eventName, callback);
    }

    off(eventName, callback) {
      const bucket = this.listeners.get(eventName);
      if (bucket) bucket.delete(callback);
      return this;
    }

    emit(eventName, detail) {
      const bucket = this.listeners.get(eventName);
      if (bucket) {
        bucket.forEach((callback) => {
          try { callback(detail); }
          catch (error) { console.error('[Kota Blok Multiplayer]', error); }
        });
      }
      return this;
    }

    connect() {
      if (this.connectPromise) return this.connectPromise;
      this.connectPromise = this._connect();
      return this.connectPromise;
    }

    async _connect() {
      const firebase = global.firebase;
      const config = global.KOTA_BLOK_FIREBASE_CONFIG;

      if (!firebase || !firebase.auth || !firebase.database) {
        throw new Error('Firebase SDK belum termuat. Periksa koneksi internet lalu muat ulang halaman.');
      }
      if (!validFirebaseConfig(config)) {
        throw new Error('Konfigurasi Firebase belum diisi. Lengkapi firebase-config.js mengikuti README.md.');
      }

      try {
        this.firebaseApp = firebase.apps && firebase.apps.length
          ? firebase.app()
          : firebase.initializeApp(config);
        this.auth = this.firebaseApp.auth();
        // SESSION membuat setiap tab/perangkat memperoleh sesi anonim sendiri.
        await this.auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
        let user = this.auth.currentUser;
        if (!user) {
          const credential = await this.auth.signInAnonymously();
          user = credential.user;
        }
        if (!user || !user.uid) throw new Error('Login anonim Firebase gagal.');
        this.playerId = user.uid;

        this.database = this.firebaseApp.database();
        this.roomRef = this.database.ref('rooms/' + this.room);
        this.playersRef = this.roomRef.child('players');
        this.myRef = this.playersRef.child(this.playerId);
        this.connectionRef = this.database.ref('.info/connected');

        this.playersHandler = (snapshot) => {
          this.emit('players', { room: this.room, players: snapshot.val() || {} });
        };
        this.playersRef.on('value', this.playersHandler, (error) => {
          this.emit('error', { message: 'Tidak dapat membaca ruang: ' + (error.message || 'akses ditolak') });
        });

        this.firstConnectionPromise = new Promise((resolve, reject) => {
          this.firstConnectionResolve = resolve;
          this.firstConnectionReject = reject;
          const timeout = global.setTimeout(() => {
            if (this.firstConnectionReject) {
              this.firstConnectionReject(new Error('Koneksi ke Firebase timeout. Periksa internet dan URL Realtime Database.'));
              this.firstConnectionReject = null;
            }
          }, 18000);
          this.firstConnectionResolve = () => {
            global.clearTimeout(timeout);
            resolve();
          };
        });

        this.connectionHandler = (snapshot) => {
          const online = snapshot.val() === true;
          this.serverConnected = online;
          if (!online) {
            if (this.connected && !this.stopping) {
              this.connected = false;
              this.emit('connection:lost', { room: this.room });
            }
            return;
          }
          this._registerPresence().catch((error) => {
            this.emit('error', { message: 'Gagal mendaftarkan kehadiran pemain: ' + (error.message || 'akses ditolak') });
            if (this.firstConnectionReject) {
              const reject = this.firstConnectionReject;
              this.firstConnectionReject = null;
              this.firstConnectionResolve = null;
              reject(error);
            }
          });
        };
        this.connectionRef.on('value', this.connectionHandler);
        await this.firstConnectionPromise;
        this.connected = true;
        this.emit('connected', { room: this.room, playerId: this.playerId, name: this.playerName });
        return this;
      } catch (error) {
        this._detachListeners();
        this.connected = false;
        throw error;
      }
    }

    async _registerPresence() {
      if (this.stopping || !this.myRef || !this.serverConnected || this.registeringPresence) return;
      this.registeringPresence = true;
      try {
        await this.myRef.onDisconnect().remove();
        if (this.stopping || !this.serverConnected) return;
        this.lastState.updatedAt = Date.now();
        await this.myRef.set(this.lastState);
        const wasConnected = this.connected;
        this.connected = true;
        if (this.firstConnectionResolve) {
          const resolve = this.firstConnectionResolve;
          this.firstConnectionResolve = null;
          this.firstConnectionReject = null;
          resolve();
        } else if (!wasConnected) {
          this.emit('connected', { room: this.room, playerId: this.playerId, name: this.playerName, reconnected: true });
        }
      } finally {
        this.registeringPresence = false;
      }
    }

    publishState(state) {
      if (!state || typeof state !== 'object') return false;
      const now = Date.now();
      if (now - this.lastPublishAt < PUBLISH_INTERVAL_MS) return false;
      this.lastPublishAt = now;

      this.lastState = {
        name: cleanName(state.name || this.playerName),
        characterId: state.characterId === 'ameera' ? 'ameera' : 'alvarezy',
        x: this._safeNumber(state.x),
        y: this._safeNumber(state.y),
        z: this._safeNumber(state.z),
        rotationY: this._safeNumber(state.rotationY),
        updatedAt: now
      };
      if (this.connected && this.serverConnected && this.myRef) {
        this.myRef.update(this.lastState).catch((error) => {
          this.emit('error', { message: 'Gagal mengirim posisi pemain: ' + (error.message || 'koneksi terputus') });
        });
      }
      return true;
    }

    _safeNumber(value) {
      const number = Number(value);
      return Number.isFinite(number) ? Math.max(-100, Math.min(100, number)) : 0;
    }

    getRoomCode() { return this.room.toUpperCase(); }

    async disconnect() {
      if (this.stopping) return this;
      this.stopping = true;
      this.connected = false;
      this.serverConnected = false;
      this._detachListeners();
      if (this.myRef) {
        try { await this.myRef.remove(); } catch (error) {
          console.warn('[Kota Blok Multiplayer] Gagal menghapus status pemain:', error);
        }
      }
      this.emit('disconnected', { room: this.room, playerId: this.playerId });
      this.listeners.clear();
      return this;
    }

    _detachListeners() {
      if (this.playersRef && this.playersHandler) this.playersRef.off('value', this.playersHandler);
      if (this.connectionRef && this.connectionHandler) this.connectionRef.off('value', this.connectionHandler);
      this.playersHandler = null;
      this.connectionHandler = null;
    }
  }

  global.KotaBlokMultiplayer = KotaBlokMultiplayer;
})(window);
