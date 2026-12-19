===============
QPLAY.JS 8.4.0
===============
Reproductor multimedia universal en un solo archivo: audio, video e imagen.
Deteccion de formatos 100% dinamica (sin listas fijas), cola editable, calidad
HLS/DASH, ecualizador, grabacion, subtitulos multipista, Bluetooth, mandos,
Media Session, visualizador, memoria y P2P entre dispositivos.
Cero dependencias obligatorias. Licencia MIT.

CALIDAD PARAGUAYA 🇵🇾
Hecho con orgullo en Paraguay, para todo el mundo.

Demo en vivo:  https://rmi-qplay.pages.dev
Paquete npm:   https://www.npmjs.com/package/qplayjs
Licencia:      MIT
Dependencias:  0


--------------------------------------------------------------------------------
CDN ACTUALIZADO
--------------------------------------------------------------------------------
jsDelivr (version exacta):
https://cdn.jsdelivr.net/npm/qplayjs@8.4.0/qplay.mfull.js

jsDelivr (siempre la ultima 8.x, no se desactualiza con los parches):
https://cdn.jsdelivr.net/npm/qplayjs@8/qplay.mfull.js

unpkg:
https://unpkg.com/qplayjs@8.4.0/qplay.mfull.js


--------------------------------------------------------------------------------
INSTALACION
--------------------------------------------------------------------------------
Opcion A - CDN:
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.3.1/qplay.mfull.js"></script>

Opcion B - npm:
npm install qplayjs

const QPlay = require('qplayjs');   // CommonJS
import QPlay from 'qplayjs';        // ESM via bundler

Requiere entorno con DOM (navegador). No apto para SSR ni Node puro.


--------------------------------------------------------------------------------
INICIO RAPIDO
--------------------------------------------------------------------------------
Con JavaScript:

<div id="player" style="width:640px;height:360px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.3.1/qplay.mfull.js"></script>
<script>
  const player = new QPlay('#player', { src: 'musica.opus' });
</script>

Sin escribir JavaScript:

<div data-qplay-src="musica.opus" style="width:640px;height:360px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.3.1/qplay.mfull.js"></script>

Cola con memoria y reanudacion:

const player = new QPlay('#player', {
  playlist: [
    { url: 'a.opus', title: 'Tema 1', artist: 'Quail', artwork: 'cover.jpg' },
    { url: 'b.webm', title: 'Tema 2' },
    'c.mp3'
  ],
  autoplay: true,
  persist: true,      // recuerda volumen, EQ, velocidad, salida...
  resume: true,       // retoma cada fuente donde la dejaste
  visualizer: true,   // espectro en modo audio
  uiAccent: '#00f2fe'
});

await player.add('d.flac');   // encolar sin cortar lo que suena
player.move(3, 0);            // mover al principio
player.setSleepTimer(30);     // pausa sola en 30 minutos

load(), loadPlaylist() y add() aceptan: string (URL), objeto
{ url, title, artist, album, artwork }, Blob o File.


--------------------------------------------------------------------------------
DETECCION DE FORMATOS SIN LISTAS FIJAS
--------------------------------------------------------------------------------
QPlay NO mantiene listas de extensiones. Resuelve el tipo en este orden:

1. MIME explicito (File.type, forcedMime o URLs data:).
2. Protocolos y manifests: .m3u8 (HLS), .mpd (DASH), rtmp://, rtsp://, fsv://.
3. Capacidad real del navegador: canPlayType('video/ext') y canPlayType('audio/ext').
4. Content-Type del servidor: peticion HEAD con timeout (si falla, no bloquea).
5. Prueba de decodificacion de imagen: si el navegador la dibuja, es una imagen.
6. Video por defecto: el navegador sniffea el contenido y, si el medio no tiene
   pista de video, QPlay lo remonta automaticamente como <audio>.

Cuando aparezca un formato nuevo y el navegador lo soporte, QPlay lo reproduce
sin tocar una sola linea de la libreria.

Consultas:
await player.detectKind('https://ejemplo.com/medio');  // { category, mime }
QPlay.canPlay('audio/opus');                           // 'probably'|'maybe'|''

Categorias:
- Audio: opus, mp3, ogg, wav, flac, m4a, weba... (<audio> nativo)
- Video: mp4, webm, mkv, mov, m4v... (<video> + remount a audio si no hay imagen)
- Imagen: jpg, png, gif, webp, avif, svg y las que vengan (decodificador)
- HLS (.m3u8): nativo en Safari; hls.js en el resto
- DASH (.mpd): dash.js
- RTMP/RTSP: intento nativo

Nota honesta: QPlay detecta y enruta, no decodifica. La reproduccion final
depende de los codecs del navegador. RTMP/RTSP no tienen soporte nativo en
navegadores modernos: requieren proxy o transmuxer externo (por ejemplo a HLS).

hls.js, dash.js y PeerJS se cargan bajo demanda desde CDN solo si hacen falta
(URLs configurables para self-hosting).


--------------------------------------------------------------------------------
OPCIONES DEL CONSTRUCTOR
--------------------------------------------------------------------------------
new QPlay(container, options)     container = selector CSS o elemento DOM

src ............................ Fuente inicial.
playlist ....................... Array de fuentes; prioridad sobre src.
autoplay ....................... false. Intentar reproduccion automatica.
controls ....................... true. false desactiva controles nativos y skin.
muted .......................... false. Silencio inicial.
loop ........................... false. Bucle del elemento.
crossOrigin .................... 'anonymous'. CORS del medio (necesario para EQ).
corsFallbackWithoutCredentials . true. Reintenta una vez sin credenciales.
objectFit ...................... 'contain'. Ajuste de video/imagen.
sniffTimeout ................... 2500 ms. Timeout del HEAD de deteccion.
imageProbeTimeout .............. 4000 ms. Timeout de la prueba de imagen.
scriptTimeout .................. 15000 ms. Timeout de carga de librerias CDN.
hlsConfig ...................... {}. Configuracion extra para hls.js.
hlsUrl / dashUrl / peerUrl ..... URLs jsDelivr de las librerias opcionales.
peerConfig ..................... {}. Configuracion de PeerJS.
peerParamName .................. 'qplayPeer'. Parametro de URL para auto-conexion.
autoPeer ....................... true. Conectarse si la URL trae ?qplayPeer=ID.
persist ........................ false. Guardar preferencias y posicion.
resume ......................... false. Reanudar la posicion guardada.
persistKey ..................... 'qplay'. Prefijo de claves de almacenamiento.
visualizer ..................... false. Visualizador de audio.
uiLang ......................... 'es'. Idioma de la interfaz ('es' o 'en').
ui ............................. 'auto'. true/'builtin'/'firefox' fuerza la skin;
                                 false/'native'/'none'/'off' la desactiva.
uiAccent ....................... '#0a84ff'. Color de acento.
uiLabels ....................... {}. Diccionario propio para traducir la UI.
btReconnect .................... true. Reintentar BLE perdido (hasta 3 veces).


--------------------------------------------------------------------------------
API COMPLETA
--------------------------------------------------------------------------------

CARGA Y DETECCION
load(source, forcedMime?) ....... Promise<Element>. Si la URL ya esta en la cola,
                                salta a ese indice sin borrarla.
detectKind(source, forcedMime?) . Promise<{category, mime}>. Clasifica sin cargar.
QPlay.canPlay(mime) ............. 'probably' | 'maybe' | '' (estatico).
isCrossOriginUrl(url) ........... boolean.
buildCorsSafeHlsConfig() ........ object. Config hls.js sin credenciales.
QPlay.version ................... '8.3.1'

REPRODUCCION
play() .......................... Promise. SIEMPRE devuelve Promise, incluso sin
                                medio o con una imagen.
pause() / stop() ................ Pausa / pausa y vuelve a 0.
seek(t) ......................... Posicion absoluta en segundos.
forward(s=10) / rewind(s=10) .... Salto relativo.
setVolume(v) .................... 0 a 1. Valida NaN antes de tocar el elemento.
toggleMute() .................... boolean.
setPlaybackRate(r) .............. Velocidad (> 0, validada).
linkPitchAndSpeed(bool) ......... true = el tono cambia con la velocidad.

COLA DE REPRODUCCION
loadPlaylist(items, start=0) .... Promise<Element>. Reemplaza la cola.
add(source | source[], index?) .. number. Encola sin cortar lo que suena.
                                Si no habia nada cargado, arranca.
remove(index) ................... item | null. Quita y ajusta el indice actual.
move(from, to) .................. boolean. Reordena.
clear() ......................... true. Vacia la cola y limpia el medio.
playIndex(i) .................... Promise<Element>. Si falla, restaura el indice.
next() / previous() ............. Promise. Respetan shuffle y repeat.
toggleShuffle() ................. boolean.
setRepeatMode(mode?) ............ 'none' | 'all' | 'one'. Sin argumento, cicla.
playlist / currentIndex ......... Propiedades de estado.

Ejemplo:
await player.add(['a.mp3', 'b.mp3']);
player.move(2, 0);
await player.remove(1);
player.clear();

AUDIO Y ECUALIZADOR
setEQ(banda, dB) ................ 0=60 Hz, 1=230 Hz, 2=910 Hz, 3=3,6 kHz,
                                4=14 kHz. Rango recomendado -12 a +12 dB.
                                Las ganancias persisten entre pistas.
setExtraVolume(factor) .......... 1 a 3 (100% a 300%).
getAudioOutputs() ............... Promise<[{id, label, groupId}]>.
setAudioOutput(id) .............. Enruta audio (elemento + AudioContext).
                                '' = predeterminada.
requestAudioOutput() ............ Selector nativo (requiere gesto del usuario).

Ejemplo:
player.setEQ(0, 6);
player.setExtraVolume(1.5);
const salidas = await player.getAudioOutputs();
await player.setAudioOutput(salidas[1].id);

CALIDAD Y MODO SOLO AUDIO
getQualities() .................. { auto, current, levels }.
                                levels = [{index, height, width, bitrate, label}]
                                Sin stream adaptativo: levels = [].
setQuality(i) ................... boolean. -1 = automatico. HLS y DASH.
audioOnly(on) ................... boolean. Ahorro de datos. Emite audioonlychange
                                con { enabled, mode }.

Ejemplo:
const q = player.getQualities();
if (q.levels.length) player.setQuality(q.levels[0].index);
player.setQuality(-1);
player.audioOnly(true);

Nota: audioOnly usa el soporte nativo del motor cuando existe; si no, limita el
ABR al nivel mas bajo (mode: 'capped'). El evento informa la estrategia aplicada.

SUBTITULOS
addSubtitleTrack(source, opts?) . Promise<track>. Acepta File, Blob o URL.
                                opts = { label, srclang, select }.
                                Convierte SRT a VTT automaticamente.
getSubtitleTracks() ............. [{index, label, language, mode}].
setSubtitleTrack(i) ............. boolean. -1 apaga todas.
loadLocalSubtitle(file) ......... Promise<track>. Compatibilidad: agrega la pista
                                local y la deja activa.

Ejemplo:
await player.addSubtitleTrack(fileInput.files[0]);
await player.addSubtitleTrack('https://x.com/subs.vtt', {
  label: 'Espanol', srclang: 'es'
});
player.setSubtitleTrack(0);
player.setSubtitleTrack(-1);

VIDEO E IMAGEN
togglePiP() ..................... Promise<boolean>. Picture-in-Picture.
toggleFullscreen() .............. Promise<boolean>. Pantalla completa.
snapshot() ...................... Promise<Blob PNG | null>. null si no hay imagen
                                o el canvas esta contaminado por CORS.

GRABACION
startRecording() ................ Captura el medio activo.
stopRecording() ................. Promise<Blob>. WebM (VP9/VP8 + Opus, o Opus).
isRecording ..................... Propiedad de estado.

La grabacion se detiene de forma segura al cambiar de medio (evento 'error' con
codigo RECORDING_INTERRUPTED).

BUCLE A-B Y TEMPORIZADOR
setABLoop(a, b?) ................ {a, b} | null. b por defecto = a + 10.
                                setABLoop(null) lo quita.
getABLoop() ..................... {a, b} | null.
setSleepTimer(min) .............. number. Pausa tras N minutos (max 1440).
                                0 lo cancela.
getSleepTimer() ................. { active, minutes, remaining } (remaining en s).

Ejemplo:
player.setABLoop(30, 45);
player.setABLoop(null);
player.setSleepTimer(20);
player.on('sleepend', () => console.log('Buenas noches'));

PERSISTENCIA Y REANUDACION
setPersist(on) .................. boolean. Activa el guardado en caliente.
setResume(on) ................... boolean. Activa la reanudacion.
getSavedPosition(source) ........ number. Segundos guardados (0 si no hay).
clearSavedState() ............... true. Borra preferencias y posiciones.

Con persist:true se guarda: volumen, silencio, velocidad, EQ, volumen extra,
shuffle, repeat, tono, visualizador y salida de audio, mas la posicion por fuente
(cada ~4 s, hasta 60 fuentes, 30 dias; ignora los primeros 5 s y los ultimos 10 s).
Con resume:true, al recargar una fuente conocida se retoma y se emite 'resumed'.

VISUALIZADOR
const player = new QPlay('#player', { src: 'tema.mp3', visualizer: true });
player.setVisualizer(false);

Barras de espectro con AnalyserNode sobre la cadena del ecualizador. Solo en modo
audio, respeta prefers-reduced-motion y no altera la salida. Requiere CORS.

MEDIA SESSION
enableMediaSession() ............ boolean. Auriculares, pantalla de bloqueo,
                                teclas multimedia.
disableMediaSession() ........... boolean.
updateMediaSessionMeta() ........ Refresca titulo, artista, album y caratula.

INTERFAZ
enableUI(opts?) ................. Activa la skin. Devuelve la instancia.
disableUI() ..................... boolean. Vuelve a controles nativos.
player.ui ....................... Instancia de la UI o null.
player.ui.toast(msg, ms?) ....... Mensaje flotante.
player.ui.openMenu() / closeMenu()

CICLO DE VIDA
destroy() ....................... Libera TODO: medio, nodos Web Audio, blob URLs
                                (medio y subtitulos), listeners, AbortController,
                                ResizeObserver, temporizadores, visualizador, UI,
                                Bluetooth, mandos y P2P.


--------------------------------------------------------------------------------
EVENTOS
--------------------------------------------------------------------------------
const off = player.on('timeupdate', ({ currentTime, duration, progress }) => {});
off();   // o player.off('timeupdate', fn)

loading ................ { source }
loaded ................. { index, element, category }
trackchange ............ { index, item, element, category, corsMode }
play / pause / ended ... { index }
timeupdate ............. { currentTime, duration, progress }
error .................. { code, message, error?, recoverable }
playlistchange ......... { playlist, currentIndex }
shufflechange .......... { enabled }
repeatchange ........... { mode }
qualitychange .......... { auto, current, levels }
subtitlechange ......... { index, tracks }
audioonlychange ........ { enabled, mode }
abloopchange ........... { active, a, b }
sleeptimerchange ....... { active, minutes, remaining }
sleepend ............... { }
resumed ................ { currentTime, duration, index }
persistchange .......... { enabled }
resumechange ........... { enabled }
savedstatecleared ...... { }
visualizerchange ....... { enabled }
audiooutputs / audiooutputchange / audiooutputlost
uienabled / uidisabled
bt:connected / bt:disconnected / bt:lost ... { name, id }
bt:data ................ { id, line }
gamepadconnected ....... { id }
gamepadbutton .......... { button, command }
peeropen / peershare ... { peerId, shareUrl }
peerconnected / peerdisconnected ........... { peerId }
peerdata ............... { from, data }
peerstream ............. { peerId, stream, element }
peererror .............. { error, message }

Codigos de error frecuentes:
NO_CONTAINER, EMPTY_URL, INVALID_SOURCE, LOAD_FAILED, MEDIA_ERROR,
CORS_OR_MEDIA_ERROR, PLAYBACK_BLOCKED, PLAY_FAILED, SCRIPT_LOAD_FAILED,
SCRIPT_TIMEOUT, UNSUPPORTED, NOT_SUPPORTED, CAPTURE_FAILED, NO_ACTIVE_MEDIA,
NOT_RECORDING, RECORD_FAILED, RECORDING_INTERRUPTED, SUBTITLE_TARGET_INVALID,
SUBTITLE_LOAD_FAILED, BT_UNSUPPORTED, BT_CANCELLED, BT_FAILED, BT_CONNECT_FAILED,
SERIAL_UNSUPPORTED, GAMEPAD_UNSUPPORTED, SINK_UNSUPPORTED, SINK_FAILED,
PICKER_UNSUPPORTED, BAD_VALUE, UNKNOWN_COMMAND, PEER_UNAVAILABLE, PEER_ERROR,
INVALID_PEER_ID, ACTION_FAILED, BT_COMMAND.
Todos son instancias de QPlay.Error con propiedad .code.


--------------------------------------------------------------------------------
INTERFAZ INTEGRADA
--------------------------------------------------------------------------------
Skin estilo Firefox que se activa sola si no escribiste controles propios:
- no pasaste controls:false ni ui:false/'native';
- no hay [data-qplay-action] en la pagina;
- no hay [data-qplay-ui] / [data-qplay-controls] dentro del contenedor.

Incluye barra de transporte, seek con buffer, volumen, PiP, pantalla completa,
estado vacio accionable, toasts, spinner, soporte tactil, drag & drop y menu con:

Reproduccion ....... velocidad, tono, saltos, shuffle, repeat, A-B, temporizador
Lista .............. reordenar arrastrando, subir/bajar/quitar, vaciar, agregar URL
Audio .............. volumen, silencio, volumen extra, visualizador, EQ, salida
Video e imagen ..... calidad, solo audio, pantalla completa, PiP, captura, grabar
Subtitulos ......... selector de pista, cargar archivo, agregar URL
Abrir .............. archivo local, URL, arrastrar y pegar
Bluetooth y mandos . BLE, serie, Media Session, gamepad
Compartir (P2P) .... enlace, conectar por ID, desconectar
Ajustes ............ recordar preferencias, reanudar, borrar datos guardados

ATAJOS DE TECLADO
Espacio / k ....... Play/Pausa         m ............ Silencio
Flecha izq/der .... -5 s / +5 s        f ............ Pantalla completa
j / l ............. -10 s / +10 s      n / p ........ Siguiente / anterior
Flecha arr/abj .... Volumen            0 a 9 ........ Saltar al 0-90%
Home / End ........ Inicio / fin       < / > ........ Velocidad -0.25x / +0.25x
Esc ............... Cerrar menu (tambien con foco en inputs/selects)
Ctrl+V ............ Pegar URL y reproducir


--------------------------------------------------------------------------------
USO DECLARATIVO SIN JAVASCRIPT
--------------------------------------------------------------------------------
<div data-qplay-src="musica.opus" style="width:640px;height:360px"></div>

<div data-qplay-src="a.opus | b.webm | c.mp3"
     data-qplay-autoplay
     data-qplay-persist
     data-qplay-resume
     data-qplay-visualizer
     data-qplay-lang="es"
     data-qplay-accent="#00f2fe"
     style="width:640px;height:360px"></div>

Botones propios (desactivan la skin integrada en modo auto):
<button data-qplay-action="toggle">Play/Pausa</button>
<button data-qplay-action="volume" data-qplay-value="40">40%</button>
<button data-qplay-action="fullscreen">Pantalla completa</button>
<button data-qplay-action="bluetooth">Bluetooth</button>
<button data-qplay-action="sleep" data-qplay-value="30">Dormir en 30 min</button>

Atributos: data-qplay-src (una URL o varias separadas por |), data-qplay-autoplay,
data-qplay-muted, data-qplay-loop, data-qplay-persist, data-qplay-resume,
data-qplay-visualizer, data-qplay-lang, data-qplay-ui-mode, data-qplay-accent.
Botones: data-qplay-action, data-qplay-value, data-qplay-for="#selector".
Para nodos agregados dinamicamente: QPlay.autoInit(contenedor).
El auto-init global corre solo en DOMContentLoaded.


--------------------------------------------------------------------------------
COMANDOS DE TEXTO
--------------------------------------------------------------------------------
Un unico interprete para botones, puerto serie y mandos:

await player.bluetooth.runCommand('volume:40');
await player.bluetooth.runCommand('abloop:30:45');
await player.bluetooth.runCommand('mi-comando', {
  'mi-comando': (v) => console.log(v)
});

play / pause / toggle ....... Reproduccion
stop ........................ Detener
next / previous ............. Pista
volume:40 ................... 0-1 o 0-100
volumeup / volumedown ....... 5% (o :N)
mute ........................ Silencio
seek:90 ..................... Ir a 90 s
forward:10 / rewind:10 ...... Saltos
speed:1.5 ................... Velocidad
shuffle ..................... Aleatorio
repeat[:none|all|one] ....... Repeticion
snapshot .................... Captura PNG
pip / fullscreen ............ Ventanas
record ...................... Inicia/detiene grabacion
add:URL ..................... Encolar
remove:I .................... Quitar indice
move:A:B .................... Reordenar
clear ....................... Vaciar cola
quality:I|auto .............. Calidad HLS/DASH
subtitle:I|off .............. Pista de subtitulos
audioonly[:on|off] .......... Modo solo audio
abloop[:A[:B]] .............. Bucle A-B (sin valor lo quita)
sleep:MIN ................... Temporizador (sin valor lo cancela)
resume ...................... Retomar posicion guardada
visualizer[:on|off] ......... Visualizador

Valores invalidos lanzan QPlay.Error('BAD_VALUE'); comandos desconocidos,
'UNKNOWN_COMMAND'.


--------------------------------------------------------------------------------
BLUETOOTH Y DISPOSITIVOS
--------------------------------------------------------------------------------
Requiere HTTPS y un gesto del usuario (clic).
Web Bluetooth: Chrome/Edge/Opera. Web Serial: Chrome/Edge de escritorio.

player.bluetooth.support();
// { audioOutput, audioOutputPicker, ble, classicSerial, mediaSession, gamepad }

BLE:
const dev = await player.bluetooth.connect({ category: 'generic' });
// categorias: 'generic' | 'heart' | 'battery' | 'media'
console.log(dev.name, await dev.battery());
const stop = await dev.heartRate((bpm) => console.log(bpm));
const raw = await dev.read('battery_service', 'battery_level');
await dev.notify(servicio, caracteristica, (dataView) => {});
dev.reconnect();
dev.disconnect();
player.bluetooth.list();

Puerto serie (Bluetooth clasico SPP del sistema) con puente de comandos:
await player.bluetooth.serialConnect({ baudRate: 9600, bridge: true });
// Desde Arduino/ESP32: Serial.println("play")  ->  QPlay reproduce
// opts: { baudRate, bridge, name, filters, onData(line) }
// dev.write(texto), dev.disconnect()

Mando de juego:
const off = player.bluetooth.bindGamepad();
Mapa por defecto: A=toggle, B=mute, X=shuffle, Y=pantalla completa,
LB/RB=anterior/siguiente, Back=repeat, Start=toggle, D-Pad arriba/abajo=volumen,
D-Pad izq/der=-5 s/+5 s.
Personalizable: bindGamepad({ map: { 0: 'play', 1: 'next' } }).


--------------------------------------------------------------------------------
P2P ENTRE DISPOSITIVOS
--------------------------------------------------------------------------------
Basado en PeerJS 1.5.5. Señalizacion en la nube publica de PeerJS (configurable);
el medio viaja directo por WebRTC.

Dispositivo A (comparte):
const { peerId, shareUrl } = await player.shareToPeer();
// shareUrl = https://tu-sitio.com/...?qplayPeer=ID

Dispositivo B (recibe): abrir shareUrl (auto-conexion) o conectar por ID:
await player.connectToPeer('ID-REMOTO');

player.getPeerShareUrl();
player.autoConnectFromUrl();
player.broadcastPeerState({ action: 'play' });
player.disconnectPeer();

- El receptor recibe el stream (audio/video/imagen) y sincroniza play/pause/seek.
- Las imagenes se transmiten con canvas keep-alive a 24 fps (requestFrame), sin
  fotogramas congelados.
- Sin bucles de llamadas: el que se une no reenvia su medio; el stream remoto
  nunca se re-transmite (sin eco).
- Servidor de señalizacion propio: opcion peerConfig.


--------------------------------------------------------------------------------
PERSONALIZACION Y CSS
--------------------------------------------------------------------------------
new QPlay('#player', {
  src: 'video.mp4',
  uiAccent: '#00f2fe',
  uiLang: 'es',
  uiLabels: { 'Reproducir': 'Play', 'Pausar': 'Pause' }
});

Variables CSS:
.qplay-ui { --qp-accent: #ff5722; --qp-bg: rgba(18,18,22,.93); }
.qplay[data-qplay-kind="audio"] { --qplay-audio-bg: linear-gradient(160deg,#123,#012); }

Disponibles: --qp-accent, --qp-bg, --qp-fg, --qp-muted, --qp-hover, --qp-track,
--qplay-audio-bg.
Clases utiles: .qplay, .qplay-ui, .qplay-viz, .qplay-auto-watermark.
El contenedor marca data-qplay-kind="audio|video|image", data-drop="1" al
arrastrar archivos encima y data-drop-label con el texto del overlay.


--------------------------------------------------------------------------------
ELIMINAR EL WATERMARK Y LA SKIN
--------------------------------------------------------------------------------

ELIMINAR EL WATERMARK (.qplay-auto-watermark)
---------------------------------------------
El badge "QPlay v8.3.1" que aparece arriba a la izquierda se inyecta siempre en
el constructor. Tres formas de quitarlo:

A) Al destruir el reproductor (limpia TODO, incluido el watermark):
   player.destroy();

B) En caliente, sin destruir el reproductor:
   document.querySelectorAll('.qplay-auto-watermark').forEach(el => el.remove());

C) Ocultarlo con CSS (queda en el DOM pero no se ve):
   .qplay-auto-watermark { display: none !important; }

ELIMINAR LA SKIN INTEGRADA (.qplay-ui)
--------------------------------------
A) Evitar que se cree: pasar ui:false al constructor.
   new QPlay('#player', { src: 'video.mp4', ui: false });
   Tambien desactivan la skin: ui:'native', ui:'none', ui:'off', controls:false.

B) En caliente, con el reproductor ya creado:
   player.disableUI();

C) Al destruir el reproductor:
   player.destroy();

D) Forzar que vuelva a aparecer (si la habias desactivado):
   player.enableUI();

DIFERENCIA CLAVE
----------------
- destroy() libera TODO: medio, Web Audio, blob URLs, listeners, Bluetooth,
  P2P, watermark y skin. El reproductor queda inutilizable.
- disableUI() solo quita la skin; el reproductor sigue funcionando con sus
  controles nativos (si controls:true).
- Quitar el watermark manualmente (opcion B) no afecta al reproductor.

EJEMPLO COMPLETO
----------------
const player = new QPlay('#player', {
  src: 'musica.opus',
  ui: false          // no crear la skin
});
// Si igual queres sacar el watermark:
document.querySelectorAll('.qplay-auto-watermark').forEach(el => el.remove());


--------------------------------------------------------------------------------
IDIOMAS
--------------------------------------------------------------------------------
uiLang: 'es' (por defecto) o 'en' (diccionario ingles incluido).
uiLabels permite sobrescribir cualquier texto y agregar idiomas propios.
La prioridad es: uiLabels del constructor > uiLabels de enableUI > diccionario
del idioma > espanol.


--------------------------------------------------------------------------------
CORS Y ECUALIZADOR
--------------------------------------------------------------------------------
- El ecualizador, el volumen extra y el visualizador usan Web Audio
  (createMediaElementSource), que exige CORS correcto en el servidor del medio
  (Access-Control-Allow-Origin).
- Si un medio cross-origin falla, QPlay reintenta UNA sola vez sin credenciales.
- Si el servidor no envia cabeceras CORS, el medio puede reproducirse igual, pero
  sin EQ, visualizador ni capturas: usa un proxy o configura el servidor.
- La cadena Web Audio se desconecta limpiamente en cada cambio de medio (sin
  nodos fantasma ni audio mudo tras un reintento).


--------------------------------------------------------------------------------
COMPATIBILIDAD DE NAVEGADORES
--------------------------------------------------------------------------------
Funcion                          Chrome/Edge   Firefox      Safari        Opera
Audio/video/imagen + deteccion   Si            Si           Si            Si
Skin, cola, EQ, comandos         Si            Si           Si            Si
HLS                              Si (hls.js)   Si (hls.js)  Si (nativo)   Si (hls.js)
DASH                             Si            Si           Segun MSE     Si
Calidad HLS/DASH                 Si            Si           Segun motor   Si
PiP / pantalla completa          Si            Si           PiP webkit    Si
Grabacion (captureStream)        Si            Si           Parcial       Si
Visualizador                     Si            Si           Si            Si
Media Session                    Si            Parcial      Parcial       Si
Salida de audio                  Si            Segun ver.   No            Si
Web Bluetooth (BLE)              Si            No           No            Si
Web Serial                       Si (escrit.)  No           No            Parcial
Gamepad API                      Si            Si           Si            Si
P2P (WebRTC)                     Si            Si           Si            Si


--------------------------------------------------------------------------------
CHANGELOG
--------------------------------------------------------------------------------
8.3.1 - Auditoria profunda: 16 correcciones sobre 8.3.0 (retrocompatible)
   1. persist/resume: la posicion se guardaba bajo la clave de la pista nueva.
   2. La salida de audio guardada no se reaplicaba al AudioContext.
   3. Subtitulos: indice resuelto por identidad (no por posicion).
   4. Drag & drop: los .srt/.vtt soltados junto al video ahora se adjuntan.
   5. add(src, indice invalido) agregaba al principio; ahora al final.
   6. setEQ() aceptaba indices no enteros.
   7. resume se perdia en el remount video->audio.
   8. move() con URLs duplicadas perdia la pista actual.
   9. Selector del temporizador mostraba "Apagado" mientras corria.
  10. El menu no se reconstruye mientras se arrastra un slider.
  11. PeerJS: peer fallido antes de abrir ya no queda cacheado.
  12. bindGamepad() llamado dos veces dejaba un rAF huerfano.
  13. Grabacion: pistas de captura anteriores no se detenian.
  14. Overlay de arrastre ahora se traduce con uiLang.
  15. subtitlechange se emitia dos veces por cambio.
  16. Si una carga fallaba, la UI conservaba el indice viejo.

8.3.0 - "Cola viva, calidad y memoria"
  A. Cola editable: add(), remove(), move(), clear() + evento playlistchange.
     UI con quitar/subir/bajar por item y reordenar arrastrando.
  B. Memoria: persist y resume (opt-in), posicion por fuente, setPersist(),
     setResume(), getSavedPosition(), clearSavedState().
  C. Calidad HLS/DASH: getQualities(), setQuality(), audioOnly().
     Subtitulos multipista: addSubtitleTrack(), getSubtitleTracks(),
     setSubtitleTrack(), con selector en la UI.
  D. Bucle A-B, temporizador con sleepend y visualizador de audio opcional.
  E. Drag & drop, pegar URL, comandos nuevos, uiLang 'en', version sincronizada.

8.2.3 - Solo documentacion (README). Sin cambios de codigo respecto de 8.2.2.

8.2.2 - Estabilidad de produccion (13 correcciones)
   1. _broadcastPeerState renombrado + alias publico (bloqueaba toda carga).
   2. Cadena Web Audio desconectada al limpiar (fin de nodos fantasma).
   3. play() siempre devuelve Promise.
   4. Blob URLs de subtitulos revocados al cambiar/destruir.
   5. load() conserva la cola; playIndex() restaura el indice ante fallo.
   6. setVolume() valida isFinite antes de asignar.
   7. autoInit() con un solo flujo de carga.
   8. setExtraVolume() valida NaN.
   9. setEQ() valida NaN + ganancias persistentes.
  10. Canvas P2P keep-alive para imagenes; propiedad fantasma eliminada.
  11. P2P sin llamadas duplicadas.
  12. Puerto serie: parseo de saltos de linea de una pasada.
  13. Esc cierra el menu desde cualquier input/select y devuelve el foco.

8.2.0 - Deteccion dinamica sin listas fijas, remount universal video a audio,
        CSS integrado corregido (scrollbars, tactil, estado vacio, iconos SVG).

8.1.1 SP21 - Base: nucleo, skin, Bluetooth, serie, mandos, Media Session,
        salida de audio, P2P.


--------------------------------------------------------------------------------
PRIVACIDAD
--------------------------------------------------------------------------------
QPlay no envia datos a servidores de Quail Software ni incluye telemetria.
El P2P usa la señalizacion publica de PeerJS (configurable). BLE, puerto serie y
seleccion de salida requieren permisos explicitos del usuario y HTTPS.
Las preferencias con persist:true se guardan solo en el localStorage del usuario.


--------------------------------------------------------------------------------
LICENCIA (MIT)
--------------------------------------------------------------------------------
MIT License

Copyright (c) 2026 Quail Software

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


--------------------------------------------------------------------------------
CREDITOS
--------------------------------------------------------------------------------
QPlay.js - © 2026 Quail Software. Licencia MIT.
Calidad paraguaya 🇵🇾 - Hecho en Paraguay para todo el mundo.

Librerias opcionales cargadas bajo demanda, cada una bajo su propia licencia:
hls.js (Apache-2.0), dash.js (BSD-3-Clause), PeerJS (MIT).

Demo: https://rmi-qplay.pages.dev
npm:  https://www.npmjs.com/package/qplayjs
================================================================================
--------------------------------------------------------------------------------
CONTROL POR VOZ (8.4.0)
--------------------------------------------------------------------------------
Requiere el add-on qplay.voice.js pegado al final de qplay.mfull.js.
Micrófono: HTTPS + permiso del usuario. Chrome/Edge/Safari.
En Firefox no hay micrófono, pero el campo de texto y voice.parse() funcionan.

ACTIVAR
player.voice.start()          escucha continua
player.voice.once(6000)       una frase, 6 segundos
player.voice.stop()
player.voice.toggle()
player.voice.isSupported()
player.voice.parse('QPlay siguiente')    sin micrófono
player.voice.setLanguage('es-ES'|'en-US'|'pt-BR')
player.voice.addWakeWord('che reproductor')
player.voice.addCommand('ponelo fuerte', 'volume:90')

PALABRA DE ACTIVACIÓN
"QPlay" se pronuncia KIUPLEY. Se aceptan: qplay, kiupley, kiu plei, kiuplay,
kiu play, cu play, cue play, key play, q play, quei play, quiplay.
Se ignoran acentos y mayúsculas. Prefijos válidos: oye, hey, ok, che, por favor.

COMANDOS (ES / EN)                                  ACCIÓN
reproducir, reproduce, dale / play, start           play
pausa, pausar, detener / pause, stop                pause
play pausa, alternar / toggle                       toggle
siguiente, proxima, salta / next, skip              next
anterior, previa / previous, back                   previous
silencio, silenciar / mute, unmute                  mute
sube el volumen, mas volumen / volume up, louder    volumeup[:N]
baja el volumen, menos volumen / volume down        volumedown[:N]
volumen al 50 / volume 50                           volume:50
velocidad 1.5 / speed 1.5                           speed:1.5
ir a 90, saltar a 90 / seek to 90                   seek:90
adelantar 10 / forward 10                           forward:10
retroceder 10 / rewind 10                           rewind:10
pantalla completa / fullscreen                      fullscreen
imagen en imagen / pip                              pip
captura, foto / snapshot, capture                   snapshot
grabar / record                                     record
aleatorio, mezclar / shuffle, random                shuffle
repetir / repeat, loop                              repeat
visualizador / visualizer                           visualizador
calidad auto / quality auto                         quality:auto
calidad 2 / quality 2                               quality:2
modo solo audio / audio only                        audioonly
subtitulos 1 / subtitles 1                          subtitle:1
subtitulos apagados / subtitles off                 subtitle:off
bucle a b 30 45 / ab loop 30 45                     abloop:30:45
quitar bucle / clear loop                           abloop (quita)
dormir en 20 / sleep in 20                          sleep:20
cancelar temporizador / cancel sleep                sleep:0
vaciar lista / clear playlist                       clear
reanudar posicion / resume position                 resume

NÚMEROS
Acepta dígitos ("volumen 40") y palabras en español e inglés
(cero a cien / zero a hundred): "volumen al cincuenta".

COMANDOS DE TEXTO NUEVOS
voice            alterna escucha
voice:on/off     activa o desactiva
voiceonce:6      escucha 6 segundos
voicelang:en-US  cambia idioma
say:QPlay pausa  interpreta una frase

EVENTOS
voice:listening  { active, lang }
voice:transcript { transcript, confidence }   todo lo que oye
voice:detected   { transcript, wakeWord, confidence }
voice:command    { phrase, command, transcript }
voice:unknown    { transcript }
voice:error      { error, message }
error            VOICE_NOT_SUPPORTED / VOICE_PERMISSION_DENIED

MENÚ INTEGRADO
Nueva sección "Control por voz": toggle de escucha, selector de idioma,
botón "Escuchar 6 s" y campo de texto para probar frases sin micrófono.

DECLARATIVO
<div data-qplay-src="tema.opus" data-qplay-voice></div>

PRIVACIDAD
En Chrome y Edge el reconocimiento de voz lo hace el servicio en la nube del
navegador: el audio SÍ sale del dispositivo. Safari puede procesar en el
equipo según idioma y versión. QPlay no envía nada a servidores de Quail
Software. Para procesamiento 100% local hace falta un motor aparte
(Vosk / Whisper WASM).

ERRORES COMUNES
not-allowed          permiso de micrófono denegado (se detiene solo)
network              sin conexión al servicio del navegador
no-speech            silencio (se ignora, sigue escuchando)
NOT_SUPPORTED        Firefox: usá el campo de texto
--------------------------------------------------------------------------------
