/**
 * QPlay.js v7.7.0 Second Edition - Librería Multimedia Agnóstica Universal y Avanzada
 * Soporte integrado para HLS, DASH, MP4, RTMP, RTSP y flujos de red avanzados.
 * Inyección autónoma de marca de agua en la esquina superior izquierda.
 * Envío P2P entre dispositivos mediante PeerJS 1.5.5 (jsDelivr).
 * © Quail Software 2026
 */

class QPlayError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'QPlayError';
    this.code = code;
    if (cause !== undefined) this.cause = cause;
  }
}

class QPlay {
  static get version() { return '7.7.0 Second Edition'; }

  constructor(container, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    if (!this.container) {
      throw new QPlayError('NO_CONTAINER', '[QPlay] Contenedor DOM no encontrado.');
    }

    this.options = {
      autoplay: false,
      controls: true,
      muted: false,
      loop: false,
      crossOrigin: 'anonymous',
      corsFallbackWithoutCredentials: true,
      objectFit: 'contain',
      hlsConfig: {},
      hlsUrl: 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js',
      dashUrl: 'https://cdn.jsdelivr.net/npm/dashjs@5/dist/modern/umd/dash.all.min.js',
      peerUrl: 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js',
      peerConfig: {},
      peerParamName: 'qplayPeer',
      ...options
    };

    this.activeElement = null;
    this.activeBlobUrl = null;
    this.hlsInstance = null;
    this.dashInstance = null;

    this.playlist = [];
    this.currentIndex = -1;
    this.shuffleEnabled = false;
    this.repeatMode = 'none'; // 'none' | 'all' | 'one'

    this.audioCtx = null;
    this.audioSourceNode = null;
    this.extraGainNode = null;
    this.eqFilters = [];
    this.extraVolume = 1.0;

    this.isPitchLinked = false;
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.isRecording = false;

    // Estado P2P (PeerJS 1.5.5)
    this.peer = null;
    this.peerId = null;
    this.peerCalls = new Map();
    this.peerDataConns = new Map();
    this.remotePeerStream = null;
    this._peerStreamSource = null;

    this._loadId = 0;
    this._abort = null;
    this._listeners = {};

    this._setupContainer();
    this._injectWatermark();
  }

  _setupContainer() {
    const c = this.container;
    const cs = getComputedStyle(c);
    if (cs.position === 'static') c.style.position = 'relative';
    c.style.overflow = 'hidden';
    c.style.display = 'flex';
    c.style.alignItems = 'center';
    c.style.justifyContent = 'center';
    if (cs.backgroundColor === 'rgba(0, 0, 0, 0)' || cs.backgroundColor === 'transparent') {
      c.style.backgroundColor = '#000';
    }
  }

  _injectWatermark() {
    if (document.getElementById('qplay-watermark-styles')) return;

    const style = document.createElement('style');
    style.id = 'qplay-watermark-styles';
    style.textContent = `
      .qplay-auto-watermark {
        position: absolute;
        top: 12px;
        left: 12px;
        z-index: 9999;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 11px;
        font-weight: 700;
        color: rgba(240, 246, 252, 0.9);
        background: rgba(8, 13, 26, 0.75);
        padding: 5px 10px;
        border-radius: 6px;
        pointer-events: none;
        letter-spacing: 0.05em;
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        border: 1px solid rgba(0, 242, 254, 0.25);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
        user-select: none;
      }
      .qplay-auto-watermark span {
        color: #00f2fe;
      }
    `;
    document.head.appendChild(style);

    const badge = document.createElement('div');
    badge.className = 'qplay-auto-watermark';
    badge.innerHTML = `QPlay <span>v7.7.0 Second Edition </span>`;
    this.container.appendChild(badge);
  }

  on(type, fn) {
    if (typeof fn !== 'function') throw new TypeError('[QPlay] on() requiere una función.');
    (this._listeners[type] = this._listeners[type] || new Set()).add(fn);
    return () => this.off(type, fn);
  }

  off(type, fn) {
    if (this._listeners[type]) this._listeners[type].delete(fn);
  }

  _emit(type, detail = {}) {
    const set = this._listeners[type];
    if (!set) return;
    [...set].forEach((fn) => {
      try { fn(detail); } catch (err) { console.error('[QPlay] Error en listener "' + type + '":', err); }
    });
  }

  _isCrossOriginUrl(url) {
    if (!url || typeof url !== 'string' || url.startsWith('blob:') || url.startsWith('data:')) {
      return false;
    }
    try {
      const parsed = new URL(url, window.location.href);
      return parsed.origin !== window.location.origin;
    } catch (_) {
      return false;
    }
  }

  _buildCorsSafeHlsConfig() {
    const base = { ...this.options.hlsConfig };
    const existingXhrSetup = base.xhrSetup;
    base.xhrSetup = (xhr, url) => {
      if (this.options.corsFallbackWithoutCredentials) {
        try { xhr.withCredentials = false; } catch (_) {}
      }
      if (typeof existingXhrSetup === 'function') {
        existingXhrSetup(xhr, url);
      }
    };
    return base;
  }

  async load(source, forcedMime = '', _corsRetry = false) {
    this._cleanupMediaOnly();
    const id = this._loadId;
    this._emit('loading', { source });

    let mediaUrl = '';
    let mimeType = forcedMime;
    let hint = '';

    try {
      let resolvedSource = source;
      if (typeof source === 'object' && source !== null && source.url) {
        resolvedSource = source.url;
      }

      if (resolvedSource instanceof Blob || resolvedSource instanceof File) {
        this.activeBlobUrl = URL.createObjectURL(resolvedSource);
        mediaUrl = this.activeBlobUrl;
        hint = resolvedSource.name || '';
        mimeType = mimeType || resolvedSource.type || '';
      } else if (typeof resolvedSource === 'string') {
        mediaUrl = resolvedSource.trim();
        if (!mediaUrl) throw new QPlayError('EMPTY_URL', '[QPlay] La URL está vacía.');
        hint = mediaUrl;
        mimeType = mimeType || await this._sniffUrl(mediaUrl);
      } else {
        throw new QPlayError('INVALID_SOURCE', '[QPlay] Fuente no válida.');
      }
      if (id !== this._loadId) return null;

      const category = this._getCategory(mimeType, hint || mediaUrl);
      const effectiveCrossOrigin = _corsRetry ? null : this.options.crossOrigin;

      let element;
      switch (category) {
        case 'hls':
          element = await this._renderHLS(mediaUrl, id, effectiveCrossOrigin, _corsRetry);
          break;
        case 'dash':
          element = await this._renderDASH(mediaUrl, id, effectiveCrossOrigin);
          break;
        case 'rtmp_rtsp':
          element = this._renderRtmpRtsp(mediaUrl, effectiveCrossOrigin);
          break;
        case 'image':
          element = this._renderImage(mediaUrl, effectiveCrossOrigin);
          break;
        case 'audio':
          element = this._renderAudio(mediaUrl, effectiveCrossOrigin);
          break;
        case 'video':
        default:
          element = this._renderVideo(mediaUrl, effectiveCrossOrigin);
          break;
      }
      if (!element || id !== this._loadId) return null;

      this._bindEvents(element, source, forcedMime, _corsRetry, effectiveCrossOrigin);
      if (effectiveCrossOrigin !== null && element instanceof HTMLMediaElement) {
        this._initEqualizer(element);
      }

      this._emit('loaded', { index: this.currentIndex, element, category });

      this._broadcastPeerState({
        action: 'load',
        src: mediaUrl,
        category,
        currentTime: element.currentTime || 0,
        paused: element.paused
      });

      this._emit('trackchange', {
        index: this.currentIndex,
        item: this.playlist[this.currentIndex] || source,
        element,
        category,
        corsMode: effectiveCrossOrigin || 'none'
      });
      this._probeAutoplay(element);
      return element;
    } catch (err) {
      if (id !== this._loadId) return null;
      if (!_corsRetry && this.options.corsFallbackWithoutCredentials && this._isCrossOriginUrl(mediaUrl)) {
        return await this.load(source, forcedMime, true);
      }
      const error = err instanceof QPlayError
        ? err
        : new QPlayError('LOAD_FAILED', '[QPlay] Error al cargar: ' + (err && err.message ? err.message : err), err);
      this._cleanupMediaOnly();
      this._emit('error', { code: error.code, message: error.message, error, recoverable: false });
      throw error;
    }
  }

  _bindEvents(el, source, forcedMime, corsRetry, effectiveCrossOrigin) {
    const ac = new AbortController();
    this._abort = ac;
    const opt = { signal: ac.signal };

    if (el instanceof HTMLMediaElement) {
      el.loop = this.repeatMode === 'one';
      el.addEventListener('ended', () => {
        this._emit('ended', { index: this.currentIndex });
        if (this.repeatMode === 'one') {
          el.currentTime = 0;
          this._safePlay();
        } else if (this.playlist.length > 1) {
          if (this.shuffleEnabled || this.repeatMode === 'all' || this.currentIndex < this.playlist.length - 1) {
            this.next().catch(() => {});
          }
        }
      }, opt);
      el.addEventListener('play', () => {
        this._broadcastPeerState({ action: 'play', currentTime: el.currentTime });
        this._emit('play', { index: this.currentIndex });
      }, opt);
      el.addEventListener('pause', () => {
        this._broadcastPeerState({ action: 'pause', currentTime: el.currentTime });
        this._emit('pause', { index: this.currentIndex });
      }, opt);
      el.addEventListener('timeupdate', () => this._emit('timeupdate', {
        currentTime: el.currentTime,
        duration: el.duration,
        progress: isFinite(el.duration) && el.duration > 0 ? (el.currentTime / el.duration) * 100 : 0
      }), opt);
      el.addEventListener('error', () => {
        const me = el.error;
        const srcUrl = el.currentSrc || el.src || '';
        const isCorsCandidate = this._isCrossOriginUrl(srcUrl) &&
          (!me || me.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED || me.code === MediaError.MEDIA_ERR_NETWORK);

        if (!corsRetry && effectiveCrossOrigin && isCorsCandidate && this.options.corsFallbackWithoutCredentials) {
          this.load(source, forcedMime, true).catch(() => {});
          return;
        }

        const corsHint = isCorsCandidate
          ? ' (Posible bloqueo CORS del servidor origen; si el servidor no envía Access-Control-Allow-Origin, se requiere proxy o extensión CORS)'
          : '';

        this._emit('error', {
          code: isCorsCandidate ? 'CORS_OR_MEDIA_ERROR' : 'MEDIA_ERROR',
          message: ((me && me.message) || 'Error de reproducción o protocolo incompatible.') + corsHint,
          recoverable: false
        });
      }, opt);
    }
  }

  _probeAutoplay(el) {
    if (!this.options.autoplay || !(el instanceof HTMLMediaElement)) return;
    const p = el.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (err && err.name === 'NotAllowedError') {
          this._emit('error', { code: 'PLAYBACK_BLOCKED', message: 'Autoplay bloqueado.', recoverable: true, error: err });
        }
      });
    }
  }

  _safePlay() {
    const p = this.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (err && err.name === 'AbortError') return;
        this._emit('error', { code: 'PLAY_FAILED', message: err?.message || 'Error al reproducir.', error: err });
      });
    }
  }

  _initEqualizer(el) {
    if (!(el instanceof HTMLMediaElement)) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!this.audioCtx) this.audioCtx = new AudioContext();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();

      if (this.audioSourceNode) {
        try { this.audioSourceNode.disconnect(); } catch (_) {}
      }

      this.audioSourceNode = this.audioCtx.createMediaElementSource(el);
      const frequencies = [60, 230, 910, 3600, 14000];
      let lastNode = this.audioSourceNode;

      this.eqFilters = frequencies.map((freq) => {
        const filter = this.audioCtx.createBiquadFilter();
        filter.type = 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.0;
        filter.gain.value = 0;
        lastNode.connect(filter);
        lastNode = filter;
        return filter;
      });

      this.extraGainNode = this.audioCtx.createGain();
      this.extraGainNode.gain.value = this.extraVolume;
      lastNode.connect(this.extraGainNode);
      this.extraGainNode.connect(this.audioCtx.destination);
    } catch (e) {
      console.warn('[QPlay] Web Audio API / CORS restringido:', e.message);
    }
  }

  setExtraVolume(factor = 1.0) {
    this.extraVolume = Math.max(1.0, Math.min(3.0, parseFloat(factor)));
    if (this.extraGainNode && this.audioCtx) {
      this.extraGainNode.gain.setValueAtTime(this.extraVolume, this.audioCtx.currentTime);
    }
  }

  setEQ(bandIndex, gainDb) {
    if (this.eqFilters[bandIndex] && this.audioCtx) {
      this.eqFilters[bandIndex].gain.setValueAtTime(parseFloat(gainDb), this.audioCtx.currentTime);
    }
  }

  setPlaybackRate(rate) {
    if (this.activeElement instanceof HTMLMediaElement) {
      this.activeElement.playbackRate = parseFloat(rate);
      this.activeElement.preservesPitch = !this.isPitchLinked;
    }
  }

  linkPitchAndSpeed(enable = true) {
    this.isPitchLinked = Boolean(enable);
    if (this.activeElement instanceof HTMLMediaElement) {
      this.setPlaybackRate(this.activeElement.playbackRate);
    }
  }

  startRecording() {
    if (this.isRecording) return;
    if (!this.activeElement || !(this.activeElement instanceof HTMLMediaElement)) {
      throw new QPlayError('NO_ACTIVE_MEDIA', '[QPlay] No hay medio activo para grabar.');
    }
    const stream = typeof this.activeElement.captureStream === 'function' ? this.activeElement.captureStream() : null;
    if (!stream) throw new QPlayError('NOT_SUPPORTED', '[QPlay] captureStream no soportado.');

    this.recordedChunks = [];
    this.mediaRecorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    this.mediaRecorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) this.recordedChunks.push(e.data); };
    this.mediaRecorder.start();
    this.isRecording = true;
  }

  stopRecording() {
    return new Promise((resolve, reject) => {
      if (!this.isRecording || !this.mediaRecorder) return reject(new QPlayError('NOT_RECORDING', 'Sin grabación activa.'));
      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
        this.isRecording = false;
        this.recordedChunks = [];
        resolve(blob);
      };
      this.mediaRecorder.stop();
    });
  }

  async loadLocalSubtitle(file) {
    if (!(file instanceof File) || !(this.activeElement instanceof HTMLVideoElement)) {
      throw new QPlayError('SUBTITLE_TARGET_INVALID', '[QPlay] Se requiere un video activo para cargar subtítulos.');
    }
    const text = await file.text();
    const ext = file.name.split('.').pop().toLowerCase();
    let vtt = ext === 'srt'
      ? 'WEBVTT\n\n' + text.replace(/\r\n/g, '\n').replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g, '$1.$2')
      : text;
    if (!vtt.trim().startsWith('WEBVTT')) {
      vtt = 'WEBVTT\n\n' + vtt;
    }

    this.activeElement.querySelectorAll('track').forEach((t) => t.remove());

    const url = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' }));
    const track = document.createElement('track');
    track.kind = 'subtitles';
    track.label = file.name;
    track.srclang = 'es';
    track.src = url;
    track.default = true;
    this.activeElement.appendChild(track);

    if (track.track) {
      track.track.mode = 'showing';
    }
    return track;
  }

  setVolume(vol) {
    if (this.activeElement instanceof HTMLMediaElement) {
      this.activeElement.volume = Math.max(0, Math.min(1, parseFloat(vol)));
    }
  }

  toggleMute() {
    if (this.activeElement instanceof HTMLMediaElement) {
      this.activeElement.muted = !this.activeElement.muted;
      return this.activeElement.muted;
    }
    return false;
  }

  toggleShuffle() {
    this.shuffleEnabled = !this.shuffleEnabled;
    this._emit('shufflechange', { enabled: this.shuffleEnabled });
    return this.shuffleEnabled;
  }

  setRepeatMode(mode) {
    const order = ['none', 'all', 'one'];
    if (order.includes(mode)) {
      this.repeatMode = mode;
    } else {
      const idx = order.indexOf(this.repeatMode);
      this.repeatMode = order[(idx + 1) % order.length];
    }
    if (this.activeElement instanceof HTMLMediaElement) {
      this.activeElement.loop = this.repeatMode === 'one';
    }
    this._emit('repeatchange', { mode: this.repeatMode });
    return this.repeatMode;
  }

  async togglePiP() {
    if (!(this.activeElement instanceof HTMLVideoElement)) return false;
    if (document.pictureInPictureElement) { await document.exitPictureInPicture(); return false; }
    else if (document.pictureInPictureEnabled) { await this.activeElement.requestPictureInPicture(); return true; }
    return false;
  }

  async snapshot() {
    if (!this.activeElement) return null;
    const canvas = document.createElement('canvas');
    let w = this.activeElement.videoWidth || this.activeElement.naturalWidth || 0;
    let h = this.activeElement.videoHeight || this.activeElement.naturalHeight || 0;
    if (!w || !h) return null;
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(this.activeElement, 0, 0, w, h);
    return await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  }

  async loadPlaylist(items = [], startIndex = 0) {
    if (!Array.isArray(items) || items.length === 0) return;
    this.playlist = [...items];
    const safeIdx = Math.max(0, Math.min(this.playlist.length - 1, Number(startIndex) || 0));
    return await this.playIndex(safeIdx);
  }

  async playIndex(index) {
    if (index < 0 || index >= this.playlist.length) return;
    this.currentIndex = index;
    return await this.load(this.playlist[index]);
  }

  async next() {
    if (!this.playlist.length) return;
    if (this.shuffleEnabled && this.playlist.length > 1) {
      let nextIdx = Math.floor(Math.random() * this.playlist.length);
      if (nextIdx === this.currentIndex) {
        nextIdx = (this.currentIndex + 1) % this.playlist.length;
      }
      return await this.playIndex(nextIdx);
    }
    return await this.playIndex((this.currentIndex + 1) % this.playlist.length);
  }

  async previous() {
    if (!this.playlist.length) return;
    if (this.shuffleEnabled && this.playlist.length > 1) {
      let prevIdx = Math.floor(Math.random() * this.playlist.length);
      if (prevIdx === this.currentIndex) {
        prevIdx = (this.currentIndex - 1 + this.playlist.length) % this.playlist.length;
      }
      return await this.playIndex(prevIdx);
    }
    return await this.playIndex((this.currentIndex - 1 + this.playlist.length) % this.playlist.length);
  }

  seek(time) {
    if (this.activeElement instanceof HTMLMediaElement && isFinite(this.activeElement.duration)) {
      this.activeElement.currentTime = Math.max(0, Math.min(this.activeElement.duration, time));
      this._broadcastPeerState({ action: 'seek', currentTime: this.activeElement.currentTime });
    }
  }

  forward(seconds = 10) {
    if (this.activeElement instanceof HTMLMediaElement) {
      const step = Number.isFinite(parseFloat(seconds)) ? parseFloat(seconds) : 10;
      const target = isFinite(this.activeElement.duration)
        ? Math.min(this.activeElement.duration, this.activeElement.currentTime + step)
        : this.activeElement.currentTime + step;
      this.seek(Math.max(0, target));
    }
  }

  rewind(seconds = 10) {
    if (this.activeElement instanceof HTMLMediaElement) {
      const step = Number.isFinite(parseFloat(seconds)) ? parseFloat(seconds) : 10;
      this.seek(Math.max(0, this.activeElement.currentTime - step));
    }
  }

  /* =========================================================================
   * ENVÍO / RECEPCIÓN P2P ENTRE DISPOSITIVOS (PeerJS 1.5.5 via jsDelivr)
   * ========================================================================= */

  async _ensurePeer(customId = null) {
    await this._loadScript(this.options.peerUrl, 'Peer');
    const PeerCtor = window.Peer;
    if (!PeerCtor) {
      throw new QPlayError('PEER_UNAVAILABLE', '[QPlay] No se pudo cargar PeerJS 1.5.5.');
    }

    if (this.peer && !this.peer.destroyed) {
      return this.peer;
    }

    return await new Promise((resolve, reject) => {
      const peer = customId
        ? new PeerCtor(customId, this.options.peerConfig)
        : new PeerCtor(this.options.peerConfig);

      this.peer = peer;

      peer.on('open', (id) => {
        this.peerId = id;
        this._emit('peeropen', { peerId: id, shareUrl: this.getPeerShareUrl(id) });
        resolve(peer);
      });

      peer.on('connection', (conn) => {
        this._attachPeerDataConn(conn);
      });

      peer.on('call', (call) => {
        call.answer();
        this.peerCalls.set(call.peer, call);
        call.on('stream', (remoteStream) => {
          this.remotePeerStream = remoteStream;
          this._renderRemotePeerStream(remoteStream, call.peer);
        });
        call.on('close', () => {
          this.peerCalls.delete(call.peer);
          this._emit('peerdisconnected', { peerId: call.peer });
        });
      });

      peer.on('error', (err) => {
        this._emit('peererror', { error: err, message: err?.message || 'Error en conexión PeerJS.' });
        if (!this.peerId) {
          reject(new QPlayError('PEER_ERROR', '[QPlay] Error inicializando PeerJS.', err));
        }
      });
    });
  }

  _getCurrentMediaStream() {
    if (!this.activeElement) return null;
    if (this.activeElement instanceof HTMLMediaElement) {
      if (typeof this.activeElement.captureStream === 'function') {
        return this.activeElement.captureStream();
      }
      if (typeof this.activeElement.mozCaptureStream === 'function') {
        return this.activeElement.mozCaptureStream();
      }
    }
    if (this.activeElement instanceof HTMLImageElement && this.activeElement.naturalWidth) {
      const canvas = document.createElement('canvas');
      canvas.width = this.activeElement.naturalWidth;
      canvas.height = this.activeElement.naturalHeight;
      canvas.getContext('2d').drawImage(this.activeElement, 0, 0);
      return canvas.captureStream(24);
    }
    return null;
  }

  getPeerShareUrl(peerId = this.peerId) {
    if (!peerId) return '';
    try {
      const url = new URL(window.location.href);
      url.searchParams.set(this.options.peerParamName, peerId);
      return url.toString();
    } catch (_) {
      return `${window.location.href.split('#')[0]}?${this.options.peerParamName}=${encodeURIComponent(peerId)}`;
    }
  }

  async shareToPeer(options = {}) {
    const peer = await this._ensurePeer(options.peerId || null);
    const shareUrl = this.getPeerShareUrl(peer.id);

    if (options.targetPeerId) {
      this._callTargetPeer(options.targetPeerId);
    }

    this._emit('peershare', { peerId: peer.id, shareUrl });
    return { peerId: peer.id, shareUrl };
  }

  _callTargetPeer(remotePeerId) {
    if (!this.peer || this.peer.destroyed || !remotePeerId) return;
    const stream = this._getCurrentMediaStream();
    if (stream) {
      const call = this.peer.call(remotePeerId, stream);
      if (call) {
        this.peerCalls.set(remotePeerId, call);
        call.on('close', () => this.peerCalls.delete(remotePeerId));
      }
    }
    if (!this.peerDataConns.has(remotePeerId)) {
      const conn = this.peer.connect(remotePeerId);
      this._attachPeerDataConn(conn);
    }
  }

  _attachPeerDataConn(conn) {
    if (!conn) return;
    this.peerDataConns.set(conn.peer, conn);

    conn.on('open', () => {
      this._emit('peerconnected', { peerId: conn.peer });
      const stream = this._getCurrentMediaStream();
      if (stream && this.peer && !this.peer.destroyed) {
        const call = this.peer.call(conn.peer, stream);
        if (call) this.peerCalls.set(conn.peer, call);
      }
    });

    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      this._emit('peerdata', { from: conn.peer, data: msg });
      if (this.activeElement instanceof HTMLMediaElement && !this.remotePeerStream) {
        if (msg.action === 'play') this._safePlay();
        else if (msg.action === 'pause') this.pause();
        else if (msg.action === 'seek' && typeof msg.currentTime === 'number') {
          this.activeElement.currentTime = msg.currentTime;
        }
      }
    });

    conn.on('close', () => {
      this.peerDataConns.delete(conn.peer);
      this._emit('peerdisconnected', { peerId: conn.peer });
    });
  }

  _broadcastPeerState(payload) {
    if (!this.peerDataConns.size) return;
    this.peerDataConns.forEach((conn) => {
      if (conn && conn.open) {
        try { conn.send(payload); } catch (_) {}
      }
    });
  }

  _renderRemotePeerStream(remoteStream, remotePeerId) {
    this._cleanupMediaOnly();
    const video = this._createMedia('video', null);
    video.srcObject = remoteStream;
    video.autoplay = true;
    this._mount(video);
    this._emit('peerstream', { peerId: remotePeerId, stream: remoteStream, element: video });
    this._probeAutoplay(video);
    return video;
  }

  async connectToPeer(remotePeerId, localPeerId = null) {
    if (!remotePeerId) {
      throw new QPlayError('INVALID_PEER_ID', '[QPlay] Debes indicar el ID del dispositivo remoto.');
    }
    const peer = await this._ensurePeer(localPeerId);
    const conn = peer.connect(remotePeerId);
    this._attachPeerDataConn(conn);
    return { localPeerId: peer.id, remotePeerId };
  }

  async autoConnectFromUrl(paramName = this.options.peerParamName) {
    try {
      const params = new URLSearchParams(window.location.search);
      const remoteId = params.get(paramName);
      if (remoteId) {
        return await this.connectToPeer(remoteId);
      }
    } catch (_) {}
    return null;
  }

  disconnectPeer() {
    this.peerCalls.forEach((call) => { try { call.close(); } catch (_) {} });
    this.peerCalls.clear();
    this.peerDataConns.forEach((conn) => { try { conn.close(); } catch (_) {} });
    this.peerDataConns.clear();
    this.remotePeerStream = null;
    if (this.peer && !this.peer.destroyed) {
      try { this.peer.destroy(); } catch (_) {}
    }
    this.peer = null;
    this.peerId = null;
  }

  /* ========================================================================= */

  async _sniffUrl(url) {
    const l = url.toLowerCase();
    if (l.includes('.m3u8')) return 'application/x-mpegURL';
    if (l.includes('.mpd')) return 'application/dash+xml';
    if (l.startsWith('rtmp://') || l.startsWith('rtsp://') || l.startsWith('fsv://')) return 'stream/network';
    return '';
  }

  _getCategory(mime, hint) {
    const m = String(mime).toLowerCase();
    const h = String(hint).toLowerCase();
    if (m.includes('mpegurl') || h.includes('.m3u8')) return 'hls';
    if (m.includes('dash') || h.includes('.mpd')) return 'dash';
    if (m.includes('stream/network') || h.startsWith('rtmp://') || h.startsWith('rtsp://') || h.startsWith('fsv://')) return 'rtmp_rtsp';
    if (m.startsWith('image/')) return 'image';
    if (m.startsWith('audio/')) return 'audio';
    return 'video';
  }

  _applyStyles(el) {
    el.style.width = '100%'; el.style.height = '100%'; el.style.objectFit = this.options.objectFit;
  }

  _mount(el) {
    this.container.appendChild(el);
    this.activeElement = el;
    return el;
  }

  _createMedia(tag, url, crossOriginOverride = undefined) {
    const el = document.createElement(tag);
    el.controls = this.options.controls; el.autoplay = this.options.autoplay;
    el.muted = this.options.muted; el.loop = this.options.loop;
    const co = crossOriginOverride !== undefined ? crossOriginOverride : this.options.crossOrigin;
    if (co) el.crossOrigin = co;
    if (tag === 'video') { el.playsInline = true; this._applyStyles(el); }
    else { el.style.width = '90%'; el.style.maxWidth = '500px'; }
    if (url) el.src = url;
    return el;
  }

  _renderImage(url, crossOriginOverride = undefined) {
    const img = document.createElement('img');
    const co = crossOriginOverride !== undefined ? crossOriginOverride : this.options.crossOrigin;
    if (co) img.crossOrigin = co;
    img.src = url; this._applyStyles(img);
    return this._mount(img);
  }

  _renderVideo(url, crossOriginOverride = undefined) {
    return this._mount(this._createMedia('video', url, crossOriginOverride));
  }

  _renderAudio(url, crossOriginOverride = undefined) {
    return this._mount(this._createMedia('audio', url, crossOriginOverride));
  }

  _renderRtmpRtsp(url, crossOriginOverride = undefined) {
    const video = this._createMedia('video', null, crossOriginOverride);
    this._mount(video);
    video.src = url;
    return video;
  }

  async _renderHLS(url, id, crossOriginOverride = undefined, corsRetry = false) {
    const video = this._createMedia('video', null, crossOriginOverride);
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = url; return this._mount(video);
    }
    await this._loadScript(this.options.hlsUrl, 'Hls');
    if (id !== this._loadId) return null;
    const Hls = window.Hls;
    if (!Hls || !Hls.isSupported()) throw new QPlayError('UNSUPPORTED', 'HLS no soportado.');
    this._mount(video);
    const cfg = corsRetry ? this._buildCorsSafeHlsConfig() : this.options.hlsConfig;
    this.hlsInstance = new Hls(cfg);
    this.hlsInstance.loadSource(url);
    this.hlsInstance.attachMedia(video);
    return video;
  }

  async _renderDASH(url, id, crossOriginOverride = undefined) {
    const video = this._createMedia('video', null, crossOriginOverride);
    await this._loadScript(this.options.dashUrl, 'dashjs');
    if (id !== this._loadId) return null;
    if (!window.dashjs) throw new QPlayError('UNSUPPORTED', 'dash.js no disponible.');
    this._mount(video);
    this.dashInstance = window.dashjs.MediaPlayer().create();
    this.dashInstance.initialize(video, url, this.options.autoplay);
    return video;
  }

  _loadScript(src, globalName) {
    if (globalName && window[globalName]) return Promise.resolve();
    const cache = (QPlay._scripts = QPlay._scripts || {});
    if (cache[src]) return cache[src];
    cache[src] = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src; script.async = true;
      script.crossOrigin = 'anonymous';
      script.onload = () => resolve();
      script.onerror = () => { delete cache[src]; script.remove(); reject(new QPlayError('SCRIPT_LOAD_FAILED', src)); };
      document.head.appendChild(script);
    });
    return cache[src];
  }

  play() { if (this.audioCtx && this.audioCtx.state === 'suspended') this.audioCtx.resume(); if (this.activeElement?.play) return this.activeElement.play(); }
  pause() { if (this.activeElement?.pause) this.activeElement.pause(); }

  _cleanupMediaOnly() {
    this._loadId++;
    if (this._abort) { this._abort.abort(); this._abort = null; }
    if (this.hlsInstance) { try { this.hlsInstance.destroy(); } catch (_) {} this.hlsInstance = null; }
    if (this.dashInstance) { try { this.dashInstance.reset(); } catch (_) {} this.dashInstance = null; }
    if (this.activeElement) {
      if (this.activeElement instanceof HTMLMediaElement) {
        this.activeElement.pause();
        this.activeElement.removeAttribute('src');
        this.activeElement.srcObject = null;
        this.activeElement.load();
      }
      this.activeElement.remove();
      this.activeElement = null;
    }
    if (this.activeBlobUrl) { URL.revokeObjectURL(this.activeBlobUrl); this.activeBlobUrl = null; }
  }

  destroy() {
    this._cleanupMediaOnly();
    this.disconnectPeer();
  }
}

QPlay.Error = QPlayError;
if (typeof module !== 'undefined' && module.exports) {
  module.exports = QPlay;
} else {
  (typeof globalThis !== 'undefined' ? globalThis : window).QPlay = QPlay;
}
