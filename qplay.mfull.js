/**
QPlay.js 8.3.0 — qplay.mfull.js (archivo único)
Reproductor multimedia universal: audio, video e imagen (opus, webm, mp3, mp4, HLS, DASH…).

8.3.0 — "Cola viva, calidad y memoria" (100% retrocompatible: todo es aditivo u opt-in)
 A. Cola editable: add(), remove(), move(), clear() + evento 'playlistchange'.
    En la UI: quitar / subir / bajar por ítem y reordenar arrastrando.
 B. Memoria (opt-in): persist:true guarda volumen, mute, velocidad, EQ, volumen extra,
    shuffle/repeat, salida de audio y posición por fuente. resume:true retoma donde
    quedaste (evento 'resumed'). clearSavedState(), setPersist(), setResume().
 C. Calidad y pistas: getQualities(), setQuality(i|-1), audioOnly(on) para HLS/DASH,
    addSubtitleTrack(url|File), getSubtitleTracks(), setSubtitleTrack(i|-1).
    Menú con selector de calidad, modo solo-audio y selector de subtítulos.
 D. Reproducción avanzada: setABLoop(a,b), setSleepTimer(min) + 'sleepend',
    visualizador de audio opcional (visualizer:true) con AnalyserNode.
 E. UX: drag & drop de archivos, pegar URL con Ctrl+V, comandos nuevos
    (add/remove/move/clear/quality/subtitle/audioonly/abloop/sleep/resume/visualizer),
    uiLang:'en' con diccionario inglés incluido, y versión sincronizada con npm.

8.2.2 — Los 13 puntos corregidos (broadcastPeerState, limpieza Web Audio, play()
siempre Promise, blob URLs de subtítulos, playlist conservada en load(), validaciones
isFinite, autoInit de un solo flujo, EQ persistente, canvas P2P keep-alive, sin
llamadas P2P duplicadas, parseo serie \r\n, Escape accesible en la UI).

8.2.0 — Detección de formatos 100% dinámica (sin listas de extensiones):
MIME explícito → canPlayType → Content-Type (HEAD) → decodificación de imagen →
vídeo por defecto con remount automático a <audio> si no hay pista de video.

Incluye en un solo archivo:
Núcleo QPlay (carga, cola, ecualizador, grabación, subtítulos, P2P con PeerJS)
Bluetooth (BLE), puerto serie, mandos de juego y comandos de texto
Salida de audio seleccionable y Media Session
Interfaz integrada (skin tipo Firefox) y todos los estilos CSS (se inyectan solos)
Uso mínimo:  new QPlay('#player', { src: 'musica.opus' });
© Quail Software 2026
*/
(function (global) {
'use strict';

class QPlayError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'QPlayError';
    this.code = code;
    if (cause !== undefined) this.cause = cause;
  }
}

class QPlay {
  static get version() { return '8.3.0'; }

  /** Capacidad REAL del navegador para un MIME: 'probably' | 'maybe' | ''. */
  static canPlay(mime) {
    const m = String(mime || '').toLowerCase().trim();
    if (!m || typeof document === 'undefined') return '';
    const P = QPlay._probe || (QPlay._probe = { a: document.createElement('audio'), v: document.createElement('video') });
    const el = m.startsWith('audio/') ? P.a : P.v;
    try { return el.canPlayType(m) || ''; } catch (_) { return ''; }
  }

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
      sniffTimeout: 2500,
      imageProbeTimeout: 4000,
      scriptTimeout: 15000,
      hlsConfig: {},
      hlsUrl: 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js',
      dashUrl: 'https://cdn.jsdelivr.net/npm/dashjs@5/dist/modern/umd/dash.all.min.js',
      peerUrl: 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js',
      peerConfig: {},
      peerParamName: 'qplayPeer',
      // 8.3.0 — todo opt-in, los defaults mantienen el comportamiento de 8.2.x
      persist: false,
      resume: false,
      persistKey: 'qplay',
      visualizer: false,
      uiLang: 'es',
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
    this._isRemoteStream = false;
    this._peerImgCap = null;
    this._loadId = 0;
    this._abort = null;
    this._listeners = {};
    this._sinkId = '';
    this._volume = null;
    this._muted = null;
    this._rate = null;
    this._wantPlay = false;
    this._msOff = null;
    this._recMime = 'video/webm';
    this._watermark = null;
    this._imgFallbackTried = false;
    this._subUrls = [];
    this._eqGains = [0, 0, 0, 0, 0];
    // 8.3.0
    this._abLoop = null;
    this._sleepT = 0;
    this._sleepAt = 0;
    this._audioOnly = false;
    this._analyser = null;
    this._vizData = null;
    this._vizCanvas = null;
    this._vizRaf = 0;
    this._vizRO = null;
    this._vizLast = 0;
    this._resumeApplied = false;
    this._posT = 0;
    this._dropAC = null;
    this.bluetooth = new QPlayBluetooth(this);
    this._btCtl = this.bluetooth;
    this._setupContainer();
    this._injectWatermark();
    this._injectBaseStyles();
    this._bindDropPaste();
    this._loadPersist();
    this.on('loaded', ({ element }) => {
      this.container.dataset.qplayKind = element instanceof HTMLAudioElement ? 'audio'
        : (element instanceof HTMLImageElement ? 'image' : 'video');
    });
    this._watchAudioOutputs();
    if (typeof this._initUI === 'function') this._initUI();
    if (this.options.autoPeer !== false) this.autoConnectFromUrl();
    const initial = this.options.playlist || this.options.src;
    if (initial) {
      const p = Array.isArray(initial) ? this.loadPlaylist(initial) : this.load(initial);
      p.catch(() => {}); // el error ya se emite como evento 'error'
    }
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
    if (!document.getElementById('qplay-watermark-styles')) {
      const style = document.createElement('style');
      style.id = 'qplay-watermark-styles';
      style.textContent = `
        .qplay-auto-watermark {
          position: absolute;
          top: 12px;
          left: 12px;
          z-index: 4;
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
        .qplay-auto-watermark span { color: #00f2fe; }
      `;
      document.head.appendChild(style);
    }
    const badge = document.createElement('div');
    badge.className = 'qplay-auto-watermark';
    badge.innerHTML = `QPlay <span>v${QPlay.version}</span>`;
    this.container.appendChild(badge);
    this._watermark = badge;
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
    if (!url || typeof url !== 'string' || url.startsWith('blob:') || url.startsWith('data:')) return false;
    try {
      const parsed = new URL(url, window.location.href);
      return parsed.origin !== window.location.origin;
    } catch (_) { return false; }
  }
  isCrossOriginUrl(url) { return this._isCrossOriginUrl(url); }

  _buildCorsSafeHlsConfig() {
    const base = { ...this.options.hlsConfig };
    const existingXhrSetup = base.xhrSetup;
    base.xhrSetup = (xhr, url) => {
      if (this.options.corsFallbackWithoutCredentials) {
        try { xhr.withCredentials = false; } catch (_) {}
      }
      if (typeof existingXhrSetup === 'function') existingXhrSetup(xhr, url);
    };
    return base;
  }
  buildCorsSafeHlsConfig() { return this._buildCorsSafeHlsConfig(); }

  /* =====================================================================
     DETECCIÓN DE FORMATOS SIN LISTAS FIJAS
     ===================================================================== */
  _categoryFromMime(mime) {
    const m = String(mime || '').toLowerCase().trim();
    if (!m) return '';
    if (m.includes('mpegurl')) return 'hls';
    if (m.includes('dash+xml')) return 'dash';
    if (m === 'stream/network') return 'rtmp_rtsp';
    if (m.startsWith('image/')) return 'image';
    if (m.startsWith('audio/')) return 'audio';
    if (m === 'application/ogg') return 'audio';
    if (m.startsWith('video/')) return 'video';
    return '';
  }

  _canPlay(mime) { return QPlay.canPlay(mime); }

  async _sniffUrl(url) {
    if (!url || /^(blob|data|rtmp|rtsp|fsv):/i.test(url)) return '';
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), Math.max(300, this.options.sniffTimeout | 0));
    try {
      const res = await fetch(url, { method: 'HEAD', signal: ctrl.signal, mode: 'cors', credentials: 'omit', redirect: 'follow' });
      if (res.ok) return (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    } catch (_) {}
    finally { clearTimeout(t); }
    return '';
  }

  _probeImage(url, timeout = this.options.imageProbeTimeout) {
    return new Promise((resolve) => {
      if (!url || /^(rtmp|rtsp|fsv):/i.test(url)) return resolve(false);
      const img = new Image();
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(t);
        img.onload = img.onerror = null;
        img.removeAttribute('src');
        resolve(ok);
      };
      const t = setTimeout(() => finish(false), Math.max(500, timeout | 0));
      img.onload = () => finish(img.naturalWidth > 0);
      img.onerror = () => finish(false);
      if (this.options.crossOrigin && !/^(blob|data):/i.test(url)) img.crossOrigin = this.options.crossOrigin;
      img.src = url;
    });
  }

  async _detectKind(url, mime, hint) {
    const u = String(url || '');
    const h = String(hint || u);
    let m = String(mime || '').toLowerCase().trim();
    if (!m && u.startsWith('data:')) {
      const dm = /^data:([^;,]+)/i.exec(u);
      if (dm) m = dm[1].toLowerCase();
    }
    const byMime = this._categoryFromMime(m);
    if (byMime) return { category: byMime, mime: m };
    if (/^(rtmp|rtsp|fsv):\/\//i.test(u)) return { category: 'rtmp_rtsp', mime: m };
    const path = h.split('#')[0].split('?')[0];
    if (/\.m3u8$/i.test(path)) return { category: 'hls', mime: m || 'application/vnd.apple.mpegurl' };
    if (/\.mpd$/i.test(path)) return { category: 'dash', mime: m || 'application/dash+xml' };
    const ext = ((path.match(/\.([a-z0-9]+)$/i) || [])[1] || '').toLowerCase();
    if (ext) {
      const score = (s) => s === 'probably' ? 2 : s === 'maybe' ? 1 : 0;
      const v = score(this._canPlay('video/' + ext));
      const a = score(this._canPlay('audio/' + ext));
      if (v || a) return { category: a > v ? 'audio' : 'video', mime: m || (a > v ? 'audio/' : 'video/') + ext };
    }
    if (u && !/^(blob|data):/i.test(u)) {
      const ct = await this._sniffUrl(u);
      const byCt = this._categoryFromMime(ct);
      if (byCt) return { category: byCt, mime: ct };
      if (ct) m = ct;
    }
    if (await this._probeImage(u)) return { category: 'image', mime: m || 'image/*' };
    return { category: 'video', mime: m };
  }

  _getCategory(mime, hint) {
    const byMime = this._categoryFromMime(mime);
    if (byMime) return byMime;
    const h = String(hint || '').toLowerCase();
    if (/^(rtmp|rtsp|fsv):\/\//.test(h)) return 'rtmp_rtsp';
    const path = h.split('#')[0].split('?')[0];
    if (/\.m3u8$/.test(path)) return 'hls';
    if (/\.mpd$/.test(path)) return 'dash';
    const ext = ((path.match(/\.([a-z0-9]+)$/) || [])[1] || '');
    if (ext) {
      const score = (s) => s === 'probably' ? 2 : s === 'maybe' ? 1 : 0;
      const v = score(this._canPlay('video/' + ext));
      const a = score(this._canPlay('audio/' + ext));
      if (v || a) return a > v ? 'audio' : 'video';
    }
    return 'video';
  }

  async detectKind(source, forcedMime = '') {
    const resolved = (typeof source === 'object' && source !== null && source.url) ? source.url : source;
    const url = typeof resolved === 'string' ? resolved : '';
    const mime = forcedMime || ((typeof source === 'object' && source !== null && source.type) ? source.type : '');
    return this._detectKind(url, mime, this._hintOf(source));
  }

  _sourceKey(s) {
    if (typeof s === 'string') return s.trim();
    if (s && typeof s === 'object' && typeof s.url === 'string' &&
        !(typeof Blob !== 'undefined' && s instanceof Blob)) return s.url.trim();
    return null;
  }

  async load(source, forcedMime = '', _corsRetry = false) {
    if (!_corsRetry) {
      const cur = this.playlist[this.currentIndex];
      if (cur !== source) {
        const key = this._sourceKey(source);
        const idx = key != null ? this.playlist.findIndex((it) => this._sourceKey(it) === key) : -1;
        if (idx >= 0) {
          this.currentIndex = idx;
        } else {
          this.playlist = [source];
          this.currentIndex = 0;
          this._emitPlaylist();
        }
      }
    }
    this._cleanupMediaOnly();
    this._isRemoteStream = false;
    this._resumeApplied = false;
    const id = this._loadId;
    this._imgFallbackTried = false;
    this._emit('loading', { source });
    let mediaUrl = '';
    let mimeType = forcedMime;
    let hint = '';
    try {
      let resolvedSource = source;
      if (typeof source === 'object' && source !== null && source.url) resolvedSource = source.url;
      if (resolvedSource instanceof Blob || resolvedSource instanceof File) {
        this.activeBlobUrl = URL.createObjectURL(resolvedSource);
        mediaUrl = this.activeBlobUrl;
        hint = resolvedSource.name || '';
        mimeType = mimeType || resolvedSource.type || '';
      } else if (typeof resolvedSource === 'string') {
        mediaUrl = resolvedSource.trim();
        if (!mediaUrl) throw new QPlayError('EMPTY_URL', '[QPlay] La URL está vacía.');
        hint = mediaUrl;
      } else {
        throw new QPlayError('INVALID_SOURCE', '[QPlay] Fuente no válida.');
      }
      const det = await this._detectKind(mediaUrl, mimeType, hint || mediaUrl);
      if (id !== this._loadId) return null;
      const category = det.category;
      mimeType = det.mime || mimeType;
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
      this._bindEvents(element, source, forcedMime, _corsRetry, effectiveCrossOrigin, category);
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

  _bindEvents(el, source, forcedMime, corsRetry, effectiveCrossOrigin, category) {
    const ac = new AbortController();
    this._abort = ac;
    const opt = { signal: ac.signal };
    if (el instanceof HTMLMediaElement) {
      el.loop = this.repeatMode === 'one';
      const adaptive = category === 'hls' || category === 'dash' || category === 'rtmp_rtsp';
      if (el instanceof HTMLVideoElement && !forcedMime && !adaptive) {
        el.addEventListener('loadedmetadata', () => {
          if (this.activeElement !== el || this.isRecording) return;
          if (!el.videoWidth && !el.videoHeight && !el.srcObject && !this.hlsInstance && !this.dashInstance) {
            this.load(source, 'audio/auto', corsRetry).catch(() => {});
          }
        }, { once: true, signal: ac.signal });
      }
      // 8.3.0 — reanudar posición guardada (opt-in)
      el.addEventListener('loadedmetadata', () => {
        if (this.activeElement !== el || this._resumeApplied || !this.options.resume) return;
        const pos = this.getSavedPosition(source);
        const d = el.duration;
        if (pos > 5 && (!isFinite(d) || pos < d - 10)) {
          this._resumeApplied = true;
          try { el.currentTime = pos; } catch (_) {}
          this._emit('resumed', { currentTime: pos, duration: d, index: this.currentIndex });
        }
      }, { once: true, signal: ac.signal });
      el.addEventListener('volumechange', () => { this._volume = el.volume; this._muted = el.muted; this._savePersist(); }, opt);
      el.addEventListener('ratechange', () => { this._rate = el.playbackRate; }, opt);
      el.addEventListener('ended', () => {
        this._stopVisualizer();
        this._savePosition(true);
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
        this._wantPlay = true;
        this._updateMediaSessionState();
        this._startVisualizer();
        this._broadcastPeerState({ action: 'play', currentTime: el.currentTime });
        this._emit('play', { index: this.currentIndex });
      }, opt);
      el.addEventListener('pause', () => {
        if (!el.ended) this._wantPlay = false;
        this._updateMediaSessionState();
        this._stopVisualizer();
        this._savePosition(true);
        this._broadcastPeerState({ action: 'pause', currentTime: el.currentTime });
        this._emit('pause', { index: this.currentIndex });
      }, opt);
      el.addEventListener('timeupdate', () => {
        // 8.3.0 — bucle A-B
        if (this._abLoop && el.currentTime >= this._abLoop.b) {
          try { el.currentTime = this._abLoop.a; } catch (_) {}
          if (el.paused && this._wantPlay) this._safePlay();
        }
        this._savePosition();
        this._emit('timeupdate', {
          currentTime: el.currentTime,
          duration: el.duration,
          progress: isFinite(el.duration) && el.duration > 0 ? (el.currentTime / el.duration) * 100 : 0
        });
      }, opt);
      // 8.3.0 — sincronizar selector de subtítulos con el estado real de las pistas
      if (el.textTracks && typeof el.textTracks.addEventListener === 'function') {
        el.textTracks.addEventListener('change', () => {
          const tracks = this.getSubtitleTracks();
          const active = tracks.find((t) => t.mode === 'showing');
          this._emit('subtitlechange', { index: active ? active.index : -1, tracks });
        }, opt);
      }
      el.addEventListener('error', () => {
        const me = el.error;
        const srcUrl = el.currentSrc || el.src || '';
        const isCorsCandidate = this._isCrossOriginUrl(srcUrl) &&
          (!me || me.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED || me.code === MediaError.MEDIA_ERR_NETWORK);
        if (!corsRetry && effectiveCrossOrigin && isCorsCandidate && this.options.corsFallbackWithoutCredentials) {
          this.load(source, forcedMime, true).catch(() => {});
          return;
        }
        const fail = () => {
          const fmtHint = me && me.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED && !isCorsCandidate
            ? ' (formato o códec no soportado por este navegador)' : '';
          const corsHint = isCorsCandidate
            ? ' (Posible bloqueo CORS del servidor origen; si el servidor no envía Access-Control-Allow-Origin, se requiere proxy o extensión CORS)'
            : '';
          this._emit('error', {
            code: isCorsCandidate ? 'CORS_OR_MEDIA_ERROR' : 'MEDIA_ERROR',
            message: ((me && me.message) || 'Error de reproducción o protocolo incompatible.') + fmtHint + corsHint,
            recoverable: false
          });
        };
        if (!forcedMime && !corsRetry && !adaptive && el instanceof HTMLVideoElement &&
            !this.hlsInstance && !this.dashInstance && !this._imgFallbackTried &&
            me && me.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
          this._imgFallbackTried = true;
          this._probeImage(srcUrl).then((ok) => {
            if (this.activeElement !== el) return;
            if (ok) this.load(source, 'image/*', corsRetry).catch(() => {});
            else fail();
          });
          return;
        }
        fail();
      }, opt);
    }
  }

  _probeAutoplay(el) {
    if (!(this.options.autoplay || this._wantPlay) || !(el instanceof HTMLMediaElement)) return;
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
      this.eqFilters = frequencies.map((freq, i) => {
        const filter = this.audioCtx.createBiquadFilter();
        filter.type = 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.0;
        filter.gain.value = this._eqGains[i] || 0;
        lastNode.connect(filter);
        lastNode = filter;
        return filter;
      });
      this.extraGainNode = this.audioCtx.createGain();
      this.extraGainNode.gain.value = this.extraVolume;
      lastNode.connect(this.extraGainNode);
      this.extraGainNode.connect(this.audioCtx.destination);
      // 8.3.0 — tap para el visualizador (no altera la salida)
      this._analyser = this.audioCtx.createAnalyser();
      this._analyser.fftSize = 256;
      this._analyser.smoothingTimeConstant = 0.82;
      this._vizData = new Uint8Array(this._analyser.frequencyBinCount);
      this.extraGainNode.connect(this._analyser);
    } catch (e) {
      console.warn('[QPlay] Web Audio API / CORS restringido:', e.message);
    }
  }
  setExtraVolume(factor = 1.0) {
    const f = parseFloat(factor);
    if (!isFinite(f)) return;
    this.extraVolume = Math.max(1.0, Math.min(3.0, f));
    if (this.extraGainNode && this.audioCtx) {
      this.extraGainNode.gain.setValueAtTime(this.extraVolume, this.audioCtx.currentTime);
    }
    this._savePersist();
  }
  setEQ(bandIndex, gainDb) {
    const g = parseFloat(gainDb);
    if (!isFinite(g)) return;
    if (bandIndex >= 0 && bandIndex < this._eqGains.length) this._eqGains[bandIndex] = g;
    if (this.eqFilters[bandIndex] && this.audioCtx) {
      this.eqFilters[bandIndex].gain.setValueAtTime(g, this.audioCtx.currentTime);
    }
    this._savePersist();
  }
  setPlaybackRate(rate) {
    const r = parseFloat(rate);
    if (!isFinite(r) || r <= 0) return;
    if (this.activeElement instanceof HTMLMediaElement) {
      this.activeElement.playbackRate = r;
      this.activeElement.preservesPitch = !this.isPitchLinked;
      this.activeElement.mozPreservesPitch = !this.isPitchLinked;
      this.activeElement.webkitPreservesPitch = !this.isPitchLinked;
    }
    this._rate = r;
    this._savePersist();
  }
  linkPitchAndSpeed(enable = true) {
    this.isPitchLinked = Boolean(enable);
    if (this.activeElement instanceof HTMLMediaElement) {
      this.setPlaybackRate(this.activeElement.playbackRate);
    }
    this._savePersist();
  }

  startRecording() {
    if (this.isRecording) return;
    if (!this.activeElement || !(this.activeElement instanceof HTMLMediaElement)) {
      throw new QPlayError('NO_ACTIVE_MEDIA', '[QPlay] No hay medio activo para grabar.');
    }
    if (typeof MediaRecorder === 'undefined') throw new QPlayError('NOT_SUPPORTED', '[QPlay] MediaRecorder no soportado.');
    let stream = null;
    try {
      stream = typeof this.activeElement.captureStream === 'function' ? this.activeElement.captureStream() : null;
    } catch (err) {
      throw new QPlayError('CAPTURE_FAILED', '[QPlay] No se pudo capturar el medio (posible bloqueo CORS).', err);
    }
    if (!stream) throw new QPlayError('NOT_SUPPORTED', '[QPlay] captureStream no soportado.');
    this.recordedChunks = [];
    const isVideo = this.activeElement instanceof HTMLVideoElement;
    const cands = isVideo
      ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/webm', 'video/webm'];
    this._recMime = cands.find((t) => typeof MediaRecorder.isTypeSupported !== 'function' || MediaRecorder.isTypeSupported(t)) || 'video/webm';
    this.mediaRecorder = new MediaRecorder(stream, { mimeType: this._recMime });
    this.mediaRecorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) this.recordedChunks.push(e.data); };
    this.mediaRecorder.onerror = (e) => {
      this.isRecording = false;
      this._emit('error', { code: 'RECORD_FAILED', message: 'Error durante la grabación.', error: e && e.error, recoverable: false });
    };
    this.mediaRecorder.start();
    this.isRecording = true;
  }
  stopRecording() {
    return new Promise((resolve, reject) => {
      if (!this.isRecording || !this.mediaRecorder) return reject(new QPlayError('NOT_RECORDING', 'Sin grabación activa.'));
      const rec = this.mediaRecorder;
      const finalize = () => {
        const blob = new Blob(this.recordedChunks, { type: this._recMime.split(';')[0] });
        this.isRecording = false;
        this.recordedChunks = [];
        this.mediaRecorder = null;
        resolve(blob);
      };
      rec.onstop = finalize;
      if (rec.state === 'inactive') finalize();
      else { try { rec.stop(); } catch (_) { finalize(); } }
    });
  }

  /* =====================================================================
     8.3.0 C — SUBTÍTULOS: múltiples pistas, remotas y locales, con selector
     loadLocalSubtitle() se mantiene igual en firma y ahora agrega + selecciona.
     ===================================================================== */
  async addSubtitleTrack(source, opts = {}) {
    const el = this.activeElement;
    if (!(el instanceof HTMLVideoElement)) {
      throw new QPlayError('SUBTITLE_TARGET_INVALID', '[QPlay] Se requiere un video activo para cargar subtítulos.');
    }
    let url = '';
    let label = opts.label || '';
    const srclang = opts.srclang || opts.lang || 'es';
    const toVtt = (text, name) => {
      const isSrt = /\.srt$/i.test(name || '') || !text.trim().startsWith('WEBVTT');
      let vtt = isSrt
        ? 'WEBVTT\n\n' + text.replace(/\r\n/g, '\n').replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g, '$1.$2')
        : text;
      if (!vtt.trim().startsWith('WEBVTT')) vtt = 'WEBVTT\n\n' + vtt;
      return vtt;
    };
    if (typeof File !== 'undefined' && source instanceof File) {
      const text = await source.text();
      url = URL.createObjectURL(new Blob([toVtt(text, source.name)], { type: 'text/vtt' }));
      this._subUrls.push(url);
      label = label || source.name;
    } else if (typeof Blob !== 'undefined' && source instanceof Blob) {
      const text = await source.text();
      url = URL.createObjectURL(new Blob([toVtt(text, '')], { type: 'text/vtt' }));
      this._subUrls.push(url);
      label = label || 'Subtítulos';
    } else if (typeof source === 'string' && source.trim()) {
      const u = source.trim();
      label = label || (u.split('/').pop() || 'Subtítulos');
      if (/\.srt(\?|#|$)/i.test(u)) {
        try {
          const res = await fetch(u, { mode: 'cors' });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const text = await res.text();
          url = URL.createObjectURL(new Blob([toVtt(text, u)], { type: 'text/vtt' }));
          this._subUrls.push(url);
        } catch (_) { url = u; }
      } else {
        url = u;
      }
    } else {
      throw new QPlayError('INVALID_SOURCE', '[QPlay] Fuente de subtítulos no válida.');
    }
    const track = document.createElement('track');
    track.kind = 'subtitles';
    track.label = label;
    track.srclang = srclang;
    track.src = url;
    el.appendChild(track);
    const list = el.textTracks;
    const idx = list ? list.length - 1 : -1;
    if (opts.select !== false && idx >= 0) this.setSubtitleTrack(idx);
    else if (list && list[idx]) list[idx].mode = 'disabled';
    return track;
  }
  getSubtitleTracks() {
    const el = this.activeElement;
    if (!(el instanceof HTMLVideoElement) || !el.textTracks) return [];
    const out = [];
    for (let i = 0; i < el.textTracks.length; i++) {
      const t = el.textTracks[i];
      if (t.kind !== 'subtitles' && t.kind !== 'captions') continue;
      out.push({ index: i, label: t.label || ('Pista ' + (i + 1)), language: t.language || '', mode: t.mode });
    }
    return out;
  }
  setSubtitleTrack(index) {
    const el = this.activeElement;
    if (!(el instanceof HTMLVideoElement) || !el.textTracks) return false;
    const i = index == null ? -1 : parseInt(index, 10);
    let found = false;
    for (let k = 0; k < el.textTracks.length; k++) {
      const t = el.textTracks[k];
      if (t.kind !== 'subtitles' && t.kind !== 'captions') continue;
      if (i >= 0 && k === i) { t.mode = 'showing'; found = true; }
      else t.mode = 'disabled';
    }
    const tracks = this.getSubtitleTracks();
    this._emit('subtitlechange', { index: found ? i : -1, tracks });
    return i < 0 ? true : found;
  }
  /** Compat 8.2.x: misma firma, ahora agrega la pista y la deja activa. */
  async loadLocalSubtitle(file) {
    if (!(typeof File !== 'undefined' && file instanceof File)) {
      throw new QPlayError('SUBTITLE_TARGET_INVALID', '[QPlay] Se requiere un video activo para cargar subtítulos.');
    }
    return await this.addSubtitleTrack(file, { label: file.name, srclang: 'es' });
  }

  /* =====================================================================
     8.3.0 C — CALIDAD HLS/DASH + MODO SOLO AUDIO (ahorro de datos)
     ===================================================================== */
  getQualities() {
    const h = this.hlsInstance, d = this.dashInstance;
    if (h && h.levels && h.levels.length) {
      const levels = h.levels.map((l, i) => ({
        index: i,
        height: l.height || 0,
        width: l.width || 0,
        bitrate: l.bitrate || 0,
        label: (l.height ? l.height + 'p' : Math.round((l.bitrate || 0) / 1000) + ' kbps')
      }));
      let auto = true;
      try { auto = h.autoLevelEnabled !== false; } catch (_) {}
      let current = -1;
      try { current = auto ? -1 : h.currentLevel; } catch (_) {}
      return { auto, current, levels };
    }
    if (d) {
      try {
        const list = (typeof d.getBitrateInfoListFor === 'function' ? d.getBitrateInfoListFor('video') : []) || [];
        const levels = list.map((b, i) => ({
          index: i,
          height: b.height || 0,
          width: b.width || 0,
          bitrate: b.bitrate || 0,
          label: (b.height ? b.height + 'p' : Math.round((b.bitrate || 0) / 1000) + ' kbps')
        }));
        let auto = true;
        try {
          const s = d.getSettings();
          auto = !!(s && s.streaming && s.streaming.abr && s.streaming.abr.autoSwitchBitrate && s.streaming.abr.autoSwitchBitrate.video);
        } catch (_) {}
        let current = -1;
        try { if (!auto && typeof d.getQualityFor === 'function') current = d.getQualityFor('video'); } catch (_) {}
        return { auto, current, levels };
      } catch (_) {}
    }
    return { auto: true, current: -1, levels: [] };
  }
  setQuality(index) {
    const i = index == null ? -1 : parseInt(index, 10);
    const idx = isFinite(i) ? i : -1;
    const h = this.hlsInstance, d = this.dashInstance;
    let ok = false;
    if (h) {
      try { h.currentLevel = idx < 0 ? -1 : Math.min(idx, h.levels.length - 1); ok = true; } catch (_) {}
    } else if (d) {
      try {
        if (idx < 0) {
          d.updateSettings({ streaming: { abr: { autoSwitchBitrate: { video: true } } } });
        } else {
          d.updateSettings({ streaming: { abr: { autoSwitchBitrate: { video: false } } } });
          if (typeof d.setQualityFor === 'function') d.setQualityFor('video', idx);
          else if (typeof d.setRepresentationFor === 'function') d.setRepresentationFor('video', idx);
        }
        ok = true;
      } catch (_) {}
    }
    if (ok) this._emit('qualitychange', this.getQualities());
    return ok;
  }
  audioOnly(on = true) {
    const want = !!on;
    this._audioOnly = want;
    let mode = 'native';
    const h = this.hlsInstance, d = this.dashInstance;
    if (h) {
      if ('audioOnly' in h) { try { h.audioOnly = want; } catch (_) {} }
      else if (h.config && 'audioOnly' in h.config) { h.config.audioOnly = want; }
      else {
        mode = 'capped';
        try {
          if (want && h.levels && h.levels.length) {
            const lowest = h.levels.reduce((m, l, i, arr) => ((l.bitrate || 0) < (arr[m].bitrate || 0) ? i : m), 0);
            h.autoLevelCapping = lowest;
            h.currentLevel = lowest;
          } else {
            h.autoLevelCapping = -1;
            h.currentLevel = -1;
          }
        } catch (_) {}
      }
    } else if (d) {
      mode = 'capped';
      try {
        d.updateSettings({ streaming: { abr: { autoSwitchBitrate: { video: !want } } } });
        if (want && typeof d.setQualityFor === 'function') d.setQualityFor('video', 0);
      } catch (_) {}
    }
    this._emit('audioonlychange', { enabled: want, mode });
    return want;
  }

  /* =====================================================================
     8.3.0 D — BUCLE A-B, TEMPORIZADOR Y VISUALIZADOR
     ===================================================================== */
  setABLoop(a, b) {
    const el = this.activeElement;
    if (a == null || a === false) {
      this._abLoop = null;
      this._emit('abloopchange', { active: false, a: 0, b: 0 });
      return null;
    }
    let start = parseFloat(a);
    let end = b == null ? start + 10 : parseFloat(b);
    if (!isFinite(start) || !isFinite(end)) return this._abLoop;
    start = Math.max(0, start);
    const dur = el instanceof HTMLMediaElement && isFinite(el.duration) ? el.duration : Infinity;
    if (isFinite(dur)) { start = Math.min(start, Math.max(0, dur - 0.5)); end = Math.min(end, dur); }
    if (end <= start) end = start + 0.5;
    this._abLoop = { a: start, b: end };
    if (el instanceof HTMLMediaElement && (el.currentTime < start || el.currentTime >= end)) {
      try { el.currentTime = start; } catch (_) {}
    }
    this._emit('abloopchange', { active: true, a: start, b: end });
    return { ...this._abLoop };
  }
  getABLoop() { return this._abLoop ? { ...this._abLoop } : null; }

  setSleepTimer(minutes) {
    clearTimeout(this._sleepT);
    this._sleepT = 0;
    this._sleepAt = 0;
    const m = parseFloat(minutes);
    if (!isFinite(m) || m <= 0) {
      this._emit('sleeptimerchange', { active: false, minutes: 0, remaining: 0 });
      return 0;
    }
    const ms = Math.min(m, 24 * 60) * 60000;
    this._sleepAt = Date.now() + ms;
    this._sleepT = setTimeout(() => {
      this._sleepT = 0;
      this._sleepAt = 0;
      this.pause();
      this._emit('sleepend', {});
      this._emit('sleeptimerchange', { active: false, minutes: 0, remaining: 0 });
    }, ms);
    this._emit('sleeptimerchange', { active: true, minutes: m, remaining: Math.round(ms / 1000) });
    return m;
  }
  getSleepTimer() {
    if (!this._sleepT) return { active: false, minutes: 0, remaining: 0 };
    const remaining = Math.max(0, Math.round((this._sleepAt - Date.now()) / 1000));
    return { active: true, minutes: remaining / 60, remaining };
  }

  setVisualizer(on = true) {
    this.options.visualizer = !!on;
    if (this.options.visualizer) this._startVisualizer();
    else this._stopVisualizer();
    this._emit('visualizerchange', { enabled: this.options.visualizer });
    return this.options.visualizer;
  }
  _startVisualizer() {
    if (!this.options.visualizer || !this._analyser || !this._vizData) return;
    if (!(this.activeElement instanceof HTMLMediaElement)) return;
    if (this.container.dataset.qplayKind !== 'audio') return;
    if (!this._vizCanvas) {
      const cv = document.createElement('canvas');
      cv.className = 'qplay-viz';
      cv.setAttribute('aria-hidden', 'true');
      this.container.appendChild(cv);
      this._vizCanvas = cv;
      const size = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        cv.width = Math.max(1, Math.round(this.container.clientWidth * dpr));
        cv.height = Math.max(1, Math.round(this.container.clientHeight * dpr));
      };
      size();
      if (typeof ResizeObserver !== 'undefined') {
        this._vizRO = new ResizeObserver(size);
        this._vizRO.observe(this.container);
      }
    }
    this._vizCanvas.hidden = false;
    if (this._vizRaf) return;
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = this._vizCanvas.getContext('2d');
    const draw = (ts) => {
      this._vizRaf = requestAnimationFrame(draw);
      if (reduce && ts - this._vizLast < 80) return;
      this._vizLast = ts;
      const cv = this._vizCanvas;
      if (!cv || !this._analyser) return;
      const w = cv.width, h = cv.height;
      this._analyser.getByteFrequencyData(this._vizData);
      ctx.clearRect(0, 0, w, h);
      const bars = 48;
      const step = Math.floor(this._vizData.length / bars) || 1;
      const gap = Math.max(1, Math.round(w / bars * 0.22));
      const bw = Math.max(1, Math.floor(w / bars) - gap);
      const grad = ctx.createLinearGradient(0, h, w, 0);
      grad.addColorStop(0, 'rgba(0,242,254,.85)');
      grad.addColorStop(0.5, 'rgba(122,92,255,.8)');
      grad.addColorStop(1, 'rgba(255,45,149,.85)');
      ctx.fillStyle = grad;
      for (let i = 0; i < bars; i++) {
        let sum = 0;
        for (let k = 0; k < step; k++) sum += this._vizData[i * step + k] || 0;
        const v = sum / step / 255;
        const bh = Math.max(2, Math.round(v * h * 0.55));
        const x = i * (bw + gap);
        ctx.globalAlpha = 0.35 + v * 0.65;
        ctx.fillRect(x, h - bh, bw, bh);
      }
      ctx.globalAlpha = 1;
    };
    this._vizRaf = requestAnimationFrame(draw);
  }
  _stopVisualizer() {
    if (this._vizRaf) { cancelAnimationFrame(this._vizRaf); this._vizRaf = 0; }
    if (this._vizCanvas) {
      const ctx = this._vizCanvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, this._vizCanvas.width, this._vizCanvas.height);
      this._vizCanvas.hidden = true;
    }
  }

  /* =====================================================================
     8.3.0 B — PERSISTENCIA Y REANUDACIÓN (opt-in)
     ===================================================================== */
  setPersist(on = true) {
    this.options.persist = !!on;
    if (this.options.persist) this._savePersist();
    this._emit('persistchange', { enabled: this.options.persist });
    return this.options.persist;
  }
  setResume(on = true) {
    this.options.resume = !!on;
    this._emit('resumechange', { enabled: this.options.resume });
    return this.options.resume;
  }
  _posKey(source) {
    const k = this._sourceKey(source);
    if (k) return k;
    const h = this._hintOf(source);
    return h ? 'file:' + h : '';
  }
  _loadPersist() {
    if (!this.options.persist) return;
    try {
      const p = JSON.parse(localStorage.getItem(this.options.persistKey + ':prefs') || 'null');
      if (!p) return;
      if (isFinite(p.volume)) this._volume = Math.max(0, Math.min(1, p.volume));
      if (typeof p.muted === 'boolean') this._muted = p.muted;
      if (isFinite(p.rate) && p.rate > 0) this._rate = p.rate;
      if (Array.isArray(p.eq) && p.eq.length === 5) this._eqGains = p.eq.map((v) => (isFinite(v) ? v : 0));
      if (isFinite(p.extra)) this.extraVolume = Math.max(1, Math.min(3, p.extra));
      if (typeof p.shuffle === 'boolean') this.shuffleEnabled = p.shuffle;
      if (['none', 'all', 'one'].includes(p.repeat)) this.repeatMode = p.repeat;
      if (typeof p.sink === 'string') this._sinkId = p.sink;
      if (typeof p.pitch === 'boolean') this.isPitchLinked = p.pitch;
    } catch (_) {}
  }
  _savePersist() {
    if (!this.options.persist) return;
    try {
      localStorage.setItem(this.options.persistKey + ':prefs', JSON.stringify({
        volume: this._volume, muted: this._muted, rate: this._rate, eq: this._eqGains,
        extra: this.extraVolume, shuffle: this.shuffleEnabled, repeat: this.repeatMode,
        sink: this._sinkId, pitch: this.isPitchLinked
      }));
    } catch (_) {}
  }
  _savePosition(force = false) {
    if (!this.options.persist) return;
    const e = this.activeElement;
    if (!(e instanceof HTMLMediaElement)) return;
    const key = this._posKey(this.playlist[this.currentIndex]);
    if (!key) return;
    const now = Date.now();
    if (!force && now - (this._posT || 0) < 4000) return;
    this._posT = now;
    const t = e.currentTime || 0;
    try {
      const all = JSON.parse(localStorage.getItem(this.options.persistKey + ':pos') || '{}');
      if (t < 5 || (isFinite(e.duration) && e.duration > 0 && t > e.duration - 10)) delete all[key];
      else all[key] = { t, d: isFinite(e.duration) ? e.duration : 0, ts: now };
      const keys = Object.keys(all)
        .filter((k) => now - (all[k].ts || 0) < 30 * 864e5)
        .sort((a, b) => (all[b].ts || 0) - (all[a].ts || 0))
        .slice(0, 60);
      const out = {};
      keys.forEach((k) => { out[k] = all[k]; });
      localStorage.setItem(this.options.persistKey + ':pos', JSON.stringify(out));
    } catch (_) {}
  }
  getSavedPosition(source) {
    try {
      const all = JSON.parse(localStorage.getItem(this.options.persistKey + ':pos') || '{}');
      const rec = all[this._posKey(source)];
      return rec && isFinite(rec.t) ? rec.t : 0;
    } catch (_) { return 0; }
  }
  clearSavedState() {
    try {
      localStorage.removeItem(this.options.persistKey + ':prefs');
      localStorage.removeItem(this.options.persistKey + ':pos');
    } catch (_) {}
    this._emit('savedstatecleared', {});
    return true;
  }

  /* =====================================================================
     8.3.0 E — DRAG & DROP + PEGAR URL
     ===================================================================== */
  _bindDropPaste() {
    const c = this.container;
    const ac = new AbortController();
    this._dropAC = ac;
    const o = { signal: ac.signal };
    let depth = 0;
    const hasFiles = (e) => !!(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files'));
    c.addEventListener('dragenter', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      c.dataset.drop = '1';
    }, o);
    c.addEventListener('dragover', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      try { e.dataTransfer.dropEffect = 'copy'; } catch (_) {}
    }, o);
    c.addEventListener('dragleave', () => {
      depth = Math.max(0, depth - 1);
      if (!depth) delete c.dataset.drop;
    }, o);
    c.addEventListener('drop', (e) => {
      depth = 0;
      delete c.dataset.drop;
      const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
      if (!files.length) return;
      e.preventDefault();
      const media = files.filter((f) => /^(audio|video|image)\//.test(f.type) || /\.(m3u8|mpd|vtt|srt)$/i.test(f.name));
      const list = media.length ? media : files;
      const subs = list.filter((f) => /\.(vtt|srt)$/i.test(f.name));
      const play = list.filter((f) => !subs.includes(f));
      if (play.length) (play.length > 1 ? this.loadPlaylist(play) : this.load(play[0])).catch(() => {});
      if (subs.length && this.activeElement instanceof HTMLVideoElement) {
        subs.forEach((f) => this.addSubtitleTrack(f).catch(() => {}));
      }
    }, o);
    c.addEventListener('paste', (e) => {
      const cd = e.clipboardData || window.clipboardData;
      const url = String((cd && cd.getData('text')) || '').trim();
      if (!url || /\s/.test(url)) return;
      if (!/^(https?:|blob:|data:|\/|\.\/|\.\.\/)/i.test(url) && !/\.[a-z0-9]{2,6}(\?|#|$)/i.test(url)) return;
      e.preventDefault();
      this.load(url).catch(() => {});
    }, o);
  }

  setVolume(vol) {
    const v = Math.max(0, Math.min(1, parseFloat(vol)));
    if (!isFinite(v)) return;
    if (this.activeElement instanceof HTMLMediaElement) this.activeElement.volume = v;
    this._volume = v;
    this._savePersist();
  }
  toggleMute() {
    if (this.activeElement instanceof HTMLMediaElement) {
      this.activeElement.muted = !this.activeElement.muted;
      this._muted = this.activeElement.muted;
      this._savePersist();
      return this.activeElement.muted;
    }
    return false;
  }
  toggleShuffle() {
    this.shuffleEnabled = !this.shuffleEnabled;
    this._savePersist();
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
    this._savePersist();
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
    const w = this.activeElement.videoWidth || this.activeElement.naturalWidth || 0;
    const h = this.activeElement.videoHeight || this.activeElement.naturalHeight || 0;
    if (!w || !h) return null;
    canvas.width = w; canvas.height = h;
    try {
      canvas.getContext('2d').drawImage(this.activeElement, 0, 0, w, h);
      return await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    } catch (_) {
      return null;
    }
  }

  /* =====================================================================
     8.3.0 A — COLA DE REPRODUCCIÓN EDITABLE
     ===================================================================== */
  _emitPlaylist() {
    this._emit('playlistchange', { playlist: this.playlist.slice(), currentIndex: this.currentIndex });
  }
  async add(source, index) {
    if (source == null) throw new QPlayError('INVALID_SOURCE', '[QPlay] Fuente no válida.');
    const items = Array.isArray(source) ? source : [source];
    const at = index == null ? this.playlist.length : Math.max(0, Math.min(this.playlist.length, parseInt(index, 10) || 0));
    this.playlist.splice(at, 0, ...items);
    if (this.currentIndex >= at && this.currentIndex >= 0) this.currentIndex += items.length;
    this._emitPlaylist();
    if (this.currentIndex < 0) return await this.playIndex(0);
    return this.playlist.length;
  }
  async remove(index) {
    const i = parseInt(index, 10);
    if (!isFinite(i) || i < 0 || i >= this.playlist.length) return null;
    const [removed] = this.playlist.splice(i, 1);
    const wasCurrent = i === this.currentIndex;
    if (i < this.currentIndex) this.currentIndex--;
    if (!this.playlist.length) {
      this.currentIndex = -1;
      this._cleanupMediaOnly();
      this._emitPlaylist();
      this._emit('trackchange', { index: -1, item: null, element: null, category: 'none', corsMode: 'none' });
      return removed;
    }
    if (wasCurrent) {
      this.currentIndex = Math.min(i, this.playlist.length - 1);
      this._emitPlaylist();
      await this.playIndex(this.currentIndex).catch(() => {});
      return removed;
    }
    this._emitPlaylist();
    return removed;
  }
  move(from, to) {
    const a = parseInt(from, 10), b = parseInt(to, 10);
    if (!isFinite(a) || !isFinite(b) || a < 0 || b < 0 || a >= this.playlist.length || b >= this.playlist.length || a === b) return false;
    const cur = this.playlist[this.currentIndex];
    const [item] = this.playlist.splice(a, 1);
    this.playlist.splice(b, 0, item);
    this.currentIndex = cur === undefined ? -1 : this.playlist.indexOf(cur);
    this._emitPlaylist();
    return true;
  }
  clear() {
    this.playlist = [];
    this.currentIndex = -1;
    this._cleanupMediaOnly();
    this._emitPlaylist();
    this._emit('trackchange', { index: -1, item: null, element: null, category: 'none', corsMode: 'none' });
    return true;
  }

  async loadPlaylist(items = [], startIndex = 0) {
    if (!Array.isArray(items) || items.length === 0) return;
    this.playlist = [...items];
    this._emitPlaylist();
    const safeIdx = Math.max(0, Math.min(this.playlist.length - 1, Number(startIndex) || 0));
    return await this.playIndex(safeIdx);
  }
  async playIndex(index) {
    if (index < 0 || index >= this.playlist.length) return;
    const prev = this.currentIndex;
    this.currentIndex = index;
    try {
      return await this.load(this.playlist[index]);
    } catch (err) {
      if (this.currentIndex === index) this.currentIndex = prev;
      throw err;
    }
  }
  async next() {
    if (!this.playlist.length) return;
    if (this.shuffleEnabled && this.playlist.length > 1) {
      let nextIdx = Math.floor(Math.random() * this.playlist.length);
      if (nextIdx === this.currentIndex) nextIdx = (this.currentIndex + 1) % this.playlist.length;
      return await this.playIndex(nextIdx);
    }
    return await this.playIndex((this.currentIndex + 1) % this.playlist.length);
  }
  async previous() {
    if (!this.playlist.length) return;
    if (this.shuffleEnabled && this.playlist.length > 1) {
      let prevIdx = Math.floor(Math.random() * this.playlist.length);
      if (prevIdx === this.currentIndex) prevIdx = (this.currentIndex - 1 + this.playlist.length) % this.playlist.length;
      return await this.playIndex(prevIdx);
    }
    return await this.playIndex((this.currentIndex - 1 + this.playlist.length) % this.playlist.length);
  }
  seek(time) {
    const t = parseFloat(time);
    if (!isFinite(t)) return;
    if (this.activeElement instanceof HTMLMediaElement && isFinite(this.activeElement.duration)) {
      this.activeElement.currentTime = Math.max(0, Math.min(this.activeElement.duration, t));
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
     ENVÍO / RECEPCIÓN P2P ENTRE DISPOSITIVOS (PeerJS 1.5.5)
     ========================================================================= */
  async _ensurePeer(customId = null) {
    await this._loadScript(this.options.peerUrl, 'Peer');
    const PeerCtor = window.Peer;
    if (!PeerCtor) throw new QPlayError('PEER_UNAVAILABLE', '[QPlay] No se pudo cargar PeerJS 1.5.5.');
    if (this.peer && !this.peer.destroyed) return this.peer;
    return await new Promise((resolve, reject) => {
      const peer = customId ? new PeerCtor(customId, this.options.peerConfig) : new PeerCtor(this.options.peerConfig);
      this.peer = peer;
      peer.on('open', (id) => {
        this.peerId = id;
        this._emit('peeropen', { peerId: id, shareUrl: this.getPeerShareUrl(id) });
        resolve(peer);
      });
      peer.on('connection', (conn) => { this._attachPeerDataConn(conn, true); });
      peer.on('call', (call) => {
        this._isRemoteStream = true;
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
        if (!this.peerId) reject(new QPlayError('PEER_ERROR', '[QPlay] Error inicializando PeerJS.', err));
      });
    });
  }
  _stopPeerImageCapture() {
    if (!this._peerImgCap) return;
    clearInterval(this._peerImgCap.timer);
    try { this._peerImgCap.stream.getTracks().forEach((t) => t.stop()); } catch (_) {}
    this._peerImgCap = null;
  }
  _getCurrentMediaStream() {
    if (!this.activeElement || this._isRemoteStream) return null;
    if (this.activeElement instanceof HTMLMediaElement) {
      try {
        if (typeof this.activeElement.captureStream === 'function') return this.activeElement.captureStream();
        if (typeof this.activeElement.mozCaptureStream === 'function') return this.activeElement.mozCaptureStream();
      } catch (_) { return null; }
    }
    if (this.activeElement instanceof HTMLImageElement && this.activeElement.naturalWidth) {
      try {
        this._stopPeerImageCapture();
        const img = this.activeElement;
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const stream = canvas.captureStream(0);
        const track = stream.getVideoTracks()[0];
        const timer = setInterval(() => {
          if (this.activeElement !== img) { this._stopPeerImageCapture(); return; }
          try {
            ctx.drawImage(img, 0, 0);
            if (track && typeof track.requestFrame === 'function') track.requestFrame();
          } catch (_) { this._stopPeerImageCapture(); }
        }, 1000 / 24);
        this._peerImgCap = { stream, timer };
        return stream;
      } catch (_) { return null; }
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
      const base = window.location.href.split('#')[0];
      const sep = base.includes('?') ? '&' : '?';
      return base + sep + this.options.peerParamName + '=' + encodeURIComponent(peerId);
    }
  }
  async shareToPeer(options = {}) {
    const peer = await this._ensurePeer(options.peerId || null);
    const shareUrl = this.getPeerShareUrl(peer.id);
    if (options.targetPeerId) this._callTargetPeer(options.targetPeerId);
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
      this._attachPeerDataConn(conn, false);
    }
  }
  _attachPeerDataConn(conn, allowCall = false) {
    if (!conn) return;
    this.peerDataConns.set(conn.peer, conn);
    conn.on('open', () => {
      this._emit('peerconnected', { peerId: conn.peer });
      if (!allowCall || this._isRemoteStream || this.peerCalls.has(conn.peer)) return;
      const stream = this._getCurrentMediaStream();
      if (stream && this.peer && !this.peer.destroyed) {
        const call = this.peer.call(conn.peer, stream);
        if (call) {
          this.peerCalls.set(conn.peer, call);
          call.on('close', () => this.peerCalls.delete(conn.peer));
        }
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
  broadcastPeerState(payload) { return this._broadcastPeerState(payload); }
  _renderRemotePeerStream(remoteStream, remotePeerId) {
    this._cleanupMediaOnly();
    this._isRemoteStream = true;
    const video = this._createMedia('video', null);
    video.srcObject = remoteStream;
    video.autoplay = true;
    this._mount(video);
    this._emit('loaded', { index: this.currentIndex, element: video, category: 'video' });
    this._emit('trackchange', {
      index: this.currentIndex,
      item: { title: 'Dispositivo remoto', name: remotePeerId },
      element: video,
      category: 'video',
      corsMode: 'none'
    });
    this._emit('peerstream', { peerId: remotePeerId, stream: remoteStream, element: video });
    const p = video.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (err && err.name === 'NotAllowedError') {
          this._emit('error', { code: 'PLAYBACK_BLOCKED', message: 'Autoplay bloqueado.', recoverable: true, error: err });
        }
      });
    }
    return video;
  }
  async connectToPeer(remotePeerId, localPeerId = null) {
    if (!remotePeerId) throw new QPlayError('INVALID_PEER_ID', '[QPlay] Debes indicar el ID del dispositivo remoto.');
    const peer = await this._ensurePeer(localPeerId);
    const conn = peer.connect(remotePeerId);
    this._attachPeerDataConn(conn, false);
    return { localPeerId: peer.id, remotePeerId };
  }
  async autoConnectFromUrl(paramName = this.options.peerParamName) {
    try {
      const params = new URLSearchParams(window.location.search);
      const remoteId = params.get(paramName);
      if (remoteId) return await this.connectToPeer(remoteId);
    } catch (_) {}
    return null;
  }
  disconnectPeer() {
    this.peerCalls.forEach((call) => { try { call.close(); } catch (_) {} });
    this.peerCalls.clear();
    this.peerDataConns.forEach((conn) => { try { conn.close(); } catch (_) {} });
    this.peerDataConns.clear();
    this.remotePeerStream = null;
    this._stopPeerImageCapture();
    if (this._isRemoteStream) {
      this._isRemoteStream = false;
      this._cleanupMediaOnly();
      this._emit('trackchange', { index: -1, item: null, element: null, category: 'none', corsMode: 'none' });
    }
    if (this.peer && !this.peer.destroyed) {
      try { this.peer.destroy(); } catch (_) {}
    }
    this.peer = null;
    this.peerId = null;
  }
  /* ========================================================================= */

  _hintOf(source) {
    if (typeof source === 'string') return source;
    if (source && typeof source === 'object') return source.name || source.url || '';
    return '';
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
    el.controls = Boolean(this.options.controls) && !this._ui;
    el.autoplay = this.options.autoplay;
    el.muted = this._muted != null ? this._muted : this.options.muted;
    el.loop = this.options.loop;
    if (this._volume != null) el.volume = this._volume;
    if (this._rate) { el.defaultPlaybackRate = this._rate; el.playbackRate = this._rate; }
    el.preservesPitch = !this.isPitchLinked; el.mozPreservesPitch = !this.isPitchLinked; el.webkitPreservesPitch = !this.isPitchLinked;
    if (this._sinkId && typeof el.setSinkId === 'function') el.setSinkId(this._sinkId).catch(() => {});
    if (tag === 'audio' && this._ui) el.style.display = 'none';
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
    if (Hls.Events && Hls.Events.MANIFEST_PARSED) {
      this.hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => this._emit('qualitychange', this.getQualities()));
    }
    if (Hls.Events && Hls.Events.LEVEL_SWITCHED) {
      this.hlsInstance.on(Hls.Events.LEVEL_SWITCHED, () => this._emit('qualitychange', this.getQualities()));
    }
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
    try {
      const ev = window.dashjs.MediaPlayer.events;
      if (ev && ev.STREAM_INITIALIZED) {
        this.dashInstance.on(ev.STREAM_INITIALIZED, () => this._emit('qualitychange', this.getQualities()));
      }
      if (ev && ev.QUALITY_CHANGE_RENDERED) {
        this.dashInstance.on(ev.QUALITY_CHANGE_RENDERED, () => this._emit('qualitychange', this.getQualities()));
      }
    } catch (_) {}
    return video;
  }
  _loadScript(src, globalName) {
    if (globalName && window[globalName]) return Promise.resolve();
    const cache = (QPlay._scripts = QPlay._scripts || {});
    if (cache[src]) return cache[src];
    cache[src] = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const to = setTimeout(() => {
        delete cache[src];
        script.remove();
        reject(new QPlayError('SCRIPT_TIMEOUT', '[QPlay] Tiempo de espera agotado cargando ' + src));
      }, Math.max(1000, this.options.scriptTimeout || 15000));
      script.src = src; script.async = true;
      script.crossOrigin = 'anonymous';
      script.onload = () => { clearTimeout(to); resolve(); };
      script.onerror = () => { clearTimeout(to); delete cache[src]; script.remove(); reject(new QPlayError('SCRIPT_LOAD_FAILED', src)); };
      document.head.appendChild(script);
    });
    return cache[src];
  }

  play() {
    if (this.audioCtx && this.audioCtx.state === 'suspended') this.audioCtx.resume();
    if (this.activeElement && typeof this.activeElement.play === 'function') return this.activeElement.play();
    return Promise.resolve();
  }
  pause() { if (this.activeElement?.pause) this.activeElement.pause(); }
  stop() {
    const e = this.activeElement;
    if (e instanceof HTMLMediaElement) { e.pause(); try { e.currentTime = 0; } catch (_) {} }
    this._wantPlay = false;
  }
  _cleanupMediaOnly() {
    this._loadId++;
    if (this._abort) { this._abort.abort(); this._abort = null; }
    this._savePosition(true);
    this._stopVisualizer();
    this._stopPeerImageCapture();
    this._abLoop = null;
    if (this.isRecording && this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try { this.mediaRecorder.stop(); } catch (_) {}
      this._emit('error', { code: 'RECORDING_INTERRUPTED', message: 'Grabación detenida al cambiar de medio.', recoverable: true });
    }
    if (this.hlsInstance) { try { this.hlsInstance.destroy(); } catch (_) {} this.hlsInstance = null; }
    if (this.dashInstance) { try { this.dashInstance.reset(); } catch (_) {} this.dashInstance = null; }
    if (this.audioSourceNode) { try { this.audioSourceNode.disconnect(); } catch (_) {} this.audioSourceNode = null; }
    this.eqFilters.forEach((f) => { try { f.disconnect(); } catch (_) {} });
    this.eqFilters = [];
    if (this._analyser) { try { this._analyser.disconnect(); } catch (_) {} this._analyser = null; this._vizData = null; }
    if (this.extraGainNode) { try { this.extraGainNode.disconnect(); } catch (_) {} this.extraGainNode = null; }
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
    this._subUrls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (_) {} });
    this._subUrls = [];
  }
  destroy() {
    if (typeof this.disableUI === 'function') this.disableUI();
    if (this._actionHandler) { document.removeEventListener('click', this._actionHandler); this._actionHandler = null; }
    if (this._dropAC) { this._dropAC.abort(); this._dropAC = null; }
    clearTimeout(this._sleepT);
    this._sleepT = 0;
    this._unwatchAudioOutputs();
    this.disableMediaSession();
    this.bluetooth.dispose();
    this._cleanupMediaOnly();
    this.disconnectPeer();
    if (this._vizRO) { this._vizRO.disconnect(); this._vizRO = null; }
    if (this._vizCanvas) { this._vizCanvas.remove(); this._vizCanvas = null; }
    if (this.audioCtx) { try { this.audioCtx.close(); } catch (_) {} this.audioCtx = null; this.audioSourceNode = null; this.extraGainNode = null; this.eqFilters = []; }
    if (this._watermark) { this._watermark.remove(); this._watermark = null; }
    this._listeners = {};
    this.container.classList.remove('qplay');
    delete this.container.dataset.qplayKind;
    delete this.container.dataset.drop;
  }
}

/* =====================================================================
   MÓDULO BLUETOOTH Y DISPOSITIVOS (8.3.0)
   ===================================================================== */
const BT_OPTIONAL = ['battery_service', 'device_information', 'generic_access', 'heart_rate'];
const BT_CATEGORIES = {
  generic: { acceptAllDevices: true, optionalServices: BT_OPTIONAL },
  media: { acceptAllDevices: true, optionalServices: BT_OPTIONAL },
  heart: { filters: [{ services: ['heart_rate'] }], optionalServices: ['battery_service', 'device_information'] },
  battery: { filters: [{ services: ['battery_service'] }], optionalServices: ['device_information'] }
};
const GAMEPAD_MAP = { 0: 'toggle', 1: 'mute', 2: 'shuffle', 3: 'fullscreen', 4: 'previous', 5: 'next', 8: 'repeat', 9: 'toggle', 12: 'volumeup', 13: 'volumedown', 14: 'rewind:5', 15: 'forward:5' };
const GAMEPAD_REPEAT = { 12: 120, 13: 120, 14: 300, 15: 300 };

class QPlayBTDevice {
  constructor(ctl, raw) {
    this.ctl = ctl;
    this.raw = raw;
    this.id = raw.id;
    this.name = raw.name || ('Dispositivo ' + String(raw.id || '').slice(0, 6));
    this.server = null;
    this.kind = 'ble';
    this._manual = false;
    this._tries = 0;
    this._onGone = () => this._gone();
    raw.addEventListener('gattserverdisconnected', this._onGone);
  }
  get connected() { return !!(this.raw.gatt && this.raw.gatt.connected); }
  async open() {
    this.server = await this.raw.gatt.connect();
    this._manual = false;
    this._tries = 0;
    return this;
  }
  _gone() {
    const q = this.ctl.q;
    if (this._manual) {
      this._manual = false;
      q._emit('bt:disconnected', { name: this.name, id: this.id });
      return;
    }
    q._emit('bt:lost', { name: this.name, id: this.id });
    if (q.options.btReconnect !== false) this._retry();
  }
  _retry() {
    if (this._tries >= 3 || this.ctl._disposed) return;
    this._tries += 1;
    setTimeout(async () => {
      if (this.connected || this.ctl._disposed) return;
      try {
        await this.open();
        this.ctl.q._emit('bt:connected', { name: this.name, id: this.id, reconnected: true });
      } catch (_) { this._retry(); }
    }, 1500 * this._tries);
  }
  async reconnect() { await this.open(); this.ctl.q._emit('bt:connected', { name: this.name, id: this.id }); return this; }
  disconnect() {
    this._manual = true;
    if (this.connected) this.raw.gatt.disconnect();
    else { this._manual = false; this.ctl.q._emit('bt:disconnected', { name: this.name, id: this.id }); }
  }
  async _char(service, characteristic) {
    if (!this.connected) await this.open();
    const s = await this.server.getPrimaryService(service);
    return s.getCharacteristic(characteristic);
  }
  async read(service, characteristic) { return (await this._char(service, characteristic)).readValue(); }
  async notify(service, characteristic, cb) {
    const ch = await this._char(service, characteristic);
    const h = (ev) => { try { cb(ev.target.value); } catch (err) { console.error('[QPlay] notify:', err); } };
    ch.addEventListener('characteristicvaluechanged', h);
    await ch.startNotifications();
    return async () => { ch.removeEventListener('characteristicvaluechanged', h); try { await ch.stopNotifications(); } catch (_) {} };
  }
  async battery() {
    try { return (await this.read('battery_service', 'battery_level')).getUint8(0); } catch (_) { return null; }
  }
  async heartRate(cb) {
    return this.notify('heart_rate', 'heart_rate_measurement', (v) => {
      const flags = v.getUint8(0);
      cb(flags & 1 ? v.getUint16(1, true) : v.getUint8(1));
    });
  }
}

class QPlayBluetooth {
  constructor(q) {
    this.q = q;
    this.devices = new Map();
    this._disposed = false;
    this._serialN = 0;
  }
  support() {
    const nav = typeof navigator !== 'undefined' ? navigator : {};
    const secure = typeof window === 'undefined' || window.isSecureContext !== false;
    return {
      audioOutput: typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype,
      audioOutputPicker: !!(nav.mediaDevices && typeof nav.mediaDevices.selectAudioOutput === 'function'),
      ble: !!nav.bluetooth && secure,
      classicSerial: !!nav.serial && secure,
      mediaSession: 'mediaSession' in nav,
      gamepad: typeof nav.getGamepads === 'function'
    };
  }
  list() { return [...this.devices.values()]; }
  async connect(opts = {}) {
    if (!this.support().ble) throw new QPlayError('BT_UNSUPPORTED', '[QPlay] Web Bluetooth no disponible (usá Chrome/Edge/Opera con HTTPS).');
    const base = BT_CATEGORIES[opts.category || 'generic'] || BT_CATEGORIES.generic;
    const req = opts.filters
      ? { filters: opts.filters, optionalServices: opts.services || base.optionalServices }
      : (opts.acceptAll ? { acceptAllDevices: true, optionalServices: opts.services || base.optionalServices } : { ...base });
    let raw;
    try { raw = await navigator.bluetooth.requestDevice(req); }
    catch (err) {
      if (err && err.name === 'NotFoundError') throw new QPlayError('BT_CANCELLED', '[QPlay] No se eligió ningún dispositivo Bluetooth.', err);
      throw new QPlayError('BT_FAILED', '[QPlay] Bluetooth: ' + (err && err.message ? err.message : err), err);
    }
    let dev = this.devices.get(raw.id);
    if (!dev) { dev = new QPlayBTDevice(this, raw); this.devices.set(raw.id, dev); }
    try { await dev.open(); }
    catch (err) { throw new QPlayError('BT_CONNECT_FAILED', '[QPlay] No se pudo conectar con ' + dev.name + ': ' + (err && err.message ? err.message : err), err); }
    this.q._emit('bt:connected', { name: dev.name, id: dev.id });
    return dev;
  }
  async serialConnect(opts = {}) {
    if (!this.support().classicSerial) throw new QPlayError('SERIAL_UNSUPPORTED', '[QPlay] Web Serial no disponible (Chrome/Edge de escritorio con HTTPS).');
    const port = await navigator.serial.requestPort(opts.filters ? { filters: opts.filters } : {});
    await port.open({ baudRate: opts.baudRate || 9600 });
    const q = this.q;
    const id = 'serial:' + (++this._serialN);
    const dev = {
      id, kind: 'serial', port, name: opts.name || ('Puerto serie ' + this._serialN),
      connected: true, _manual: false, _reader: null,
      async write(text) {
        const w = port.writable.getWriter();
        try { await w.write(new TextEncoder().encode(String(text))); } finally { w.releaseLock(); }
      },
      disconnect: () => {
        dev._manual = true;
        try { if (dev._reader) dev._reader.cancel(); } catch (_) {}
      }
    };
    this.devices.set(id, dev);
    q._emit('bt:connected', { name: dev.name, id });
    (async () => {
      const dec = new TextDecoder();
      let buf = '';
      try {
        while (port.readable && !dev._manual) {
          dev._reader = port.readable.getReader();
          try {
            for (;;) {
              const { value, done } = await dev._reader.read();
              if (done) break;
              buf += dec.decode(value, { stream: true });
              const lines = buf.split(/\r\n|\r|\n/);
              buf = lines.pop();
              for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line) continue;
                q._emit('bt:data', { id, line });
                if (typeof opts.onData === 'function') { try { opts.onData(line); } catch (_) {} }
                if (opts.bridge) {
                  this.runCommand(line).catch((err) => q._emit('error', { code: 'BT_COMMAND', message: err && err.message, error: err }));
                }
              }
            }
          } finally { dev._reader.releaseLock(); }
          if (dev._manual) break;
        }
      } catch (_) {}
      dev.connected = false;
      try { await port.close(); } catch (_) {}
      if (dev._manual) q._emit('bt:disconnected', { name: dev.name, id });
      else q._emit('bt:lost', { name: dev.name, id });
    })();
    return dev;
  }
  bindGamepad(opts = {}) {
    if (!this.support().gamepad) throw new QPlayError('GAMEPAD_UNSUPPORTED', '[QPlay] Gamepad API no disponible.');
    const map = Object.assign({}, GAMEPAD_MAP, opts.map || {});
    const last = new Map();
    let raf = 0;
    let on = true;
    const fire = (cmd) => this.runCommand(cmd).catch(() => {});
    const tick = (t) => {
      if (!on) return;
      const pads = navigator.getGamepads() || [];
      for (const p of pads) {
        if (!p) continue;
        p.buttons.forEach((b, i) => {
          const key = p.index + ':' + i;
          if (!b.pressed) { last.delete(key); return; }
          const cmd = map[i];
          if (!cmd) return;
          const was = last.get(key);
          const rep = GAMEPAD_REPEAT[i];
          if (was === undefined || (rep && t - was > rep)) { last.set(key, t); fire(cmd); this.q._emit('gamepadbutton', { button: i, command: cmd }); }
        });
      }
      raf = requestAnimationFrame(tick);
    };
    const onConn = (e) => this.q._emit('gamepadconnected', { id: e.gamepad && e.gamepad.id });
    window.addEventListener('gamepadconnected', onConn);
    raf = requestAnimationFrame(tick);
    const off = () => { on = false; cancelAnimationFrame(raf); window.removeEventListener('gamepadconnected', onConn); };
    this._gamepadOff = off;
    return off;
  }
  /**
   Comandos: play, pause, toggle, stop, next, previous, volume:N, volumeup, volumedown,
   mute, seek:S, forward:S, rewind:S, speed:R, shuffle, repeat[:modo], snapshot, pip,
   record, fullscreen y los de 8.3.0: add:URL, remove:I, move:A:B, clear, quality:I|auto,
   subtitle:I|off, audioonly, abloop[:A[:B]], sleep:MIN, resume, visualizer.
  */
  async runCommand(cmd, extra = {}) {
    const s = String(cmd == null ? '' : cmd).trim();
    const i = s.indexOf(':');
    const name = (i < 0 ? s : s.slice(0, i)).trim().toLowerCase();
    const val = i < 0 ? null : s.slice(i + 1).trim();
    const q = this.q;
    if (extra && typeof extra[name] === 'function') return extra[name](val);
    const num = (def) => {
      if (val === null || val === '') {
        if (def !== undefined) return def;
        throw new QPlayError('BAD_VALUE', '[QPlay] Falta el valor para "' + name + '".');
      }
      const n = parseFloat(val);
      if (!isFinite(n)) throw new QPlayError('BAD_VALUE', '[QPlay] Valor inválido para "' + name + '": ' + val);
      return n;
    };
    const el = q.activeElement;
    const curVol = () => (el instanceof HTMLMediaElement ? el.volume : (q._volume != null ? q._volume : 1));
    switch (name) {
      case 'play': return q.play();
      case 'pause': return q.pause();
      case 'toggle': case 'playpause':
        return (el instanceof HTMLMediaElement && !el.paused && !el.ended) ? q.pause() : q.play();
      case 'stop': return q.stop();
      case 'next': return q.next();
      case 'previous': case 'prev': return q.previous();
      case 'volume': { const n = num(); return q.setVolume(n > 1 ? n / 100 : n); }
      case 'volumeup': return q.setVolume(curVol() + num(5) / 100);
      case 'volumedown': return q.setVolume(curVol() - num(5) / 100);
      case 'mute': return q.toggleMute();
      case 'seek': return q.seek(num());
      case 'forward': return q.forward(num(10));
      case 'rewind': return q.rewind(num(10));
      case 'speed': return q.setPlaybackRate(num());
      case 'shuffle': return q.toggleShuffle();
      case 'repeat': return q.setRepeatMode(val || undefined);
      case 'snapshot': return q.snapshot();
      case 'pip': return q.togglePiP();
      case 'record': return q.isRecording ? q.stopRecording() : q.startRecording();
      case 'fullscreen': return typeof q.toggleFullscreen === 'function' ? q.toggleFullscreen() : undefined;
      // 8.3.0
      case 'add': {
        if (!val) throw new QPlayError('BAD_VALUE', '[QPlay] Falta la URL para "add".');
        return q.add(val);
      }
      case 'remove': return q.remove(num());
      case 'move': {
        const parts = String(val || '').split(':');
        const a = parseFloat(parts[0]), b = parseFloat(parts[1]);
        if (!isFinite(a) || !isFinite(b)) throw new QPlayError('BAD_VALUE', '[QPlay] Uso: move:<origen>:<destino>');
        return q.move(a, b);
      }
      case 'clear': return q.clear();
      case 'quality': return q.setQuality(val === 'auto' ? -1 : num());
      case 'subtitle': return q.setSubtitleTrack(val === 'off' ? -1 : num());
      case 'audioonly': return q.audioOnly(val == null ? !q._audioOnly : /^(1|true|on|si|sí)$/i.test(val));
      case 'abloop': {
        if (val == null || val === '') return q.setABLoop(null);
        const parts = val.split(':');
        return q.setABLoop(parseFloat(parts[0]), parts[1] != null ? parseFloat(parts[1]) : undefined);
      }
      case 'sleep': return q.setSleepTimer(val == null || val === '' ? 0 : num());
      case 'resume': {
        const pos = q.getSavedPosition(q.playlist[q.currentIndex]);
        if (pos > 0) q.seek(pos);
        return pos;
      }
      case 'visualizer': return q.setVisualizer(val == null ? !q.options.visualizer : /^(1|true|on|si|sí)$/i.test(val));
      default: throw new QPlayError('UNKNOWN_COMMAND', '[QPlay] Comando desconocido: ' + (name || '(vacío)'));
    }
  }
  dispose() {
    this._disposed = true;
    if (this._gamepadOff) { this._gamepadOff(); this._gamepadOff = null; }
    this.devices.forEach((d) => { try { if (d.connected) d.disconnect(); } catch (_) {} });
    this.devices.clear();
  }
}

/* =====================================================================
   SALIDA DE AUDIO
   ===================================================================== */
QPlay.prototype._watchAudioOutputs = function () {
  const md = typeof navigator !== 'undefined' && navigator.mediaDevices;
  if (!md || typeof md.addEventListener !== 'function') return;
  this._devChange = async () => {
    let list;
    try { list = await this.getAudioOutputs(); } catch (_) { return; }
    if (this._sinkId && !list.some((o) => o.id === this._sinkId)) {
      this._sinkId = '';
      try { await this._applySink(''); } catch (_) {}
      this.pause();
      this._savePersist();
      this._emit('audiooutputlost', {});
      this._emit('audiooutputchange', { id: '' });
    }
  };
  md.addEventListener('devicechange', this._devChange);
};
QPlay.prototype._unwatchAudioOutputs = function () {
  const md = typeof navigator !== 'undefined' && navigator.mediaDevices;
  if (md && this._devChange) md.removeEventListener('devicechange', this._devChange);
  this._devChange = null;
};
QPlay.prototype.getAudioOutputs = async function () {
  const md = typeof navigator !== 'undefined' && navigator.mediaDevices;
  if (!md || typeof md.enumerateDevices !== 'function') return [];
  const all = await md.enumerateDevices();
  let n = 0;
  const outputs = all.filter((d) => d.kind === 'audiooutput')
    .map((d) => ({ id: d.deviceId, label: d.label || ('Salida ' + (++n)), groupId: d.groupId }));
  this._emit('audiooutputs', { outputs });
  return outputs;
};
QPlay.prototype._applySink = async function (id) {
  const jobs = [];
  const e = this.activeElement;
  if (e instanceof HTMLMediaElement && typeof e.setSinkId === 'function') jobs.push(e.setSinkId(id));
  if (this.audioCtx && typeof this.audioCtx.setSinkId === 'function') jobs.push(this.audioCtx.setSinkId(id));
  await Promise.all(jobs);
};
QPlay.prototype.setAudioOutput = async function (id = '') {
  if (!this.bluetooth.support().audioOutput) throw new QPlayError('SINK_UNSUPPORTED', '[QPlay] Este navegador no permite elegir la salida de audio.');
  const prev = this._sinkId;
  this._sinkId = id || '';
  try { await this._applySink(this._sinkId); }
  catch (err) { this._sinkId = prev; throw new QPlayError('SINK_FAILED', '[QPlay] No se pudo cambiar la salida: ' + (err && err.message ? err.message : err), err); }
  this._savePersist();
  this._emit('audiooutputchange', { id: this._sinkId });
  return true;
};
QPlay.prototype.requestAudioOutput = async function () {
  const md = navigator.mediaDevices;
  if (!md || typeof md.selectAudioOutput !== 'function') throw new QPlayError('PICKER_UNSUPPORTED', '[QPlay] Este navegador no tiene selector de salida de audio.');
  const d = await md.selectAudioOutput();
  await this.setAudioOutput(d.deviceId);
  return { id: d.deviceId, label: d.label };
};

/* =====================================================================
   MEDIA SESSION
   ===================================================================== */
QPlay.prototype._updateMediaSessionState = function () {
  if (!this._msOff || !('mediaSession' in navigator)) return;
  const e = this.activeElement;
  navigator.mediaSession.playbackState = (e instanceof HTMLMediaElement && !e.paused) ? 'playing' : 'paused';
};
QPlay.prototype._updateMediaSessionMeta = function () {
  if (!this._msOff || typeof MediaMetadata === 'undefined') return;
  const it = this.playlist[this.currentIndex];
  const o = (it && typeof it === 'object' && !(it instanceof Blob)) ? it : {};
  let title = o.title || o.name || '';
  if (!title) {
    const raw = it instanceof Blob ? (it.name || '') : String(o.url || it || '');
    const last = raw.split('#')[0].split('?')[0].split('/').pop() || '';
    try { title = decodeURIComponent(last); } catch (_) { title = last; }
    title = title.replace(/\.([a-z0-9]+)$/i, '');
  }
  const art = o.artwork || o.cover || o.poster;
  const artwork = Array.isArray(art) ? art : (art ? [{ src: art }] : []);
  try { navigator.mediaSession.metadata = new MediaMetadata({ title, artist: o.artist || '', album: o.album || '', artwork }); } catch (_) {}
};
QPlay.prototype.updateMediaSessionMeta = function () { return this._updateMediaSessionMeta(); };
QPlay.prototype.enableMediaSession = function () {
  if (!('mediaSession' in navigator)) return false;
  if (this._msOff) return true;
  const ms = navigator.mediaSession;
  const set = (a, fn) => { try { ms.setActionHandler(a, fn); } catch (_) {} };
  set('play', () => this._safePlay());
  set('pause', () => this.pause());
  set('stop', () => this.stop());
  set('previoustrack', () => this.previous().catch(() => {}));
  set('nexttrack', () => this.next().catch(() => {}));
  set('seekbackward', (d) => this.rewind((d && d.seekOffset) || 10));
  set('seekforward', (d) => this.forward((d && d.seekOffset) || 10));
  set('seekto', (d) => { if (d && typeof d.seekTime === 'number') this.seek(d.seekTime); });
  const offTrack = this.on('trackchange', () => this._updateMediaSessionMeta());
  this._msOff = () => {
    offTrack();
    ['play', 'pause', 'stop', 'previoustrack', 'nexttrack', 'seekbackward', 'seekforward', 'seekto'].forEach((a) => set(a, null));
    try { ms.metadata = null; } catch (_) {}
  };
  this._updateMediaSessionMeta();
  this._updateMediaSessionState();
  return true;
};
QPlay.prototype.disableMediaSession = function () {
  if (!this._msOff) return false;
  const off = this._msOff;
  this._msOff = null;
  off();
  return true;
};

/* =====================================================================
   ESTILOS BASE INTEGRADOS (+ overlay de drop y visualizador de 8.3.0)
   ===================================================================== */
QPlay.prototype._injectBaseStyles = function () {
  this.container.classList.add('qplay');
  if (document.getElementById('qplay-base-styles')) return;
  const st = document.createElement('style');
  st.id = 'qplay-base-styles';
  st.textContent = `.qplay{color-scheme:dark;-webkit-tap-highlight-color:transparent} .qplay:focus{outline:none} .qplay:focus-visible{outline:2px solid #0a84ff;outline-offset:-2px} .qplay:fullscreen{width:100%!important;height:100%!important;max-width:none!important;background-color:#000} .qplay:-webkit-full-screen{width:100%!important;height:100%!important;max-width:none!important;background-color:#000} .qplay>img{max-width:100%;max-height:100%} .qplay>audio[controls]{max-width:min(500px,90%)} .qplay[data-qplay-kind="audio"]{background-image:var(--qplay-audio-bg,linear-gradient(160deg,#2b2a33,#1c1b22))} .qplay video::cue{background:rgba(0,0,0,.72);color:#fff;font:600 1.05em system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.qplay-viz{position:absolute;inset:0;z-index:1;pointer-events:none;width:100%;height:100%}
.qplay:not([data-qplay-kind="audio"]) .qplay-viz{display:none}
.qplay[data-drop="1"]::after{content:"Soltá para reproducir";position:absolute;inset:0;z-index:7;display:grid;place-items:center;background:rgba(4,10,20,.74);border:2px dashed #00f2fe;border-radius:4px;color:#eaf6ff;font:600 15px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:.02em;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);pointer-events:none}
@media (prefers-reduced-motion:reduce){.qplay *{scroll-behavior:auto!important}}`;
  document.head.appendChild(st);
};

/* =====================================================================
   INTERFAZ INTEGRADA (skin) — 8.3.0
   ===================================================================== */
const QPLAY_UI = (() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    play: 'M8 5v14l11-7z',
    pause: 'M6 19h4V5H6v14zm8-14v14h4V5h-4z',
    next: 'M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z',
    prev: 'M6 6h2v12H6zm3.5 6l8.5 6V6z',
    volHigh: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z',
    volLow: 'M18.5 12A4.5 4.5 0 0 0 16 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z',
    volOff: 'M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z',
    fs: 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z',
    fsExit: 'M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z',
    pip: 'M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z',
    more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
    shuffle: 'M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z',
    repeat: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
    repeatOne: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4zm-4-2V9h-1l-2 1v1h1.5v4H13z',
    camera: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z',
    rec: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
    cc: 'M19 4H5c-1.11 0-2 .9-2 2v12c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-8 7H9.5v-.5h-2v3h2V13H11v1c0 .55-.45 1-1 1H7c-.55 0-1-.45-1-1v-4c0-.55.45-1 1-1h3c.55 0 1 .45 1 1v1zm7 0h-1.5v-.5h-2v3h2V13H18v1c0 .55-.45 1-1 1h-3c-.55 0-1-.45-1-1v-4c0-.55.45-1 1-1h3c.55 0 1 .45 1 1v1z',
    bt: 'M17.71 7.71L12 2h-1v7.59L6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 11 14.41V22h1l5.71-5.71-4.3-4.3 4.3-4.29zM13 5.83l1.88 1.88L13 9.59V5.83zm1.88 10.46L13 18.17v-3.76l1.88 1.88z',
    share: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z',
    list: 'M15 6H3v2h12V6zm0 4H3v2h12v-2zM3 16h8v-2H3v2zM17 6v8.18c-.31-.11-.65-.18-1-.18-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3V8h3V6h-5z',
    ff: 'M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z',
    rw: 'M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z',
    folder: 'M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm0 12H4V8h16v10z',
    link: 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z',
    gamepad: 'M15 7.5V2H9v5.5l3 3 3-3zM7.5 9H2v6h5.5l3-3-3-3zM9 16.5V22h6v-5.5l-3-3-3 3zM16.5 9l-3 3 3 3H22V9h-5.5z',
    tune: 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z',
    speaker: 'M17 2H7c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-5 2c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2zm0 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4z',
    close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
    up: 'M7 14l5-5 5 5z',
    down: 'M7 10l5 5 5-5z',
    trash: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
    clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10.6l4 2.3-1 1.7-5-2.9V6h2v6.6z',
    loop: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
    waves: 'M2 12h2l2-6 3 14 3-11 2 6 2-3h6v2h-5l-3 4-2-5-3 11L6 9l-1 5H2z',
    save: 'M17 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z'
  };
  const icon = (name, size = 20) => {
    const s = document.createElementNS(SVG_NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', String(size));
    s.setAttribute('height', String(size));
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', ICONS[name] || '');
    p.setAttribute('fill', 'currentColor');
    s.appendChild(p);
    return s;
  };
  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : String(v));
    }
    kids.flat().forEach((c) => { if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return n;
  };
  const fmt = (s) => {
    if (!isFinite(s) || s < 0) return '0:00';
    s = Math.floor(s);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    const mm = h ? String(m).padStart(2, '0') : String(m);
    return (h ? h + ':' : '') + mm + ':' + String(sec).padStart(2, '0');
  };
  const itemTitle = (item) => {
    if (item == null) return '';
    if (typeof File !== 'undefined' && item instanceof File) return item.name.replace(/\.([^.]+)$/, '');
    if (typeof Blob !== 'undefined' && item instanceof Blob) return 'Archivo local';
    if (typeof item === 'object') {
      if (item.title || item.name) return item.title || item.name;
      return itemTitle(item.url || item.src || '');
    }
    const last = String(item).split('#')[0].split('?')[0].split('/').pop() || String(item);
    let dec = last;
    try { dec = decodeURIComponent(last); } catch (_) {}
    return dec.replace(/\.([a-z0-9]+)$/i, '');
  };
  const download = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const EQ_FREQS = ['60 Hz', '230 Hz', '910 Hz', '3,6 kHz', '14 kHz'];
  const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  const SLEEPS = [0, 5, 10, 15, 30, 45, 60, 90];

  /* 8.3.0 E — diccionario inglés (uiLang:'en'); uiLabels sigue teniendo prioridad */
  const LANGS = {
    en: {
      'Reproducir': 'Play', 'Pausar': 'Pause', 'Anterior': 'Previous', 'Siguiente': 'Next',
      'Silenciar': 'Mute', 'Volumen': 'Volume', 'Posición': 'Position',
      'Imagen en imagen': 'Picture-in-picture', 'Pantalla completa': 'Fullscreen',
      'Más opciones': 'More options', 'EN VIVO': 'LIVE', 'Cargando': 'Loading', 'Abrir': 'Open',
      'Abrí un archivo o pegá una URL': 'Open a file or paste a URL',
      'Reproducción': 'Playback', 'Lista de reproducción': 'Playlist', 'Audio': 'Audio',
      'Video e imagen': 'Video & image', 'Subtítulos': 'Subtitles',
      'Bluetooth y mandos': 'Bluetooth & gamepads', 'Compartir (P2P)': 'Share (P2P)', 'Ajustes': 'Settings',
      'Velocidad': 'Speed', 'Normal': 'Normal', 'Tono ligado a la velocidad': 'Pitch follows speed',
      'Aleatorio': 'Shuffle', 'Repetir': 'Repeat', 'Una': 'One', 'Todas': 'All', 'No': 'Off',
      'Sin título': 'Untitled', 'Volumen extra': 'Extra volume', 'Restablecer ecualizador': 'Reset equalizer',
      'El ecualizador necesita un audio/video con CORS permitido.': 'The equalizer needs CORS-enabled media.',
      'Salida': 'Output', 'Predeterminada': 'Default', 'Elegir parlante o auricular…': 'Choose speaker or headphones…',
      'Este navegador no permite elegir la salida de audio.': 'This browser cannot select the audio output.',
      'Salida de audio cambiada': 'Audio output changed', 'Capturar imagen': 'Capture frame',
      'No se pudo capturar (sin imagen o bloqueo CORS)': 'Capture failed (no image or CORS block)',
      'Detener grabación': 'Stop recording', 'Grabar': 'Record', 'Grabando…': 'Recording…',
      'Cargar subtítulos (.vtt / .srt)…': 'Load subtitles (.vtt / .srt)…', 'Subtítulos cargados': 'Subtitles loaded',
      'Archivo local…': 'Local file…', 'https://…/musica.mp3': 'https://…/song.mp3',
      'Conectar dispositivo Bluetooth…': 'Connect Bluetooth device…', 'No disponible': 'Unavailable',
      'Desconectar': 'Disconnect', 'Desconectado': 'Disconnected',
      'Puerto serie Bluetooth clásico…': 'Classic Bluetooth serial port…', 'Puerto serie conectado': 'Serial port connected',
      'Botones de auriculares / pantalla de bloqueo': 'Headset buttons / lock screen',
      'Media Session no disponible': 'Media Session unavailable', 'Mando de juego': 'Gamepad',
      'Presioná un botón del mando': 'Press a gamepad button',
      'Copiar enlace para compartir': 'Copy share link', 'Compartir esta reproducción': 'Share this playback',
      'Enlace copiado': 'Link copied', 'ID de otro dispositivo': 'Other device ID', 'Conectar': 'Connect',
      'Conectando…': 'Connecting…', 'Desconectar P2P': 'Disconnect P2P',
      'Dispositivo P2P conectado': 'P2P device connected',
      'Se desconectó la salida de audio; reproducción en pausa': 'Audio output disconnected; playback paused',
      'Se perdió la conexión Bluetooth': 'Bluetooth connection lost',
      'Bluetooth conectado': 'Bluetooth connected', 'Bluetooth desconectado': 'Bluetooth disconnected',
      'Error de reproducción': 'Playback error', 'No se pudo completar la acción': 'Action failed',
      'No se pudo cargar la imagen': 'Image failed to load',
      'Subir': 'Move up', 'Bajar': 'Move down', 'Quitar': 'Remove', 'Vaciar lista': 'Clear playlist',
      'Lista vaciada': 'Playlist cleared', 'Calidad': 'Quality', 'Auto': 'Auto',
      'Modo solo audio (ahorra datos)': 'Audio-only mode (saves data)',
      'Apagados': 'Off', 'Cargar archivo…': 'Load file…', 'Agregar URL…': 'Add URL…',
      'Marcar A': 'Set A', 'Marcar B': 'Set B', 'Quitar A-B': 'Clear A-B', 'A-B activo': 'A-B active',
      'Temporizador': 'Sleep timer', 'Apagado': 'Off', 'Recordar preferencias': 'Remember preferences',
      'Reanudar posición': 'Resume position', 'Borrar datos guardados': 'Clear saved data',
      'Datos guardados borrados': 'Saved data cleared', 'Visualizador': 'Visualizer',
      'Reanudado': 'Resumed', 'Se acabó el temporizador': 'Sleep timer finished',
      'agregado': 'added', 'quitado': 'removed', 'movido': 'moved', 'Soltá para reproducir': 'Drop to play'
    }
  };

  const CSS = `.qplay-ui{--qp-accent:#0a84ff;--qp-bg:rgba(28,27,34,.93);--qp-fg:#fbfbfe;--qp-muted:#b1b1b9;--qp-hover:rgba(255,255,255,.14);--qp-track:rgba(255,255,255,.25); position:absolute;inset:0;z-index:5;color:var(--qp-fg);font:13px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif; user-select:none;-webkit-user-select:none;overflow:hidden;-webkit-tap-highlight-color:transparent}
.qplay-ui *{box-sizing:border-box}
.qplay-ui[hidden]{display:none}
.qplay-ui .qp-surface{position:absolute;inset:0;cursor:pointer}
.qplay-ui[data-kind="audio"] .qp-surface,.qplay-ui[data-kind="image"] .qp-surface{cursor:default}
.qplay-ui[data-kind="video"][data-idle="1"][data-state="playing"]{cursor:none}
.qp-center{position:absolute;inset:0 0 60px 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:12px;text-align:center;pointer-events:none}
.qp-art{width:min(120px,40%);aspect-ratio:1;border-radius:10px;object-fit:cover;background:#2b2a33;box-shadow:0 6px 18px rgba(0,0,0,.45)}
.qp-art[hidden]{display:none}
.qp-title{font-size:16px;font-weight:600;max-width:90%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.qp-artist{color:var(--qp-muted);max-width:90%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.qplay-ui[data-kind="video"] .qp-title,.qplay-ui[data-kind="video"] .qp-artist,.qplay-ui[data-kind="video"] .qp-art,
.qplay-ui[data-kind="image"] .qp-title,.qplay-ui[data-kind="image"] .qp-artist,.qplay-ui[data-kind="image"] .qp-art,
.qplay-ui[data-kind="none"] .qp-art,
.qplay-ui[data-h="s"] .qp-center .qp-title,.qplay-ui[data-h="s"] .qp-center .qp-artist,.qplay-ui[data-h="s"] .qp-art{display:none}
.qplay-ui[data-kind="none"] .qp-title{display:block;color:var(--qp-muted);font-size:14px;font-weight:500;white-space:normal}
.qp-bigplay{pointer-events:auto;display:none;width:68px;height:68px;border:0;border-radius:50%;background:var(--qp-bg);color:#fff;cursor:pointer;place-items:center}
.qp-bigplay:hover{background:var(--qp-accent)}
.qplay-ui[data-kind="video"][data-state="paused"] .qp-bigplay,.qplay-ui[data-kind="video"][data-state="ended"] .qp-bigplay,.qplay-ui[data-kind="none"] .qp-bigplay{display:grid}
.qplay-ui[data-loading="1"] .qp-bigplay{display:none!important}
.qp-spin{display:none;width:42px;height:42px;border-radius:50%;border:4px solid rgba(255,255,255,.25);border-top-color:var(--qp-accent);animation:qpspin .8s linear infinite}
.qplay-ui[data-loading="1"] .qp-spin{display:block}
@keyframes qpspin{to{transform:rotate(360deg)}}
.qp-toast{position:absolute;left:50%;top:44px;transform:translateX(-50%) translateY(-6px);max-width:86%;padding:7px 12px;border-radius:8px;background:var(--qp-bg);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;text-align:center;overflow-wrap:anywhere}
.qp-toast[data-show="1"]{opacity:1;transform:translateX(-50%)}
.qp-bar{position:absolute;left:8px;right:8px;bottom:8px;height:44px;display:flex;align-items:center;gap:2px;padding:0 6px;background:var(--qp-bg);border-radius:8px;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);transition:opacity .2s,transform .2s;font-variant-numeric:tabular-nums}
.qplay-ui[data-kind="video"][data-idle="1"][data-state="playing"] .qp-bar{opacity:0;transform:translateY(8px);pointer-events:none}
.qplay-ui[data-kind="none"] .qp-bar{justify-content:flex-end}
.qp-btn{flex:none;width:34px;height:34px;border:0;border-radius:6px;background:transparent;color:inherit;display:grid;place-items:center;cursor:pointer;padding:0}
.qp-btn:hover{background:var(--qp-hover)}
.qp-btn:focus-visible,.qp-row:focus-visible,.qp-range:focus-visible,.qp-plbtn:focus-visible,.qp-iconbtn:focus-visible{outline:2px solid var(--qp-accent);outline-offset:1px}
.qp-btn[disabled]{opacity:.4;cursor:default}
.qp-btn[hidden]{display:none}
.qp-time{flex:none;padding:0 6px;font-size:12px;color:var(--qp-fg);white-space:nowrap}
.qp-inline-title{display:none;flex:0 1 150px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 6px;color:var(--qp-muted)}
.qplay-ui[data-kind="audio"][data-h="s"] .qp-inline-title{display:block}
.qp-live{display:none;flex:none;padding:2px 7px;border-radius:4px;background:#e22850;font-size:11px;font-weight:700;letter-spacing:.05em}
.qplay-ui[data-live="1"] .qp-live{display:block}
.qplay-ui[data-live="1"] .qp-seek,.qplay-ui[data-live="1"] .qp-time{display:none}
.qplay-ui[data-kind="image"] .qp-time,.qplay-ui[data-kind="image"] .qp-seek,.qplay-ui[data-kind="image"] .qp-play,.qplay-ui[data-kind="image"] .qp-vol,.qplay-ui[data-kind="image"] .qp-pip,.qplay-ui[data-kind="image"] .qp-live,.qplay-ui[data-kind="image"] .qp-inline-title{display:none}
.qplay-ui[data-kind="none"] .qp-play,.qplay-ui[data-kind="none"] .qp-prev,.qplay-ui[data-kind="none"] .qp-next,.qplay-ui[data-kind="none"] .qp-time,.qplay-ui[data-kind="none"] .qp-seek,.qplay-ui[data-kind="none"] .qp-vol,.qplay-ui[data-kind="none"] .qp-pip,.qplay-ui[data-kind="none"] .qp-fs,.qplay-ui[data-kind="none"] .qp-live,.qplay-ui[data-kind="none"] .qp-inline-title{display:none}
.qp-range{-webkit-appearance:none;appearance:none;height:18px;margin:0;background:transparent;cursor:pointer;--pct:0%;--buf:0%}
.qp-seek{flex:1 1 auto;min-width:40px}
.qp-range::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(to right,var(--qp-accent) 0 var(--pct),rgba(255,255,255,.5) var(--pct) var(--buf),var(--qp-track) var(--buf) 100%)}
.qp-range::-moz-range-track{height:4px;border-radius:2px;background:linear-gradient(to right,var(--qp-accent) 0 var(--pct),rgba(255,255,255,.5) var(--pct) var(--buf),var(--qp-track) var(--buf) 100%)}
.qp-range::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;margin-top:-4px;border-radius:50%;border:0;background:#fff;transform:scale(0);transition:transform .12s}
.qp-range::-moz-range-thumb{width:12px;height:12px;border-radius:50%;border:0;background:#fff;transform:scale(0);transition:transform .12s}
.qp-range:hover::-webkit-slider-thumb,.qp-range:focus-visible::-webkit-slider-thumb,.qp-range:active::-webkit-slider-thumb{transform:scale(1)}
.qp-range:hover::-moz-range-thumb,.qp-range:focus-visible::-moz-range-thumb,.qp-range:active::-moz-range-thumb{transform:scale(1)}
.qp-vol{flex:none;display:flex;align-items:center}
.qp-volrange{width:0;opacity:0;transition:width .15s,opacity .15s}
.qp-vol:hover .qp-volrange,.qp-vol:focus-within .qp-volrange{width:70px;opacity:1;margin:0 6px 0 2px}
@media (hover:none){
  .qp-range::-webkit-slider-thumb{transform:scale(1)}
  .qp-range::-moz-range-thumb{transform:scale(1)}
  .qp-volrange{width:70px;opacity:1;margin:0 6px 0 2px}
}
.qplay-ui[data-size="sm"] .qp-p2,.qplay-ui[data-size="sm"] .qp-p3,.qplay-ui[data-size="md"] .qp-p3{display:none}
.qp-menu{position:absolute;right:8px;bottom:60px;width:min(320px,calc(100% - 16px));max-height:calc(100% - 68px);overflow:auto;padding:6px;border-radius:10px;background:var(--qp-bg);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 10px 28px rgba(0,0,0,.5);overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.28) rgba(255,255,255,.06)}
.qp-menu::-webkit-scrollbar{width:10px}
.qp-menu::-webkit-scrollbar-track{background:rgba(255,255,255,.06);border-radius:8px;margin:4px}
.qp-menu::-webkit-scrollbar-thumb{background:rgba(255,255,255,.25);border-radius:8px;border:2px solid rgba(0,0,0,0);background-clip:padding-box}
.qp-menu::-webkit-scrollbar-thumb:hover{background:var(--qp-accent);background-clip:padding-box}
.qp-menu::-webkit-scrollbar-corner{background:transparent}
.qp-menu[hidden]{display:none}
.qp-sec{display:flex;align-items:center;gap:8px;width:100%;border:0;background:transparent;color:var(--qp-muted);font:inherit;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;padding:10px 8px 6px;cursor:pointer;text-align:left}
.qp-sec::after{content:"\\203A";margin-left:auto;font-size:15px;transition:transform .15s}
.qp-sec[aria-expanded="true"]::after{transform:rotate(90deg)}
.qp-sec:hover{color:var(--qp-fg)}
.qp-row{display:flex;align-items:center;gap:10px;width:100%;min-height:36px;padding:4px 8px;border:0;border-radius:6px;background:transparent;color:inherit;font:inherit;text-align:left}
button.qp-row{cursor:pointer}
button.qp-row:hover{background:var(--qp-hover)}
.qp-row[aria-disabled="true"],.qp-row[disabled]{opacity:.45;cursor:default;pointer-events:none}
.qp-row .qp-lbl{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.qp-row .qp-val{flex:none;color:var(--qp-muted);font-size:12px;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.qp-row.qp-on .qp-val{color:var(--qp-accent)}
.qp-row.qp-cur .qp-lbl{color:var(--qp-accent);font-weight:600}
.qp-rec{color:#ff4f5e}
.qp-switch{flex:none;width:30px;height:16px;border-radius:8px;background:var(--qp-track);position:relative;transition:background .15s}
.qp-switch::after{content:"";position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#fff;transition:transform .15s}
.qp-on .qp-switch{background:var(--qp-accent)}
.qp-on .qp-switch::after{transform:translateX(14px)}
.qp-menu .qp-range{flex:1 1 90px;min-width:70px}
.qp-sel,.qp-txt{flex:1 1 auto;min-width:0;height:28px;border-radius:6px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:inherit;font:inherit;padding:0 8px}
.qp-sel option{color:#111;background:#fff}
.qp-mini{flex:none;height:28px;padding:0 10px;border:0;border-radius:6px;background:rgba(255,255,255,.14);color:inherit;font:inherit;cursor:pointer}
.qp-mini:hover{background:var(--qp-accent)}
.qp-pair{display:flex;gap:6px;padding:2px 8px}
.qp-pair .qp-mini{flex:1;height:32px}
.qp-note{padding:4px 8px;color:var(--qp-muted);font-size:12px;overflow-wrap:anywhere}
.qp-plrow{display:flex;align-items:center;gap:2px;padding:2px 4px;border-radius:6px}
.qp-plrow.qp-cur{background:rgba(10,132,255,.16)}
.qp-plrow.qp-dragover{outline:1px dashed var(--qp-accent);outline-offset:-1px}
.qp-plrow.qp-dragging{opacity:.45}
.qp-plbtn{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:8px;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;padding:6px 4px;border-radius:6px}
.qp-plbtn:hover{background:var(--qp-hover)}
.qp-plnum{flex:none;width:20px;color:var(--qp-muted);font-size:11px;text-align:right;font-variant-numeric:tabular-nums}
.qp-plrow.qp-cur .qp-plbtn .qp-lbl{color:var(--qp-accent);font-weight:600}
.qp-iconbtn{flex:none;width:26px;height:26px;border:0;border-radius:5px;background:transparent;color:var(--qp-muted);display:grid;place-items:center;cursor:pointer;padding:0}
.qp-iconbtn:hover{background:var(--qp-hover);color:var(--qp-fg)}
.qp-iconbtn[disabled]{opacity:.3;cursor:default;pointer-events:none}
.qp-ab{display:flex;gap:6px;padding:2px 8px;align-items:center}
.qp-ab .qp-mini{flex:1;height:30px}
@media (prefers-reduced-motion:reduce){.qplay-ui *{transition:none!important;animation:none!important}}`;
  const injectStyles = () => {
    if (document.getElementById('qplay-ui-styles')) return;
    const st = el('style', { id: 'qplay-ui-styles' });
    st.textContent = CSS;
    document.head.appendChild(st);
  };

  class QPlayUI {
    constructor(q, opts = {}) {
      this.q = q;
      this.opts = opts;
      const lang = LANGS[q.options.uiLang] || {};
      this.labels = Object.assign({}, lang, q.options.uiLabels || {}, opts.labels || {});
      this.t = (s) => this.labels[s] || s;
      this.menuOpen = false;
      this.seeking = false;
      this._idleT = 0;
      this._toastT = 0;
      this._elAbort = null;
      this._offs = [];
      this._open = { playback: true, list: true };
      this._outputs = null;
      this._gamepadOff = null;
      this._ro = null;
      this._dragFrom = -1;
      this._abA = null;
      this._sleepTick = 0;
      this._build();
      this._wire();
      this._setTrack(q.playlist[q.currentIndex] || null);
      if (q.activeElement) this._bindElement(q.activeElement);
      this._resize();
      this._sync();
    }
    _build() {
      const t = this.t;
      const q = this.q;
      const r = this.r = {};
      r.surface = el('div', { class: 'qp-surface' });
      r.art = el('img', { class: 'qp-art', alt: '', hidden: true });
      r.title = el('div', { class: 'qp-title' });
      r.artist = el('div', { class: 'qp-artist' });
      r.big = el('button', { class: 'qp-bigplay', type: 'button', 'aria-label': t('Reproducir') }, icon('play', 34));
      r.spin = el('div', { class: 'qp-spin', role: 'status', 'aria-label': t('Cargando') });
      r.center = el('div', { class: 'qp-center' }, r.art, r.title, r.artist, r.spin, r.big);
      r.toast = el('div', { class: 'qp-toast', role: 'status', 'aria-live': 'polite' });
      r.menu = el('div', { class: 'qp-menu', hidden: true, role: 'menu' });
      r.play = el('button', { class: 'qp-btn qp-play', type: 'button', 'aria-label': t('Reproducir'), title: t('Reproducir') + ' (k)' }, icon('play'));
      r.prev = el('button', { class: 'qp-btn qp-p2 qp-prev', type: 'button', 'aria-label': t('Anterior'), title: t('Anterior') + ' (p)' }, icon('prev'));
      r.next = el('button', { class: 'qp-btn qp-p2 qp-next', type: 'button', 'aria-label': t('Siguiente'), title: t('Siguiente') + ' (n)' }, icon('next'));
      r.inline = el('span', { class: 'qp-inline-title' });
      r.time = el('span', { class: 'qp-time', text: '0:00 / 0:00' });
      r.live = el('span', { class: 'qp-live', text: t('EN VIVO') });
      r.seek = el('input', { class: 'qp-range qp-seek', type: 'range', min: 0, max: 1000, step: 1, value: 0, 'aria-label': t('Posición') });
      r.mute = el('button', { class: 'qp-btn qp-mute', type: 'button', 'aria-label': t('Silenciar'), title: t('Silenciar') + ' (m)' }, icon('volHigh'));
      r.vol = el('input', { class: 'qp-range qp-volrange', type: 'range', min: 0, max: 1, step: 0.01, value: 1, 'aria-label': t('Volumen') });
      r.pip = el('button', { class: 'qp-btn qp-p3 qp-pip', type: 'button', 'aria-label': t('Imagen en imagen'), title: t('Imagen en imagen') }, icon('pip'));
      r.fs = el('button', { class: 'qp-btn qp-p2 qp-fs', type: 'button', 'aria-label': t('Pantalla completa'), title: t('Pantalla completa') + ' (f)' }, icon('fs'));
      r.more = el('button', { class: 'qp-btn qp-more', type: 'button', 'aria-label': t('Más opciones'), 'aria-haspopup': 'menu', 'aria-expanded': 'false', title: t('Más opciones') }, icon('more'));
      r.volWrap = el('div', { class: 'qp-vol qp-p2' }, r.mute, r.vol);
      r.bar = el('div', { class: 'qp-bar' }, r.play, r.prev, r.next, r.inline, r.time, r.live, r.seek, r.volWrap, r.pip, r.fs, r.more);
      this.root = el('div', { class: 'qplay-ui', 'data-qplay-ui': 'builtin', 'data-kind': 'none', 'data-state': 'paused', 'data-size': 'lg', 'data-h': 'l', 'data-idle': '0', 'data-nav': '0', 'data-live': '0' },
        r.surface, r.center, r.toast, r.menu, r.bar);
      const accent = q.options.uiAccent || this.opts.accent;
      if (accent) this.root.style.setProperty('--qp-accent', accent);
      const c = q.container;
      if (!c.hasAttribute('tabindex')) { c.setAttribute('tabindex', '0'); this._addedTabindex = true; }
      c.appendChild(this.root);
    }
    _wire() {
      const q = this.q, r = this.r, c = q.container;
      const on = (target, type, fn, o) => { target.addEventListener(type, fn, o); this._offs.push(() => target.removeEventListener(type, fn, o)); };
      on(r.surface, 'click', () => { if (this.menuOpen) { this.closeMenu(); return; } this._toggle(); });
      on(r.surface, 'dblclick', () => { if (this._kind() === 'video') q.toggleFullscreen().catch(() => {}); });
      on(r.big, 'click', () => this._toggle());
      on(r.play, 'click', () => this._toggle());
      on(r.prev, 'click', () => q.previous().catch(() => {}));
      on(r.next, 'click', () => q.next().catch(() => {}));
      on(r.mute, 'click', () => { q.toggleMute(); this._sync(); });
      on(r.vol, 'input', () => {
        const e = q.activeElement;
        if (e instanceof HTMLMediaElement) { if (e.muted && +r.vol.value > 0) e.muted = false; q.setVolume(+r.vol.value); }
        this._sync();
      });
      on(r.pip, 'click', () => this._act(() => q.togglePiP()));
      on(r.fs, 'click', () => this._act(() => q.toggleFullscreen()));
      on(r.more, 'click', (ev) => { ev.stopPropagation(); this.menuOpen ? this.closeMenu() : this.openMenu(); });
      on(r.seek, 'input', () => {
        this.seeking = true;
        const e = q.activeElement;
        if (e instanceof HTMLMediaElement && isFinite(e.duration)) {
          const v = +r.seek.value / 1000;
          r.seek.style.setProperty('--pct', (v * 100) + '%');
          r.time.textContent = fmt(v * e.duration) + ' / ' + fmt(e.duration);
        }
      });
      on(r.seek, 'change', () => {
        const e = q.activeElement;
        if (e instanceof HTMLMediaElement && isFinite(e.duration)) q.seek((+r.seek.value / 1000) * e.duration);
        this.seeking = false;
      });
      on(r.menu, 'click', (ev) => ev.stopPropagation());
      on(this.root, 'pointermove', () => this._wake());
      on(this.root, 'pointerdown', () => this._wake());
      on(this.root, 'focusin', () => this._wake());
      on(this.root, 'keydown', (ev) => this._onKey(ev));
      on(c, 'keydown', (ev) => { if (ev.target === c) this._onKey(ev); });
      on(document, 'click', (ev) => { if (this.menuOpen && !this.root.contains(ev.target)) this.closeMenu(); });
      on(document, 'fullscreenchange', () => this._sync());
      on(document, 'webkitfullscreenchange', () => this._sync());
      const qo = (type, fn) => { const off = q.on(type, fn); this._offs.push(off); };
      qo('loading', () => { this.root.dataset.loading = '1'; });
      qo('loaded', ({ element }) => { this.root.dataset.loading = '0'; this._bindElement(element); this._resize(); this._sync(); if (this.menuOpen) this.renderMenu(); });
      qo('trackchange', ({ item }) => { this._setTrack(item); this._sync(); if (this.menuOpen) this.renderMenu(); });
      qo('error', (e) => { this.root.dataset.loading = '0'; this.toast((e && e.message) ? String(e.message).slice(0, 140) : this.t('Error de reproducción')); });
      qo('shufflechange', () => { if (this.menuOpen) this.renderMenu(); });
      qo('repeatchange', () => { if (this.menuOpen) this.renderMenu(); });
      qo('audiooutputchange', () => { if (this.menuOpen) this.renderMenu(); });
      qo('audiooutputlost', () => this.toast(this.t('Se desconectó la salida de audio; reproducción en pausa')));
      qo('audiooutputs', ({ outputs }) => { this._outputs = outputs; if (this.menuOpen) this.renderMenu(); });
      qo('bt:connected', ({ name }) => { this.toast(this.t('Bluetooth conectado') + ': ' + name); if (this.menuOpen) this.renderMenu(); });
      qo('bt:disconnected', ({ name }) => { this.toast(this.t('Bluetooth desconectado') + ': ' + name); if (this.menuOpen) this.renderMenu(); });
      qo('bt:lost', () => this.toast(this.t('Se perdió la conexión Bluetooth')));
      qo('peeropen', () => { if (this.menuOpen) this.renderMenu(); });
      qo('peerconnected', () => { this.toast(this.t('Dispositivo P2P conectado')); if (this.menuOpen) this.renderMenu(); });
      qo('peerdisconnected', () => { if (this.menuOpen) this.renderMenu(); });
      // 8.3.0
      qo('playlistchange', () => { this._sync(); if (this.menuOpen) this.renderMenu(); });
      qo('qualitychange', () => { if (this.menuOpen && this._open.video) this.renderMenu(); });
      qo('subtitlechange', () => { if (this.menuOpen && this._open.subs) this.renderMenu(); });
      qo('abloopchange', () => { if (this.menuOpen) this.renderMenu(); });
      qo('sleeptimerchange', () => { if (this.menuOpen) this.renderMenu(); });
      qo('sleepend', () => this.toast(this.t('Se acabó el temporizador')));
      qo('resumed', ({ currentTime }) => this.toast(this.t('Reanudado') + ' · ' + fmt(currentTime)));
      qo('savedstatecleared', () => this.toast(this.t('Datos guardados borrados')));
      qo('audioonlychange', () => { if (this.menuOpen) this.renderMenu(); });
      qo('visualizerchange', () => { if (this.menuOpen) this.renderMenu(); });
      if (typeof ResizeObserver !== 'undefined') {
        this._ro = new ResizeObserver(() => this._resize());
        this._ro.observe(this.root);
      } else {
        on(window, 'resize', () => this._resize());
      }
    }
    destroy() {
      this._offs.forEach((off) => { try { off(); } catch (_) {} });
      this._offs = [];
      if (this._elAbort) this._elAbort.abort();
      if (this._ro) this._ro.disconnect();
      if (this._gamepadOff) { this._gamepadOff(); this._gamepadOff = null; }
      clearTimeout(this._idleT);
      clearTimeout(this._toastT);
      clearInterval(this._sleepTick);
      this.root.remove();
      if (this._addedTabindex) this.q.container.removeAttribute('tabindex');
    }
    _kind() {
      const e = this.q.activeElement;
      if (!e) return 'none';
      if (e instanceof HTMLImageElement) return 'image';
      if (e instanceof HTMLAudioElement) return 'audio';
      return 'video';
    }
    _isMedia() { return this.q.activeElement instanceof HTMLMediaElement; }
    _toggle() {
      const e = this.q.activeElement;
      if (!(e instanceof HTMLMediaElement)) {
        if (this._kind() === 'none') this.openMenu();
        return;
      }
      if (e.paused || e.ended) { const p = this.q.play(); if (p && p.catch) p.catch(() => {}); } else this.q.pause();
    }
    _act(fn) {
      return Promise.resolve().then(fn).catch((err) => {
        if (err && err.name === 'AbortError') return;
        this.toast((err && err.message) ? String(err.message).slice(0, 140) : this.t('No se pudo completar la acción'));
      });
    }
    _bindElement(e) {
      if (this._elAbort) this._elAbort.abort();
      this._elAbort = new AbortController();
      const o = { signal: this._elAbort.signal };
      if (e instanceof HTMLImageElement) {
        e.addEventListener('error', () => this.toast(this.t('No se pudo cargar la imagen')), o);
        return;
      }
      if (!(e instanceof HTMLMediaElement)) return;
      e.controls = false;
      ['play', 'pause', 'timeupdate', 'durationchange', 'loadedmetadata', 'progress', 'volumechange', 'ratechange', 'ended', 'emptied', 'seeked']
        .forEach((n) => e.addEventListener(n, () => this._sync(), o));
      e.addEventListener('play', () => this._wake(), o);
      e.addEventListener('waiting', () => { this.root.dataset.loading = '1'; }, o);
      ['playing', 'canplay'].forEach((n) => e.addEventListener(n, () => { this.root.dataset.loading = '0'; this._sync(); }, o));
    }
    _setTrack(item) {
      const r = this.r;
      const title = itemTitle(item);
      r.title.textContent = title;
      r.inline.textContent = title;
      const o = (item && typeof item === 'object' && !(typeof Blob !== 'undefined' && item instanceof Blob)) ? item : {};
      r.artist.textContent = [o.artist, o.album].filter(Boolean).join(' — ');
      const art = o.artwork || o.cover || o.poster;
      const src = Array.isArray(art) ? (art[0] && art[0].src) : art;
      if (src) { r.art.src = src; r.art.hidden = false; } else { r.art.removeAttribute('src'); r.art.hidden = true; }
    }
    _sync() {
      const q = this.q, r = this.r, e = q.activeElement, root = this.root;
      const kind = this._kind();
      root.dataset.kind = kind;
      root.dataset.nav = q.playlist.length > 1 ? '1' : '0';
      r.prev.hidden = r.next.hidden = q.playlist.length < 2;
      r.pip.hidden = kind !== 'video' || !(document.pictureInPictureEnabled);
      const fsOn = !!(document.fullscreenElement || document.webkitFullscreenElement);
      r.fs.replaceChildren(icon(fsOn ? 'fsExit' : 'fs'));
      if (e instanceof HTMLMediaElement) {
        const dur = e.duration;
        root.dataset.live = dur === Infinity ? '1' : '0';
        const playing = !e.paused && !e.ended;
        root.dataset.state = e.ended ? 'ended' : (playing ? 'playing' : 'paused');
        r.play.replaceChildren(icon(playing ? 'pause' : 'play'));
        const lbl = this.t(playing ? 'Pausar' : 'Reproducir');
        r.play.setAttribute('aria-label', lbl);
        r.play.title = lbl + ' (k)';
        if (!this.seeking) {
          const ok = isFinite(dur) && dur > 0;
          const pct = ok ? (e.currentTime / dur) * 100 : 0;
          r.seek.value = String(ok ? Math.round((e.currentTime / dur) * 1000) : 0);
          r.seek.style.setProperty('--pct', pct + '%');
          r.time.textContent = fmt(e.currentTime) + ' / ' + (ok ? fmt(dur) : '--:--');
        }
        let buf = 0;
        if (e.buffered && e.buffered.length && isFinite(dur) && dur > 0) buf = (e.buffered.end(e.buffered.length - 1) / dur) * 100;
        r.seek.style.setProperty('--buf', buf + '%');
        const v = e.muted ? 0 : e.volume;
        r.vol.value = String(v);
        r.vol.style.setProperty('--pct', (v * 100) + '%');
        r.vol.style.setProperty('--buf', (v * 100) + '%');
        r.mute.replaceChildren(icon(v === 0 ? 'volOff' : (v < 0.5 ? 'volLow' : 'volHigh')));
      } else {
        root.dataset.state = 'paused';
        root.dataset.live = '0';
        if (kind === 'none') {
          r.title.textContent = this.t('Abrí un archivo o pegá una URL');
          r.artist.textContent = '';
          r.big.replaceChildren(icon('folder', 30));
          r.big.setAttribute('aria-label', this.t('Abrir'));
          r.time.textContent = '0:00 / 0:00';
          r.seek.value = '0';
          r.seek.style.setProperty('--pct', '0%');
          r.seek.style.setProperty('--buf', '0%');
        }
      }
    }
    _resize() {
      const w = this.root.clientWidth, h = this.root.clientHeight;
      this.root.dataset.size = w && w < 400 ? 'sm' : (w && w < 560 ? 'md' : 'lg');
      this.root.dataset.h = h && h < 150 ? 's' : 'l';
    }
    _wake() {
      this.root.dataset.idle = '0';
      clearTimeout(this._idleT);
      this._idleT = setTimeout(() => { if (!this.menuOpen) this.root.dataset.idle = '1'; }, 2800);
    }
    toast(msg, ms = 2600) {
      const t = this.r.toast;
      t.textContent = msg;
      t.dataset.show = '1';
      clearTimeout(this._toastT);
      this._toastT = setTimeout(() => { t.dataset.show = '0'; }, ms);
    }
    _onKey(ev) {
      if (ev.key === 'Escape') {
        if (this.menuOpen) {
          ev.preventDefault();
          ev.stopPropagation();
          this.closeMenu();
          this.r.more.focus();
        }
        return;
      }
      const tag = ev.target && ev.target.tagName;
      if (tag === 'SELECT' || tag === 'TEXTAREA' || (tag === 'INPUT' && ev.target.type !== 'range')) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const q = this.q, e = q.activeElement;
      const onRange = tag === 'INPUT' && ev.target.type === 'range';
      const media = e instanceof HTMLMediaElement;
      let handled = true;
      const k = ev.key;
      if (k === ' ' || k === 'k' || k === 'K') { if (tag === 'BUTTON') handled = false; else this._toggle(); }
      else if (k === 'ArrowLeft' && !onRange) q.rewind(5);
      else if (k === 'ArrowRight' && !onRange) q.forward(5);
      else if (k === 'j' || k === 'J') q.rewind(10);
      else if (k === 'l' || k === 'L') q.forward(10);
      else if (k === 'ArrowUp' && !onRange && media) q.setVolume(e.volume + 0.05);
      else if (k === 'ArrowDown' && !onRange && media) q.setVolume(e.volume - 0.05);
      else if (k === 'm' || k === 'M') q.toggleMute();
      else if (k === 'f' || k === 'F') q.toggleFullscreen().catch(() => {});
      else if (k === 'n' || k === 'N') q.next().catch(() => {});
      else if (k === 'p' || k === 'P') q.previous().catch(() => {});
      else if (k === 'Home' && !onRange) q.seek(0);
      else if (k === 'End' && !onRange && media && isFinite(e.duration)) q.seek(e.duration);
      else if (/^[0-9]$/.test(k) && media && isFinite(e.duration)) q.seek(e.duration * (+k / 10));
      else if (k === '<' && media) q.setPlaybackRate(Math.max(0.25, e.playbackRate - 0.25));
      else if (k === '>' && media) q.setPlaybackRate(Math.min(2, e.playbackRate + 0.25));
      else handled = false;
      if (handled) { ev.preventDefault(); this._wake(); this._sync(); }
    }
    openMenu() {
      this.menuOpen = true;
      this.r.menu.hidden = false;
      this.r.more.setAttribute('aria-expanded', 'true');
      this.root.dataset.idle = '0';
      this.renderMenu();
      clearInterval(this._sleepTick);
      this._sleepTick = setInterval(() => {
        if (!this.menuOpen) { clearInterval(this._sleepTick); return; }
        const s = this.q.getSleepTimer();
        const note = this.r.menu.querySelector('[data-sleep-note]');
        if (note) note.textContent = s.active ? this.t('Temporizador') + ': ' + fmt(s.remaining) : '';
      }, 1000);
    }
    closeMenu() {
      this.menuOpen = false;
      this.r.menu.hidden = true;
      this.r.more.setAttribute('aria-expanded', 'false');
      clearInterval(this._sleepTick);
      this._wake();
    }
    _sec(key, title, rows) {
      const open = !!this._open[key];
      const head = el('button', { class: 'qp-sec', type: 'button', 'aria-expanded': String(open), onclick: () => { this._open[key] = !this._open[key]; this.renderMenu(); } }, this.t(title));
      return [head, open ? rows() : null];
    }
    _btnRow(ic, label, { value, onClick, on, disabled, cls } = {}) {
      return el('button', { class: 'qp-row' + (on ? ' qp-on' : '') + (cls ? ' ' + cls : ''), type: 'button', role: 'menuitem', disabled: !!disabled, onclick: onClick },
        ic ? icon(ic, 18) : null, el('span', { class: 'qp-lbl', text: this.t(label) }), value != null ? el('span', { class: 'qp-val', text: value }) : null);
    }
    _toggleRow(ic, label, isOn, onToggle, disabled) {
      return el('button', { class: 'qp-row' + (isOn ? ' qp-on' : ''), type: 'button', role: 'menuitemcheckbox', 'aria-checked': String(!!isOn), disabled: !!disabled, onclick: onToggle },
        ic ? icon(ic, 18) : null, el('span', { class: 'qp-lbl', text: this.t(label) }), el('span', { class: 'qp-switch' }));
    }
    _rangeRow(label, { min, max, step, value, show, onInput, disabled }) {
      const val = el('span', { class: 'qp-val', text: show(value) });
      const inp = el('input', { class: 'qp-range', type: 'range', min, max, step, value, 'aria-label': this.t(label), disabled: !!disabled });
      const paint = () => { const p = ((+inp.value - min) / (max - min)) * 100; inp.style.setProperty('--pct', p + '%'); inp.style.setProperty('--buf', p + '%'); };
      paint();
      inp.addEventListener('input', () => { paint(); val.textContent = show(+inp.value); onInput(+inp.value); });
      return el('div', { class: 'qp-row', 'aria-disabled': disabled ? 'true' : null }, el('span', { class: 'qp-lbl', text: this.t(label), style: 'flex:0 0 78px' }), inp, val);
    }
    _selectRow(label, options, current, onChange, disabled) {
      const sel = el('select', { class: 'qp-sel', 'aria-label': this.t(label), disabled: !!disabled },
        options.map((o) => el('option', { value: o.value, text: o.label, selected: String(o.value) === String(current) })));
      sel.addEventListener('change', () => onChange(sel.value));
      return el('div', { class: 'qp-row' }, el('span', { class: 'qp-lbl', text: this.t(label), style: 'flex:0 0 78px' }), sel);
    }
    _textRow(placeholder, button, onSubmit) {
      const inp = el('input', { class: 'qp-txt', type: 'text', placeholder: this.t(placeholder), 'aria-label': this.t(placeholder) });
      const go = () => { const v = inp.value.trim(); if (v) { onSubmit(v); inp.value = ''; } };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
      return el('div', { class: 'qp-row' }, inp, el('button', { class: 'qp-mini', type: 'button', text: this.t(button), onclick: go }));
    }
    _pickFile(accept, multiple, cb) {
      const inp = el('input', { type: 'file', accept, multiple: !!multiple, style: 'display:none' });
      inp.addEventListener('change', () => { const f = [...inp.files]; inp.remove(); if (f.length) cb(f); });
      inp.addEventListener('cancel', () => inp.remove());
      this.root.appendChild(inp);
      inp.click();
    }
    /* 8.3.0 A — fila de cola con reordenar arrastrando y quitar/subir/bajar */
    _playlistRow(it, i) {
      const q = this.q, t = this.t;
      const row = el('div', { class: 'qp-plrow' + (i === q.currentIndex ? ' qp-cur' : ''), draggable: 'true' });
      row.addEventListener('dragstart', (ev) => {
        this._dragFrom = i;
        row.classList.add('qp-dragging');
        try { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', String(i)); } catch (_) {}
      });
      row.addEventListener('dragend', () => { row.classList.remove('qp-dragging'); this._dragFrom = -1; });
      row.addEventListener('dragover', (ev) => { ev.preventDefault(); row.classList.add('qp-dragover'); });
      row.addEventListener('dragleave', () => row.classList.remove('qp-dragover'));
      row.addEventListener('drop', (ev) => {
        ev.preventDefault();
        row.classList.remove('qp-dragover');
        let from = this._dragFrom;
        if (from < 0) { try { from = parseInt(ev.dataTransfer.getData('text/plain'), 10); } catch (_) { from = -1; } }
        if (isFinite(from) && from >= 0 && from !== i) q.move(from, i);
        this._dragFrom = -1;
      });
      row.append(
        el('button', { class: 'qp-plbtn', type: 'button', onclick: () => q.playIndex(i).catch(() => {}) },
          el('span', { class: 'qp-plnum', text: String(i + 1) }),
          el('span', { class: 'qp-lbl', text: itemTitle(it) || t('Sin título') })),
        el('button', { class: 'qp-iconbtn', type: 'button', 'aria-label': t('Subir'), title: t('Subir'), disabled: i === 0, onclick: () => q.move(i, i - 1) }, icon('up', 14)),
        el('button', { class: 'qp-iconbtn', type: 'button', 'aria-label': t('Bajar'), title: t('Bajar'), disabled: i === q.playlist.length - 1, onclick: () => q.move(i, i + 1) }, icon('down', 14)),
        el('button', { class: 'qp-iconbtn', type: 'button', 'aria-label': t('Quitar'), title: t('Quitar'), onclick: () => this._act(async () => { await q.remove(i); }) }, icon('trash', 14))
      );
      return row;
    }
    renderMenu() {
      const q = this.q, t = this.t, m = this.r.menu;
      const keep = m.scrollTop;
      const e = q.activeElement;
      const media = e instanceof HTMLMediaElement;
      const kind = this._kind();
      const video = kind === 'video';
      const sup = q.bluetooth.support();
      const rows = [];
      const ab = q.getABLoop();
      const sleep = q.getSleepTimer();
      const qual = q.getQualities();

      // Reproducción
      rows.push(...this._sec('playback', 'Reproducción', () => [
        this._selectRow('Velocidad', SPEEDS.map((s) => ({ value: s, label: s === 1 ? t('Normal') : s + '×' })), media ? e.playbackRate : 1,
          (v) => { q.setPlaybackRate(+v); this._sync(); }, !media),
        this._toggleRow(null, 'Tono ligado a la velocidad', q.isPitchLinked, () => { q.linkPitchAndSpeed(!q.isPitchLinked); this.renderMenu(); }, !media),
        el('div', { class: 'qp-pair' },
          el('button', { class: 'qp-mini', type: 'button', text: '− 10 s', onclick: () => q.rewind(10) }),
          el('button', { class: 'qp-mini', type: 'button', text: '+ 10 s', onclick: () => q.forward(10) })),
        el('div', { class: 'qp-pair' },
          el('button', { class: 'qp-mini', type: 'button', text: t('Anterior'), disabled: q.playlist.length < 2, onclick: () => q.previous().catch(() => {}) }),
          el('button', { class: 'qp-mini', type: 'button', text: t('Siguiente'), disabled: q.playlist.length < 2, onclick: () => q.next().catch(() => {}) })),
        this._toggleRow('shuffle', 'Aleatorio', q.shuffleEnabled, () => { q.toggleShuffle(); }),
        this._btnRow(q.repeatMode === 'one' ? 'repeatOne' : 'repeat', 'Repetir',
          { value: t(q.repeatMode === 'one' ? 'Una' : (q.repeatMode === 'all' ? 'Todas' : 'No')), on: q.repeatMode !== 'none', onClick: () => { q.setRepeatMode(); } }),
        el('div', { class: 'qp-ab' },
          el('button', { class: 'qp-mini', type: 'button', text: t('Marcar A'), disabled: !media, onclick: () => {
            this._abA = e ? e.currentTime : 0;
            this.toast('A = ' + fmt(this._abA));
            this.renderMenu();
          } }),
          el('button', { class: 'qp-mini', type: 'button', text: t('Marcar B'), disabled: !media || this._abA == null, onclick: () => {
            q.setABLoop(this._abA, e ? e.currentTime : this._abA + 10);
            this._abA = null;
          } }),
          el('button', { class: 'qp-mini', type: 'button', text: t('Quitar A-B'), disabled: !ab, onclick: () => { q.setABLoop(null); this._abA = null; } })),
        ab ? el('div', { class: 'qp-note', text: t('A-B activo') + ': ' + fmt(ab.a) + ' → ' + fmt(ab.b) }) : null,
        this._selectRow('Temporizador', SLEEPS.map((s) => ({ value: s, label: s === 0 ? t('Apagado') : s + ' min' })),
          sleep.active ? Math.round(sleep.minutes) : 0, (v) => q.setSleepTimer(+v)),
        el('div', { class: 'qp-note', 'data-sleep-note': '1', text: sleep.active ? t('Temporizador') + ': ' + fmt(sleep.remaining) : '' })
      ]));

      // Lista
      rows.push(...this._sec('list', 'Lista de reproducción', () => {
        const list = q.playlist.map((it, i) => this._playlistRow(it, i));
        if (!q.playlist.length) list.push(el('div', { class: 'qp-note', text: t('Abrí un archivo o pegá una URL') }));
        list.push(el('div', { class: 'qp-pair' },
          el('button', { class: 'qp-mini', type: 'button', text: t('Archivo local…'), onclick: () => this._pickFile('audio/*,video/*,image/*', true, (f) => this._act(async () => { await q.add(f); this.toast(f.length + ' ' + t('agregado')); })) }),
          el('button', { class: 'qp-mini', type: 'button', text: t('Vaciar lista'), disabled: !q.playlist.length, onclick: () => { q.clear(); this.toast(t('Lista vaciada')); } })));
        list.push(this._textRow('https://…/musica.mp3', 'Agregar URL…', (u) => this._act(async () => { await q.add(u); this.toast(t('agregado')); })));
        return list;
      }));

      // Audio
      rows.push(...this._sec('audio', 'Audio', () => {
        const eqOk = media && q.eqFilters && q.eqFilters.length === 5;
        if (this._outputs === null && sup.audioOutput) {
          this._outputs = [];
          q.getAudioOutputs().then((l) => { this._outputs = l; if (this.menuOpen) this.renderMenu(); }).catch(() => {});
        }
        const outs = this._outputs || [];
        const list = [
          this._rangeRow('Volumen', { min: 0, max: 1, step: 0.01, value: media ? (e.muted ? 0 : e.volume) : 1, show: (v) => Math.round(v * 100) + '%', disabled: !media,
            onInput: (v) => { if (e.muted && v > 0) e.muted = false; q.setVolume(v); this._sync(); } }),
          this._toggleRow(null, 'Silenciar', media && e.muted, () => { q.toggleMute(); this._sync(); this.renderMenu(); }, !media),
          this._rangeRow('Volumen extra', { min: 1, max: 3, step: 0.1, value: q.extraVolume, show: (v) => Math.round(v * 100) + '%', disabled: !q.extraGainNode,
            onInput: (v) => q.setExtraVolume(v) }),
          this._toggleRow('waves', 'Visualizador', q.options.visualizer, () => { q.setVisualizer(!q.options.visualizer); })
        ];
        EQ_FREQS.forEach((f, i) => list.push(this._rangeRow(f, { min: -12, max: 12, step: 1, value: eqOk ? Math.round(q.eqFilters[i].gain.value) : 0,
          show: (v) => (v > 0 ? '+' : '') + v + ' dB', disabled: !eqOk, onInput: (v) => q.setEQ(i, v) })));
        list.push(this._btnRow('tune', 'Restablecer ecualizador', { disabled: !eqOk, onClick: () => { for (let i = 0; i < 5; i++) q.setEQ(i, 0); this.renderMenu(); } }));
        if (!eqOk) list.push(el('div', { class: 'qp-note', text: t('El ecualizador necesita un audio/video con CORS permitido.') }));
        if (sup.audioOutput) {
          list.push(this._selectRow('Salida', [{ value: '', label: t('Predeterminada') }, ...outs.filter((o) => o.id && o.id !== 'default').map((o) => ({ value: o.id, label: o.label }))],
            q._sinkId || '', (v) => this._act(async () => { await q.setAudioOutput(v); this.toast(t('Salida de audio cambiada')); })));
          if (sup.audioOutputPicker) list.push(this._btnRow('speaker', 'Elegir parlante o auricular…', { onClick: () => this._act(async () => { const o = await q.requestAudioOutput(); this.toast(t('Salida') + ': ' + (o.label || o.id)); }) }));
        } else {
          list.push(el('div', { class: 'qp-note', text: t('Este navegador no permite elegir la salida de audio.') }));
        }
        return list;
      }));

      // Video e imagen
      rows.push(...this._sec('video', 'Video e imagen', () => {
        const list = [];
        if (qual.levels.length) {
          list.push(this._selectRow('Calidad',
            [{ value: -1, label: t('Auto') }, ...qual.levels.map((l) => ({ value: l.index, label: l.label }))],
            qual.auto ? -1 : qual.current, (v) => q.setQuality(+v)));
          list.push(this._toggleRow('speaker', 'Modo solo audio (ahorra datos)', q._audioOnly, () => q.audioOnly(!q._audioOnly)));
        }
        list.push(
          this._btnRow('fs', 'Pantalla completa', { onClick: () => this._act(() => q.toggleFullscreen()), disabled: kind === 'none' }),
          this._btnRow('pip', 'Imagen en imagen', { onClick: () => this._act(() => q.togglePiP()), disabled: !video || !document.pictureInPictureEnabled }),
          this._btnRow('camera', 'Capturar imagen', { disabled: !(video || kind === 'image'), onClick: () => this._act(async () => {
            const b = await q.snapshot();
            if (!b) throw new Error(t('No se pudo capturar (sin imagen o bloqueo CORS)'));
            download(b, 'captura-' + Date.now() + '.png');
          }) }),
          this._btnRow('rec', q.isRecording ? 'Detener grabación' : 'Grabar', { cls: q.isRecording ? 'qp-rec' : '', disabled: !media, onClick: () => this._act(async () => {
            if (q.isRecording) { const b = await q.stopRecording(); download(b, 'grabacion-' + Date.now() + '.webm'); }
            else { q.startRecording(); this.toast(t('Grabando…')); }
            this.renderMenu();
          }) })
        );
        return list;
      }));

      // Subtítulos (8.3.0 C)
      if (video) {
        rows.push(...this._sec('subs', 'Subtítulos', () => {
          const tracks = q.getSubtitleTracks();
          const active = tracks.find((x) => x.mode === 'showing');
          return [
            this._selectRow('Subtítulos',
              [{ value: -1, label: t('Apagados') }, ...tracks.map((x) => ({ value: x.index, label: x.label + (x.language ? ' (' + x.language + ')' : '') }))],
              active ? active.index : -1, (v) => q.setSubtitleTrack(+v)),
            this._btnRow('cc', 'Cargar archivo…', { onClick: () => this._pickFile('.vtt,.srt,text/vtt', false, (f) => this._act(async () => { await q.addSubtitleTrack(f[0]); this.toast(t('Subtítulos cargados')); })) }),
            this._textRow('https://…/subs.vtt', 'Agregar URL…', (u) => this._act(async () => { await q.addSubtitleTrack(u); this.toast(t('Subtítulos cargados')); }))
          ];
        }));
      }

      // Abrir
      rows.push(...this._sec('open', 'Abrir', () => [
        this._btnRow('folder', 'Archivo local…', { onClick: () => this._pickFile('audio/*,video/*,image/*,.m3u8,.mpd', true, (f) => this._act(async () => { if (f.length > 1) await q.loadPlaylist(f); else await q.load(f[0]); })) }),
        this._textRow('https://…/musica.mp3', 'Abrir', (u) => this._act(async () => { await q.load(u); this.closeMenu(); })),
        el('div', { class: 'qp-note', text: t('Soltá para reproducir') + ' · Ctrl+V' })
      ]));

      // Bluetooth y mandos
      rows.push(...this._sec('bt', 'Bluetooth y mandos', () => {
        const list = [];
        list.push(this._btnRow('bt', 'Conectar dispositivo Bluetooth…', { disabled: !sup.ble, value: sup.ble ? null : t('No disponible'),
          onClick: () => this._act(async () => { const d = await q.bluetooth.connect({ category: 'generic' }); const b = await d.battery(); this.toast(d.name + (b != null ? ' · ' + b + '%' : '')); this.renderMenu(); }) }));
        (q._btCtl ? q._btCtl.list() : []).forEach((d) => list.push(this._btnRow(null, d.name, { value: d.connected ? t('Desconectar') : t('Desconectado'), on: d.connected,
          onClick: () => { if (d.connected) d.disconnect(); this.renderMenu(); } })));
        list.push(this._btnRow('link', 'Puerto serie Bluetooth clásico…', { disabled: !sup.classicSerial, value: sup.classicSerial ? null : t('No disponible'),
          onClick: () => this._act(async () => { await q.bluetooth.serialConnect({ bridge: true }); this.toast(t('Puerto serie conectado')); }) }));
        list.push(this._toggleRow('speaker', 'Botones de auriculares / pantalla de bloqueo', !!q._msOff, () => {
          if (q._msOff) q.disableMediaSession(); else if (!q.enableMediaSession()) this.toast(t('Media Session no disponible'));
          this.renderMenu();
        }, !sup.mediaSession));
        list.push(this._toggleRow('gamepad', 'Mando de juego', !!this._gamepadOff, () => {
          if (this._gamepadOff) { this._gamepadOff(); this._gamepadOff = null; }
          else { try { this._gamepadOff = q.bluetooth.bindGamepad(); this.toast(t('Presioná un botón del mando')); } catch (err) { this.toast(err.message); } }
          this.renderMenu();
        }, !sup.gamepad));
        return list;
      }));

      // P2P
      rows.push(...this._sec('p2p', 'Compartir (P2P)', () => {
        const list = [
          this._btnRow('share', q.peerId ? 'Copiar enlace para compartir' : 'Compartir esta reproducción', { onClick: () => this._act(async () => {
            const r = await q.shareToPeer();
            let ok = false;
            try { await navigator.clipboard.writeText(r.shareUrl); ok = true; } catch (_) {}
            this.toast(ok ? t('Enlace copiado') : r.shareUrl);
            this.renderMenu();
          }) })
        ];
        if (q.peerId) list.push(el('div', { class: 'qp-note', text: 'ID: ' + q.peerId }));
        list.push(this._textRow('ID de otro dispositivo', 'Conectar', (id) => this._act(async () => { await q.connectToPeer(id); this.toast(t('Conectando…')); })));
        list.push(this._btnRow('close', 'Desconectar P2P', { disabled: !q.peerId, onClick: () => { q.disconnectPeer(); this.renderMenu(); } }));
        return list;
      }));

      // Ajustes (8.3.0 B)
      rows.push(...this._sec('settings', 'Ajustes', () => [
        this._toggleRow('save', 'Recordar preferencias', q.options.persist, () => { q.setPersist(!q.options.persist); this.renderMenu(); }),
        this._toggleRow('clock', 'Reanudar posición', q.options.resume, () => { q.setResume(!q.options.resume); this.renderMenu(); }),
        this._btnRow('trash', 'Borrar datos guardados', { onClick: () => q.clearSavedState() })
      ]));

      rows.push(el('div', { class: 'qp-note', text: 'QPlay ' + QPlay.version + ' · © Quail Software 2026' }));
      m.replaceChildren(...rows.flat().filter(Boolean));
      m.scrollTop = keep;
    }
  }
  return { QPlayUI, injectStyles, LANGS };
})();

QPlay.UI = QPLAY_UI.QPlayUI;
Object.defineProperty(QPlay.prototype, 'ui', { configurable: true, get() { return this._ui || null; } });
QPlay.prototype._resolveUiMode = function () {
  const o = this.options.ui;
  if (o === false || o === 'native' || o === 'none' || o === 'off') return false;
  if (o === true || o === 'builtin' || o === 'firefox') return true;
  if (this.options.controls === false) return false;
  if (document.querySelector('[data-qplay-action]')) return false;
  if (this.container.querySelector('[data-qplay-ui],[data-qplay-controls]')) return false;
  return true;
};
QPlay.prototype._initUI = function () {
  this._bindActions();
  if (this._resolveUiMode()) this.enableUI();
};
QPlay.prototype.enableUI = function (opts = {}) {
  if (this._ui) return this._ui;
  QPLAY_UI.injectStyles();
  const c = this.container;
  if (c.clientHeight < 76 && !c.style.minHeight) { c.style.minHeight = '76px'; this._uiMinH = true; }
  this._ui = new QPLAY_UI.QPlayUI(this, opts);
  const e = this.activeElement;
  if (e instanceof HTMLMediaElement) { e.controls = false; if (e instanceof HTMLAudioElement) e.style.display = 'none'; }
  this._emit('uienabled', {});
  return this._ui;
};
QPlay.prototype.disableUI = function () {
  if (!this._ui) return false;
  this._ui.destroy();
  this._ui = null;
  if (this._uiMinH) { this.container.style.minHeight = ''; this._uiMinH = false; }
  const e = this.activeElement;
  if (e instanceof HTMLMediaElement) { e.controls = this.options.controls; e.style.display = ''; }
  this._emit('uidisabled', {});
  return true;
};
QPlay.prototype.toggleFullscreen = async function () {
  const c = this.container;
  const cur = document.fullscreenElement || document.webkitFullscreenElement;
  if (cur) {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) await exit.call(document);
    return false;
  }
  const req = c.requestFullscreen || c.webkitRequestFullscreen;
  if (req) { await req.call(c); return true; }
  const v = this.activeElement;
  if (v && typeof v.webkitEnterFullscreen === 'function') { v.webkitEnterFullscreen(); return true; }
  return false;
};
QPlay.prototype._bindActions = function () {
  if (this._actionHandler) return;
  this._actionHandler = (ev) => {
    const t = ev.target && ev.target.closest ? ev.target.closest('[data-qplay-action]') : null;
    if (!t) return;
    const only = t.getAttribute('data-qplay-for');
    if (only && !this.container.matches(only)) return;
    this._runAction(t.getAttribute('data-qplay-action'), t.getAttribute('data-qplay-value'))
      .catch((err) => this._emit('error', { code: 'ACTION_FAILED', message: err && err.message, error: err }));
  };
  document.addEventListener('click', this._actionHandler);
};
QPlay.prototype._runAction = function (action, value) {
  const extra = {
    fullscreen: () => this.toggleFullscreen(),
    bluetooth: () => this.bluetooth.connect({ category: value || 'generic' }),
    output: () => this.requestAudioOutput(),
    mediasession: () => this.enableMediaSession(),
    ui: () => (this._ui ? this.disableUI() : this.enableUI())
  };
  return this.bluetooth.runCommand(value != null && !extra[action] ? action + ':' + value : action, extra);
};

/* =====================================================================
   AUTO-INICIO SIN JAVASCRIPT
   <div data-qplay-src="musica.opus"></div>
   <div data-qplay-src="a.opus | b.webm" data-qplay-autoplay data-qplay-persist
        data-qplay-resume data-qplay-visualizer data-qplay-lang="en"></div>
   ===================================================================== */
QPlay.Error = QPlayError;
QPlay.Bluetooth = QPlayBluetooth;
QPlay.autoInit = function (root) {
  const scope = root || document;
  const out = [];
  scope.querySelectorAll('[data-qplay-src]').forEach((node) => {
    if (node._qplay) return;
    const raw = node.getAttribute('data-qplay-src') || '';
    const list = raw.split('|').map((s) => s.trim()).filter(Boolean);
    if (!list.length) return;
    const opts = {
      autoplay: node.hasAttribute('data-qplay-autoplay'),
      muted: node.hasAttribute('data-qplay-muted'),
      loop: node.hasAttribute('data-qplay-loop'),
      persist: node.hasAttribute('data-qplay-persist'),
      resume: node.hasAttribute('data-qplay-resume'),
      visualizer: node.hasAttribute('data-qplay-visualizer')
    };
    const ui = node.getAttribute('data-qplay-ui-mode');
    if (ui) opts.ui = ui === 'false' ? false : ui;
    const accent = node.getAttribute('data-qplay-accent');
    if (accent) opts.uiAccent = accent;
    const lang = node.getAttribute('data-qplay-lang');
    if (lang) opts.uiLang = lang;
    if (list.length > 1) opts.playlist = list; else opts.src = list[0];
    const inst = new QPlay(node, opts);
    node._qplay = inst;
    out.push(inst);
  });
  return out;
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = QPlay;
}
global.QPlay = QPlay;
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => QPlay.autoInit());
  else QPlay.autoInit();
}
})(typeof window !== 'undefined' ? window : globalThis);
