================================================================================
# QPlay.js

Reproductor multimedia universal con detección dinámica de formatos, voz «Remanso», insignia estacional y plugin de anuncios VAST.

## Instalación

### CDN

```html
<!-- Núcleo -->
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8/qplay.mfull.js"></script>

<!-- Anuncios (opcional) -->
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8/qplay-vast.js"></script>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8/qplay-ads.js"></script>

<!-- Google IMA (opcional, requiere qplay-ads.js) -->
<script src="https://imasdk.googleapis.com/js/sdkloader/ima3.js"></script>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8/qplay-ima.js"></script>
QPLAY.JS 8.5.1
================================================================================
Reproductor multimedia universal en un solo archivo: audio, video e imagen.
Deteccion de formatos 100% dinamica (sin listas fijas), cola editable, calidad
HLS/DASH, ecualizador, grabacion, subtitulos multipista, Bluetooth, mandos,
Media Session, visualizador, memoria, P2P, control por voz «REMANSO» e
INSIGNIA ESTACIONAL nativa (codorniz SVG que cambia sola segun la fecha).
Un archivo. Cero dependencias obligatorias. Licencia MIT.

CALIDAD PARAGUAYA 🇵🇾
Hecho con orgullo en Paraguay, para todo el mundo.

Demo en vivo:  https://rmi-qplay.pages.dev
Paquete npm:   https://www.npmjs.com/package/qplayjs
Licencia:      MIT
Dependencias:  0


--------------------------------------------------------------------------------
CDN
--------------------------------------------------------------------------------
jsDelivr (version exacta):
https://cdn.jsdelivr.net/npm/qplayjs@8.5.1/qplay.mfull.js

jsDelivr (siempre la ultima 8.x, no se desactualiza con los parches):
https://cdn.jsdelivr.net/npm/qplayjs@8/qplay.mfull.js

unpkg:
https://unpkg.com/qplayjs@8.5.1/qplay.mfull.js


--------------------------------------------------------------------------------
INSTALACION
--------------------------------------------------------------------------------
Opcion A - CDN:
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.5.1/qplay.mfull.js"></script>

Opcion B - npm:
npm install qplayjs

const QPlay = require('qplayjs');   // CommonJS
import QPlay from 'qplayjs';        // ESM via bundler

Requiere entorno con DOM (navegador). No apto para SSR ni Node puro.

IMPORTANTE: desde la 8.5.0 la voz y la insignia viven dentro del nucleo.
Si venias de la 8.4.0 con el add-on qplay.voice.js o con el bloque de insignia
pegado al final, ELIMINALOS. Dejan de hacer falta y rompen los reproductores
nuevos (definen voice como getter sin setter y el constructor asigna this.voice).


--------------------------------------------------------------------------------
INICIO RAPIDO
--------------------------------------------------------------------------------
Con JavaScript:

<div id="player" style="width:640px;height:360px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.5.1/qplay.mfull.js"></script>
<script>
  const player = new QPlay('#player', { src: 'musica.opus' });
</script>

Sin escribir JavaScript:

<div data-qplay-src="musica.opus" style="width:640px;height:360px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.5.1/qplay.mfull.js"></script>

Con todo activado:

const player = new QPlay('#player', {
  playlist: [
    { url: 'a.opus', title: 'Tema 1', artist: 'Quail', artwork: 'cover.jpg' },
    { url: 'b.webm', title: 'Tema 2' },
    'c.mp3'
  ],
  autoplay: true,
  persist: true,          // recuerda volumen, EQ, velocidad, salida, idioma
  resume: true,           // retoma cada fuente donde la dejaste
  visualizer: true,       // espectro en modo audio
  voiceClarity: 'max',    // maxima claridad de reconocimiento
  watermark: true,        // insignia estacional
  watermarkSize: 18,      // tamaño de uña
  halloweenFrom: 25,      // araña desde el 25 de octubre
  uiAccent: '#00f2fe',
  uiLang: 'es'
});

player.voice.start();          // 🎤 «Remanso, siguiente»
await player.add('d.flac');    // encolar sin cortar lo que suena
player.move(3, 0);             // mover al principio
player.setSleepTimer(30);      // pausa sola en 30 minutos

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
voiceLang ...................... ''. Idioma de voz. Vacio = sigue a uiLang.
voiceClarity ................... 'normal'. 'off' | 'normal' | 'max'.
watermark ...................... true. Insignia estacional. false la quita.
watermarkSize .................. 18. Px de la insignia (12 a 48).
watermarkSeason ................ 'auto'. 'quail'|'flag'|'spider'|'santa'|'auto'.
halloweenFrom .................. 25. Dia de octubre desde el que sale la araña.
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
QPlay.version ................... '8.5.07'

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
                                Indice invalido = agrega al final.
remove(index) ................... item | null. Quita y ajusta el indice actual.
move(from, to) .................. boolean. Reordena (soporta URLs duplicadas).
clear() ......................... true. Vacia la cola y limpia el medio.
playIndex(i) .................... Promise<Element>. Si falla, restaura el indice.
next() / previous() ............. Promise. Respetan shuffle y repeat.
toggleShuffle() ................. boolean.
setRepeatMode(mode?) ............ 'none' | 'all' | 'one'. Sin argumento, cicla.
playlist / currentIndex ......... Propiedades de estado.

AUDIO Y ECUALIZADOR
setEQ(banda, dB) ................ 0=60 Hz, 1=230 Hz, 2=910 Hz, 3=3,6 kHz,
                                4=14 kHz. Rango recomendado -12 a +12 dB.
                                Solo acepta indices enteros.
                                Las ganancias persisten entre pistas.
setExtraVolume(factor) .......... 1 a 3 (100% a 300%).
getAudioOutputs() ............... Promise<[{id, label, groupId}]>.
setAudioOutput(id) .............. Enruta audio (elemento + AudioContext).
                                '' = predeterminada.
requestAudioOutput() ............ Selector nativo (requiere gesto del usuario).

CALIDAD Y MODO SOLO AUDIO
getQualities() .................. { auto, current, levels }.
                                levels = [{index, height, width, bitrate, label}]
                                Sin stream adaptativo: levels = [].
setQuality(i) ................... boolean. -1 = automatico. HLS y DASH.
audioOnly(on) ................... boolean. Ahorro de datos. Emite audioonlychange
                                con { enabled, mode }.

SUBTITULOS
addSubtitleTrack(source, opts?) . Promise<track>. Acepta File, Blob o URL.
                                opts = { label, srclang, select }.
                                Convierte SRT a VTT automaticamente.
getSubtitleTracks() ............. [{index, label, language, mode}].
setSubtitleTrack(i) ............. boolean. -1 apaga todas.
loadLocalSubtitle(file) ......... Promise<track>. Compatibilidad: agrega la pista
                                local y la deja activa.

VIDEO E IMAGEN
togglePiP() ..................... Promise<boolean>. Picture-in-Picture.
toggleFullscreen() .............. Promise<boolean>. Pantalla completa.
snapshot() ...................... Promise<Blob PNG | null>. null si no hay imagen
                                o el canvas esta contaminado por CORS.

GRABACION
startRecording() ................ Captura el medio activo.
stopRecording() ................. Promise<Blob>. WebM (VP9/VP8 + Opus, o Opus).
isRecording ..................... Propiedad de estado.

BUCLE A-B Y TEMPORIZADOR
setABLoop(a, b?) ................ {a, b} | null. b por defecto = a + 10.
                                setABLoop(null) lo quita.
getABLoop() ..................... {a, b} | null.
setSleepTimer(min) .............. number. Pausa tras N minutos (max 1440).
                                0 lo cancela.
getSleepTimer() ................. { active, minutes, remaining } (remaining en s).
                                minutes = valor configurado, estable.

PERSISTENCIA Y REANUDACION
setPersist(on) .................. boolean. Activa el guardado en caliente.
setResume(on) ................... boolean. Activa la reanudacion.
getSavedPosition(source) ........ number. Segundos guardados (0 si no hay).
clearSavedState() ............... true. Borra preferencias y posiciones.

VISUALIZADOR
setVisualizer(on) ............... boolean. Espectro con AnalyserNode.
                                Solo en modo audio. Requiere CORS.

INSIGNIA
refreshWatermark() .............. Element | null. Redibuja segun fecha y opciones.
setWatermark(on) ................ boolean. Muestra u oculta la insignia.
setWatermarkSeason(s) ........... string. 'auto'|'quail'|'flag'|'spider'|'santa'.
setWatermarkSize(px) ............ number. 12 a 48 px.
setWatermarkDate(d) ............. { fecha, temporada }. Simula una fecha.
                                null vuelve a la fecha real.
setHalloweenFrom(day) ........... number. 1 a 31.
QPlay.watermarkSeasons .......... ['quail','flag','spider','santa'] (estatico).
QPlay.watermarkSeasonOf(d, from) string. Temporada de esa fecha (estatico).
QPlay.watermarkArt(season, size) string SVG suelto (estatico).

MEDIA SESSION
enableMediaSession() ............ boolean. Auriculares, pantalla de bloqueo.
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
                                ResizeObserver, temporizadores, visualizador,
                                microfono, insignia y su registro, UI, Bluetooth,
                                mandos y P2P.


--------------------------------------------------------------------------------
INSIGNIA ESTACIONAL  🐦
--------------------------------------------------------------------------------
Parte del motor desde la 8.5.0. No es un plugin ni un bloque pegado: el arte,
las temporadas, el reloj y la limpieza viven dentro de qplay.mfull.js.

QUE SE VE
Una codorniz SVG de 18 px (tamaño de uña) arriba a la izquierda, que cambia
sola segun la fecha:

  1 – 31 de mayo ............... bandera paraguaya (estrella y laurel)
  25 – 31 de octubre ........... araña colgando de su hilo, se balancea
  1 – 31 de diciembre .......... codorniz con mini gorrito rojo y pompon
  resto del año ................ codorniz

El 25 es configurable: con halloweenFrom: 31 la araña sale solo el 31.

CAMBIA SOLA
Un unico reloj interno consulta el dia cada 20 segundos y reverifica al instante
en visibilitychange, focus y pageshow. Si el dia cambio y la temporada es otra,
redibuja la insignia sin recargar ni llamar a nada. Sobrevive a pestaña en
segundo plano y a suspension del equipo.

Un solo reloj para todas las instancias: si tenes cinco reproductores, no hay
cinco timers. Cada destroy() saca su instancia del registro.

OJO CON EL 30 → 31 DE OCTUBRE
Los dos dias caen dentro de la ventana de Halloween, asi que la araña se queda
y no vas a ver ningun cambio. Los saltos reales son:
  31 oct → 1 nov ............... araña → codorniz
  30 nov → 1 dic ............... codorniz → gorrito
  30 abr → 1 may ............... codorniz → bandera
  31 may → 1 jun ............... bandera → codorniz

PROBAR SIN ESPERAR EL CALENDARIO
player.setWatermarkDate('2026-05-01');   // { temporada: 'flag' }
player.setWatermarkDate('2026-10-31');   // { temporada: 'spider' }
player.setWatermarkDate('2026-11-01');   // { temporada: 'quail' }
player.setWatermarkDate('2026-12-01');   // { temporada: 'santa' }
player.setWatermarkDate(null);           // vuelve a la fecha real

player.setWatermarkSeason('spider');     // forzar sin tocar la fecha
player.setWatermarkSeason('auto');       // que mande el reloj
player.setWatermarkSize(24);
player.setWatermark(false);              // sin insignia
player.setHalloweenFrom(31);             // araña solo el 31

REUTILIZAR EL ARTE FUERA DEL REPRODUCTOR
QPlay.watermarkArt('santa', 64)          // string SVG, lo pegas donde quieras
QPlay.watermarkSeasonOf(new Date(), 25)  // 'quail' | 'flag' | 'spider' | 'santa'
QPlay.watermarkSeasons                   // lista de temporadas

DETALLES
- pointer-events: none: nunca tapa los controles.
- Sin texto: el aria-label lleva marca y version, sigue siendo accesible.
- z-index 4, por debajo de la skin (5) y del overlay de arrastre (7).
- Animaciones suaves, todas apagadas con prefers-reduced-motion.
- Evento watermarkchange { enabled, season } en cada cambio.
- En la skin: menu → Ajustes → Insignia / Temporada / Tamaño.


--------------------------------------------------------------------------------
CONTROL POR VOZ · «REMANSO»  🎤
--------------------------------------------------------------------------------
Integrado en el nucleo. No necesita add-on ni archivo extra.
Microfono: HTTPS + permiso del usuario. Chrome / Edge / Safari.
En Firefox no hay microfono, pero el campo de texto y voice.parse() funcionan
igual porque el interprete de frases es JavaScript puro.

POR QUE «REMANSO»
Antes la palabra era «QPlay» (kiupley): no existe en el diccionario y el motor
la transcribia como "que play", "cupley", "kiu plei"... y se perdia el comando.
«Remanso» es una palabra real de tres silabas: el reconocimiento la escribe
bien y de forma estable.

ACTIVAR
player.voice.start() ............ Escucha continua.
player.voice.once(6000) ......... Una frase, 6 segundos (lo mas fiable).
player.voice.stop() ............. Detiene.
player.voice.toggle() ........... Alterna. Devuelve el estado.
player.voice.isSupported() ...... boolean.
player.voice.isListening ........ Propiedad de estado.
player.voice.parse('Remanso siguiente') ... Sin microfono.
player.voice.setLanguage('es-ES'|'es-AR'|'es-MX'|'en-US'|'pt-BR'|'fr-FR')
player.voice.clarity('off'|'normal'|'max')
player.voice.setWakeWord('lo que quieras')
player.voice.addWakeWord('che remanso')
player.voice.addCommand('ponelo fuerte', 'volume:90')
await player.voice.warmup() ..... Pide permiso de microfono antes de tiempo.
player.voice.history ............ Ultimas 40 transcripciones con alternativas.
player.voice.dispose() .......... Limpia el microfono.

PALABRA DE ACTIVACION
Se aceptan estas formas (sin acentos ni mayusculas):
remanso, re manso, remansos, remanzo, remaso, el manso, remansso
Prefijos validos: oye, hey, ok, che, por favor, please.
Compatibilidad: sigue aceptando qplay / kiupley y variantes.
Se puede apagar con player.voice.useLegacy = false.

MATCHING DIFUSO
Si el motor escribe algo parecido, se acepta igual por distancia de edicion.
Tolerancia configurable: player.voice.fuzzy (0 a 3, por defecto 2).
Ejemplo: "remanzo siguiente" -> next.

TRES NIVELES DE CLARIDAD
off ....... sin ducking ni pitido, 3 alternativas, difuso 1, sin parcial.
normal .... ducking 15%, 5 alternativas, difuso 2, pitido, parcial. (default)
max ....... PAUSA el audio mientras hablas, 5 alternativas, difuso 3, pitido.
            Es el mas fiable si el microfono capta la musica.

player.voice.clarity('max');   // o desde el menu: Control por voz > Claridad

QUE MEJORA LA CLARIDAD
- Confianza minima 0: ya no se descartan frases validas en silencio.
- 5 alternativas por frase: se prueban todas hasta encontrar comando.
- El indice de resultado se resetea en CADA arranque (incluido el
  auto-reinicio): antes se perdia la primera frase de cada sesion nueva.
- Ducking o pausa del audio mientras escucha: el microfono deja de oir la musica.
- Transcripcion parcial en vivo + pitido de inicio y fin.
- Aviso de silencio a los 9 segundos sin captar nada.
- Reglas por instancia con prioridad determinista.
- El numero se extrae despues de la frase, no de toda el habla.

COMANDOS DE VOZ (ES / EN)                            ACCION
──────────────────────────────────────────────────────────────────────────────
reproducir, reproduce, dale / play, start            play
pausa, pausar, detener / pause, stop                 pause
play pausa, alternar / toggle                        toggle
siguiente, proxima, salta / next, skip               next
anterior, previa / previous, back                    previous
silencio, silenciar / mute, unmute                   mute
sube el volumen, mas volumen / volume up, louder     volumeup[:N]
baja el volumen, menos volumen / volume down         volumedown[:N]
volumen al 50 / volume 50                            volume:50
velocidad 1.5 / speed 1.5                            speed:1.5
ir a 90, saltar a 90 / seek to 90                    seek:90
adelantar 10 / forward 10                            forward:10
retroceder 10 / rewind 10                            rewind:10
pantalla completa / fullscreen                       fullscreen
imagen en imagen / pip                               pip
captura, foto / snapshot, capture                    snapshot
grabar / record                                      record
aleatorio, mezclar / shuffle, random                 shuffle
repetir / repeat, loop                               repeat
visualizador / visualizer                            visualizer
calidad auto / quality auto                          quality:auto
calidad 2 / quality 2                                quality:2
modo solo audio / audio only                         audioonly
subtitulos 1 / subtitles 1                           subtitle:1
subtitulos apagados / subtitles off                  subtitle:off
bucle a b 30 45 / ab loop 30 45                      abloop:30:45
quitar bucle / clear loop                            abloop (quita)
dormir en 20 / sleep in 20                           sleep:20
cancelar temporizador / cancel sleep                 sleep:0
vaciar lista / clear playlist                        clear
reanudar posicion / resume position                  resume

NUMEROS
Acepta digitos ("volumen 40") y palabras en espanol e ingles (cero a cien /
zero a hundred): "volumen al cincuenta".

ALCANCE
addCommand() y addWakeWord() son POR INSTANCIA. Si tenes dos reproductores,
agregalos en cada uno.

DIAGNOSTICO
player.on('voice:transcript', d => console.log(d.alternatives, d.confidence));
player.on('voice:unknown', d => console.log('no matcheo:', d.transcript));
Con lo que salga ahi, agregas la variante exacta:
player.voice.addWakeWord('lo que el motor escribio');

MENU INTEGRADO
Seccion «Control por voz»: toggle de escucha, selector de idioma (6),
selector de claridad (3), boton «Escuchar 6 s» y campo de texto para probar
frases sin microfono.


--------------------------------------------------------------------------------
PLUGIN DE ANUNCIOS · qplay-ads.js (v9, febrero-marzo 2027)
--------------------------------------------------------------------------------
Plugin separado para monetizacion. Se carga bajo demanda, no toca el nucleo.

INSTALACION
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9/qplay.mfull.js"></script>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9/qplay-ads.js"></script>

API
player.ads.request(vastUrl) ............. Carga y reproduce anuncio VAST
player.ads.disable() .................... Desactiva anuncios (usuarios premium)
player.ads.skip() ....................... Salta el anuncio actual (si es skippable)
player.ads.getCurrent() ................. Info del anuncio activo o null
player.ads.isRunning() .................. boolean. Hay anuncio reproduciendose

EVENTOS
ads:start ............... { type: 'pre-roll'|'mid-roll'|'post-roll' }
ads:end ................. { type, duration }
ads:skip ................ { type, watched }
ads:error ............... { type, code, message }
ads:impression .......... { type, trackingUrls }
ads:click ............... { type, clickThroughUrl }
ads:quartile ............ { type, quartile: 25|50|75|100 }

TIPOS DE ANUNCIOS
- Pre-roll: antes del contenido (default)
- Post-roll: al final del contenido
- Mid-roll: durante el contenido (requiere puntos de insercion en HLS/DASH)
- Companion ads: banners laterales sincronizados (v9.1)

ESTANDARES
- VAST 4.0 nativo (parser propio, ~8 KB, sin dependencias)
- VPAID 2.0 (anuncios interactivos)
- Google IMA SDK (plugin aparte qplay-ads-ima.js, v9.2)

EJEMPLO
const player = new QPlay('#player', { src: 'video.mp4' });

// Cargar anuncio pre-roll
await player.ads.request('https://adserver.com/vast.xml');

// Eventos
player.on('ads:start', ({ type }) => console.log('Anuncio:', type));
player.on('ads:quartile', ({ quartile }) => console.log(quartile + '% visto'));

// Usuario premium: sin anuncios
player.ads.disable();

CONFIGURACION
player.ads.configure({
  skipAfter: 5,           // segundos antes de poder saltar (0 = no skippable)
  timeout: 10000,         // ms para cargar el anuncio
  fallback: 'continue',   // 'continue' | 'pause' | 'error' si falla el anuncio
  companionSlot: '#ad'    // selector CSS para companion ads
});

NOTAS
- Los anuncios se reproducen en el mismo <video> del contenido
- No hay doble buffering: el anuncio reemplaza temporalmente el contenido
- El ecualizador y visualizador se pausan durante el anuncio
- Los mid-rolls requieren puntos de insercion en el manifest HLS/DASH
- VAST nativo funciona sin internet (una vez cargado el XML)
- IMA SDK requiere conexion a servidores de Google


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
watermarkchange ........ { enabled, season }
voice:listening ........ { active, lang, wake }
voice:state ............ { listening, lang, supported, clarity }
voice:session .......... { n }
voice:clarity .......... { level, duck, pauseWhileListening, cue, alternatives }
voice:wake ............. { name, words }
voice:transcript ....... { transcript, alternatives, confidence }
voice:detected ......... { transcript, wakeWord, exact, confidence }
voice:command .......... { phrase, command, transcript }
voice:unknown .......... { transcript, reason? }
voice:silence .......... { ms }
voice:error ............ { error, message }
ads:start / ads:end / ads:skip / ads:error / ads:impression / ads:click / ads:quartile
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
SUBTITLE_LOAD_FAILED, VOICE_NOT_SUPPORTED, VOICE_PERMISSION_DENIED,
BT_UNSUPPORTED, BT_CANCELLED, BT_FAILED, BT_CONNECT_FAILED, SERIAL_UNSUPPORTED,
GAMEPAD_UNSUPPORTED, SINK_UNSUPPORTED, SINK_FAILED, PICKER_UNSUPPORTED,
BAD_VALUE, UNKNOWN_COMMAND, PEER_UNAVAILABLE, PEER_ERROR, INVALID_PEER_ID,
ACTION_FAILED, BT_COMMAND, ADS_LOAD_FAILED, ADS_TIMEOUT, ADS_VAST_ERROR.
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
Control por voz .... toggle, idioma, claridad, escuchar 6 s, probar frase
Bluetooth y mandos . BLE, serie, Media Session, gamepad
Compartir (P2P) .... enlace, conectar por ID, desconectar
Ajustes ............ memoria, reanudar, insignia, temporada, tamaño, borrar datos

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
     data-qplay-voice
     data-qplay-voice-lang="es-ES"
     data-qplay-clarity="max"
     data-qplay-watermark-size="18"
     data-qplay-watermark-season="auto"
     data-qplay-halloween-from="25"
     data-qplay-lang="es"
     data-qplay-accent="#00f2fe"
     style="width:640px;height:360px"></div>

Para ocultar la insignia: data-qplay-no-watermark

Botones propios (desactivan la skin integrada en modo auto):
<button data-qplay-action="toggle">Play/Pausa</button>
<button data-qplay-action="volume" data-qplay-value="40">40%</button>
<button data-qplay-action="fullscreen">Pantalla completa</button>
<button data-qplay-action="voice">Control por voz</button>
<button data-qplay-action="voiceonce" data-qplay-value="6">Escuchar 6 s</button>
<button data-qplay-action="say" data-qplay-value="Remanso siguiente">Probar</button>
<button data-qplay-action="markseason" data-qplay-value="santa">Gorrito</button>

Atributos: data-qplay-src (una URL o varias separadas por |), data-qplay-autoplay,
data-qplay-muted, data-qplay-loop, data-qplay-persist, data-qplay-resume,
data-qplay-visualizer, data-qplay-voice, data-qplay-voice-lang, data-qplay-clarity,
data-qplay-no-watermark, data-qplay-watermark-size, data-qplay-watermark-season,
data-qplay-halloween-from, data-qplay-lang, data-qplay-ui-mode, data-qplay-accent.
Botones: data-qplay-action, data-qplay-value, data-qplay-for="#selector".
Para nodos agregados dinamicamente: QPlay.autoInit(contenedor).
El auto-init global corre solo en DOMContentLoaded.


--------------------------------------------------------------------------------
COMANDOS DE TEXTO
--------------------------------------------------------------------------------
Un unico interprete para voz, botones, puerto serie y mandos:

await player.bluetooth.runCommand('volume:40');
await player.bluetooth.runCommand('abloop:30:45');
await player.bluetooth.runCommand('say:Remanso siguiente');

play / pause / toggle ....... Reproduccion
stop ........................ Detener
next / previous ............. Pista
volume:N .................... 0-1 o 0-100
volumeup / volumedown ....... 5% (o :N)
mute ........................ Silencio
seek:N ...................... Ir a N segundos
forward:N / rewind:N ........ Saltos
speed:N ..................... Velocidad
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
voice ....................... Alterna escucha
voice:on / voice:off ........ Activa o desactiva
voiceonce:N ................. Escucha N segundos
voicelang:xx-XX ............. Cambia idioma de voz
wakeword:Remanso ............ Cambia la palabra de activacion
clarity:off|normal|max ...... Nivel de claridad del reconocimiento
say:frase ................... Interpreta una frase de voz
watermark[:on|off] .......... Muestra u oculta la insignia
markseason:TEMPORADA ........ auto|quail|flag|spider|santa
marksize:N .................. Tamaño de la insignia en px
markdate:YYYY-MM-DD ......... Simula fecha (vacio = fecha real)
halloweenfrom:N ............. Dia de octubre desde el que sale la araña

Valores invalidos lanzan QPlay.Error('BAD_VALUE'); comandos desconocidos,
'UNKNOWN_COMMAND'.


--------------------------------------------------------------------------------
BLUETOOTH Y DISPOSITIVOS
--------------------------------------------------------------------------------
Requiere HTTPS y un gesto del usuario (clic).
Web Bluetooth: Chrome/Edge/Opera. Web Serial: Chrome/Edge de escritorio.

player.bluetooth.support();
// { audioOutput, audioOutputPicker, ble, classicSerial, mediaSession,
//   gamepad, voice }

Audio Bluetooth normal (auriculares / parlantes):
No necesita codigo especial. Empareja el dispositivo en el sistema operativo
y elegilo desde el menu (Audio > Salida) o por API:
const salidas = await player.getAudioOutputs();
await player.setAudioOutput(salidas[1].id);
await player.requestAudioOutput();   // selector nativo

BLE:
const dev = await player.bluetooth.connect({ category: 'generic' });
// categorias: 'generic' | 'heart' | 'battery' | 'media'
console.log(dev.name, await dev.battery());
const stop = await dev.heartRate((bpm) => console.log(bpm));
const raw = await dev.read('battery_service', 'battery_level');
await dev.notify(servicio, caracteristica, (dataView) => {});
dev.reconnect(); dev.disconnect();
player.bluetooth.list();

Puerto serie (Bluetooth clasico SPP) con puente de comandos:
await player.bluetooth.serialConnect({ baudRate: 9600, bridge: true });
// Desde Arduino/ESP32: Serial.println("play")  ->  QPlay reproduce
// opts: { baudRate, bridge, name, filters, onData(line) }
// dev.write(texto), dev.disconnect()

Mando de juego:
const off = player.bluetooth.bindGamepad();
Mapa: A=toggle, B=mute, X=shuffle, Y=pantalla completa, LB/RB=anterior/siguiente,
Back=repeat, Start=toggle, D-Pad arriba/abajo=volumen, D-Pad izq/der=-5 s/+5 s.
Personalizable: bindGamepad({ map: { 0: 'play', 1: 'next' } }).

QPlay no empareja dispositivos: eso lo hace el sistema operativo. Solo ve y
usa los que ya estan emparejados.


--------------------------------------------------------------------------------
P2P ENTRE DISPOSITIVOS
--------------------------------------------------------------------------------
Basado en PeerJS 1.5.5. Señalizacion en la nube publica de PeerJS (configurable);
el medio viaja directo por WebRTC.

Dispositivo A (comparte):
const { peerId, shareUrl } = await player.shareToPeer();

Dispositivo B (recibe): abrir shareUrl (auto-conexion) o conectar por ID:
await player.connectToPeer('ID-REMOTO');

player.getPeerShareUrl();
player.autoConnectFromUrl();
player.broadcastPeerState({ action: 'play' });
player.disconnectPeer();

- El receptor recibe el stream y sincroniza play/pause/seek.
- Las imagenes se transmiten con canvas keep-alive a 24 fps (requestFrame).
- Sin bucles de llamadas ni eco: el que se une no reenvia su medio.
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
arrastrar archivos y data-drop-label con el texto del overlay.
La insignia marca data-season="quail|flag|spider|santa".

QUITAR LA INSIGNIA (.qplay-auto-watermark)
Al crear el reproductor:
  new QPlay('#player', { src: 'x.mp3', watermark: false });

En caliente:
  player.setWatermark(false);   // la quita
  player.setWatermark(true);    // la trae de vuelta

Por CSS (una linea, vale para todos los reproductores):
  .qplay-auto-watermark { display: none !important; }

Por JavaScript directo:
  player._watermark?.remove();

Declarativo:
  <div data-qplay-src="x.mp3" data-qplay-no-watermark></div>

QUITAR LA INTERFAZ INTEGRADA (.qplay-ui)
Al crear el reproductor:
  new QPlay('#player', { src: 'x.mp3', ui: false });
  // o controls:false, o ui:'native'

En caliente:
  player.disableUI();     // vuelve a los controles nativos del navegador
  player.enableUI();      // la reactiva

Por CSS (oculta la skin pero deja el medio):
  .qplay-ui { display: none !important; }

Con ui:false tenes el medio sin skin y lo controlas por API o con tus propios
botones data-qplay-action. Ojo: la presencia de [data-qplay-action] en la
pagina ya desactiva la skin automaticamente en modo 'auto'.


--------------------------------------------------------------------------------
IDIOMAS
--------------------------------------------------------------------------------
uiLang: 'es' (por defecto) o 'en' (diccionario ingles incluido).
uiLabels permite sobrescribir cualquier texto y agregar idiomas propios.
Prioridad: uiLabels del constructor > uiLabels de enableUI > diccionario del
idioma > espanol.

voiceLang es independiente de uiLang: podes tener la interfaz en espanol y el
reconocimiento en ingles, o al reves. Se guarda con persist:true.
Idiomas de voz en el menu: es-ES, es-AR, es-MX, en-US, pt-BR, fr-FR.


--------------------------------------------------------------------------------
CORS Y ECUALIZADOR
--------------------------------------------------------------------------------
- El ecualizador, el volumen extra y el visualizador usan Web Audio
  (createMediaElementSource), que exige CORS correcto en el servidor del medio
  (Access-Control-Allow-Origin).
- Si un medio cross-origin falla, QPlay reintenta UNA sola vez sin credenciales.
- Si el servidor no envia cabeceras CORS, el medio puede reproducirse igual,
  pero sin EQ, visualizador ni capturas: usa un proxy o configura el servidor.
- La cadena Web Audio se desconecta limpiamente en cada cambio de medio.
- La salida de audio guardada se reaplica al AudioContext nuevo.


--------------------------------------------------------------------------------
COMPATIBILIDAD DE NAVEGADORES
--------------------------------------------------------------------------------
Funcion                          Chrome/Edge   Firefox      Safari        Opera
Audio/video/imagen + deteccion   Si            Si           Si            Si
Skin, cola, EQ, comandos         Si            Si           Si            Si
Insignia estacional SVG          Si            Si           Si            Si
HLS                              Si (hls.js)   Si (hls.js)  Si (nativo)   Si (hls.js)
DASH                             Si            Si           Segun MSE     Si
Calidad HLS/DASH                 Si            Si           Segun motor   Si
PiP / pantalla completa          Si            Si           PiP webkit    Si
Grabacion (captureStream)        Si            Si           Parcial       Si
Visualizador                     Si            Si           Si            Si
Voz - microfono                  Si            NO           Si            Si
Voz - campo de texto / parse()   Si            Si           Si            Si
Media Session                    Si            Parcial      Parcial       Si
Salida de audio                  Si            Segun ver.   No            Si
Web Bluetooth (BLE)              Si            No           No            Si
Web Serial                       Si (escrit.)  No           No            Parcial
Gamepad API                      Si            Si           Si            Si
P2P (WebRTC)                     Si            Si           Si            Si


--------------------------------------------------------------------------------
PRIVACIDAD
--------------------------------------------------------------------------------
QPlay no envia datos a servidores de Quail Software ni incluye telemetria.

VOZ: en Chrome y Edge el reconocimiento lo hace el servicio en la nube del
navegador, asi que el audio SI sale del dispositivo. Safari puede procesar en
el equipo segun idioma y version. Para procesamiento 100% local hace falta un
motor aparte (Vosk / Whisper WASM). El campo de texto y voice.parse() son
locales siempre.

INSIGNIA: la fecha se lee del reloj del sistema, en el dispositivo. No se
consulta ningun servidor ni se guarda la fecha en ningun lado.

ADS: los anuncios VAST pueden incluir tracking pixels y beacons que reportan
impresiones y clics al servidor del anunciante. QPlay no controla eso: es el
estandar de la industria. Los companion ads cargan iframes externos.

P2P: usa la señalizacion publica de PeerJS (configurable con peerConfig).
BLE, puerto serie, microfono y seleccion de salida requieren permisos
explicitos del usuario y HTTPS.
Las preferencias con persist:true se guardan solo en el localStorage del usuario.


--------------------------------------------------------------------------------
CHANGELOG
--------------------------------------------------------------------------------
8.5.07 - Insignia nativa (continuacion de la linea 8.5)
 · La insignia deja de ser un bloque pegado y pasa a ser parte de la clase:
   arte SVG, temporadas, reloj y limpieza viven dentro del nucleo.
 · Codorniz de 18 px en vez de la burbuja de texto "QPlay v8.x".
 · Mayo → bandera paraguaya · 25–31 oct → araña · diciembre → gorrito.
 · Reloj a prueba de suspension: intervalo de 20 s + visibilitychange + focus
   + pageshow. Un solo reloj para todas las instancias.
 · Opciones: watermark, watermarkSize, watermarkSeason, halloweenFrom.
 · API: refreshWatermark, setWatermark, setWatermarkSeason, setWatermarkSize,
   setWatermarkDate, setHalloweenFrom.
 · Estaticos: QPlay.watermarkArt, watermarkSeasonOf, watermarkSeasons.
 · Comandos: watermark, markseason, marksize, markdate, halloweenfrom.
 · Evento watermarkchange. Controles en el menu → Ajustes.
 · Declarativo: data-qplay-no-watermark, -watermark-size, -watermark-season,
   -halloween-from.

8.4.2 - Remanso y voz clara
 · «Kiupley» → «REMANSO»: palabra de diccionario, transcripcion estable.
 · Matching difuso por distancia de edicion.
 · Confianza minima 0; 5 alternativas por frase.
 · El indice de resultado se resetea en cada arranque: era la causa principal
   de "a veces no entiende".
 · Ducking del audio; en modo max se pausa la reproduccion.
 · Pitido, transcripcion parcial y aviso de silencio.
 · Tres niveles de claridad: off / normal / max.
 · warmup() e history con las ultimas 40 transcripciones.

8.4.1 - Unificacion: voz dentro del nucleo, sin add-on. Correcciones de los
        '\n' de subtitulos y del regex del puerto serie (SyntaxError), reglas
        por instancia, prioridad de frases, seccion de voz antes del pie.

8.4.0 - Control por voz (Web Speech API) en espanol e ingles.

8.3.1 - Auditoria profunda: 16 correcciones (posicion guardada bajo la clave
        correcta, salida de audio reaplicada al AudioContext, subtitulos por
        identidad, drag & drop de subtitulos, add() con indice invalido,
        setEQ entero, resume tras remount, move() con URLs duplicadas,
        temporizador estable, menu sin cortes al arrastrar, peer fallido
        limpio, gamepad sin bucles huerfanos, tracks de grabacion detenidos,
        overlay traducible, subtitlechange sin duplicar, indice resincronizado).

8.3.0 - "Cola viva, calidad y memoria": cola editable, persist/resume,
        calidad HLS/DASH, subtitulos multipista, bucle A-B, temporizador,
        visualizador, drag & drop, pegar URL, uiLang 'en'.

8.2.2 - Estabilidad de produccion (13 correcciones, incluida la critica de
        _broadcastPeerState que bloqueaba toda carga).

8.2.0 - Deteccion dinamica sin listas fijas, remount universal video a audio,
        CSS integrado corregido.

8.1.1 SP21 - Base: nucleo, skin, Bluetooth, serie, mandos, Media Session,
        salida de audio, P2P.


--------------------------------------------------------------------------------
MIGRACION DESDE 8.4.x
--------------------------------------------------------------------------------
La API de reproduccion es identica. Todo lo de 8.3.x sigue funcionando igual.
Solo hace falta:

1. ELIMINAR los bloques pegados al final: qplay.voice.js y el bloque de
   insignia. La 8.5.07 ya trae todo adentro. Dejarlos rompe los reproductores
   nuevos (definen voice como getter sin setter y el constructor asigna).

2. Cambiar la palabra que decis: ahora es «Remanso», no «QPlay».
   Las formas viejas siguen aceptandose por compatibilidad.
   Para desactivarlas: player.voice.useLegacy = false.

3. La burbuja de texto desaparece. Si la querias visible, no hay opcion para
   volver a ella: ahora es SVG. Para ocultar la insignia: watermark: false.

4. Si algo de voz no matchea, mira player.voice.history y agrega la variante
   exacta con player.voice.addWakeWord(). O subi la claridad:
   player.voice.clarity('max').


--------------------------------------------------------------------------------
ROADMAP
--------------------------------------------------------------------------------
v9 (febrero-marzo 2027):
 · qplay-ads.js: plugin de anuncios VAST nativo (pre-roll, post-roll, skip)
 · qplay-ads-ima.js: integracion con Google IMA SDK (opcional)
 · Companion ads: banners laterales sincronizados
 · Mid-roll ads: puntos de insercion en HLS/DASH
 · qplay-drm.js: plugin DRM (Widevine, FairPlay) - solo si hay contenido premium

v10 (segundo semestre 2027):
 · Editor de cola avanzado (filtros, busqueda, estadisticas)
 · Modo karaoke (letras sincronizadas LRC)
 · Integracion con servicios de streaming (Spotify Connect, Chromecast)
 · Temas de UI personalizables (dark, light, alto contraste)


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
GitHub: https://github.com/quailsoftware/qplayjs
================================================================================
