/*
 * Petualangan Kota Blok — Multiplayer Online
 * Firebase Realtime Database: presence, player states, text chat, WebRTC signaling.
 * Voice audio is peer-to-peer. All players must enable their microphones manually.
 */
(function (global) {
  'use strict';

  const MAX_NAME_LENGTH = 24;
  const MAX_ROOM_LENGTH = 16;
  const PUBLISH_INTERVAL_MS = 100;
  const MAX_CHAT_LENGTH = 280;
  const CHAT_HISTORY_LIMIT = 50;
  const CHAT_SEND_INTERVAL_MS = 450;
  const ROOM_SLOTS = ['slot1', 'slot2', 'slot3', 'slot4'];
  const DEFAULT_ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];

  function cleanRoom(value) {
    return String(value || 'KOTA-BLOK').trim().toLowerCase()
      .replace(/[^a-z0-9_-]/g, '').slice(0, MAX_ROOM_LENGTH) || 'kota-blok';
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

  function makeSessionId() {
    const random = Math.random().toString(36).slice(2, 12);
    return Date.now().toString(36) + '-' + random;
  }

  class KotaBlokMultiplayer {
    constructor(options) {
      options = options || {};
      this.room = cleanRoom(options.room);
      this.isClass = this.room.startsWith('kelas-');
      this.maxPlayers = this.isClass ? 30 : 4;
      this.slots = this.isClass ? Array.from({length:30},(_,i)=>'slot'+(i+1)) : ROOM_SLOTS;
      this.features = new Set();
      this.serverOffset = 0;
      this.callEpoch = 0;
      this.playerName = cleanName(options.playerName);
      this.characterId = options.characterId === 'ameera' ? 'ameera' : 'alvarezy';
      this.playerId = null;
      this.memberSlot = null;
      this.connected = false;
      this.serverConnected = false;
      this.stopping = false;
      this.firebaseApp = null;
      this.database = null;
      this.auth = null;
      this.roomRef = null;
      this.playersRef = null;
      this.myRef = null;
      this.membersRef = null;
      this.memberRef = null;
      this.messagesRef = null;
      this.messagesQuery = null;
      this.messagesHandler = null;
      this.lastChatSendAt = 0;
      this.connectionRef = null;
      this.connectionHandler = null;
      this.playersHandler = null;
      this.voicePresenceRef = null;
      this.voicePresenceHandler = null;
      this.voiceCallsRef = null;
      this.links = new Map();
      this.voicePresence = {};
      this.lastPlayers = {};
      this.localStream = null;
      this.remoteStream = null;
      this.peerConnection = null;
      this.voiceEnabled = false;
      this.voiceMuted = false;
      this.voiceSpeakerEnabled = true;
      this.voicePeerId = null;
      this.voicePeerName = '';
      this.voiceRole = null;
      this.voiceSessionId = null;
      this.voiceCallRef = null;
      this.voiceCandidateOutRef = null;
      this.callSubscriptions = [];
      this.seenCandidateIds = new Set();
      this.pendingIceCandidates = [];
      this.voiceSetupPromise = null;
      this.voiceCallStarting = false;
      this.voiceRecoveryTimer = null;
      this.voiceRecoveryAttempts = 0;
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
        this.firebaseApp = firebase.apps && firebase.apps.length ? firebase.app() : firebase.initializeApp(config);
        this.auth = this.firebaseApp.auth();
        await this.auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
        let user = this.auth.currentUser;
        if (!user) {
          const credential = await this.auth.signInAnonymously();
          user = credential.user;
        }
        if (!user || !user.uid) throw new Error('Login anonim Firebase gagal.');
        this.playerId = user.uid;

        this.database = this.firebaseApp.database();
        this.roomRef = this.database.ref((this.isClass ? 'classRooms/' : 'rooms/') + this.room);
        this.playersRef = this.roomRef.child('players');
        this.myRef = this.playersRef.child(this.playerId);
        this.membersRef = this.roomRef.child('members');
        this.voicePresenceRef = this.isClass ? null : this.roomRef.child('voicePresence');
        this.voiceCallsRef = this.isClass ? null : this.roomRef.child('voiceMesh');
        this.messagesRef = this.roomRef.child('messages');
        this.connectionRef = this.database.ref('.info/connected');
        this.clockRef = this.database.ref('.info/serverTimeOffset');
        this.clockHandler = snap => { this.serverOffset = Number(snap.val()) || 0; };
        this.clockRef.on('value', this.clockHandler);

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
              this._pauseRoom();
              this.voiceEnabled = false;
              if (this.localStream) {
                this.localStream.getTracks().forEach((track) => track.stop());
                this.localStream = null;
              }
              this.voiceMuted = false;
              this._closePeerConnection({ removeCall: false });
              this._emitVoiceState('Koneksi terputus. Mikrofon dimatikan untuk keamanan.');
              this.emit('connection:lost', { room: this.room });
            }
            return;
          }
          this._registerPresence().catch((error) => {
            this.emit('error', { message: error && error.message ? error.message : 'Gagal mendaftarkan pemain.' });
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
        this.emit('connected', { room: this.room, playerId: this.playerId, name: this.playerName, slot: this.memberSlot });
        return this;
      } catch (error) {
        this._detachListeners();
        this.connected = false;
        throw error;
      }
    }

    async _claimRoomSlot() {
      const existing = (await this.membersRef.once('value')).val() || {};
      this.memberSlot = this.slots.find(k=>existing[k]===this.playerId) || this.memberSlot;
      const preferred = this.memberSlot && this.slots.includes(this.memberSlot) ? [this.memberSlot] : [];
      const open=this.slots.filter(slot=>!preferred.includes(slot)&&!existing[slot]);
      if(this.isClass){
        const first=open[0]==='slot1'?1:0;
        for(let i=open.length-1;i>first;i--){
          const j=first+Math.floor(Math.random()*(i-first+1));
          [open[i],open[j]]=[open[j],open[i]];
        }
      }
      const order=preferred.concat(open);
      for (const slot of order) {
        const ref = this.membersRef.child(slot);
        const result = await ref.transaction((current) => {
          if (current === null || current === this.playerId) return this.playerId;
          return undefined;
        });
        if (result && result.committed) {
          // The transaction claims an empty slot atomically; register its cleanup immediately.
          try {
            await ref.onDisconnect().remove();
          } catch (error) {
            try { await ref.remove(); } catch (_) {}
            throw new Error('Tidak dapat menyiapkan pembersihan slot pemain: ' + (error.message || 'akses ditolak'));
          }
          this.memberSlot = slot;
          this.memberRef = ref;
          return slot;
        }
      }
      throw new Error('Ruang penuh. Maksimal '+this.maxPlayers+' pemain dapat berada dalam satu ruang. Buat ruang baru atau gunakan kode ruang lain.');
    }

    async _registerPresence() {
      if (this.stopping || !this.myRef || !this.serverConnected || this.registeringPresence) return;
      this.registeringPresence = true;
      try {
        await this._claimRoomSlot();
        await this.myRef.onDisconnect().remove();
        if (this.stopping || !this.serverConnected) return;
        this.lastState.updatedAt = Date.now();
        await this.myRef.set(this.lastState);

        if (!this.playersHandler) {
          this.playersHandler = (snapshot) => {
            if(this.isClass){
              this.pendingPlayers=snapshot;
              if(!this.flushTimer)this.flushTimer=global.setTimeout(()=>{
                this.flushTimer=null;
                if(this.stopping||!this.serverConnected)return;
                this._deliverPlayers(this.pendingPlayers);
              },65);
              return;
            }
            this._deliverPlayers(snapshot);
          };
          this.playersRef.on('value', this.playersHandler, (error) => {
            this.emit('error', { message: 'Tidak dapat membaca ruang: ' + (error.message || 'akses ditolak') });
          });
        }
        this._attachChatListener();
        if (!this.isClass) this._attachVoicePresenceListener();
        if (this.voiceEnabled) {
          await this.voicePresenceRef.child(this.playerId).onDisconnect().remove();
          await this.voicePresenceRef.child(this.playerId).set(true);
        }

        const wasConnected = this.connected;
        this.connected = true;
        this.features.forEach(entry => entry.start());
        this._syncVoiceState();
        if (this.firstConnectionResolve) {
          const resolve = this.firstConnectionResolve;
          this.firstConnectionResolve = null;
          this.firstConnectionReject = null;
          resolve();
        } else if (!wasConnected) {
          this.emit('connected', { room: this.room, playerId: this.playerId, name: this.playerName, reconnected: true, slot: this.memberSlot });
        }
      } catch (error) {
        if (this.memberRef) {
          try { await this.memberRef.remove(); } catch (_) {}
          this.memberRef = null;
          this.memberSlot = null;
        }
        throw error;
      } finally {
        this.registeringPresence = false;
      }
    }

    _attachChatListener() {
      if (!this.messagesRef || this.messagesHandler || this.stopping) return;
      this.messagesQuery = this.messagesRef.orderByChild('createdAt').limitToLast(CHAT_HISTORY_LIMIT);
      this.messagesHandler = (snapshot) => {
        const messages = [];
        snapshot.forEach((child) => {
          const value = child.val() || {};
          if (!value || typeof value.text !== 'string' || !value.text.trim()) return;
          messages.push({
            id: child.key,
            senderId: String(value.senderId || ''),
            senderName: cleanName(value.senderName),
            text: value.text.slice(0, MAX_CHAT_LENGTH),
            createdAt: Number(value.createdAt) || Date.now()
          });
        });
        messages.sort((a, b) => a.createdAt - b.createdAt);
        this.emit('chat:messages', { room: this.room, messages });
      };
      this.messagesQuery.on('value', this.messagesHandler, (error) => {
        this.emit('chat:error', { message: 'Chat tidak dapat dimuat: ' + (error && error.message ? error.message : 'akses ditolak') });
      });
    }

    async sendChatMessage(value) {
      const text = String(value == null ? '' : value)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .trim().slice(0, MAX_CHAT_LENGTH);
      if (!text) throw new Error('Pesan chat tidak boleh kosong.');
      if (!this.connected || !this.serverConnected || !this.messagesRef || !this.playerId) {
        throw new Error('Anda belum terhubung ke ruang online.');
      }
      const now = Date.now();
      if (now - this.lastChatSendAt < CHAT_SEND_INTERVAL_MS) throw new Error('Tunggu sebentar sebelum mengirim pesan berikutnya.');
      this.lastChatSendAt = now;
      const messageRef = this.messagesRef.push();
      await messageRef.set({
        senderId: this.playerId,
        senderName: this.playerName,
        text,
        createdAt: global.firebase.database.ServerValue.TIMESTAMP
      });
      return messageRef.key;
    }

    _attachVoicePresenceListener() {
      if (!this.voicePresenceRef || this.voicePresenceHandler || this.stopping) return;
      this.voicePresenceHandler = (snapshot) => {
        this.voicePresence = snapshot.val() || {};
        this._emitVoiceState();
        this._syncVoiceState();
      };
      this.voicePresenceRef.on('value', this.voicePresenceHandler, (error) => {
        this.emit('voice:error', { message: 'Status voice chat tidak dapat dibaca: ' + (error.message || 'akses ditolak') });
      });
    }

    _rtcConfiguration() {
      const supplied = global.KOTA_BLOK_RTC_CONFIG;
      if (supplied && Array.isArray(supplied.iceServers) && supplied.iceServers.length) {
        return Object.assign({
          iceCandidatePoolSize: 8,
          bundlePolicy: 'max-bundle',
          rtcpMuxPolicy: 'require'
        }, supplied, { iceServers: supplied.iceServers });
      }
      return {
        iceServers: DEFAULT_ICE_SERVERS,
        iceCandidatePoolSize: 8,
        bundlePolicy: 'max-bundle',
        rtcpMuxPolicy: 'require'
      };
    }

    async enableVoice() {
      if (this.isClass) throw new Error('Mode Kelas hanya mendukung chat teks.');
      if (this.voiceEnabled && this.localStream && this.localStream.getAudioTracks().some((track) => track.readyState === 'live')) return true;
      if (!this.connected || !this.serverConnected) throw new Error('Masuk ke ruang online terlebih dahulu sebelum mengaktifkan suara.');
      if (!global.navigator || !global.navigator.mediaDevices || !global.navigator.mediaDevices.getUserMedia) {
        throw new Error('Browser ini tidak mendukung akses mikrofon. Gunakan browser terbaru melalui HTTPS.');
      }
      if (!global.RTCPeerConnection) throw new Error('Browser ini belum mendukung WebRTC. Perbarui browser Anda.');
      if (!this.localStream) {
        try {
          this.localStream = await global.navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            video: false
          });
        } catch (error) {
          if (error && (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError')) {
            throw new Error('Izin mikrofon ditolak. Izinkan mikrofon melalui pengaturan situs/browser, lalu coba lagi.');
          }
          if (error && error.name === 'NotFoundError') throw new Error('Mikrofon tidak ditemukan pada perangkat ini.');
          throw new Error('Mikrofon tidak dapat diaktifkan: ' + (error && error.message ? error.message : 'kesalahan perangkat'));
        }
      }
      if (!this.connected || this.stopping || !this.serverConnected || !this.localStream) {
        if (this.localStream) this.localStream.getTracks().forEach(track => track.stop());
        this.localStream = null;
        return false;
      }
      this.voiceMuted = false;
      this.localStream.getAudioTracks().forEach((track) => { track.enabled = true; });
      const ownPresenceRef = this.voicePresenceRef.child(this.playerId);
      try {
        await ownPresenceRef.onDisconnect().remove();
        await ownPresenceRef.set(true);
        if (!this.localStream || !this.connected || this.stopping) {
          await ownPresenceRef.remove();
          return false;
        }
      } catch (error) {
        if (this.localStream) this.localStream.getTracks().forEach((track) => track.stop());
        this.localStream = null;
        throw new Error('Firebase menolak status voice chat. Pastikan database.rules.json terbaru sudah di-Publish. ' + (error && error.message ? error.message : ''));
      }
      this.voiceEnabled = true;
      this._emitVoiceState();
      this._syncVoiceState();
      return true;
    }

    setVoiceMuted(muted) {
      this.voiceMuted = !!muted;
      if (this.localStream) this.localStream.getAudioTracks().forEach((track) => { track.enabled = !this.voiceMuted; });
      this._emitVoiceState();
      return this.voiceMuted;
    }

    toggleVoiceMuted() { return this.setVoiceMuted(!this.voiceMuted); }

    setVoiceSpeakerEnabled(enabled) {
      this.voiceSpeakerEnabled = !!enabled;
      this.resumeSpeakers();
      this.emit('voice:speaker', { enabled: this.voiceSpeakerEnabled });
      this._emitVoiceState();
      return this.voiceSpeakerEnabled;
    }

    toggleVoiceSpeaker() { return this.setVoiceSpeakerEnabled(!this.voiceSpeakerEnabled); }

    async disableVoice() {
      this.voiceEnabled = false;
      this.voiceRecoveryAttempts = 0;
      if (this.voiceRecoveryTimer) global.clearTimeout(this.voiceRecoveryTimer);
      this.voiceRecoveryTimer = null;
      try {
        if (this.voicePresenceRef && this.playerId && this.serverConnected) {
          await this.voicePresenceRef.child(this.playerId).remove();
        }
      } catch (error) {
        console.warn('[Kota Blok Voice] Tidak dapat memperbarui status mikrofon:', error);
      }
      await this._closePeerConnection({ removeCall: true });
      if (this.localStream) {
        this.localStream.getTracks().forEach((track) => track.stop());
        this.localStream = null;
      }
      this.voiceMuted = false;
      this.remoteStream = null;
      this.emit('voice:remote-stream', { stream: null, peerName: this.voicePeerName });
      this._emitVoiceState('Suara dimatikan. Chat teks tetap tersedia.');
      return true;
    }

    resumeSpeakers() {
      for (const {audio} of this.links.values()) {
        audio.muted = !this.voiceSpeakerEnabled;
        if (!audio.muted && audio.srcObject) audio.play().catch(() => {
          this.emit('voice:error', {message:'Tekan Speaker untuk mengizinkan audio.'});
        });
      }
    }

    _dropLink(id) {
      const link = this.links.get(id);
      this.links.delete(id);
      link.audio.pause();
      link.audio.srcObject = null;
      link.audio.remove();
      link.stopping = true;
      link.voiceEnabled = false;
      link.listeners.clear();
      global.clearTimeout(link.voiceRecoveryTimer);
      return link._closePeerConnection({removeCall:this.serverConnected});
    }

    _syncGroup() {
      const active = Object.keys(this.lastPlayers || {}).filter(id =>
        id !== this.playerId && this.voicePresence[id] && this.voiceEnabled && this.connected && !this.stopping).slice(0,3);
      for (const id of this.links.keys()) if (!active.includes(id)) this._dropLink(id);
      for (const id of active) {
        if (this.links.has(id)) continue;
        const link = new KotaBlokMultiplayer({room:this.room,playerName:this.playerName});
        const audio = new global.Audio();
        audio.autoplay = true;
        audio.playsInline = true;
        audio.hidden = true;
        audio.muted = !this.voiceSpeakerEnabled;
        global.document.body.appendChild(audio);
        Object.assign(link,{audio, pair:true, connected:true,serverConnected:true,voiceEnabled:true,
          playerId:this.playerId,localStream:this.localStream,voicePresence:{[id]:true},
          lastPlayers:{[id]:this.lastPlayers[id]},
          voiceCallsRef:this.voiceCallsRef.child(this.playerId < id ? id : this.playerId)});
        this.links.set(id,link);
        link.on('voice:remote-stream', ({stream})=>{
          if (audio.srcObject !== stream) audio.srcObject = stream;
          if (stream) this.resumeSpeakers();
        });
        link.on('voice:error',e=>this.emit('voice:error',e));
        link.on('voice:state',()=>this._emitVoiceState());
        link._syncVoiceState();
      }
      this._emitVoiceState();
    }

    _peerFromRoom() {
      const peers = Object.entries(this.lastPlayers || {}).filter(([id, value]) => id !== this.playerId && value);
      if (!peers.length) return null;
      const [id, data] = peers[0];
      return { id, name: cleanName(data.name || 'Pemain') };
    }

    _emitVoiceState(message) {
      if (!this.pair && this.voiceEnabled) {
        const count = [...this.links.values()].filter(l=>l.peerConnection?.connectionState==='connected').length;
        this.emit('voice:state',{enabled:true,muted:this.voiceMuted,speakerEnabled:this.voiceSpeakerEnabled,
          connected:count>0,message:message || (this.links.size ? 'Suara teman tersambung '+count+' / '+this.links.size : 'Mikrofon aktif. Menunggu teman.')});
        return;
      }
      const peer = this._peerFromRoom();
      const peerEnabled = !!(peer && this.voicePresence[peer.id]);
      const pcState = this.peerConnection ? this.peerConnection.connectionState : 'new';
      this.emit('voice:state', {
        enabled: this.voiceEnabled,
        muted: this.voiceMuted,
        speakerEnabled: this.voiceSpeakerEnabled,
        peerEnabled,
        peerName: peer ? peer.name : '',
        peerPresent: !!peer,
        connectionState: pcState,
        connected: pcState === 'connected',
        message: message || this._voiceMessage(peer, peerEnabled, pcState)
      });
    }

    _voiceMessage(peer, peerEnabled, pcState) {
      if (!this.connected) return 'Hubungkan ke ruang online terlebih dahulu.';
      if (!this.voiceEnabled) return 'Chat suara mati. Tekan Aktifkan Suara untuk mulai.';
      if (!peer) return 'Mikrofon aktif. Menunggu pemain kedua masuk ke ruang.';
      if (!peerEnabled) return 'Mikrofon Anda aktif. Menunggu ' + peer.name + ' mengaktifkan suara.';
      if (pcState === 'connected') return 'Suara terhubung dengan ' + peer.name + '.';
      if (pcState === 'failed') return 'Koneksi suara gagal. Jaringan mungkin memerlukan TURN.';
      return 'Menghubungkan suara dengan ' + peer.name + '…';
    }

    _syncVoiceState() {
      if(this.isClass)return;
      if (!this.pair) return this._syncGroup();
      if (!this.connected || !this.voiceEnabled || this.stopping) {
        this._emitVoiceState();
        return;
      }
      const peer = this._peerFromRoom();
      if (!peer) {
        if (this.peerConnection || this.offerWatch) this._closePeerConnection({ removeCall: true });
        this._emitVoiceState();
        return;
      }
      this.voicePeerName = peer.name;
      if (!this.voicePresence[peer.id]) {
        if (this.peerConnection && this.voicePeerId === peer.id) this._closePeerConnection({ removeCall: true });
        else { this._stopOfferWatch(); this._clearCallSubscriptions(); }
        this._emitVoiceState();
        return;
      }
      if (String(this.playerId) < String(peer.id)) this._startVoiceOffer(peer).catch((error) => this._voiceFailure(error));
      else this._watchVoiceOffer(peer);
      this._emitVoiceState();
    }

    _createPeerConnection(peer, role, sessionId) {
      const pc = new global.RTCPeerConnection(this._rtcConfiguration());
      this.peerConnection = pc;
      this.voicePeerId = peer.id;
      this.voicePeerName = peer.name;
      this.voiceRole = role;
      this.voiceSessionId = sessionId;
      this.pendingIceCandidates = [];
      this.seenCandidateIds = new Set();
      if (this.localStream) {
        this.localStream.getTracks().forEach((track) => pc.addTrack(track, this.localStream));
      }
      pc.ontrack = (event) => {
        // Build one stable remote stream for Safari/Chrome/Firefox. Some mobile
        // browsers omit event.streams[0] or fire track before audio is unmuted.
        if (event.streams && event.streams[0]) {
          this.remoteStream = event.streams[0];
        } else {
          if (!this.remoteStream) this.remoteStream = new global.MediaStream();
          if (event.track && !this.remoteStream.getTracks().some((track) => track.id === event.track.id)) {
            this.remoteStream.addTrack(event.track);
          }
        }
        if (event.track) {
          event.track.enabled = true;
          event.track.onunmute = () => {
            if (pc !== this.peerConnection) return;
            this.emit('voice:diagnostic', { code: 0, message: 'Audio teman mulai diterima.' });
            this.emit('voice:remote-stream', { stream: this.remoteStream, peerName: this.voicePeerName });
          };
          event.track.onmute = () => this.emit('voice:diagnostic', { code: 0, message: 'Audio teman sementara terdiam; menunggu paket suara.' });
          event.track.onended = () => this.emit('voice:diagnostic', { code: 0, message: 'Track audio teman berakhir.' });
        }
        this.emit('voice:remote-stream', { stream: this.remoteStream, peerName: this.voicePeerName });
      };
      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        if (state === 'connected') {
          this.voiceRecoveryAttempts = 0;
          if (this.voiceRecoveryTimer) global.clearTimeout(this.voiceRecoveryTimer);
          this.voiceRecoveryTimer = null;
        } else if (state === 'failed') {
          this._scheduleVoiceRecovery(1200);
        } else if (state === 'disconnected') {
          this._scheduleVoiceRecovery(4500);
        }
        this._emitVoiceState();
      };
      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
          this.voiceRecoveryAttempts = 0;
          if (this.voiceRecoveryTimer) global.clearTimeout(this.voiceRecoveryTimer);
          this.voiceRecoveryTimer = null;
        } else if (pc.iceConnectionState === 'failed') {
          this._scheduleVoiceRecovery(1200);
        } else if (pc.iceConnectionState === 'disconnected') {
          this._scheduleVoiceRecovery(4500);
        }
        this._emitVoiceState();
      };
      pc.onicecandidateerror = (event) => {
        this.emit('voice:diagnostic', { code: event.errorCode || 0, message: event.errorText || 'ICE candidate error' });
      };
      pc.onicegatheringstatechange = () => {
        this.emit('voice:diagnostic', { code: 0, message: 'Pengumpulan jalur suara: ' + pc.iceGatheringState });
      };
      return pc;
    }

    _scheduleVoiceRecovery(delay) {
      if (this.voiceRecoveryTimer || !this.voiceEnabled || this.stopping) return;
      this.voiceRecoveryTimer = global.setTimeout(async () => {
        this.voiceRecoveryTimer = null;
        if (!this.voiceEnabled || this.stopping || !this.connected || !this.serverConnected) return;
        const peer = this._peerFromRoom();
        if (!peer || !this.voicePresence[peer.id]) return;
        if (this.voiceRecoveryAttempts >= 2) {
          this.emit('voice:error', { message: 'Koneksi suara belum terbentuk setelah 2 percobaan. Periksa izin mikrofon dan speaker pada kedua perangkat. Jika memakai jaringan sekolah/operator yang ketat, tambahkan TURN server pada rtc-config.js.' });
          this._emitVoiceState();
          return;
        }
        this.voiceRecoveryAttempts += 1;
        try {
          if (String(this.playerId) < String(peer.id)) {
            await this._closePeerConnection({ removeCall: true });
            await this._startVoiceOffer(peer);
          } else {
            await this._closePeerConnection({ removeCall: false });
            this._watchVoiceOffer(peer);
          }
          this._emitVoiceState('Koneksi suara sedang dicoba ulang…');
        } catch (error) {
          this._voiceFailure(error);
        }
      }, Math.max(500, Number(delay) || 1500));
    }

    _subscribeCall(ref, handler) {
      ref.on('value', handler, (error) => this._voiceFailure(error));
      this.callSubscriptions.push({ ref, handler });
    }

    _clearCallSubscriptions() {
      this.callSubscriptions.forEach(({ ref, handler }) => {
        try { ref.off('value', handler); } catch (_) {}
      });
      this.callSubscriptions = [];
    }

    _writeIceCandidate(ref, candidate) {
      if (!candidate || !ref) return;
      const item = ref.push();
      item.set(candidate.toJSON ? candidate.toJSON() : candidate).catch((error) => this._voiceFailure(error));
    }

    _listenForIce(ref, pc) {
      const handler = (snapshot) => {
        snapshot.forEach((child) => {
          if (pc !== this.peerConnection || this.seenCandidateIds.has(child.key)) return;
          this.seenCandidateIds.add(child.key);
          const data = child.val();
          if (!data || typeof data.candidate !== 'string') return;
          if (!pc.remoteDescription || !pc.remoteDescription.type) {
            this.pendingIceCandidates.push(data);
          } else {
            pc.addIceCandidate(new global.RTCIceCandidate(data)).catch((error) => {
              console.warn('[Kota Blok Voice] Kandidat ICE dilewati:', error);
            });
          }
        });
      };
      this._subscribeCall(ref, handler);
    }

    async _flushPendingIce(pc) {
      const queued = this.pendingIceCandidates.splice(0);
      for (const candidate of queued) {
        try { await pc.addIceCandidate(new global.RTCIceCandidate(candidate)); }
        catch (error) { console.warn('[Kota Blok Voice] Kandidat ICE tertunda dilewati:', error); }
      }
    }

    async _startVoiceOffer(peer) {
      if (this.voiceCallStarting || !this.voiceEnabled || !this.voicePresence[peer.id]) return;
      if (this.peerConnection && this.voicePeerId === peer.id && this.voiceRole === 'offerer' && this.voiceSessionId) return;
      this.voiceCallStarting = true;
      try {
        await this._closePeerConnection({ removeCall: true });
        const epoch = this.callEpoch;
        const sessionId = makeSessionId();
        const callRef = this.voiceCallsRef.child(this.playerId);
        const metaRef = callRef.child('meta');
        const answerRef = callRef.child('answer');
        const offerCandidatesRef = callRef.child('offerCandidates').child(sessionId);
        const answerCandidatesRef = callRef.child('answerCandidates').child(sessionId);
        await metaRef.onDisconnect().remove();
        await offerCandidatesRef.onDisconnect().remove();
        await answerCandidatesRef.onDisconnect().remove();
        if (epoch !== this.callEpoch || !this.voiceEnabled || !this.voicePresence[peer.id]) return;
        const pc = this._createPeerConnection(peer, 'offerer', sessionId);
        this.voiceCallRef = callRef;
        this.voiceCandidateOutRef = offerCandidatesRef;
        // ICE can be produced immediately after setLocalDescription. Queue it until
        // the session metadata exists, because Rules bind candidate writes to that ID.
        let canPublishCandidates = false;
        const earlyCandidates = [];
        pc.onicecandidate = (event) => {
          if (!event.candidate) return;
          if (!canPublishCandidates) earlyCandidates.push(event.candidate);
          else this._writeIceCandidate(offerCandidatesRef, event.candidate);
        };
        this._listenForIce(answerCandidatesRef, pc);
        const answerHandler = (snapshot) => {
          const answer = snapshot.val();
          if (!answer || answer.sessionId !== sessionId || !answer.sdp || pc.remoteDescription) return;
          pc.setRemoteDescription(new global.RTCSessionDescription({ type: answer.type || 'answer', sdp: answer.sdp }))
            .then(() => this._flushPendingIce(pc))
            .catch((error) => this._voiceFailure(error));
        };
        this._subscribeCall(answerRef, answerHandler);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (pc !== this.peerConnection) return;
        await metaRef.set({
          sessionId,
          calleeId: peer.id,
          offer: { type: offer.type, sdp: offer.sdp },
          createdAt: global.firebase.database.ServerValue.TIMESTAMP
        });
        canPublishCandidates = true;
        earlyCandidates.forEach((candidate) => this._writeIceCandidate(offerCandidatesRef, candidate));
        this._emitVoiceState('Memanggil ' + peer.name + '…');
      } finally {
        this.voiceCallStarting = false;
      }
    }

    _watchVoiceOffer(peer) {
      if (this.offerWatch && this.offerWatch.id === peer.id) return;
      if (this.voiceRole === 'offerer' && this.voicePeerId === peer.id) return;
      this._clearCallSubscriptions();
      const callRef = this.voiceCallsRef.child(peer.id);
      const metaRef = callRef.child('meta');
      const handler = (snapshot) => {
        const meta = snapshot.val();
        if (!meta || meta.calleeId !== this.playerId || !meta.sessionId || !meta.offer || !meta.offer.sdp) {
          if (this.voiceRole === 'answerer' || this.acceptingOffer) this._closePeerConnection({ removeCall: false, keepWatch: true });
          return;
        }
        this._acceptVoiceOffer(peer, meta).catch((error) => this._voiceFailure(error));
      };
      this._stopOfferWatch();
      this.offerWatch = { ref: metaRef, handler, id: peer.id };
      metaRef.on('value', handler, error => this._voiceFailure(error));
      this.voicePeerId = peer.id;
      this.voicePeerName = peer.name;
      this.voiceRole = 'answerer-waiting';
    }

    _stopOfferWatch() {
      if (this.offerWatch) this.offerWatch.ref.off('value', this.offerWatch.handler);
      this.offerWatch = null;
    }

    async _acceptVoiceOffer(peer, meta) {
      if (!this.voiceEnabled || !this.voicePresence[peer.id]) return;
      if (this.voiceSessionId === meta.sessionId && this.voiceRole === 'answerer' && this.peerConnection) return;
      const closing = this._closePeerConnection({ removeCall: false, keepWatch: true });
      const epoch = this.callEpoch;
      this.acceptingOffer = true;
      await closing;
      const callRef = this.voiceCallsRef.child(peer.id);
      const answerRef = callRef.child('answer');
      const offerCandidatesRef = callRef.child('offerCandidates').child(meta.sessionId);
      const answerCandidatesRef = callRef.child('answerCandidates').child(meta.sessionId);
      await answerRef.onDisconnect().remove();
      await offerCandidatesRef.onDisconnect().remove();
      await answerCandidatesRef.onDisconnect().remove();
      if (epoch !== this.callEpoch || !this.voiceEnabled || !this.voicePresence[peer.id]) return;
      this.acceptingOffer = false;
      const pc = this._createPeerConnection(peer, 'answerer', meta.sessionId);
      this.voiceCallRef = callRef;
      this.voiceCandidateOutRef = answerCandidatesRef;
      pc.onicecandidate = (event) => this._writeIceCandidate(answerCandidatesRef, event.candidate);
      this._listenForIce(offerCandidatesRef, pc);
      // answerCandidatesRef is this device's own outgoing ICE stream; do not read it back.
      await pc.setRemoteDescription(new global.RTCSessionDescription({ type: meta.offer.type || 'offer', sdp: meta.offer.sdp }));
      await this._flushPendingIce(pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (pc !== this.peerConnection) return;
      await answerRef.set({ sessionId: meta.sessionId, type: answer.type, sdp: answer.sdp });
      this._emitVoiceState('Menjawab panggilan suara ' + peer.name + '…');
    }

    _voiceFailure(error) {
      const message = error && error.message ? error.message : 'Terjadi kesalahan pada koneksi suara.';
      console.error('[Kota Blok Voice]', error);
      this.emit('voice:error', { message });
      this._emitVoiceState(message);
    }

    async _closePeerConnection(options) {
      if (!this.pair) return Promise.all([...this.links.keys()].map(id=>this._dropLink(id)));
      options = options || {};
      this.callEpoch++;
      this.acceptingOffer = false;
      if (!options.keepWatch) this._stopOfferWatch();
      const oldRole = this.voiceRole;
      let pendingCleanup;
      const oldCallRef = this.voiceCallRef;
      this._clearCallSubscriptions();
      if (options.removeCall !== false && oldCallRef && this.voiceSessionId && this.serverConnected) {
        const sessionId = this.voiceSessionId;
        const cleanup = [
          oldCallRef.child('answer').remove(),
          oldCallRef.child('offerCandidates').child(sessionId).remove(),
          oldCallRef.child('answerCandidates').child(sessionId).remove()
        ];
        if (oldRole === 'offerer') cleanup.push(oldCallRef.child('meta').remove());
        pendingCleanup = Promise.allSettled(cleanup);
      }
      if (this.peerConnection) {
        this.peerConnection.ontrack = null;
        this.peerConnection.onicecandidate = null;
        this.peerConnection.onconnectionstatechange = null;
        this.peerConnection.oniceconnectionstatechange = null;
        try { this.peerConnection.close(); } catch (_) {}
      }
      this.peerConnection = null;
      this.remoteStream = null;
      this.voiceCallRef = null;
      this.voiceCandidateOutRef = null;
      this.voiceSessionId = null;
      this.voiceRole = null;
      this.voicePeerId = null;
      this.pendingIceCandidates = [];
      this.seenCandidateIds.clear();
      this.emit('voice:remote-stream', { stream: null, peerName: this.voicePeerName });
      this._emitVoiceState();
      await pendingCleanup;
    }


    /*
     * Room feature sync (Stage 1).
     * Each player owns one node under /rooms/{room}/features/{feature}/{uid}.
     * This avoids last-writer-wins conflicts for shared building snapshots.
     */
    publishFeature(feature, data) {
      if (!this.connected || !this.serverConnected || !this.roomRef || !this.playerId) return Promise.resolve(false);
      const safeFeature = String(feature || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
      if (!safeFeature) return Promise.resolve(false);
      const ref = this.roomRef.child('features').child(safeFeature).child(this.playerId);
      // Empty arrays disappear in Realtime Database. Keep a nonempty marker.
      const empty = safeFeature === 'buildings' && Array.isArray(data) && !data.length;
      const payload = { updatedAt: global.firebase.database.ServerValue.TIMESTAMP, data: empty ? { empty: true } : data };
      return ref.set(payload).then(() => true).catch((error) => {
        this.emit('error', { message: 'Gagal menyinkronkan ' + safeFeature + ': ' + (error.message || 'koneksi bermasalah') });
        return false;
      });
    }

    watchFeature(feature, callback) {
      if (!this.roomRef || typeof callback !== 'function') return () => {};
      const safeFeature = String(feature || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
      if (!safeFeature) return () => {};
      const ref = this.roomRef.child('features').child(safeFeature);
      let records = null;
      const deliver = () => {
        if (!records || !this.connected || this.stopping) return;
        const active = Object.fromEntries(Object.entries(records).filter(([uid]) =>
          uid === this.playerId || Object.hasOwnProperty.call(this.lastPlayers || {}, uid)));
        callback(active, this.playerId);
      };
      const handler = snap => { records = snap.val() || {}; deliver(); };
      const entry = {
        start: () => ref.on('value', handler, () => this.emit('error', {
          message: 'Gagal membaca ' + safeFeature + '. Periksa Rules '+(this.isClass?'classRooms':'rooms')+'/$roomId/features.'
        })),
        stop: () => { ref.off('value', handler); records = null; },
        refresh: deliver
      };
      this.features.add(entry);
      if (this.connected) entry.start();
      return () => { entry.stop(); this.features.delete(entry); };
    }

    // Persistent private profile: each authenticated player can only read/write their own UID.
    // Room visitors receive only the separate public summary through publishFeature('s3-public').
    loadPlayerProfile() {
      if (!this.database || !this.playerId || !this.connected || !this.serverConnected) return Promise.reject(new Error('Profil offline'));
      return this.database.ref('playerProfiles').child(this.playerId).once('value')
        .then((snapshot) => snapshot.val() || null)
        .catch((error) => {
          this.emit('error', { message: 'Profil pemain belum dapat dimuat: ' + (error.message || 'koneksi bermasalah') });
          throw error;
        });
    }

    savePlayerProfile(profile) {
      if (!this.database || !this.playerId || !this.connected || !this.serverConnected) return Promise.resolve(false);
      if (!profile || typeof profile !== 'object') return Promise.resolve(false);
      let encoded;
      try { encoded = JSON.stringify(profile); } catch (_) { return Promise.resolve(false); }
      if (encoded.length > 24000) return Promise.resolve(false);
      return this.database.ref('playerProfiles').child(this.playerId).set({ updatedAt: global.firebase.database.ServerValue.TIMESTAMP, data: profile })
        .then(() => true)
        .catch((error) => {
          this.emit('error', { message: 'Profil belum tersimpan di cloud: ' + (error.message || 'koneksi bermasalah') });
          return false;
        });
    }

    publishState(state) {
      if (!state || typeof state !== 'object') return false;
      const now = Date.now();
      const previous=this.lastState;
      if (now - this.lastPublishAt < (this.isClass?200:PUBLISH_INTERVAL_MS)) return false;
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
        let delta=this.lastState;
        if(this.isClass){
          delta={updatedAt:now};
          for(const key of ['x','y','z','rotationY'])this.lastState[key]=Number(this.lastState[key].toFixed(2));
          for(const key of Object.keys(this.lastState)){
            if(!previous?.updatedAt || previous[key]!==this.lastState[key])delta[key]=this.lastState[key];
          }
          if(Object.keys(delta).length===1)return true;
        }
        this.myRef.update(delta).catch((error) => {
          if(this.isClass && this.lastState.updatedAt===now)this.lastState.updatedAt=0;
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
      const wasOnline = this.serverConnected;
      try { await this.disableVoice(); } catch (_) {}
      this.connected = false;
      this.serverConnected = false;
      this._detachListeners();
      if (wasOnline && this.myRef) {
        try { await this.myRef.remove(); } catch (error) {
          console.warn('[Kota Blok Multiplayer] Gagal menghapus status pemain:', error);
        }
      }
      if (wasOnline && this.memberRef) {
        try { await this.memberRef.remove(); } catch (error) {
          console.warn('[Kota Blok Multiplayer] Gagal melepas slot ruang:', error);
        }
      }
      this.emit('disconnected', { room: this.room, playerId: this.playerId });
      this.listeners.clear();
      return this;
    }

    _deliverPlayers(snapshot) {
      const previous = this.lastPlayers || {};
      this.lastPlayers = snapshot.val() || {};
      if (Object.keys(previous).sort().join('|') !== Object.keys(this.lastPlayers).sort().join('|')) {
        this.features.forEach(entry => entry.refresh());
      }
      this.emit('players', { room: this.room, players: this.lastPlayers });
      this._syncVoiceState();
    }

    _pauseRoom() {
      if(this.flushTimer)global.clearTimeout(this.flushTimer);
      this.flushTimer=this.pendingPlayers=null;
      this.features.forEach(entry => entry.stop());
      if (this.playersHandler) this.playersRef.off('value', this.playersHandler);
      if (this.messagesHandler) this.messagesQuery.off('value', this.messagesHandler);
      if (this.voicePresenceHandler) this.voicePresenceRef.off('value', this.voicePresenceHandler);
      this.playersHandler = this.messagesHandler = this.voicePresenceHandler = null;
      this.lastPlayers = {};
      this.voicePresence = {};
    }

    _detachListeners() {
      this._pauseRoom();
      this.features.clear();
      if (this.clockRef) this.clockRef.off('value', this.clockHandler);
      if (this.voiceRecoveryTimer) global.clearTimeout(this.voiceRecoveryTimer);
      this.voiceRecoveryTimer = null;
      if (this.playersRef && this.playersHandler) this.playersRef.off('value', this.playersHandler);
      if (this.messagesQuery && this.messagesHandler) this.messagesQuery.off('value', this.messagesHandler);
      if (this.voicePresenceRef && this.voicePresenceHandler) this.voicePresenceRef.off('value', this.voicePresenceHandler);
      if (this.connectionRef && this.connectionHandler) this.connectionRef.off('value', this.connectionHandler);
      this._clearCallSubscriptions();
      this.playersHandler = null;
      this.messagesHandler = null;
      this.messagesQuery = null;
      this.messagesRef = null;
      this.voicePresenceHandler = null;
      this.connectionHandler = null;
    }
  }

  global.KotaBlokMultiplayer = KotaBlokMultiplayer;
})(window);
