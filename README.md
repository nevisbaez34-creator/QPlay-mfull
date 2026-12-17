# QPlay 8.1.1 SP21 — `qplay.mfull.js`

Reproductor multimedia en **un solo archivo**, sin dependencias: audio, video e imagen, con interfaz integrada estilo Firefox, ecualizador, Bluetooth, mandos de juego, salida de audio seleccionable, Media Session y envío P2P.

Todo está dentro de `qplay.mfull.js`: núcleo, módulo Bluetooth, skin y **todo el CSS** (se inyecta solo en `<head>`; no hay `.css` aparte).

---

## 1. Cómo se integra

### Opción A — Una etiqueta, cero JavaScript

```html
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.1.1/qplay.mfull.js"></script>

<div data-qplay-src="musica.opus" style="width:480px;height:120px"></div>
<div data-qplay-src="video.webm"  style="width:640px;height:360px"></div>
```

Al cargar la página, cada elemento con `data-qplay-src` se convierte en un reproductor.

| Atributo | Efecto |
|---|---|
| `data-qplay-src="a.opus"` | Archivo o URL a reproducir |
| `data-qplay-src="a.opus \| b.webm \| c.mp3"` | Varias fuentes separadas por `\|` = lista de reproducción |
| `data-qplay-autoplay` | Intenta reproducir solo (el navegador puede bloquearlo, ver §7) |
| `data-qplay-muted`, `data-qplay-loop` | Silenciado / en bucle |
| `data-qplay-accent="#e22850"` | Color de acento de la interfaz |
| `data-qplay-ui-mode="false"` | Sin interfaz integrada (controles nativos del navegador) |

### Opción B — Con JavaScript

```html
<div id="player" style="width:480px;height:120px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@8.1.1/qplay.mfull.js"></script>
<script>
  const q = new QPlay('#player', { src: 'musica.opus' });
</script>
```

### Opción C — npm / bundler (CommonJS)

```js
const QPlay = require('https://cdn.jsdelivr.net/npm/qplayjs@8.1.1/qplay.mfull.js'); // también queda como window.QPlay en el navegador
```

> El archivo se puede incluir una sola vez por página. Servilo por `http(s)://` (no `file://`); Bluetooth y serie además exigen **HTTPS** (o `localhost`).

---

## 2. Reproducir `musica.opus` y `video.webm`

### Un archivo

```js
const musica = new QPlay('#audio', { src: 'musica.opus', autoplay: false });
const video  = new QPlay('#video', { src: 'video.webm' });
```

### Cambiar de archivo luego

```js
await q.load('musica.opus');   // URL o ruta
await q.load('video.webm');
await q.load(fileInput.files[0]); // objeto File de un <input type="file">
```

`load()` directo reemplaza la lista actual por ese único elemento.

### Mezclar ambos en una lista

```js
const q = new QPlay('#player');
await q.loadPlaylist([
  { url: 'musica.opus', title: 'Mi canción', artist: 'Yo', artwork: 'tapa.jpg' },
  'video.webm',
  'otra.mp3'
]);
```

Los objetos aceptan `url`, `title`, `artist`, `album` y `artwork` (o `cover`/`poster`); la interfaz los muestra.

### Cómo se decide si es audio o video

* **Por extensión**: `.opus .mp3 .ogg .oga .wav .flac .m4a .aac .weba .mka` → `<audio>`; `.jpg .png .gif .webp .avif .svg …` → imagen; el resto → `<video>`.
* **`.webm` / `.mp4` / `.mkv` sin imagen** (por ejemplo, un `.webm` que solo trae Opus): se carga primero como video y, al leer los metadatos, si no tiene pista de video se vuelve a montar solo como audio automáticamente.
* Podés forzarlo: `q.load('archivo', 'audio/webm')`.
* `.m3u8` (HLS) y `.mpd` (DASH): ver §7.

### Compatibilidad de formatos

| Formato | Chrome / Edge / Firefox | Safari |
|---|---|---|
| `.opus` (Ogg Opus) | Sí | Depende de la versión; si falla, aparece el aviso "formato o códec no soportado" |
| `.webm` (VP8/VP9 + Opus/Vorbis) | Sí | Soporte parcial según versión |

La librería no convierte formatos: depende de lo que el navegador pueda decodificar. Si un formato no reproduce, el evento `error` trae el motivo y la interfaz lo muestra.

---

## 3. Opciones del constructor

`new QPlay(contenedor, opciones)` — `contenedor` es un elemento DOM o un selector CSS.

| Opción | Por defecto | Descripción |
|---|---|---|
| `src` / `playlist` | — | Fuente inicial (string, `File`, objeto) o array; se carga al crear el reproductor |
| `autoplay` | `false` | Reproducir al cargar |
| `controls` | `true` | `false` = "yo escribo mis controles": desactiva la interfaz integrada |
| `muted`, `loop` | `false` | Estado inicial |
| `ui` | `'auto'` | `'auto'`, `true`/`'builtin'` (forzar), `false`/`'native'`/`'none'`/`'off'` (sin skin) |
| `uiAccent` | `#0a84ff` | Color de acento de la skin |
| `uiLabels` | `{}` | Traducciones: `{ 'Reproducir': 'Play', … }` |
| `objectFit` | `'contain'` | Ajuste del video/imagen |
| `crossOrigin` | `'anonymous'` | Necesario para ecualizador/captura con URLs remotas |
| `corsFallbackWithoutCredentials` | `true` | Reintenta sin CORS si el servidor no lo permite (se pierde el EQ) |
| `hlsUrl`, `dashUrl` | CDN jsDelivr | De dónde se carga hls.js / dash.js bajo demanda |
| `hlsConfig` | `{}` | Configuración de hls.js |
| `peerUrl`, `peerConfig`, `peerParamName` | PeerJS 1.5.5 | Ajustes P2P |
| `autoPeer` | `true` | Si la URL trae `?qplayPeer=ID`, conecta sola |
| `btReconnect` | `true` | Reintenta 3 veces si se pierde un dispositivo BLE |

La interfaz integrada se activa sola salvo que: pases `controls:false` o `ui:false`, haya algún `[data-qplay-action]` en la página, o dentro del contenedor haya un `[data-qplay-ui]` / `[data-qplay-controls]`.

---

## 4. Interfaz integrada

Barra inferior: reproducir/pausar, anterior/siguiente, tiempo, posición, volumen, imagen en imagen, pantalla completa y menú **⋮** con secciones plegables:

* **Reproducción** — velocidad (0,25×–2×), tono ligado a velocidad, ±10 s, anterior/siguiente, aleatorio, repetir (No / Todas / Una)
* **Lista de reproducción** — salta a cualquier pista
* **Audio** — volumen, silenciar, volumen extra (hasta 300 %), ecualizador de 5 bandas (60 Hz, 230 Hz, 910 Hz, 3,6 kHz, 14 kHz, ±12 dB), salida de audio
* **Video e imagen** — pantalla completa, PiP, capturar imagen, grabar (`.webm`), cargar subtítulos `.vtt`/`.srt`
* **Abrir** — archivo local (uno o varios) o URL
* **Bluetooth y mandos** — dispositivos BLE, puerto serie, botones de auriculares (Media Session), mando de juego
* **Compartir (P2P)** — copiar enlace / conectar con otro dispositivo

### Atajos de teclado (con el reproductor enfocado)

| Tecla | Acción | Tecla | Acción |
|---|---|---|---|
| `Espacio` / `k` | Reproducir / pausar | `m` | Silenciar |
| `←` / `→` | −5 s / +5 s | `f` | Pantalla completa |
| `j` / `l` | −10 s / +10 s | `n` / `p` | Siguiente / anterior |
| `↑` / `↓` | Volumen ±5 % | `0`–`9` | Saltar al 0–90 % |
| `Home` / `End` | Inicio / final | `<` / `>` | Velocidad −/+ 0,25 |
| `Esc` | Cierra el menú | | |

Doble clic en el video = pantalla completa.

### Personalizar los estilos

Los estilos ya vienen integrados. Para ajustarlos desde tu CSS:

```css
/* Acento y paleta de la skin (variables sobre .qplay-ui) */
.qplay-ui { --qp-accent:#e22850; --qp-bg:rgba(20,20,30,.95); --qp-fg:#fff; }

/* Fondo cuando se reproduce solo audio (o "none" para quitarlo) */
.qplay { --qplay-audio-bg: linear-gradient(160deg,#0b3d2e,#06201a); }
```

Equivalente por código: `uiAccent: '#e22850'`.

### Sin la skin: tus propios botones

```html
<button data-qplay-action="play">▶</button>
<button data-qplay-action="pause">⏸</button>
<button data-qplay-action="seek"   data-qplay-value="30">Ir a 0:30</button>
<button data-qplay-action="volume" data-qplay-value="40">Volumen 40</button>
<button data-qplay-action="bluetooth" data-qplay-value="heart">Pulsómetro</button>
```

Si la página tiene botones con `data-qplay-action`, la skin no se activa sola. Con varios reproductores, limitá un botón a uno con `data-qplay-for="#player2"`.

Acciones: todas las de la tabla de comandos (§6) más `fullscreen`, `bluetooth` (valor = categoría), `output` (elegir salida de audio), `mediasession` y `ui` (alterna la skin).

---

## 5. API

### Reproducción

| Método | Descripción |
|---|---|
| `load(fuente, mime?)` | Carga una fuente (URL, `File`/`Blob`, `{url,…}`) |
| `loadPlaylist(items, indice=0)` | Carga una lista y empieza en `indice` |
| `playIndex(i)`, `next()`, `previous()` | Navegación de lista (respetan aleatorio y repetir) |
| `play()`, `pause()`, `stop()` | Control básico (`play()` devuelve una promesa) |
| `seek(seg)`, `forward(seg=10)`, `rewind(seg=10)` | Posición |
| `setVolume(0–1)`, `toggleMute()` | Volumen (se conserva al cambiar de pista) |
| `setPlaybackRate(r)`, `linkPitchAndSpeed(bool)` | Velocidad; con `true` el tono cambia con la velocidad |
| `toggleShuffle()`, `setRepeatMode('none'\|'all'\|'one')` | Sin argumento, `setRepeatMode()` rota entre modos |
| `togglePiP()`, `toggleFullscreen()` | Imagen en imagen / pantalla completa |
| `snapshot()` | `Promise<Blob\|null>` PNG del fotograma (`null` si CORS lo bloquea) |
| `startRecording()`, `stopRecording()` | Grabación a `.webm` (`stopRecording()` → `Blob`) |
| `loadLocalSubtitle(file)` | Subtítulos `.vtt` o `.srt` en un video |
| `setExtraVolume(1–3)`, `setEQ(banda 0–4, dB)` | Ganancia extra y ecualizador |
| `enableUI(opts)`, `disableUI()` | Activa/desactiva la skin |
| `destroy()` | Libera todo |

Propiedades de estado: `playlist`, `currentIndex`, `activeElement`, `shuffleEnabled`, `repeatMode`, `isRecording`, `isPitchLinked`, `extraVolume`, `eqFilters`, `peerId`, `ui`.

### Eventos

```js
const off = q.on('trackchange', ({ item, index }) => console.log(item));
off(); // o q.off('trackchange', fn)
```

| Evento | Datos |
|---|---|
| `loading`, `loaded` (`{element, category}`), `trackchange` (`{item, index}`) | Ciclo de carga |
| `play`, `pause`, `timeupdate`, `ended` | Reproducción |
| `error` | `{ code, message }` |
| `shufflechange`, `repeatchange` | Modos |
| `audiooutputs`, `audiooutputchange`, `audiooutputlost` | Salida de audio |
| `bt:connected`, `bt:disconnected`, `bt:lost`, `bt:data` | Bluetooth / serie |
| `gamepadconnected`, `gamepadbutton` | Mandos |
| `peeropen`, `peershare`, `peerconnected`, `peerdisconnected`, `peerdata`, `peerstream`, `peererror` | P2P |
| `uienabled`, `uidisabled` | Skin |

---

## 6. Bluetooth, serie y mandos (`q.bluetooth`)

Hay **tres vías distintas**; conviene saber cuál usar:

1. **Audio por Bluetooth (auriculares/parlantes):** el sistema operativo los conecta; QPlay solo elige la **salida de audio** (§ siguiente).
2. **Bluetooth Low Energy (Web Bluetooth):** leer datos de dispositivos (batería, pulsómetro, sensores). Chrome/Edge/Opera, HTTPS, y con un gesto del usuario (clic).
3. **Puerto serie (Web Serial):** módulos tipo HC-05/ESP32 emparejados por Bluetooth clásico y expuestos como puerto. Chrome/Edge de escritorio, HTTPS.

### Soporte

```js
q.bluetooth.support();
// { audioOutput, audioOutputPicker, ble, classicSerial, mediaSession, gamepad }  (booleanos)
```

### BLE

```js
const dev = await q.bluetooth.connect({ category: 'generic' });
// category: 'generic' | 'media' (cualquier dispositivo)
//           'heart' (solo pulsómetros)  |  'battery' (con servicio de batería)
// o a medida: { filters:[{ namePrefix:'Mi' }], services:['battery_service'] }

dev.name;                  // nombre
dev.connected;             // boolean
await dev.battery();       // 0–100, o null si no lo expone

const stop = await dev.heartRate((bpm) => console.log(bpm));  // pulsómetro
await stop();

const dv = await dev.read('battery_service', 'battery_level'); // DataView
const off = await dev.notify(servicio, caracteristica, (dataView) => {});

dev.disconnect();
await dev.reconnect();
q.bluetooth.list();        // dispositivos conocidos
```

Si el dispositivo se va sin que lo pidas: evento `bt:lost` y, con `btReconnect` (por defecto), hasta 3 reintentos; al volver llega `bt:connected`.

Por seguridad, el navegador solo ofrece los servicios que se declaran; por eso `generic` pide `battery_service`, `device_information`, `generic_access` y `heart_rate`. Para otros, pasá `services:[…]`.

### Puerto serie con puente de comandos

```js
await q.bluetooth.serialConnect({ baudRate: 9600, bridge: true });
```

Con `bridge:true` cada **línea** que llegue por el puerto se ejecuta como comando (ej. un Arduino que envía `next\n` o `volume:40\n`). Sin `bridge`, escuchá `q.on('bt:data', ({line}) => …)` o pasá `onData`. Para enviar: `dev.write('hola\n')`.

### Mando de juego

```js
const off = q.bluetooth.bindGamepad();   // devuelve la función para desactivarlo
```

| Botón (mapeo estándar) | Comando |
|---|---|
| A (0) / Start (9) | `toggle` |
| B (1) | `mute` |
| X (2) | `shuffle` |
| Y (3) | `fullscreen` |
| LB (4) / RB (5) | `previous` / `next` |
| Back (8) | `repeat` |
| ↑ / ↓ | `volumeup` / `volumedown` (se repite al mantener) |
| ← / → | `rewind:5` / `forward:5` (se repite al mantener) |

Mapeo propio: `bindGamepad({ map: { 0: 'pause', 7: 'speed:2' } })`. Si el mando es Bluetooth, tiene que estar emparejado con el sistema; el navegador lo ve como gamepad común (a veces hay que pulsar un botón primero).

### Comandos de texto

`q.bluetooth.runCommand('volume:40')` — la misma vía usan los botones `data-qplay-action`, el puente serie y los mandos.

| Comando | Efecto |
|---|---|
| `play`, `pause`, `toggle`, `stop` | Reproducción |
| `next`, `previous` | Pista |
| `volume:40` | Volumen (0–1 o 0–100) |
| `volumeup[:n]`, `volumedown[:n]` | ± n % (5 por defecto) |
| `mute` | Alterna silencio |
| `seek:90`, `forward[:n]`, `rewind[:n]` | Posición (segundos; 10 por defecto) |
| `speed:1.5` | Velocidad |
| `shuffle`, `repeat[:none\|all\|one]` | Modos |
| `snapshot`, `pip`, `record`, `fullscreen` | Utilidades |

Un comando desconocido o un valor inválido lanza un error con `code` `UNKNOWN_COMMAND` / `BAD_VALUE`.

### Salida de audio (parlantes / auriculares, incluidos los Bluetooth ya conectados al sistema)

```js
const salidas = await q.getAudioOutputs();         // [{ id, label }]
await q.setAudioOutput(salidas[1].id);             // '' = predeterminada
const o = await q.requestAudioOutput();            // selector nativo del navegador
```

Si la salida elegida desaparece (por ejemplo, se apagan los auriculares) se pausa la reproducción, vuelve a la predeterminada y se emite `audiooutputlost`. Requiere Chrome/Edge (y Firefox reciente para el selector); la skin avisa si el navegador no lo permite.

### Botones de auriculares y pantalla de bloqueo (Media Session)

```js
q.enableMediaSession();    // true si el navegador lo soporta
q.disableMediaSession();
```

Conecta play/pausa/siguiente/anterior/±10 s y muestra título, artista y carátula de la pista actual.

---

## 7. Notas y límites

* **Autoplay:** los navegadores bloquean el sonido automático sin interacción. Si ocurre, llega un `error` con `code: 'PLAYBACK_BLOCKED'` y alcanza con pulsar play. Una vez que el usuario reproduce, las pistas siguientes continúan solas.
* **Ecualizador y captura con URLs remotas:** el servidor debe enviar cabeceras CORS. Si no, QPlay reproduce igual pero sin EQ/volumen extra/captura (la skin lo indica). Con archivos propios del mismo origen o locales no hay problema.
* **HLS / DASH:** `.m3u8` y `.mpd` cargan hls.js / dash.js desde jsDelivr la primera vez que se necesitan (Safari reproduce HLS de forma nativa). Si tu sitio no puede cargar scripts externos, cambiá `hlsUrl` / `dashUrl` por copias propias.
* **P2P:** *Compartir esta reproducción* abre una sesión PeerJS (se carga desde jsDelivr), genera un enlace con `?qplayPeer=ID` y retransmite el medio actual por WebRTC (el otro dispositivo lo ve y oye en vivo). Quien abra el enlace se conecta solo. Por el canal de datos viajan además los mensajes de play, pausa y posición. Usa el servidor público de PeerJS salvo que pases `peerConfig`.
* **Grabación:** usa `MediaRecorder` sobre el elemento actual; el resultado es `.webm`.
* **Marca de agua:** el núcleo inserta su insignia "QPlay v8.1.1 SP21" arriba a la izquierda, como en la versión 7.7.0.
* **Accesibilidad:** todos los controles son botones con `aria-label`, el menú tiene roles ARIA y se respeta `prefers-reduced-motion`.

---

## 8. Qué cambió respecto al núcleo 7.7.0

Se conservó el código del núcleo y se agregó:

* **Nuevo:** módulo Bluetooth (BLE, serie, mandos, comandos), salida de audio, Media Session, `stop()`, estilos base, auto-inicio por `data-qplay-src`, skin integrada.
* **Detección por extensión** de audio/imagen (antes `.opus`, `.mp3`, etc. caían en un `<video>` salvo que el navegador informara el tipo MIME) y remontaje como audio de `.webm`/`.mp4` sin imagen.
* **Volumen, silencio y velocidad persisten** al cambiar de pista; si estabas reproduciendo, la pista siguiente continúa sola.
* `load()` directo mantiene coherente la lista; `snapshot()` devuelve `null` en vez de lanzar un error por CORS; la grabación elige un formato soportado (audio o video); mensaje específico para formatos no soportados.
* `destroy()` también libera la skin, Bluetooth, Media Session y los listeners globales.

---

*© Quail Software 2026*
