QPLAY.JS 8.2.2
==============

Reproductor multimedia universal en un solo archivo: audio, video e imagen.
Detección de formatos 100% dinámica (sin listas fijas de extensiones), interfaz
integrada estilo Firefox, ecualizador, grabación, subtítulos, Bluetooth, mandos
de juego, Media Session, salida de audio seleccionable y envío P2P entre
dispositivos. Cero dependencias obligatorias.

CDN (jsDelivr):
https://cdn.jsdelivr.net/npm/qplayjs@8.2.2/qplay.mfull.js

Alternativa (unpkg):
https://unpkg.com/qplayjs@8.2.2/qplay.mfull.js

npm:
npm install qplayjs


INSTALACIÓN
-----------

Opción A - CDN:
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.2.2/qplay.mfull.js"></script>

Opción B - npm:
npm install qplayjs
const QPlay = require('qplayjs');   // CommonJS
import QPlay from 'qplayjs';        // ESM vía bundler

Requiere entorno con DOM (navegador). No apto para SSR/Node puro.


INICIO RÁPIDO
-------------

Con JavaScript:

<div id="player" style="width:640px;height:360px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.2.2/qplay.mfull.js"></script>
<script>
  const player = new QPlay('#player', { src: 'musica.opus' });
</script>

Sin escribir JavaScript:

<div data-qplay-src="musica.opus" style="width:640px;height:360px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.2.2/qplay.mfull.js"></script>

Playlist:

const player = new QPlay('#player', {
  playlist: [
    { url: 'a.opus', title: 'Tema 1', artist: 'Quail', artwork: 'cover.jpg' },
    { url: 'b.webm', title: 'Tema 2' },
    'c.mp3'
  ],
  autoplay: true
});
await player.next();
player.toggleShuffle();
player.setRepeatMode('all');   // 'none' | 'all' | 'one' (sin argumento: cicla)

load() y loadPlaylist() aceptan: string (URL), objeto { url, title, artist,
album, artwork }, Blob o File.


DETECCIÓN DE FORMATOS SIN LISTAS FIJAS
--------------------------------------

QPlay no mantiene listas de extensiones. El tipo de cada fuente se resuelve así:

1. MIME explícito (File.type, forcedMime o URLs data:).
2. Protocolos y manifests: .m3u8 (HLS), .mpd (DASH), rtmp://, rtsp://, fsv://.
3. Capacidad real del navegador: canPlayType('video/<ext>') / canPlayType('audio/<ext>').
4. Content-Type del servidor: petición HEAD con timeout (si falla, no bloquea).
5. Prueba de decodificación de imagen: si el navegador la dibuja, es una imagen.
6. Vídeo por defecto: el navegador sniffea el contenido; si el medio no tiene
   pista de video, QPlay lo remonta automáticamente como <audio>.

Cuando aparezca un formato nuevo y el navegador lo soporte, QPlay lo reproduce
sin tocar una sola línea de la librería.

Consultas:
await player.detectKind('https://ejemplo.com/medio');  // { category, mime }
QPlay.canPlay('audio/opus');                           // 'probably' | 'maybe' | ''

Categorías:
- Audio: opus, mp3, ogg, wav, flac, m4a, weba... (elemento <audio> nativo)
- Video: mp4, webm, mkv, mov, m4v... (elemento <video>, remount a audio si no hay imagen)
- Imagen: jpg, png, gif, webp, avif, svg y las que vengan (decodificador del navegador)
- HLS (.m3u8): nativo en Safari; hls.js en el resto
- DASH (.mpd): dash.js
- RTMP/RTSP: intento nativo. Nota honesta: los navegadores modernos no los
  reproducen de forma nativa; requieren proxy/transmuxer externo (p. ej. a HLS).

QPlay detecta y enruta, no decodifica: la reproducción final depende de los
códecs del navegador. hls.js, dash.js y PeerJS se cargan bajo demanda desde CDN
solo si la fuente los necesita (URLs configurables para self-hosting).


OPCIONES DEL CONSTRUCTOR
------------------------

new QPlay(container, options)

src ............................ Fuente inicial (URL, objeto, Blob/File).
playlist ....................... Array de fuentes; tiene prioridad sobre src.
autoplay ....................... false. Intentar reproducción automática.
controls ....................... true. false desactiva controles nativos y la UI.
muted .......................... false. Silencio inicial.
loop ........................... false. Bucle del elemento.
crossOrigin .................... 'anonymous'. CORS del medio (necesario para el EQ).
corsFallbackWithoutCredentials . true. Ante error CORS reintenta una vez sin credenciales.
objectFit ...................... 'contain'. Ajuste de video/imagen.
sniffTimeout ................... 2500 ms. Timeout del HEAD de detección.
imageProbeTimeout .............. 4000 ms. Timeout de la prueba de imagen.
scriptTimeout .................. 15000 ms. Timeout de carga de scripts CDN.
hlsConfig ...................... {}. Configuración extra para hls.js.
hlsUrl / dashUrl / peerUrl ..... URLs jsDelivr de las librerías opcionales.
peerConfig ..................... {}. Configuración de PeerJS (servidor propio, etc.).
peerParamName .................. 'qplayPeer'. Parámetro de URL para auto-conexión P2P.
autoPeer ....................... true. Conectarse solo si la URL trae ?qplayPeer=ID.
ui ............................. 'auto'. true/'builtin'/'firefox' fuerza la skin;
                                 false/'native'/'none'/'off' la desactiva.
uiAccent ....................... '#0a84ff'. Color de acento de la skin.
uiLabels ....................... {}. Diccionario para traducir textos de la UI.
btReconnect .................... true. Reintentar conexión BLE perdida (hasta 3 veces).


API
---

Reproducción:
- load(source, forcedMime?) -> Promise<Element>. Si la URL ya está en la
  playlist, salta a ese índice sin borrarla.
- play() -> Promise. SIEMPRE devuelve Promise, incluso sin medio o con imagen.
- pause() / stop()
- seek(t) / forward(s=10) / rewind(s=10). Valores no finitos se ignoran.
- setVolume(v). Rango 0 a 1. Valida NaN antes de tocar el elemento.
- toggleMute() -> boolean
- setPlaybackRate(r). Velocidad validada (> 0).
- linkPitchAndSpeed(bool). true = el tono cambia con la velocidad.

Playlist:
- loadPlaylist(items, startIndex=0)
- playIndex(i). Si la carga falla, restaura el índice anterior.
- next() / previous(). Respetan shuffle y repeat.
- toggleShuffle()
- setRepeatMode(mode?). 'none' | 'all' | 'one'; sin argumento cicla.

Audio:
- setEQ(banda, dB). Bandas: 0=60 Hz, 1=230 Hz, 2=910 Hz, 3=3,6 kHz, 4=14 kHz.
  Rango recomendado -12 a +12 dB. Las ganancias persisten entre pistas.
- setExtraVolume(factor). Ganancia extra de 1 a 3 (100% a 300%).
- getAudioOutputs() -> lista de salidas del sistema.
- setAudioOutput(id). Enruta el audio (elemento + AudioContext). '' = predeterminada.
- requestAudioOutput(). Selector nativo del navegador (requiere gesto del usuario).

Ejemplo:
player.setEQ(0, 6);         // +6 dB en graves
player.setExtraVolume(1.5); // 150%
const salidas = await player.getAudioOutputs();
await player.setAudioOutput(salidas[1].id);

Video e imagen:
- togglePiP(). Picture-in-Picture.
- toggleFullscreen(). Pantalla completa del contenedor.
- snapshot() -> Promise<Blob PNG | null>. null si no hay imagen o el canvas
  está contaminado por CORS.
- loadLocalSubtitle(file). Carga .srt o .vtt local (convierte SRT a VTT).
  Revoca el blob anterior automáticamente.

Grabación:
player.startRecording();
const blob = await player.stopRecording();  // WebM (VP9/VP8+Opus o audio Opus)
La grabación se detiene de forma segura al cambiar de medio (evento 'error'
con código RECORDING_INTERRUPTED).

Media Session:
player.enableMediaSession();   // botones de auriculares, pantalla de bloqueo
player.disableMediaSession();
Los metadatos (title, artist, album, artwork) se toman del ítem actual.

Utilidades:
- QPlay.canPlay(mime) -> 'probably' | 'maybe' | ''
- player.detectKind(source) -> { category, mime } sin cargar el medio.
- QPlay.autoInit(root?). Instancia todos los [data-qplay-src] del documento.
- player.destroy(). Libera todo: medios, Web Audio, blob URLs, listeners, UI,
  Bluetooth, P2P, watermark.
- QPlay.version -> '8.2.2'


EVENTOS
-------

const off = player.on('timeupdate', ({ currentTime, duration, progress }) => {});
off();  // o player.off('timeupdate', fn)

loading .............. { source }
loaded ............... { index, element, category }
trackchange .......... { index, item, element, category, corsMode }
play / pause / ended . { index }
timeupdate ........... { currentTime, duration, progress }
error ................ { code, message, error?, recoverable }
shufflechange ........ { enabled }
repeatchange ......... { mode }
audiooutputs / audiooutputchange / audiooutputlost
uienabled / uidisabled
bt:connected / bt:disconnected / bt:lost / bt:data
gamepadconnected / gamepadbutton
peeropen / peershare / peerconnected / peerdisconnected / peerdata /
peerstream / peererror

Códigos de error frecuentes: NO_CONTAINER, EMPTY_URL, INVALID_SOURCE,
LOAD_FAILED, MEDIA_ERROR, CORS_OR_MEDIA_ERROR, PLAYBACK_BLOCKED,
SCRIPT_LOAD_FAILED, SCRIPT_TIMEOUT, NOT_SUPPORTED, CAPTURE_FAILED,
NOT_RECORDING, BT_UNSUPPORTED, BT_CANCELLED, SERIAL_UNSUPPORTED,
SINK_UNSUPPORTED, BAD_VALUE, UNKNOWN_COMMAND, PEER_ERROR.
Todos son instancias de QPlay.Error con propiedad .code.


INTERFAZ INTEGRADA
------------------

Skin estilo Firefox que se activa sola si no escribiste controles propios:
- no pasaste controls:false ni ui:false/'native';
- no hay [data-qplay-action] en la página;
- no hay [data-qplay-ui] / [data-qplay-controls] dentro del contenedor.

Incluye: barra de transporte, seek con buffer, volumen, PiP, pantalla completa,
menú con secciones (Reproducción / Lista / Audio con EQ y salida / Video e
imagen / Abrir / Bluetooth y mandos / P2P), estado vacío con acción real,
toasts, spinner y soporte táctil.

Atajos de teclado:
Espacio / k .... Play/Pausa        m .......... Silencio
Flecha izq/der . -5 s / +5 s       f .......... Pantalla completa
j / l .......... -10 s / +10 s     n / p ...... Siguiente / anterior
Flecha arr/abj . Volumen           0 a 9 ...... Saltar al 0-90%
Home / End ..... Inicio / fin      < / > ...... Velocidad -0.25x / +0.25x
Esc ............ Cerrar menú (incluso con foco en inputs/selects)

Personalización:
new QPlay('#player', {
  src: 'video.mp4',
  uiAccent: '#00f2fe',
  uiLabels: { 'Reproducir': 'Play', 'Pausar': 'Pause' }
});

CSS:
.qplay-ui { --qp-accent: #ff5722; --qp-bg: rgba(18,18,22,.93); }
.qplay[data-qplay-kind="audio"] { --qplay-audio-bg: linear-gradient(160deg,#123,#012); }

Variables: --qp-accent, --qp-bg, --qp-fg, --qp-muted, --qp-hover, --qp-track,
--qplay-audio-bg.

player.enableUI({ accent: '#0a84ff' });  // forzar
player.disableUI();                      // volver a controles nativos
player.ui;                               // instancia de la UI o null


USO DECLARATIVO (SIN JAVASCRIPT)
--------------------------------

<div data-qplay-src="musica.opus" style="width:640px;height:360px"></div>

<div data-qplay-src="a.opus | b.webm | c.mp3"
     data-qplay-autoplay data-qplay-accent="#00f2fe"
     style="width:640px;height:360px"></div>

Botones propios (desactivan la skin integrada en modo auto):
<button data-qplay-action="toggle">Play/Pausa</button>
<button data-qplay-action="volume" data-qplay-value="40">40%</button>
<button data-qplay-action="fullscreen">Pantalla completa</button>
<button data-qplay-action="bluetooth">Bluetooth</button>

Atributos: data-qplay-src (una URL o varias separadas por |),
data-qplay-autoplay, data-qplay-muted, data-qplay-loop, data-qplay-ui-mode,
data-qplay-accent.
Para nodos agregados dinámicamente: QPlay.autoInit(contenedor).
El auto-init global corre solo en DOMContentLoaded.


COMANDOS DE TEXTO
-----------------

Un único intérprete para botones, puerto serie y mandos:

await player.bluetooth.runCommand('volume:40');
await player.bluetooth.runCommand('seek:90');
await player.bluetooth.runCommand('mi-comando', {
  'mi-comando': (v) => console.log(v)
});

play / pause / toggle .... Reproducción        mute ............. Silencio
stop ..................... Detener             seek:90 .......... Ir a 90 s
next / previous .......... Pista               forward:10 / rewind:10 ... +10 s / -10 s
volume:40 ................ 0-1 o 0-100         speed:1.5 ........ Velocidad
volumeup / volumedown .... +5% / -5% (o :N)    shuffle / repeat[:modo] .. Modos
snapshot ................. Captura PNG         pip / fullscreen . Ventanas
record ................... Inicia/detiene grabación

Valores inválidos lanzan QPlay.Error('BAD_VALUE'); comandos desconocidos,
'UNKNOWN_COMMAND'.


BLUETOOTH Y DISPOSITIVOS
------------------------

Requiere HTTPS y un gesto del usuario (clic).
Web Bluetooth: Chrome/Edge/Opera. Web Serial: Chrome/Edge de escritorio.

player.bluetooth.support();
// { audioOutput, audioOutputPicker, ble, classicSerial, mediaSession, gamepad }

BLE:
const dev = await player.bluetooth.connect({ category: 'generic' });
// categorías: 'generic' | 'heart' | 'battery' | 'media'
console.log(dev.name, await dev.battery());   // % de batería o null
const stop = await dev.heartRate((bpm) => console.log(bpm));
const raw = await dev.read('battery_service', 'battery_level');  // GATT crudo
dev.disconnect();  // reconexión automática ante pérdida (btReconnect)

Puerto serie (Bluetooth clásico SPP del sistema) con puente de comandos:
await player.bluetooth.serialConnect({ baudRate: 9600, bridge: true });
// Desde el Arduino/ESP32: Serial.println("play")  ->  QPlay reproduce

Mando de juego:
const off = player.bluetooth.bindGamepad();

Mapa por defecto: A=toggle, B=mute, X=shuffle, Y=pantalla completa,
LB/RB=anterior/siguiente, Back=repeat, Start=toggle, D-Pad arriba/abajo=volumen
(repetición rápida), D-Pad izq/der=-5 s/+5 s.
Personalizable: bindGamepad({ map: { 0: 'play', ... } }).


P2P ENTRE DISPOSITIVOS
----------------------

Basado en PeerJS 1.5.5 (señalización en la nube pública de PeerJS; el medio
viaja directo por WebRTC).

Dispositivo A (comparte):
const { peerId, shareUrl } = await player.shareToPeer();
// shareUrl = https://tu-sitio.com/...?qplayPeer=ID

Dispositivo B (recibe): abrir shareUrl (auto-conexión) o conectar por ID:
await player.connectToPeer('ID-REMOTO');

player.disconnectPeer();

- El receptor recibe el stream (audio/video/imagen) y sincroniza play/pause/seek.
- Las imágenes se transmiten con un canvas keep-alive a 24 fps (requestFrame),
  sin fotogramas congelados.
- Sin bucles de llamadas: el que se une no reenvía su medio; el stream remoto
  nunca se re-transmite (sin eco).
- Podés usar tu propio servidor de señalización con peerConfig.


CORS Y ECUALIZADOR
------------------

- El ecualizador y el volumen extra usan Web Audio (createMediaElementSource),
  que exige CORS correcto en el servidor del medio (Access-Control-Allow-Origin).
- Si un medio cross-origin falla, QPlay reintenta UNA sola vez sin credenciales
  (corsFallbackWithoutCredentials).
- Si el servidor no envía cabeceras CORS, el medio puede reproducirse igual,
  pero sin EQ ni capturas: usá un proxy o configurá el servidor.
- La cadena Web Audio se desconecta limpiamente en cada cambio de medio (sin
  nodos fantasma ni audio mudo tras un retry).


COMPATIBILIDAD DE NAVEGADORES
-----------------------------

Función                          Chrome/Edge   Firefox      Safari        Opera
Audio/video/imagen + detección   Si            Si           Si            Si
Skin, playlist, EQ, comandos     Si            Si           Si            Si
HLS                              Si (hls.js)   Si (hls.js)  Si (nativo)   Si (hls.js)
DASH                             Si            Si           Según MSE     Si
PiP / pantalla completa          Si            Si           PiP webkit    Si
Grabación (captureStream)        Si            Si           Parcial       Si
Media Session                    Si            Parcial      Parcial       Si
Selección de salida de audio     Si            Según ver.   No            Si
Web Bluetooth (BLE)              Si            No           No            Si
Web Serial                       Si (escrit.)  No           No            Parcial
Gamepad API                      Si            Si           Si            Si
P2P (WebRTC)                     Si            Si           Si            Si


CHANGELOG
---------

8.2.2 - Estabilidad de producción (13 correcciones):
 1. Crítico: _broadcastPeerState renombrado + alias público broadcastPeerState
    (bloqueaba toda carga).
 2. Cadena Web Audio desconectada en _cleanupMediaOnly (fin de nodos fantasma
    tras retry CORS).
 3. play() siempre devuelve Promise.
 4. Blob URLs de subtítulos revocados al cambiar/destruir.
 5. load() conserva la playlist si la URL ya existe; playIndex() restaura el
    índice ante fallo.
 6. setVolume() valida isFinite antes de asignar.
 7. autoInit() con un único flujo de carga (src/playlist al constructor).
 8. setExtraVolume() valida NaN.
 9. setEQ() valida NaN + ganancias persistentes entre pistas.
10. Propiedad fantasma eliminada; streaming P2P de imágenes con canvas
    keep-alive (24 fps).
11. P2P sin llamadas duplicadas (allowCall por rol + guarda peerCalls.has()).
12. Puerto serie: parseo \r\n / \r / \n de una pasada con fragmento residual.
13. Esc cierra el menú desde cualquier input/select y devuelve el foco
    (accesibilidad).
Extras: grabación con onerror y stop seguro, timeout de scripts CDN, stream
remoto integrado en la UI, canvas contaminado controlado, setPlaybackRate/seek
validados.

8.2.0:
- Detección de formatos 100% dinámica (adiós listas de extensiones).
- Remount universal <video> a <audio> sin pista de imagen.
- CSS integrado corregido: scrollbars propios, sliders táctiles, estado vacío
  accionable, menú accesible con imagen única, iconos SVG reparados.

8.1.1 SP21:
- Base: núcleo, skin, Bluetooth, serie, mandos, Media Session, salida de audio,
  P2P.


PUBLICACIÓN EN NPM
------------------

package.json mínimo sugerido:

{
  "name": "qplayjs",
  "version": "8.2.2",
  "description": "Reproductor multimedia universal en un solo archivo: audio, video e imagen, sin listas fijas de formatos.",
  "main": "qplay.mfull.js",
  "browser": "qplay.mfull.js",
  "unpkg": "qplay.mfull.js",
  "jsdelivr": "qplay.mfull.js",
  "files": ["qplay.mfull.js", "README.md"],
  "keywords": ["player", "audio", "video", "image", "hls", "dash", "equalizer",
               "bluetooth", "web-serial", "gamepad", "media-session", "p2p",
               "peerjs"],
  "author": "Quail Software"
}

npm publish
jsDelivr sirve automáticamente:
https://cdn.jsdelivr.net/npm/qplayjs@8.2.2/qplay.mfull.js


PRIVACIDAD
----------

QPlay no envía datos a servidores de Quail Software. El P2P usa la señalización
pública de PeerJS (configurable); BLE, serie y selección de salida requieren
permisos explícitos del usuario y HTTPS.


CRÉDITOS
--------

© Quail Software 2026.
Librerías opcionales cargadas bajo demanda: hls.js, dash.js, PeerJS — cada una
bajo licencia MIT.
