/**
 * QPlay VAST Parser v1.0
 * Parser nativo de VAST 4.0, sin dependencias.
 * 
 * Uso:
 *   const ad = QPlayVAST.parse(xmlString);
 *   console.log(ad.mediaUrl, ad.duration);
 * 
 * © Quail Software 2027 · MIT
 */
(function(global) {
'use strict';

class QPlayVAST {
  /**
   * Parsea un XML VAST y extrae la información del anuncio
   * @param {string} xml - XML VAST como string
   * @returns {object} Info del anuncio
   */
  static parse(xml) {
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const parseError = doc.querySelector('parsererror');
    if (parseError) throw new Error('XML inválido: ' + parseError.textContent);

    const vast = doc.querySelector('VAST');
    if (!vast) throw new Error('VAST no válido');

    const ad = vast.querySelector('Ad');
    if (!ad) throw new Error('No hay anuncios en el VAST');

    const inline = ad.querySelector('InLine');
    if (!inline) throw new Error('Solo se soporta InLine');

    const title = inline.querySelector('AdTitle')?.textContent || '';
    const description = inline.querySelector('Description')?.textContent || '';
    const advertiser = inline.querySelector('Advertiser')?.textContent || '';

    // Creatives
    const creatives = [...inline.querySelectorAll('Creative')];
    const linear = creatives.find(c => c.querySelector('Linear'));
    if (!linear) throw new Error('Solo se soporta Linear');

    const linearEl = linear.querySelector('Linear');
    const duration = this.parseDuration(linearEl.querySelector('Duration')?.textContent);
    const skipoffset = this.parseDuration(linearEl.querySelector('SkipOffset')?.textContent);

    // MediaFiles
    const mediaFiles = [...linearEl.querySelectorAll('MediaFile')];
    const mediaFile = this.selectBestMedia(mediaFiles);
    if (!mediaFile) throw new Error('No hay MediaFile compatible');

    const mediaUrl = mediaFile.textContent.trim();
    const mediaType = mediaFile.getAttribute('type') || 'video/mp4';

    // Tracking events
    const trackingEvents = [...linearEl.querySelectorAll('TrackingEvents Tracking')];
    const tracking = {};
    trackingEvents.forEach(t => {
      const event = t.getAttribute('event');
      if (event) tracking[event] = t.textContent.trim();
    });

    // ClickThrough
    const clickThrough = linearEl.querySelector('ClickThrough')?.textContent?.trim();

    return {
      title,
      description,
      advertiser,
      duration,
      skipoffset,
      mediaUrl,
      mediaType,
      tracking,
      clickThrough
    };
  }

  /**
   * Convierte "00:00:05.000" a segundos
   */
  static parseDuration(str) {
    if (!str) return 0;
    const parts = str.split(':');
    if (parts.length !== 3) return 0;
    const h = parseInt(parts[0], 10) || 0;
    const m = parseInt(parts[1], 10) || 0;
    const s = parseFloat(parts[2]) || 0;
    return h * 3600 + m * 60 + s;
  }

  /**
   * Selecciona el mejor MediaFile (preferencia: MP4 > WebM > otros)
   */
  static selectBestMedia(mediaFiles) {
    const priority = ['video/mp4', 'video/webm', 'video/ogg'];
    for (const type of priority) {
      const found = mediaFiles.find(m => m.getAttribute('type') === type);
      if (found) return found;
    }
    return mediaFiles[0] || null;
  }
}

// Exportar
if (typeof window !== 'undefined') {
  window.QPlayVAST = QPlayVAST;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = QPlayVAST;
}

})(typeof window !== 'undefined' ? window : globalThis);
