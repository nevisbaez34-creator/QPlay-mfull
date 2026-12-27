/**
 * QPlay Ads Plugin v1.2
 * Plugin de anuncios VAST para QPlay.js
 * Parser VAST nativo integrado.
 * 
 * © 2027 Quail Software · MIT
 */
(function(global) {
'use strict';

if (!global.QPlay) {
  console.error('[QPlay Ads] QPlay.js no está cargado.');
  return;
}

class QPlayVAST {
  static parse(xml, mediaPriority = null) {
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const parseError = doc.querySelector('parsererror');
    if (parseError) throw new Error('XML inválido: ' + parseError.textContent);

    const vast = doc.querySelector('VAST');
    if (!vast) throw new Error('VAST no válido');

    const ad = vast.querySelector('Ad');
    if (!ad) throw new Error('No hay anuncios en el VAST');

    const inline = ad.querySelector('InLine');
    if (inline) return this._parseInline(inline, mediaPriority);

    const wrapper = ad.querySelector('Wrapper');
    if (wrapper) {
      const redirectUrl = wrapper.querySelector('VASTAdTagURI')?.textContent?.trim();
      if (redirectUrl) throw new Error('WRAPPER_REDIRECT:' + redirectUrl);
    }

    throw new Error('No hay InLine ni Wrapper válido en el VAST');
  }

  static _parseInline(inline, mediaPriority = null) {
    const title = inline.querySelector('AdTitle')?.textContent || '';
    const description = inline.querySelector('Description')?.textContent || '';
    const advertiser = inline.querySelector('Advertiser')?.textContent || '';

    const creatives = [
      ...inline.querySelectorAll('Creative'),
      ...inline.querySelectorAll('Creatives Creative')
    ];

    const linear = creatives.find(c => c.querySelector('Linear'));
    if (!linear) throw new Error('Solo se soporta Linear');

    const linearEl = linear.querySelector('Linear');
    const duration = this.parseDuration(linearEl.querySelector('Duration')?.textContent);
    const skipoffset = this.parseDuration(linearEl.querySelector('SkipOffset')?.textContent);

    const mediaFiles = [...linearEl.querySelectorAll('MediaFile')];
    const mediaFile = this.selectBestMedia(mediaFiles, mediaPriority);
    if (!mediaFile) throw new Error('No hay MediaFile compatible');

    const mediaUrl = mediaFile.textContent.trim();
    const mediaType = mediaFile.getAttribute('type') || 'video/mp4';

    const trackingEvents = [
      ...linearEl.querySelectorAll('TrackingEvents Tracking'),
      ...linearEl.querySelectorAll('Tracking')
    ];
    const tracking = {};
    trackingEvents.forEach(t => {
      const event = t.getAttribute('event');
      if (event) tracking[event] = t.textContent.trim();
    });

    const clickThrough = linearEl.querySelector('ClickThrough')?.textContent?.trim();

    return {
      title, description, advertiser, duration, skipoffset,
      mediaUrl, mediaType, tracking, clickThrough
    };
  }

  static parseDuration(str) {
    if (!str) return 0;
    const parts = str.split(':');
    if (parts.length !== 3) return 0;
    const h = parseInt(parts[0], 10) || 0;
    const m = parseInt(parts[1], 10) || 0;
    const s = parseFloat(parts[2]) || 0;
    return h * 3600 + m * 60 + s;
  }

  static selectBestMedia(mediaFiles, priority = null) {
    const mediaPriority = priority || QPlayAds.defaultMediaPriority || [];
    for (const type of mediaPriority) {
      const found = mediaFiles.find(m => m.getAttribute('type') === type);
      if (found) return found;
    }
    return mediaFiles[0] || null;
  }
}

class QPlayAds {
  constructor(player) {
    this.player = player;
    this.enabled = true;
    this.current = null;
    this.isRunning = false;
    this.config = {
      skipAfter: 5,
      timeout: 10000,
      fallback: 'continue',
      companionSlot: null,
      mediaPriority: null
    };
    this._originalSrc = null;
    this._originalTime = 0;
    this._quartiles = { 25: false, 50: false, 75: false, 100: false };
    this._skipTimeout = null;
    this._skipRaf = null;
    this._progressRaf = null;
  }

  configure(opts) {
    Object.assign(this.config, opts);
    return this.config;
  }

  async request(vastUrl, type = 'pre-roll') {
    if (!this.enabled) return null;

    try {
      const xml = await this._fetchVAST(vastUrl);
      let ad;

      let attempts = 0;
      let currentXml = xml;
      while (attempts < 3) {
        try {
          ad = QPlayVAST.parse(currentXml, this.config.mediaPriority);
          break;
        } catch (err) {
          if (err.message.startsWith('WRAPPER_REDIRECT:')) {
            attempts++;
            currentXml = await this._fetchVAST(err.message.split(':')[1]);
          } else {
            throw err;
          }
        }
      }

      if (!ad) throw new Error('No se pudo resolver el VAST tras ' + attempts + ' redirecciones');

      if (ad.tracking.impression) {
        this._fireTracking(ad.tracking.impression);
        this.player._emit('ads:impression', { type, trackingUrls: [ad.tracking.impression] });
      }

      this._originalSrc = this.player.activeElement?.src || this.player.playlist[this.player.currentIndex];
      this._originalTime = this.player.activeElement?.currentTime || 0;

      this.current = { ...ad, type };
      this.isRunning = true;
      this._quartiles = { 25: false, 50: false, 75: false, 100: false };

      this.player._emit('ads:start', { type });
      await this.player.load(ad.mediaUrl, ad.mediaType);

      if (ad.skipoffset > 0) this._setupSkip(ad.skipoffset);
      this._monitorProgress(ad.duration, type);

      return ad;
    } catch (err) {
      this.player._emit('ads:error', { type, code: 'LOAD_FAILED', message: err.message });
      if (this.config.fallback === 'error') throw err;
      if (this.config.fallback === 'pause') this.player.pause();
      return null;
    }
  }

  disable() {
    this.enabled = false;
    this.player._emit('ads:disabled');
  }

  enable() {
    this.enabled = true;
    this.player._emit('ads:enabled');
  }

  skip() {
    if (!this.isRunning || !this.current) return false;
    const watched = this.player.activeElement?.currentTime || 0;
    this.player._emit('ads:skip', { type: this.current.type, watched });
    this._cleanup();
    this._resumeContent();
    return true;
  }

  getCurrent() {
    return this.current;
  }

  isRunning() {
    return this.isRunning;
  }

  destroy() {
    this._cleanup();
    this.current = null;
    this.enabled = true;
  }

  _fireTracking(url) {
    try {
      const img = new Image();
      img.src = url;
    } catch (_) {}
  }

  // FIX Bug 5: rAF con cancelación
  _setupSkip(skipoffset) {
    const el = this.player.activeElement;
    if (!el) return;

    const checkSkip = () => {
      if (!this.isRunning || !this.current) return;
      if (el.currentTime >= skipoffset) {
        this.player._emit('ads:skippable', { type: this.current.type });
      } else {
        this._skipRaf = requestAnimationFrame(checkSkip);
      }
    };
    checkSkip();
  }

  _monitorProgress(duration, type) {
    const el = this.player.activeElement;
    if (!el) return;

    const checkQuartiles = () => {
      if (!this.isRunning || !this.current) return;
      const progress = (el.currentTime / duration) * 100;

      [25, 50, 75, 100].forEach(q => {
        if (progress >= q && !this._quartiles[q]) {
          this._quartiles[q] = true;
          this.player._emit('ads:quartile', { type, quartile: q });
          const trackingKey = q === 100 ? 'complete' : `progress-${q}%`;
          if (this.current.tracking[trackingKey]) {
            this._fireTracking(this.current.tracking[trackingKey]);
          }
        }
      });

      if (progress < 100) {
        this._progressRaf = requestAnimationFrame(checkQuartiles);
      }
    };
    checkQuartiles();

    el.addEventListener('ended', () => {
      if (this.isRunning && this.current) {
        this.player._emit('ads:end', { type: this.current.type, duration });
        this._cleanup();
        this._resumeContent();
      }
    }, { once: true });
  }

  // FIX Bug 5: cancelar rAFs
  _cleanup() {
    this.isRunning = false;
    clearTimeout(this._skipTimeout);
    cancelAnimationFrame(this._skipRaf);
    cancelAnimationFrame(this._progressRaf);
    this._skipRaf = null;
    this._progressRaf = null;
  }

  // FIX Bug 6: validar _originalSrc
  _resumeContent() {
    if (this._originalSrc && typeof this._originalSrc === 'string' && this._originalSrc.length > 0) {
      this.player.load(this._originalSrc).then(() => {
        if (this._originalTime > 0) this.player.seek(this._originalTime);
        this.player.play().catch(() => {});
      }).catch(() => {});
    }
    this._originalSrc = null;
    this._originalTime = 0;
    this.current = null;
  }

  async _fetchVAST(url) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Accept': 'application/xml, text/xml' },
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

QPlayAds.defaultMediaPriority = null;

Object.defineProperty(QPlay.prototype, 'ads', {
  configurable: true,
  get() {
    if (!this._ads) this._ads = new QPlayAds(this);
    return this._ads;
  }
});

const origDestroy = QPlay.prototype.destroy;
QPlay.prototype.destroy = function() {
  if (this._ads) this._ads.destroy();
  return origDestroy.call(this);
};

})(typeof window !== 'undefined' ? window : globalThis);
