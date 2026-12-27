/**
 * QPlay.js 8.6.0
 * Reproductor multimedia universal con detección dinámica de formatos,
 * voz «Remanso», insignia estacional y cola editable.
 * 
 * Un archivo. Cero dependencias obligatorias. Licencia MIT.
 * 
 * © 2026 Quail Software · Calidad paraguaya 🇵🇾
 */
(function(global) {
'use strict';

QPlay.version = '8.6.0';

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
    uiAccent: '#0a84ff',
    uiLabels: {},
    btReconnect: true,
    wakeWords: null,
    voiceCommands: null,
    watermarkSeasons: null
  }, options);
  
  this.playlist = [];
  this.currentIndex = -1;
  this.activeElement = null;
  this.isDestroyed = false;
  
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
  this.mediaElement.controls = this.options.controls;
  this.mediaElement.crossOrigin = this.options.crossOrigin;
  this.mediaElement.muted = this.options.muted;
  this.mediaElement.loop = this.options.loop;
  
  this.container.appendChild(this.mediaElement);
  this.activeElement = this.mediaElement;
};

QPlay.prototype._setupEventListeners = function() {
  this._listeners = {};
  
  const events = ['play', 'pause', 'ended', 'timeupdate', 'loadedmetadata', 'error'];
  events.forEach(event => {
    this.mediaElement.addEventListener(event, (e) => {
      this._emit(event, e);
    });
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
    if (source.match(/\.(jpg|jpeg|png|gif|webp|avif|svg)$/i)) return { category: 'image', mime: 'image/' + source.split('.').pop() };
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

QPlay.prototype.play = function() {
  return this.activeElement.play();
};

QPlay.prototype.pause = function() {
  this.activeElement.pause();
};

QPlay.prototype.stop = function() {
  this.activeElement.pause();
  this.activeElement.currentTime = 0;
};

QPlay.prototype.seek = function(t) {
  this.activeElement.currentTime = t;
};

QPlay.prototype.forward = function(s = 10) {
  this.activeElement.currentTime += s;
};

QPlay.prototype.rewind = function(s = 10) {
  this.activeElement.currentTime -= s;
};

QPlay.prototype.setVolume = function(v) {
  if (v < 0 || v > 1) throw new Error('QPlay: volumen debe estar entre 0 y 1');
  this.activeElement.volume = v;
};

QPlay.prototype.toggleMute = function() {
  this.activeElement.muted = !this.activeElement.muted;
  return this.activeElement.muted;
};

QPlay.prototype.setPlaybackRate = function(r) {
  if (r <= 0) throw new Error('QPlay: velocidad debe ser mayor a 0');
  this.activeElement.playbackRate = r;
};

QPlay.prototype.linkPitchAndSpeed = function(bool) {
  this.activeElement.preservesPitch = !bool;
};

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

QPlay.prototype.setVisualizer = function(on) {
  this.options.visualizer = on;
  return on;
};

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
  const svg = QPlay.watermarkArt(season, this.options.watermarkSize);
  this._watermark.innerHTML = svg;
  this._watermark.setAttribute('data-season', season);
};

QPlay.prototype._getWatermarkSeason = function() {
  if (this.options.watermarkSeason !== 'auto') return this.options.watermarkSeason;
  
  const now = this._watermarkDate || new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();
  
  const seasons = this.options.watermarkSeasons || QPlay.watermarkSeasons;
  
  if (month === 5) return seasons[1] || 'flag';
  if (month === 10 && day >= this.options.halloweenFrom) return seasons[2] || 'spider';
  if (month === 12) return seasons[3] || 'santa';
  return seasons[0] || 'quail';
};

QPlay.prototype._startWatermarkClock = function() {
  if (QPlay._watermarkClockStarted) return;
  QPlay._watermarkClockStarted = true;
  
  setInterval(() => {
    document.querySelectorAll('.qplay-auto-watermark').forEach(el => {
      const player = el.closest('.qplay');
      if (player && player.qplay) {
        player.qplay._updateWatermark();
      }
    });
  }, 20000);
  
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      document.querySelectorAll('.qplay-auto-watermark').forEach(el => {
        const player = el.closest('.qplay');
        if (player && player.qplay) {
          player.qplay._updateWatermark();
        }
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

QPlay.watermarkArt = function(season, size = 18) {
  const s = size;
  const arts = {
    quail: `<svg viewBox="0 0 32 32" width="${s}" height="${s}"><rect width="32" height="32" rx="7" fill="#0c0908"/><path d="M8 20c0-5 4-7 9-6 5 1 8 4 8 7 0 4-4 6-9 6s-8-2-8-7z" fill="#c69a63"/><circle cx="10" cy="13" r="5" fill="#8a6a45"/><path d="M5 14l4-1v3z" fill="#ffb020"/></svg>`,
    flag: `<svg viewBox="0 0 32 32" width="${s}" height="${s}"><rect width="32" height="32" rx="7" fill="#0c0908"/><rect x="4" y="8" width="24" height="5" fill="#D52B1E"/><rect x="4" y="13" width="24" height="5" fill="#fff"/><rect x="4" y="18" width="24" height="5" fill="#2b6cff"/><circle cx="16" cy="15.5" r="2" fill="#FFD23F"/></svg>`,
    spider: `<svg viewBox="0 0 32 32" width="${s}" height="${s}"><rect width="32" height="32" rx="7" fill="#0c0908"/><line x1="16" y1="4" x2="16" y2="16" stroke="#666" stroke-width="1"/><circle cx="16" cy="18" r="4" fill="#333"/><circle cx="14" cy="17" r="1" fill="#fff"/><circle cx="18" cy="17" r="1" fill="#fff"/></svg>`,
    santa: `<svg viewBox="0 0 32 32" width="${s}" height="${s}"><rect width="32" height="32" rx="7" fill="#0c0908"/><path d="M8 20c0-5 4-7 9-6 5 1 8 4 8 7 0 4-4 6-9 6s-8-2-8-7z" fill="#c69a63"/><circle cx="10" cy="13" r="5" fill="#8a6a45"/><path d="M5 14l4-1v3z" fill="#ffb020"/><path d="M6 7c1-5 6-7 10-3l-1 3z" fill="#ff5a5f"/><circle cx="15" cy="5" r="1.5" fill="#fff"/></svg>`
  };
  return arts[season] || arts.quail;
};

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
  
  this.wakeWords = player.options.wakeWords || [];
  this.commands = player.options.voiceCommands || [];
  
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
  this.recognition.lang = this.player.options.voiceLang || this.player.options.uiLang === 'es' ? 'es-ES' : 'en-US';
  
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
  
  if (wake) {
    const i = t.indexOf(wake);
    if (i >= 0) t = t.slice(i + wake.length).trim();
  } else {
    const w = this.wakeWords.find(x => t.includes(x));
    if (w) t = t.slice(t.indexOf(w) + w.length).trim();
  }
  
  t = t.replace(/^(oye|hey|ok|che|por favor|please)\s+/, '').trim();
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
}

QPlayUI.prototype.destroy = function() {};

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

QPlay.prototype.destroy = function() {
  this.isDestroyed = true;
  this.stop();
  if (this.ui) this.ui.destroy();
  if (this.voice) this.voice.dispose();
  if (this._watermark) this._watermark.remove();
  this.container.innerHTML = '';
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = QPlay;
} else {
  global.QPlay = QPlay;
}

})(typeof window !== 'undefined' ? window : globalThis);
