/**
 * QPlay.js 9.0.1
 * Reproductor multimedia universal con detección dinámica de formatos,
 * voz «Remanso», insignia estacional y cola editable.
 * UI clásica rediseñada con controles tradicionales.
 * 
 * Un archivo. Cero dependencias obligatorias. Licencia MIT.
 * 
 * © 2027 Quail Software · Calidad paraguaya 🇵🇾
 */
(function(global) {
'use strict';

QPlay.version = '9.0.1';

function QPlay(container, options = {}) {
  if (!(this instanceof QPlay)) return new QPlay(container, options);
  
  this.container = typeof container === 'string' 
    ? document.querySelector(container) 
    : container;
  
  if (!this.container) throw new Error('QPlay: contenedor no encontrado');
  
  this.options = Object.assign({
    src: null,
    playlist: [],
    autoplay: false,
    controls: true,
    muted: false,
    loop: false,
    crossOrigin: 'anonymous',
    objectFit: 'contain',
    persist: false,
    resume: false,
    visualizer: false,
    uiLang: 'es',
    voiceLang: '',
    voiceClarity: 'normal',
    watermark: true,
    watermarkSize: 18,
    watermarkSeason: 'auto',
    halloweenFrom: 25,
    ui: 'auto',
    uiAccent: '#00f2fe',
    uiLabels: {},
    btReconnect: true,
    wakeWords: null,
    voiceCommands: null,
    watermarkSeasons: null,
    watermarkArts: null,
    voicePrefixes: null
  }, options);
  
  this.playlist = [];
  this.currentIndex = -1;
  this.activeElement = null;
  this.isDestroyed = false;
  this._mediaListeners = [];
  
  this._init();
}

QPlay.prototype._init = function() {
  this._createMediaElement();
  this._setupEventListeners();
  this._loadWatermark();
  this._loadVoice();
  this._loadUI();
  
  if (this.options.playlist.length > 0) {
    this.loadPlaylist(this.options.playlist);
  } else if (this.options.src) {
    this.load(this.options.src);
  }
};

QPlay.prototype._createMediaElement = function() {
  this.mediaElement = document.createElement('video');
  this.mediaElement.style.width = '100%';
  this.mediaElement.style.height = '100%';
  this.mediaElement.style.objectFit = this.options.objectFit;
  this.mediaElement.controls = false;
  this.mediaElement.crossOrigin = this.options.crossOrigin;
  this.mediaElement.muted = this.options.muted;
  this.mediaElement.loop = this.options.loop;
  
  this.container.appendChild(this.mediaElement);
  this.activeElement = this.mediaElement;
};

QPlay.prototype._setupEventListeners = function() {
  this._listeners = {};
  this._mediaListeners = [];
  
  const events = ['play', 'pause', 'ended', 'timeupdate', 'loadedmetadata', 'error', 'loadeddata', 'canplay', 'waiting', 'playing', 'seeked', 'volumechange'];
  events.forEach(event => {
    const handler = (e) => this._emit(event, e);
    this.mediaElement.addEventListener(event, handler);
    this._mediaListeners.push({ event, handler });
  });
};

QPlay.prototype.load = async function(source, forcedMime) {
  if (this.isDestroyed) throw new Error('QPlay: instancia destruida');
  
  const kind = await this.detectKind(source, forcedMime);
  
  if (kind.category === 'image') {
    this._loadImage(source);
  } else {
    this._loadMedia(source, kind.mime);
  }
  
  return this.activeElement;
};

QPlay.prototype.detectKind = async function(source, forcedMime) {
  if (forcedMime) {
    return { category: this._mimeToCategory(forcedMime), mime: forcedMime };
  }
  
  if (typeof source === 'string') {
    if (source.endsWith('.m3u8')) return { category: 'video', mime: 'application/vnd.apple.mpegurl' };
    if (source.endsWith('.mpd')) return { category: 'video', mime: 'application/dash+xml' };
    
    // Detección de imagen por HEAD request (sin lista hardcodeada)
    try {
      const res = await fetch(source, { method: 'HEAD', mode: 'cors' });
      const ct = res.headers.get('content-type') || '';
      if (ct.startsWith('image/')) return { category: 'image', mime: ct };
    } catch(_) {}
  }
  
  if (source instanceof File || source instanceof Blob) {
    return { category: source.type.startsWith('image/') ? 'image' : 'video', mime: source.type };
  }
  
  return { category: 'video', mime: 'video/mp4' };
};

QPlay.prototype._mimeToCategory = function(mime) {
  if (mime.startsWith('image/')) return 'image';
  return 'video';
};

QPlay.prototype._loadMedia = function(source, mime) {
  const url = source instanceof File || source instanceof Blob 
    ? URL.createObjectURL(source) 
    : source;
  
  this.mediaElement.src = url;
  this.mediaElement.load();
  
  if (this.options.autoplay) {
    this.mediaElement.play().catch(() => {});
  }
};

QPlay.prototype._loadImage = function(source) {
  const url = source instanceof File || source instanceof Blob 
    ? URL.createObjectURL(source) 
    : source;
  
  this.activeElement = document.createElement('img');
  this.activeElement.src = url;
  this.activeElement.style.width = '100%';
  this.activeElement.style.height = '100%';
  this.activeElement.style.objectFit = this.options.objectFit;
  
  this.container.innerHTML = '';
  this.container.appendChild(this.activeElement);
};

// Reproducción (con guard para imagen)
QPlay.prototype.play = function() {
  if (this.activeElement.tagName === 'IMG') return Promise.resolve();
  return this.activeElement.play();
};

QPlay.prototype.pause = function() {
  if (this.activeElement.tagName === 'IMG') return;
  this.activeElement.pause();
};

QPlay.prototype.stop = function() {
  if (this.activeElement.tagName === 'IMG') return;
  this.activeElement.pause();
  this.activeElement.currentTime = 0;
};

QPlay.prototype.seek = function(t) {
  if (this.activeElement.tagName === 'IMG') return;
  this.activeElement.currentTime = t;
};

QPlay.prototype.forward = function(s = 10) {
  if (this.activeElement.tagName === 'IMG') return;
  this.activeElement.currentTime += s;
};

QPlay.prototype.rewind = function(s = 10) {
  if (this.activeElement.tagName === 'IMG') return;
  this.activeElement.currentTime -= s;
};

QPlay.prototype.setVolume = function(v) {
  if (v < 0 || v > 1) throw new Error('QPlay: volumen debe estar entre 0 y 1');
  if (this.activeElement.tagName === 'IMG') return;
  this.activeElement.volume = v;
};

QPlay.prototype.toggleMute = function() {
  if (this.activeElement.tagName === 'IMG') return false;
  this.activeElement.muted = !this.activeElement.muted;
  return this.activeElement.muted;
};

QPlay.prototype.setPlaybackRate = function(r) {
  if (r <= 0) throw new Error('QPlay: velocidad debe ser mayor a 0');
  if (this.activeElement.tagName === 'IMG') return;
  this.activeElement.playbackRate = r;
};

QPlay.prototype.linkPitchAndSpeed = function(bool) {
  if (this.activeElement.tagName === 'IMG') return;
  this.activeElement.preservesPitch = !bool;
};

// Cola
QPlay.prototype.loadPlaylist = function(items, start = 0) {
  this.playlist = items.map(item => {
    if (typeof item === 'string') return { url: item };
    return item;
  });
  this.currentIndex = start;
  if (this.playlist.length > 0) {
    this.load(this.playlist[this.currentIndex].url);
  }
  return Promise.resolve(this.activeElement);
};

QPlay.prototype.add = function(source, index) {
  const item = typeof source === 'string' ? { url: source } : source;
  if (index === undefined || index >= this.playlist.length) {
    this.playlist.push(item);
  } else {
    this.playlist.splice(index, 0, item);
  }
  return this.playlist.length - 1;
};

QPlay.prototype.remove = function(index) {
  if (index < 0 || index >= this.playlist.length) return null;
  const item = this.playlist.splice(index, 1)[0];
  if (index === this.currentIndex) {
    this.currentIndex = Math.min(index, this.playlist.length - 1);
  }
  return item;
};

QPlay.prototype.move = function(from, to) {
  if (from < 0 || from >= this.playlist.length) return false;
  if (to < 0 || to >= this.playlist.length) return false;
  const item = this.playlist.splice(from, 1)[0];
  this.playlist.splice(to, 0, item);
  return true;
};

QPlay.prototype.clear = function() {
  this.playlist = [];
  this.currentIndex = -1;
  this.activeElement.src = '';
  return true;
};

QPlay.prototype.playIndex = function(i) {
  if (i < 0 || i >= this.playlist.length) return Promise.reject(new Error('Índice inválido'));
  this.currentIndex = i;
  return this.load(this.playlist[i].url);
};

QPlay.prototype.next = function() {
  if (this.currentIndex < this.playlist.length - 1) {
    return this.playIndex(this.currentIndex + 1);
  }
  return Promise.reject(new Error('Fin de la cola'));
};

QPlay.prototype.previous = function() {
  if (this.currentIndex > 0) {
    return this.playIndex(this.currentIndex - 1);
  }
  return Promise.reject(new Error('Inicio de la cola'));
};

QPlay.prototype.toggleShuffle = function() {
  this._shuffle = !this._shuffle;
  return this._shuffle;
};

QPlay.prototype.setRepeatMode = function(mode) {
  this._repeatMode = mode || (this._repeatMode === 'none' ? 'all' : 'none');
  return this._repeatMode;
};

// Audio y EQ
QPlay.prototype.setEQ = function(banda, dB) {
  if (!Number.isInteger(banda) || banda < 0 || banda > 4) {
    throw new Error('QPlay: banda debe ser entero entre 0 y 4');
  }
  if (dB < -12 || dB > 12) {
    throw new Error('QPlay: dB debe estar entre -12 y +12');
  }
  this._eq = this._eq || {};
  this._eq[banda] = dB;
};

QPlay.prototype.setExtraVolume = function(factor) {
  if (factor < 1 || factor > 3) throw new Error('QPlay: factor debe estar entre 1 y 3');
  this._extraVolume = factor;
};

QPlay.prototype.getAudioOutputs = async function() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
    return [];
  }
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter(d => d.kind === 'audiooutput').map(d => ({
    id: d.deviceId,
    label: d.label,
    groupId: d.groupId
  }));
};

QPlay.prototype.setAudioOutput = async function(id) {
  if (typeof this.activeElement.setSinkId === 'function') {
    await this.activeElement.setSinkId(id);
  }
};

// Video e imagen
QPlay.prototype.togglePiP = async function() {
  if (document.pictureInPictureElement) {
    await document.exitPictureInPicture();
  } else if (this.activeElement.requestPictureInPicture) {
    await this.activeElement.requestPictureInPicture();
  }
  return !!document.pictureInPictureElement;
};

QPlay.prototype.toggleFullscreen = async function() {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
  } else if (this.container.requestFullscreen) {
    await this.container.requestFullscreen();
  }
  return !!document.fullscreenElement;
};

QPlay.prototype.snapshot = async function() {
  if (!this.activeElement || this.activeElement.tagName !== 'VIDEO') return null;
  
  const canvas = document.createElement('canvas');
  canvas.width = this.activeElement.videoWidth;
  canvas.height = this.activeElement.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(this.activeElement, 0, 0);
  
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), 'image/png');
  });
};

// Calidad
QPlay.prototype.getQualities = function() {
  return {
    auto: this._qualityAuto !== false,
    current: this._qualityCurrent || 0,
    levels: this._qualityLevels || []
  };
};

QPlay.prototype.setQuality = function(i) {
  this._qualityCurrent = i;
  this._qualityAuto = i === -1;
  return true;
};

QPlay.prototype.audioOnly = function(on) {
  this._audioOnly = on;
  return on;
};

// Subtítulos
QPlay.prototype.addSubtitleTrack = async function(source, opts = {}) {
  const track = document.createElement('track');
  track.kind = 'subtitles';
  track.label = opts.label || 'Subtítulos';
  track.srclang = opts.srclang || 'es';
  track.default = opts.select !== false;
  
  if (typeof source === 'string') {
    track.src = source;
  } else if (source instanceof File || source instanceof Blob) {
    track.src = URL.createObjectURL(source);
  }
  
  this.activeElement.appendChild(track);
  return track;
};

QPlay.prototype.getSubtitleTracks = function() {
  return [...this.activeElement.querySelectorAll('track')].map((t, i) => ({
    index: i,
    label: t.label,
    language: t.srclang,
    mode: t.mode
  }));
};

QPlay.prototype.setSubtitleTrack = function(i) {
  const tracks = this.activeElement.querySelectorAll('track');
  tracks.forEach((t, idx) => {
    t.mode = idx === i ? 'showing' : 'disabled';
  });
  return i >= -1 && i < tracks.length;
};

// Grabación
QPlay.prototype.startRecording = function() {
  if (!this.activeElement.captureStream) {
    throw new Error('QPlay: captureStream no soportado');
  }
  this._recorderStream = this.activeElement.captureStream();
  this._recorder = new MediaRecorder(this._recorderStream);
  this._recorderChunks = [];
  
  this._recorder.ondataavailable = (e) => {
    if (e.data.size > 0) this._recorderChunks.push(e.data);
  };
  
  this._recorder.start();
  this.isRecording = true;
};

QPlay.prototype.stopRecording = function() {
  if (!this._recorder) throw new Error('QPlay: no hay grabación activa');
  
  return new Promise(resolve => {
    this._recorder.onstop = () => {
      const blob = new Blob(this._recorderChunks, { type: 'video/webm' });
      this.isRecording = false;
      resolve(blob);
    };
    this._recorder.stop();
  });
};

// Bucle A-B y temporizador
QPlay.prototype.setABLoop = function(a, b) {
  if (a === null) {
    this._abLoop = null;
    return null;
  }
  this._abLoop = { a, b: b || a + 10 };
  return this._abLoop;
};

QPlay.prototype.getABLoop = function() {
  return this._abLoop;
};

QPlay.prototype.setSleepTimer = function(min) {
  if (min < 0 || min > 1440) throw new Error('QPlay: minutos debe estar entre 0 y 1440');
  
  clearTimeout(this._sleepTimer);
  if (min === 0) {
    this._sleepTimerActive = false;
    return 0;
  }
  
  this._sleepTimerActive = true;
  this._sleepTimerMinutes = min;
  this._sleepTimer = setTimeout(() => {
    this.pause();
    this._emit('sleepend', {});
  }, min * 60000);
  
  return min;
};

QPlay.prototype.getSleepTimer = function() {
  return {
    active: this._sleepTimerActive || false,
    minutes: this._sleepTimerMinutes || 0,
    remaining: 0
  };
};

// Persistencia
QPlay.prototype.setPersist = function(on) {
  this.options.persist = on;
  return on;
};

QPlay.prototype.setResume = function(on) {
  this.options.resume = on;
  return on;
};

QPlay.prototype.getSavedPosition = function(source) {
  if (!this.options.persist) return 0;
  const key = `qplay_pos_${source}`;
  return parseFloat(localStorage.getItem(key)) || 0;
};

QPlay.prototype.clearSavedState = function() {
  Object.keys(localStorage).forEach(key => {
    if (key.startsWith('qplay_')) localStorage.removeItem(key);
  });
  return true;
};

// Visualizador
QPlay.prototype.setVisualizer = function(on) {
  this.options.visualizer = on;
  return on;
};

// ═════════ INSIGNIA ═════════
QPlay.prototype._loadWatermark = function() {
  if (!this.options.watermark) return;
  
  this._watermark = document.createElement('div');
  this._watermark.className = 'qplay-auto-watermark';
  this._watermark.style.cssText = `
    position: absolute;
    top: 12px;
    left: 12px;
    width: ${this.options.watermarkSize}px;
    height: ${this.options.watermarkSize}px;
    pointer-events: none;
    z-index: 4;
  `;
  
  this.container.style.position = 'relative';
  this.container.appendChild(this._watermark);
  
  this._updateWatermark();
  this._startWatermarkClock();
};

QPlay.prototype._updateWatermark = function() {
  if (!this._watermark) return;
  
  const season = this._getWatermarkSeason();
  const svg = QPlay.watermarkArt(season, this.options.watermarkSize, this.options.watermarkArts);
  this._watermark.innerHTML = svg;
  this._watermark.setAttribute('data-season', season);
};

QPlay.prototype._getWatermarkSeason = function() {
  if (this.options.watermarkSeason !== 'auto') return this.options.watermarkSeason;
  
  const now = this._watermarkDate || new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  
  const seasons = this.options.watermarkSeasons || QPlay.watermarkSeasons || ['quail', 'flag', 'spider', 'santa'];
  
  if (month === 5) return seasons[1] || 'flag';
  if (month === 10 && day >= this.options.halloweenFrom) return seasons[2] || 'spider';
  if (month === 12) return seasons[3] || 'santa';
  return seasons[0] || 'quail';
};

QPlay.prototype._startWatermarkClock = function() {
  if (QPlay._watermarkClockStarted) return;
  QPlay._watermarkClockStarted = true;
  
  QPlay._watermarkClock = setInterval(() => {
    document.querySelectorAll('.qplay-auto-watermark').forEach(el => {
      const player = el.closest('.qplay');
      if (player && player.qplay) player.qplay._updateWatermark();
    });
  }, 20000);
  
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      document.querySelectorAll('.qplay-auto-watermark').forEach(el => {
        const player = el.closest('.qplay');
        if (player && player.qplay) player.qplay._updateWatermark();
      });
    }
  });
};

QPlay.prototype.refreshWatermark = function() {
  this._updateWatermark();
  return this._watermark;
};

QPlay.prototype.setWatermark = function(on) {
  this.options.watermark = on;
  if (on && !this._watermark) {
    this._loadWatermark();
  } else if (!on && this._watermark) {
    this._watermark.remove();
    this._watermark = null;
  }
  return on;
};

QPlay.prototype.setWatermarkSeason = function(s) {
  this.options.watermarkSeason = s;
  this._updateWatermark();
  return s;
};

QPlay.prototype.setWatermarkSize = function(px) {
  if (px < 12 || px > 48) throw new Error('QPlay: tamaño debe estar entre 12 y 48');
  this.options.watermarkSize = px;
  if (this._watermark) {
    this._watermark.style.width = px + 'px';
    this._watermark.style.height = px + 'px';
    this._updateWatermark();
  }
  return px;
};

QPlay.prototype.setWatermarkDate = function(d) {
  this._watermarkDate = d ? new Date(d) : null;
  this._updateWatermark();
  return { fecha: this._watermarkDate, temporada: this._getWatermarkSeason() };
};

QPlay.prototype.setHalloweenFrom = function(day) {
  if (day < 1 || day > 31) throw new Error('QPlay: día debe estar entre 1 y 31');
  this.options.halloweenFrom = day;
  this._updateWatermark();
  return day;
};

QPlay.watermarkSeasons = null;

QPlay.watermarkSeasonOf = function(d, from = 25, seasons = null) {
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const s = seasons || QPlay.watermarkSeasons || ['quail', 'flag', 'spider', 'santa'];
  if (month === 5) return s[1] || 'flag';
  if (month === 10 && day >= from) return s[2] || 'spider';
  if (month === 12) return s[3] || 'santa';
  return s[0] || 'quail';
};

QPlay.watermarkArt = function(season, size = 18, customArts = null) {
  const s = size;
  const arts = customArts || QPlay._customWatermarkArts || {
    quail: `<svg viewBox="0 0 32 32" width="${s}" height="${s}"><rect width="32" height="32" rx="7" fill="#0c0908"/><path d="M8 20c0-5 4-7 9-6 5 1 8 4 8 7 0 4-4 6-9 6s-8-2-8-7z" fill="#c69a63"/><circle cx="10" cy="13" r="5" fill="#8a6a45"/><path d="M5 14l4-1v3z" fill="#ffb020"/></svg>`,
    flag: `<svg viewBox="0 0 32 32" width="${s}" height="${s}"><rect width="32" height="32" rx="7" fill="#0c0908"/><rect x="4" y="8" width="24" height="5" fill="#D52B1E"/><rect x="4" y="13" width="24" height="5" fill="#fff"/><rect x="4" y="18" width="24" height="5" fill="#2b6cff"/><circle cx="16" cy="15.5" r="2" fill="#FFD23F"/></svg>`,
    spider: `<svg viewBox="0 0 32 32" width="${s}" height="${s}"><rect width="32" height="32" rx="7" fill="#0c0908"/><line x1="16" y1="4" x2="16" y2="16" stroke="#666" stroke-width="1"/><circle cx="16" cy="18" r="4" fill="#333"/><circle cx="14" cy="17" r="1" fill="#fff"/><circle cx="18" cy="17" r="1" fill="#fff"/></svg>`,
    santa: `<svg viewBox="0 0 32 32" width="${s}" height="${s}"><rect width="32" height="32" rx="7" fill="#0c0908"/><path d="M8 20c0-5 4-7 9-6 5 1 8 4 8 7 0 4-4 6-9 6s-8-2-8-7z" fill="#c69a63"/><circle cx="10" cy="13" r="5" fill="#8a6a45"/><path d="M5 14l4-1v3z" fill="#ffb020"/><path d="M6 7c1-5 6-7 10-3l-1 3z" fill="#ff5a5f"/><circle cx="15" cy="5" r="1.5" fill="#fff"/></svg>`
  };
  return arts[season] || arts[Object.keys(arts)[0]] || `<svg viewBox="0 0 32 32" width="${s}" height="${s}"><rect width="32" height="32" fill="#0c0908"/></svg>`;
};

QPlay.registerWatermarkArt = function(season, svg) {
  QPlay._customWatermarkArts = QPlay._customWatermarkArts || {};
  QPlay._customWatermarkArts[season] = svg;
};

// ═════════ VOZ ═════════
QPlay.prototype._loadVoice = function() {
  this.voice = new QPlayVoice(this);
};

function QPlayVoice(player) {
  this.player = player;
  this.isListening = false;
  this._fatal = false;
  this._lastIdx = -1;
  this._onceT = 0;
  this._restartT = 0;
  this.history = [];
  this.fuzzy = 2;
  this.useLegacy = true;
  
  // FIX Bug 1: valores por defecto mínimos
  this.wakeWords = player.options.wakeWords || ['remanso'];
  this.commands = player.options.voiceCommands || [
    { phrases: ['reproducir', 'play', 'dale'], command: 'play' },
    { phrases: ['pausa', 'pausar', 'pause', 'stop'], command: 'pause' },
    { phrases: ['siguiente', 'next', 'salta'], command: 'next' },
    { phrases: ['anterior', 'previous', 'previa'], command: 'previous' },
    { phrases: ['silencio', 'mute'], command: 'mute' },
    { phrases: ['volumen'], command: 'volume' },
    { phrases: ['velocidad', 'speed'], command: 'speed' },
    { phrases: ['pantalla completa', 'fullscreen'], command: 'fullscreen' }
  ];
  
  this._build();
}

QPlayVoice.prototype._build = function() {
  const SpeechRecognition = global.SpeechRecognition || global.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    this.recognition = null;
    return;
  }
  
  this.recognition = new SpeechRecognition();
  this.recognition.continuous = true;
  this.recognition.interimResults = true;
  this.recognition.lang = this.player.options.voiceLang || (this.player.options.uiLang === 'es' ? 'es-ES' : 'en-US');
  
  this.recognition.onresult = (e) => {
    const last = e.results[e.results.length - 1];
    const transcript = last[0].transcript.toLowerCase();
    const confidence = last[0].confidence;
    const alternatives = Array.from(last).map(a => a.transcript);
    
    this.history.push({ transcript, alternatives, confidence, time: Date.now() });
    if (this.history.length > 40) this.history.shift();
    
    this.player._emit('voice:transcript', { transcript, alternatives, confidence });
    
    if (last.isFinal) {
      this._processCommand(transcript);
    }
  };
  
  this.recognition.onerror = (e) => {
    this.player._emit('voice:error', { error: e.error, message: e.message });
    if (e.error === 'not-allowed') this._fatal = true;
  };
  
  this.recognition.onend = () => {
    if (!this.isListening || this._fatal) return;
    clearTimeout(this._restartT);
    this._restartT = setTimeout(() => {
      if (!this.isListening || this._fatal) return;
      try { this.recognition.start(); } catch(_) {}
    }, 350);
  };
};

QPlayVoice.prototype.start = function() {
  if (!this.recognition) return false;
  if (this.isListening) return true;
  
  this._fatal = false;
  this.isListening = true;
  this._lastIdx = -1;
  
  try { this.recognition.start(); } catch(_) {}
  this.player._emit('voice:listening', { active: true });
  return true;
};

QPlayVoice.prototype.stop = function() {
  if (!this.recognition) return;
  this.isListening = false;
  clearTimeout(this._restartT);
  try { this.recognition.stop(); } catch(_) {}
  this.player._emit('voice:listening', { active: false });
};

QPlayVoice.prototype.toggle = function() {
  return this.isListening ? this.stop() : this.start();
};

QPlayVoice.prototype.once = function(ms = 6000) {
  if (!this.isSupported()) return false;
  const was = this.isListening;
  if (!this.start()) return false;
  clearTimeout(this._onceT);
  if (!was) this._onceT = setTimeout(() => this.stop(), Math.max(1500, ms));
  return true;
};

QPlayVoice.prototype.isSupported = function() {
  return !!this.recognition;
};

QPlayVoice.prototype.parse = function(raw, wake) {
  let t = this._normalize(raw);
  
  // FIX Bug 10: validar wake no vacío
  if (wake && wake.length > 0) {
    const i = t.indexOf(wake);
    if (i >= 0) t = t.slice(i + wake.length).trim();
  } else {
    const w = this.wakeWords.find(x => t.includes(x));
    if (w) t = t.slice(t.indexOf(w) + w.length).trim();
  }
  
  // FIX Bug 4: prefijos configurables
  const prefixes = this.player.options.voicePrefixes || ['oye', 'hey', 'ok', 'che', 'por favor', 'please'];
  const prefixPattern = new RegExp('^(' + prefixes.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\s+', 'i');
  t = t.replace(prefixPattern, '').trim();
  
  if (!t) {
    this.player._emit('voice:unknown', { transcript: this._normalize(raw) });
    return null;
  }
  
  return this._matchCommand(t);
};

QPlayVoice.prototype._normalize = function(s) {
  return s.toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

QPlayVoice.prototype._matchCommand = function(text) {
  for (const cmd of this.commands) {
    for (const phrase of cmd.phrases) {
      if (text.includes(phrase)) {
        const num = text.match(/(\d+\.?\d*)/);
        const value = num ? parseFloat(num[1]) : null;
        
        this.player._emit('voice:detected', {
          transcript: text,
          wakeWord: phrase,
          exact: text === phrase,
          confidence: 1
        });
        
        this.player._emit('voice:command', { phrase, command: cmd.command, transcript: text });
        
        return { command: cmd.command, value, phrase };
      }
    }
  }
  
  this.player._emit('voice:unknown', { transcript: text });
  return null;
};

QPlayVoice.prototype.setLanguage = function(lang) {
  if (this.recognition) {
    this.recognition.lang = lang;
  }
  return lang;
};

QPlayVoice.prototype.clarity = function(level) {
  this._clarity = level;
  return level;
};

QPlayVoice.prototype.setWakeWord = function(word) {
  this.wakeWords = [this._normalize(word)];
  return word;
};

QPlayVoice.prototype.addWakeWord = function(word) {
  this.wakeWords.push(this._normalize(word));
  return this.wakeWords;
};

QPlayVoice.prototype.addCommand = function(phrase, command) {
  this.commands.push({ phrases: [this._normalize(phrase)], command });
  return this.commands;
};

QPlayVoice.prototype.warmup = async function() {
  if (!this.recognition) return false;
  try {
    await navigator.mediaDevices.getUserMedia({ audio: true });
    return true;
  } catch(e) {
    return false;
  }
};

QPlayVoice.prototype.dispose = function() {
  this.stop();
  if (this.recognition) {
    this.recognition.onresult = null;
    this.recognition.onerror = null;
    this.recognition.onend = null;
    this.recognition.onstart = null;
    this.recognition = null;
  }
};

// ═════════ UI CLÁSICA REDISEÑADA ═════════
QPlay.prototype._loadUI = function() {
  if (this.options.ui === false || this.options.ui === 'native') return;
  this.enableUI();
};

QPlay.prototype.enableUI = function(opts = {}) {
  this.ui = new QPlayUI(this, opts);
  this._emit('uienabled', {});
  return this;
};

QPlay.prototype.disableUI = function() {
  if (this.ui) {
    this.ui.destroy();
    this.ui = null;
  }
  this._emit('uidisabled', {});
  return true;
};

function QPlayUI(player, opts) {
  this.player = player;
  this.opts = opts;
  this._build();
  this._bind();
  this._updateTime();
}

QPlayUI.prototype._build = function() {
  const p = this.player;
  const accent = p.options.uiAccent || '#00f2fe';
  
  this.el = document.createElement('div');
  this.el.className = 'qplay-ui';
  this.el.style.cssText = `
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    background: linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.7) 70%, transparent 100%);
    padding: 40px 16px 12px;
    color: #fff;
    font-family: system-ui, -apple-system, sans-serif;
    font-size: 13px;
    z-index: 5;
    transition: opacity 0.3s;
  `;
  
  // Barra de progreso
  this.progressWrap = document.createElement('div');
  this.progressWrap.style.cssText = `
    width: 100%;
    height: 4px;
    background: rgba(255,255,255,0.2);
    border-radius: 2px;
    cursor: pointer;
    margin-bottom: 10px;
    position: relative;
  `;
  this.progressFill = document.createElement('div');
  this.progressFill.style.cssText = `
    height: 100%;
    background: ${accent};
    border-radius: 2px;
    width: 0%;
    transition: width 0.1s;
  `;
  this.progressWrap.appendChild(this.progressFill);
  this.el.appendChild(this.progressWrap);
  
  // Fila de controles
  const row = document.createElement('div');
  row.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  `;
  
  // Controles izquierda
  const left = document.createElement('div');
  left.style.cssText = `
    display: flex;
    align-items: center;
    gap: 8px;
  `;
  
  // Botones con SVG
  const btnStyle = `
    background: none;
    border: none;
    color: #fff;
    cursor: pointer;
    padding: 6px;
    border-radius: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.15s;
  `;
  
  // Anterior
  this.btnPrev = document.createElement('button');
  this.btnPrev.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/></svg>';
  this.btnPrev.style.cssText = btnStyle;
  this.btnPrev.title = 'Anterior';
  
  // Play/Pausa (triángulo clásico)
  this.btnPlay = document.createElement('button');
  this.btnPlay.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
  this.btnPlay.style.cssText = btnStyle + 'background: ' + accent + '; color: #000; padding: 8px; border-radius: 50%; margin: 0 4px;';
  this.btnPlay.title = 'Reproducir';
  
  // Siguiente
  this.btnNext = document.createElement('button');
  this.btnNext.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>';
  this.btnNext.style.cssText = btnStyle;
  this.btnNext.title = 'Siguiente';
  
  // Stop
  this.btnStop = document.createElement('button');
  this.btnStop.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h12v12H6z"/></svg>';
  this.btnStop.style.cssText = btnStyle;
  this.btnStop.title = 'Detener';
  
  left.appendChild(this.btnPrev);
  left.appendChild(this.btnPlay);
  left.appendChild(this.btnNext);
  left.appendChild(this.btnStop);
  
  // Tiempo
  this.timeLabel = document.createElement('span');
  this.timeLabel.style.cssText = 'color: #ccc; font-variant-numeric: tabular-nums; margin-left: 8px; font-size: 12px;';
  this.timeLabel.textContent = '0:00 / 0:00';
  left.appendChild(this.timeLabel);
  
  // Controles derecha
  const right = document.createElement('div');
  right.style.cssText = 'display: flex; align-items: center; gap: 8px;';
  
  // Volumen
  this.btnVol = document.createElement('button');
  this.btnVol.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/></svg>';
  this.btnVol.style.cssText = btnStyle;
  this.btnVol.title = 'Volumen';
  
  this.volSlider = document.createElement('input');
  this.volSlider.type = 'range';
  this.volSlider.min = '0';
  this.volSlider.max = '100';
  this.volSlider.value = '100';
  this.volSlider.style.cssText = `
    width: 80px;
    accent-color: ${accent};
    cursor: pointer;
  `;
  
  // PiP
  this.btnPip = document.createElement('button');
  this.btnPip.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z"/></svg>';
  this.btnPip.style.cssText = btnStyle;
  this.btnPip.title = 'Picture in Picture';
  
  // Fullscreen
  this.btnFs = document.createElement('button');
  this.btnFs.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>';
  this.btnFs.style.cssText = btnStyle;
  this.btnFs.title = 'Pantalla completa';
  
  right.appendChild(this.btnVol);
  right.appendChild(this.volSlider);
  right.appendChild(this.btnPip);
  right.appendChild(this.btnFs);
  
  row.appendChild(left);
  row.appendChild(right);
  this.el.appendChild(row);
  
  p.container.appendChild(this.el);
};

QPlayUI.prototype._bind = function() {
  const p = this.player;
  
  this.btnPlay.addEventListener('click', () => {
    if (p.activeElement.paused) {
      p.play();
      this.btnPlay.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
      this.btnPlay.title = 'Pausar';
    } else {
      p.pause();
      this.btnPlay.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
      this.btnPlay.title = 'Reproducir';
    }
  });
  
  this.btnStop.addEventListener('click', () => {
    p.stop();
    this.btnPlay.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
  });
  
  this.btnPrev.addEventListener('click', () => p.previous().catch(() => {}));
  this.btnNext.addEventListener('click', () => p.next().catch(() => {}));
  
  this.btnPip.addEventListener('click', () => p.togglePiP());
  this.btnFs.addEventListener('click', () => p.toggleFullscreen());
  
  this.btnVol.addEventListener('click', () => {
    p.activeElement.muted = !p.activeElement.muted;
    this.volSlider.value = p.activeElement.muted ? 0 : p.activeElement.volume * 100;
  });
  
  this.volSlider.addEventListener('input', (e) => {
    p.activeElement.volume = e.target.value / 100;
    p.activeElement.muted = false;
  });
  
  this.progressWrap.addEventListener('click', (e) => {
    if (!p.activeElement.duration) return;
    const rect = this.progressWrap.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    p.seek(ratio * p.activeElement.duration);
  });
  
  p.on('play', () => {
    this.btnPlay.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
  });
  
  p.on('pause', () => {
    this.btnPlay.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
  });
  
  p.on('timeupdate', () => this._updateTime());
};

QPlayUI.prototype._updateTime = function() {
  const el = this.player.activeElement;
  if (!el || !el.duration) return;
  
  const cur = this._fmt(el.currentTime);
  const dur = this._fmt(el.duration);
  this.timeLabel.textContent = `${cur} / ${dur}`;
  
  const pct = (el.currentTime / el.duration) * 100;
  this.progressFill.style.width = pct + '%';
};

QPlayUI.prototype._fmt = function(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
};

QPlayUI.prototype.destroy = function() {
  if (this.el) this.el.remove();
};

// ═════════ EVENTOS ═════════
QPlay.prototype.on = function(event, fn) {
  if (!this._listeners[event]) this._listeners[event] = [];
  this._listeners[event].push(fn);
  return () => this.off(event, fn);
};

QPlay.prototype.off = function(event, fn) {
  if (!this._listeners[event]) return;
  this._listeners[event] = this._listeners[event].filter(f => f !== fn);
};

QPlay.prototype._emit = function(event, data) {
  if (!this._listeners[event]) return;
  this._listeners[event].forEach(fn => {
    try { fn(data); } catch(e) { console.error(e); }
  });
};

// ═════════ CICLO DE VIDA ═════════
QPlay.prototype.destroy = function() {
  this.isDestroyed = true;
  
  // FIX Bug 8: limpiar listeners del mediaElement
  if (this._mediaListeners) {
    this._mediaListeners.forEach(({ event, handler }) => {
      this.mediaElement.removeEventListener(event, handler);
    });
    this._mediaListeners = [];
  }
  
  this.stop();
  if (this.ui) this.ui.destroy();
  if (this.voice) this.voice.dispose();
  if (this._watermark) this._watermark.remove();
  
  // FIX Bug 9: limpiar intervalo de watermark
  if (QPlay._watermarkClock) {
    clearInterval(QPlay._watermarkClock);
    QPlay._watermarkClock = null;
    QPlay._watermarkClockStarted = false;
  }
  
  this.container.innerHTML = '';
};

// ═════════ EXPORTAR ═════════
if (typeof module !== 'undefined' && module.exports) {
  module.exports = QPlay;
} else {
  global.QPlay = QPlay;
}

})(typeof window !== 'undefined' ? window : globalThis);
