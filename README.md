# QPlay.js v7.7.0 Second Edition

[Español](#-español) | [English](#-english)

---

## 🇪🇸 Español

**QPlay.js** es una librería multimedia agnóstica, ligera y autocontenida en un solo archivo JavaScript. Soporta reproducción universal (HLS, DASH, MP4, WebM, audio, imágenes y cualquier códec futuro soportado por el navegador sin listas cerradas), procesamiento de audio con Web Audio API, grabación en tiempo real y transmisión P2P entre dispositivos mediante WebRTC (PeerJS 1.5.5).

### ✨ Características principales
* **Cero dependencias obligatorias:** Todo en 1 solo archivo `.js`. Descarga bajo demanda `hls.js`, `dash.js` y `peerjs` desde jsDelivr solo cuando se necesitan.
* **Soporte abierto de códecs:** No utiliza listas fijas de extensiones; reproduce automáticamente cualquier nuevo formato que el navegador soporte de forma nativa.
* **Transmisión P2P (WebRTC):** Comparte el flujo multimedia y sincroniza reproducción/pausa/salto en tiempo real con otros dispositivos sin pasar el video por servidores.
* **Audio avanzado:** Ecualizador de 5 bandas, amplificador de volumen hasta 300% (Boost) y control independiente de velocidad y tono (*pitch*).
* **Herramientas integradas:** Conversión al vuelo de subtítulos `.srt` a `.vtt`, modo Picture-in-Picture (PiP), capturas de pantalla (`snapshot`), grabación de video (`MediaRecorder`) y listas de reproducción.
* **Recuperación automática de CORS:** Reintenta la carga sin credenciales si el servidor de origen restringe el acceso cruzado.

### 🚀 Instalación rápida (CDN)

```html
<div id="player" style="width: 100%; height: 450px;"></div>

<script src="https://jsdelivr.net"></script>
<script>
  const player = new QPlay('#player', {
    autoplay: true,
    controls: true
  });

  player.load('https://mux.dev');
</script>
```

### ⚙️ Opciones del constructor

```javascript
const player = new QPlay('#contenedor', {
  autoplay: false,                 // Iniciar reproducción automática
  controls: true,                  // Mostrar controles nativos del navegador
  muted: false,                    // Iniciar silenciado
  loop: false,                     // Repetir el medio actual
  crossOrigin: 'anonymous',        // Política CORS inicial
  corsFallbackWithoutCredentials: true, // Reintentar sin credenciales si falla CORS
  objectFit: 'contain',            // Ajuste visual ('contain', 'cover', 'fill')
  peerParamName: 'qplayPeer',      // Parámetro URL para autoconexión P2P
  hlsConfig: {},                   // Configuración personalizada para hls.js
  peerConfig: {}                   // Configuración personalizada para PeerJS (STUN/TURN)
});
```

### 📖 Referencia de comandos (`player.`)

#### 1. Reproducción y Carga

| Método | Descripción |
| :--- | :--- |
| `player.load(source, forcedMime)` | Carga y reproduce una URL, objeto `{ url }`, `File` o `Blob`. |
| `player.play()` | Inicia o reanuda la reproducción (reactiva el `AudioContext` si está suspendido). |
| `player.pause()` | Pausa la reproducción actual. |
| `player.seek(time)` | Salta a un segundo exacto del medio y sincroniza con dispositivos P2P conectados. |
| `player.forward(seconds = 10)` | Adelanta la reproducción los segundos indicados (10s por defecto). |
| `player.rewind(seconds = 10)` | Retrocede la reproducción los segundos indicados (10s por defecto). |
| `player.setPlaybackRate(rate)` | Cambia la velocidad de reproducción (ej. `0.5`, `1.0`, `1.5`, `2.0`). |
| `player.linkPitchAndSpeed(enable)` | Vincula o desvincula el tono de voz al cambiar la velocidad (`preservesPitch`). |
| `player.destroy()` | Limpia el reproductor, libera memoria, borra el DOM y desconecta P2P. |

#### 2. Audio y Ecualizador

| Método | Descripción |
| :--- | :--- |
| `player.setVolume(vol)` | Ajusta el volumen estándar de `0.0` a `1.0`. |
| `player.toggleMute()` | Silencia o activa el sonido (devuelve `true` o `false`). |
| `player.setExtraVolume(factor)` | Amplifica el volumen mediante ganancia extra de `1.0` (100%) hasta `3.0` (300%). |
| `player.setEQ(bandIndex, gainDb)` | Ajusta la ganancia en dB de cada banda (`0`: 60Hz, `1`: 230Hz, `2`: 910Hz, `3`: 3.6kHz, `4`: 14kHz). |

#### 3. Listas de Reproducción (Playlist)

| Método | Descripción |
| :--- | :--- |
| `player.loadPlaylist(items, startIndex)` | Carga un array de URLs/archivos y empieza en el índice indicado. |
| `player.playIndex(index)` | Reproduce un elemento específico de la lista actual. |
| `player.next()` | Avanza al siguiente elemento (respeta el modo aleatorio si está activo). |
| `player.previous()` | Retrocede al elemento anterior. |
| `player.toggleShuffle()` | Activa o desactiva la reproducción aleatoria. |
| `player.setRepeatMode(mode)` | Define el modo de repetición (`'none'`, `'all'`, `'one'`), o rota entre ellos si se omite. |

#### 4. Herramientas Multimedia y Subtítulos

| Método | Descripción |
| :--- | :--- |
| `player.loadLocalSubtitle(file)` | Carga un archivo `File` (`.srt` o `.vtt`) convirtiéndolo a WebVTT al vuelo. |
| `player.togglePiP()` | Activa o desactiva el modo Picture-in-Picture (ventana flotante). |
| `player.snapshot()` | Captura el fotograma actual y devuelve una `Promise<Blob>` en formato PNG. |
| `player.startRecording()` | Inicia la grabación del flujo multimedia activo (`video/webm`). |
| `player.stopRecording()` | Detiene la grabación y devuelve una `Promise<Blob>` con el archivo grabado. |

#### 5. Envío y Recepción P2P (PeerJS 1.5.5)

| Método | Descripción |
| :--- | :--- |
| `player.shareToPeer(options)` | Inicia sesión P2P, genera un ID y devuelve `Promise<{ peerId, shareUrl }>`. |
| `player.getPeerShareUrl(peerId)` | Genera la URL compartible con el parámetro `?qplayPeer=ID`. |
| `player.connectToPeer(remoteId, localId)` | Conecta manualmente con el ID de otro dispositivo. |
| `player.autoConnectFromUrl(paramName)` | Detecta el parámetro `qplayPeer` en la URL actual y conecta automáticamente. |
| `player.disconnectPeer()` | Cierra todas las conexiones P2P y destruye la instancia de PeerJS. |

#### 6. Eventos

| Método | Descripción |
| :--- | :--- |
| `player.on(type, fn)` | Suscribe una función a un evento (devuelve función para desuscribir). |
| `player.off(type, fn)` | Elimina un listener registrado previamente. |

**Eventos disponibles:** `loading`, `loaded`, `trackchange`, `play`, `pause`, `ended`, `timeupdate`, `error`, `shufflechange`, `repeatchange`, `peeropen`, `peershare`, `peerconnected`, `peerdisconnected`, `peerstream`, `peerdata`, `peererror`.

---

## 🇺🇸 English

**QPlay.js** is a lightweight, agnostic, single-file multimedia library. It supports universal playback (HLS, DASH, MP4, WebM, audio, images, and any future codec natively supported by the browser without rigid extension whitelists), Web Audio API processing, real-time stream recording, and device-to-device P2P streaming via WebRTC (PeerJS 1.5.5).

### ✨ Key Features
* **Zero mandatory dependencies:** Everything packed into a single `.js` file. Dynamically loads `hls.js`, `dash.js`, and `peerjs` from jsDelivr on demand.
* **Future-proof codec support:** No hardcoded format lists; automatically plays any new container or codec supported natively by the browser.
* **P2P Streaming (WebRTC):** Broadcasts live media streams and syncs play/pause/seek actions across devices directly peer-to-peer without routing media through servers.
* **Advanced Audio:** 5-band equalizer, up to 300% volume booster, and independent playback speed/pitch control.
* **Built-in Media Tools:** On-the-fly `.srt` to `.vtt` subtitle conversion, Picture-in-Picture (PiP), PNG frame snapshots, real-time `MediaRecorder` capture, and playlist management.
* **Automatic CORS Fallback:** Retries media loading without credentials when origin servers restrict cross-origin requests.

### 🚀 Quick Start (CDN)

```html
<div id="player" style="width: 100%; height: 450px;"></div>

<script src="https://jsdelivr.net"></script>
<script>
  const player = new QPlay('#player', {
    autoplay: true,
    controls: true
  });

  player.load('https://mux.dev');
</script>
```

### ⚙️ Constructor Options

```javascript
const player = new QPlay('#container', {
  autoplay: false,                 // Enable autoplay
  controls: true,                  // Show native browser controls
  muted: false,                    // Start muted
  loop: false,                     // Loop current media
  crossOrigin: 'anonymous',        // Initial CORS policy
  corsFallbackWithoutCredentials: true, // Retry without credentials on CORS failure
  objectFit: 'contain',            // CSS object-fit ('contain', 'cover', 'fill')
  peerParamName: 'qplayPeer',      // URL query parameter for P2P auto-connect
  hlsConfig: {},                   // Custom hls.js configuration
  peerConfig: {}                   // Custom PeerJS configuration (STUN/TURN)
});
```

### 📖 API Reference (`player.`)

#### 1. Playback & Loading

| Method | Description |
| :--- | :--- |
| `player.load(source, forcedMime)` | Loads and plays a URL, `{ url }` object, `File`, or `Blob`. |
| `player.play()` | Starts or resumes playback (resumes suspended `AudioContext`). |
| `player.pause()` | Pauses current playback. |
| `player.seek(time)` | Seeks to a specific timestamp (in seconds) and syncs with connected P2P peers. |
| `player.forward(seconds = 10)` | Skips forward by the given seconds (default: 10s). |
| `player.rewind(seconds = 10)` | Rewinds backward by the given seconds (default: 10s). |
| `player.setPlaybackRate(rate)` | Changes playback speed (e.g., `0.5`, `1.0`, `1.5`, `2.0`). |
Usa el código con precaución.
| player.linkPitchAndSpeed(enable) | Links or unlinks audio pitch when changing playback speed (preservesPitch). |
| player.destroy() | Stops playback, releases memory, removes DOM elements, and disconnects P2P. |

2. Audio & Equalizer


Method	Description
player.setVolume(vol)	Sets standard volume from 0.0 to 1.0.
player.toggleMute()	Toggles mute state (returns true or false).
player.setExtraVolume(factor)	Boosts volume gain from 1.0 (100%) up to 3.0 (300%).
player.setEQ(bandIndex, gainDb)	Adjusts gain (in dB) for each frequency band (0: 60Hz, 1: 230Hz, 2: 910Hz, 3: 3.6kHz, 4: 14kHz).


3. Playlist Management


Method	Description
player.loadPlaylist(items, startIndex)	Loads an array of URLs/Files and starts at startIndex.
player.playIndex(index)	Plays a specific item from the active playlist.
player.next()	Plays the next item (respects shuffle mode).
player.previous()	Plays the previous item.
player.toggleShuffle()	Toggles shuffle mode on or off.
player.setRepeatMode(mode)	Sets repeat mode ('none', 'all', 'one'), or cycles through them if omitted.


4. Media Tools & Subtitles


Method	Description
player.loadLocalSubtitle(file)	Loads a local .srt or .vtt File and converts it to WebVTT on the fly.
player.togglePiP()	Toggles Picture-in-Picture mode.
player.snapshot()	Captures the current video/image frame and returns a PNG Promise<Blob>.
player.startRecording()	Starts recording the active media stream (video/webm).
player.stopRecording()	Stops recording and returns a Promise<Blob> of the captured video.


5. P2P Sharing & Streaming (PeerJS 1.5.5)


Method	Description
player.shareToPeer(options)	Initializes a P2P session, generates an ID, and returns Promise<{ peerId, shareUrl }>.
player.getPeerShareUrl(peerId)	Builds the shareable URL containing ?qplayPeer=ID.
player.connectToPeer(remoteId, localId)	Manually connects to a remote peer's ID.
player.autoConnectFromUrl(paramName)	Checks the current URL for qplayPeer and connects automatically.
player.disconnectPeer()	Closes all active P2P calls/data channels and destroys the PeerJS instance.


6. Events


Method	Description
player.on(type, fn)	Subscribes a callback to an event (returns an unsubscribe function).
player.off(type, fn)	Removes a previously registered event listener.

Available events: loading, loaded, trackchange, play, pause, ended, timeupdate, error, shufflechange, repeatchange, peeropen, peershare, peerconnected, peerdisconnected, peerstream, peerdata, peererror.
© Quail Software 2026
