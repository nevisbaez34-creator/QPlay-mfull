/**
 * QPlay IMA Plugin v1.0
 * Integración con Google IMA SDK para QPlay.js
 * Requiere: qplay.mfull.js + qplay-vast.js + qplay-ads.js + ima3.js
 * 
 * Uso:
 *   <script src="https://imasdk.googleapis.com/js/sdkloader/ima3.js"></script>
 *   <script src="qplay-ima.js"></script>
 *   <script>
 *     const player = new QPlay('#player', { src: 'video.mp4' });
 *     await player.ads.requestIMA('https://adserver.com/vast.xml');
 *   </script>
 * 
 * © Quail Software 2027 · MIT
 */
(function(global) {
'use strict';

if (!global.QPlay) {
  console.error('[QPlay IMA] QPlay.js no está cargado.');
  return;
}

if (!global.google || !global.google.ima) {
  console.error('[QPlay IMA] Google IMA SDK no está cargado. Incluí ima3.js antes de este script.');
  return;
}

class QPlayIMA {
  constructor(player) {
    this.player = player;
    this.adsManager = null;
    this.adsLoader = null;
    this.adDisplayContainer = null;
    this.contentCompleteCalled = false;
  }

  /**
   * Carga un anuncio usando Google IMA SDK
   * @param {string} adTagUrl - URL del tag VAST/VMAP
   */
  async request(adTagUrl) {
    const container = this.player.container;
    const videoElement = this.player.activeElement;

    if (!videoElement) {
      throw new Error('No hay elemento de video activo');
    }

    // Crear contenedor de anuncios
    this.adDisplayContainer = new google.ima.AdDisplayContainer(container, videoElement);

    // Crear AdsLoader
    this.adsLoader = new google.ima.AdsLoader(this.adDisplayContainer);
    this.adsLoader.addEventListener(
      google.ima.AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED,
      (e) => this._onAdsManagerLoaded(e),
      false
    );
    this.adsLoader.addEventListener(
      google.ima.AdErrorEvent.Type.AD_ERROR,
      (e) => this._onAdError(e),
      false
    );

    // Solicitar anuncios
    const adsRequest = new google.ima.AdsRequest();
    adsRequest.adTagUrl = adTagUrl;
    adsRequest.linearAdSlotWidth = container.clientWidth;
    adsRequest.linearAdSlotHeight = container.clientHeight;
    adsRequest.nonLinearAdSlotWidth = container.clientWidth;
    adsRequest.nonLinearAdSlotHeight = container.clientHeight / 3;

    this.adsLoader.requestAds(adsRequest);

    // Inicializar contenedor (requiere gesto del usuario)
    this.adDisplayContainer.initialize();
  }

  _onAdsManagerLoaded(adsManagerLoadedEvent) {
    const adsRenderingSettings = new google.ima.AdsRenderingSettings();
    adsRenderingSettings.restoreCustomPlaybackStateOnAdBreakComplete = true;

    const adsManager = adsManagerLoadedEvent.getAdsManager(
      this.player.activeElement,
      adsRenderingSettings
    );

    this.adsManager = adsManager;

    adsManager.addEventListener(
      google.ima.AdErrorEvent.Type.AD_ERROR,
      (e) => this._onAdError(e)
    );

    adsManager.addEventListener(
      google.ima.AdEvent.Type.CONTENT_PAUSE_REQUESTED,
      () => this.player.pause()
    );

    adsManager.addEventListener(
      google.ima.AdEvent.Type.CONTENT_RESUME_REQUESTED,
      () => this.player.play()
    );

    adsManager.addEventListener(
      google.ima.AdEvent.Type.ALL_ADS_COMPLETED,
      () => {
        this.adsLoader.contentComplete();
        this.contentCompleteCalled = true;
      }
    );

    adsManager.init(container.clientWidth, container.clientHeight, google.ima.ViewMode.NORMAL);
    adsManager.start();
  }

  _onAdError(adErrorEvent) {
    console.error('[QPlay IMA] Error:', adErrorEvent.getError());
    this.player._emit('ads:error', {
      type: 'ima',
      code: adErrorEvent.getError().getErrorCode(),
      message: adErrorEvent.getError().getMessage()
    });
  }

  destroy() {
    if (this.adsManager) {
      this.adsManager.destroy();
      this.adsManager = null;
    }
    if (this.adsLoader) {
      this.adsLoader.destroy();
      this.adsLoader = null;
    }
  }
}

// Agregar método requestIMA a QPlayAds
if (QPlay.prototype.ads) {
  QPlay.prototype.ads.constructor.prototype.requestIMA = function(adTagUrl) {
    if (!this._ima) {
      this._ima = new QPlayIMA(this.player);
    }
    return this._ima.request(adTagUrl);
  };
}

})(typeof window !== 'undefined' ? window : globalThis);
