/**
 * QPlay Ads Plugin v1.0
 * Plugin de anuncios para QPlay.js
 * Requiere: qplay.mfull.js + qplay-vast.js
 * 
 * Uso:
 *   const player = new QPlay('#player', { src: 'video.mp4' });
 *   await player.ads.request('https://adserver.com/vast.xml');
 * 
 * © Quail Software 2027 · MIT
 */
(function(global) {
'use strict';

if (!global.QPlay) {
  console.error('[QPlay Ads] QPlay.js no está cargado.');
  return;
}

if (!global.QPlayVAST) {
  console.error('[QPlay Ads] qplay-vast.js no está cargado.');
  return;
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
      companionSlot: null
    };
    this._originalSrc = null;
    this._originalTime = 0;
    this._quartiles = { 25: false, 50: false, 75: false, 100: false };
    this._skipTimeout = null;
    this._progressInterval = null;
  }

  /**
   * Configura opciones del plugin
   */
  configure(opts) {
    Object.assign(this.config, opts);
    return this.config;
  }

  /**
   * Carga y reproduce un anuncio VAST
   * @param {string} vastUrl - URL del XML VAST
   * @param {string} type - 'pre-roll' | 'post-roll'
   */
  async request(vastUrl, type = 'pre-roll') {
    if (!this.enabled) return null;

    try {
      // Cargar XML VAST con timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

      const response = await fetch(vastUrl, {
        method: 'GET',
        headers: { 'Accept': 'application/xml, text/xml' },
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const xml = await response.text();

      // Parsear VAST
      const ad = QPlayVAST.parse(xml);

      // Disparar evento de impresión
      if (ad.tracking.impression) {
        this._fireTracking(ad.tracking.impression);
        this.player._emit('ads:impression', { type, trackingUrls: [ad.tracking.impression] });
      }

      // Guardar estado actual
      this._originalSrc = this.player.activeElement?.src || this.player.playlist[this.player.currentIndex];
      this._originalTime = this.player.activeElement?.currentTime || 0;

      // Reproducir anuncio
      this.current = { ...ad, type };
      this.isRunning = true;
      this._quartiles = { 25: false, 50: false, 75: false, 100: false };

      this.player._emit('ads:start', { type });

      // Cargar anuncio en el reproductor
      await this.player.load(ad.mediaUrl, ad.mediaType);

      // Configurar skip
      if (ad.skipoffset > 0) {
        this._setupSkip(ad.skipoffset);
      }

      // Monitorear progreso
      this._monitorProgress(ad.duration, type);

      return ad;
    } catch (err) {
      this.player._emit('ads:error', { type, code: 'LOAD_FAILED', message: err.message });
      
      if (this.config.fallback === 'error') {
        throw err;
      }
      
      // Si fallback es 'continue' o 'pause', continuar con el contenido
      if (this.config.fallback === 'pause') {
        this.player.pause();
      }
      
      return null;
    }
  }

  /**
   * Desactiva anuncios (usuarios premium)
   */
  disable() {
    this.enabled = false;
    this.player._emit('ads:disabled');
  }

  /**
   * Reactiva anuncios
   */
  enable() {
    this.enabled = true;
    this.player._emit('ads:enabled');
  }

  /**
   * Salta el anuncio actual (si es skippable)
   */
  skip() {
    if (!this.isRunning || !this.current) return false;
    
    const watched = this.player.activeElement?.currentTime || 0;
    this.player._emit('ads:skip', { type: this.current.type, watched });
    
    this._cleanup();
    this._resumeContent();
    return true;
  }

  /**
   * Info del anuncio activo
   */
  getCurrent() {
    return this.current;
  }

  /**
   * Hay anuncio reproduciéndose
   */
  isRunning() {
    return this.isRunning;
  }

  /**
   * Limpia el plugin
   */
  destroy() {
    this._cleanup();
    this.current = null;
    this.enabled = true;
  }

  // ═════════ Métodos privados ═════════

  _fireTracking(url) {
    try {
      const img = new Image();
      img.src = url;
    } catch (_) {}
  }

  _setupSkip(skipoffset) {
    const el = this.player.activeElement;
    if (!el) return;

    const checkSkip = () => {
      if (el.currentTime >= skipoffset) {
        this.player._emit('ads:skippable', { type: this.current.type });
      } else {
        requestAnimationFrame(checkSkip);
      }
    };
    checkSkip();
  }

  _monitorProgress(duration, type) {
    const el = this.player.activeElement;
    if (!el) return;

    const checkQuartiles = () => {
      if (!this.isRunning) return;
      
      const progress = (el.currentTime / duration) * 100;
      
      [25, 50, 75, 100].forEach(q => {
        if (progress >= q && !this._quartiles[q]) {
          this._quartiles[q] = true;
          this.player._emit('ads:quartile', { type, quartile: q });
          
          // Fire tracking
          const trackingKey = q === 100 ? 'complete' : `progress-${q}%`;
          if (this.current.tracking[trackingKey]) {
            this._fireTracking(this.current.tracking[trackingKey]);
          }
        }
      });

      if (progress < 100) {
        requestAnimationFrame(checkQuartiles);
      }
    };
    checkQuartiles();

    // Cuando termine el anuncio
    el.addEventListener('ended', () => {
      if (this.isRunning && this.current) {
        this.player._emit('ads:end', { type: this.current.type, duration });
        this._cleanup();
        this._resumeContent();
      }
    }, { once: true });
  }

  _cleanup() {
    this.isRunning = false;
    clearTimeout(this._skipTimeout);
    cancelAnimationFrame(this._progressInterval);
  }

  _resumeContent() {
    if (this._originalSrc) {
      this.player.load(this._originalSrc).then(() => {
        if (this._originalTime > 0) {
          this.player.seek(this._originalTime);
        }
        this.player.play();
      }).catch(() => {});
    }
    this._originalSrc = null;
    this._originalTime = 0;
    this.current = null;
  }
}

// Enganchar al prototipo de QPlay
Object.defineProperty(QPlay.prototype, 'ads', {
  configurable: true,
  get() {
    if (!this._ads) {
      this._ads = new QPlayAds(this);
    }
    return this._ads;
  }
});

// Limpiar al destruir
const origDestroy = QPlay.prototype.destroy;
QPlay.prototype.destroy = function() {
  if (this._ads) this._ads.destroy();
  return origDestroy.call(this);
};

})(typeof window !== 'undefined' ? window : globalThis);
