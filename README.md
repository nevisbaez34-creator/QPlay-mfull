QPlay.js 9.0.2
Reproductor multimedia universal con skin completa, voz «Remanso», insignia estacional y plugin de anuncios VAST.

Calidad paraguaya - Hecho en Paraguay para todo el mundo.

DOS UNIVERSOS, UNA LIBRERÍA

MUNDO LIBRE
Reproducí tus propios archivos sin anuncios, sin DRM, sin cuentas.
Ideal para: uso personal, proyectos open source, demos, educación.

MUNDO COMERCIAL
Serví contenido con anuncios, DRM y monetización.
Ideal para: plataformas de video, streaming, podcasts con ads.

Cada mundo carga solo lo que necesita. El mundo libre no paga el costo del mundo comercial.


INSTALACIÓN

CDN (jsDelivr)

Mundo libre (solo núcleo):
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9.0.2/qplay.mfull.js"></script>

Mundo comercial (núcleo + anuncios):
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9.0.2/qplay.mfull.js"></script>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9.0.2/qplay-ads.js"></script>

Siempre la última 9.x:
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9/qplay.mfull.js"></script>

npm

npm install qplayjs@9.0.2

const QPlay = require('qplayjs');
import QPlay from 'qplayjs';

Requiere entorno con DOM (navegador). No apto para SSR ni Node puro.


INICIO RÁPIDO

Mundo libre

<div id="player" style="width:640px;height:360px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9.0.2/qplay.mfull.js"></script>
<script>
  const player = new QPlay('#player', { src: 'musica.opus' });
</script>

Mundo comercial (con anuncios)

<div id="player" style="width:640px;height:360px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9.0.2/qplay.mfull.js"></script>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9.0.2/qplay-ads.js"></script>
<script>
  const player = new QPlay('#player', { src: 'video.mp4' });
  await player.ads.request('https://adserver.com/vast.xml');
</script>


QUÉ INCLUYE LA 9.0.2

Skin completa con menú:
· Barra de transporte con play (triángulo), pausa, anterior, siguiente, volumen, PiP, fullscreen
· Menú lateral con secciones colapsables: Reproducción, Lista, Audio, Video, Subtítulos, Abrir, Voz, Bluetooth, P2P, Ajustes
· Cola editable con drag & drop, subir/bajar/quitar ítems
· Ecualizador 5 bandas (60 Hz, 230 Hz, 910 Hz, 3.6 kHz, 14 kHz)
· Visualizador de espectro
· Selector de calidad HLS/DASH con modo solo audio
· Subtítulos multipista (.srt, .vtt) locales o remotos
· Bucle A-B y temporizador de sueño
· Memoria y reanudación por fuente
· Drag & drop de archivos y Ctrl+V para URLs
· Atajos de teclado completos
· Skin responsive con 3 tamaños (sm/md/lg) y auto-hide en video

Voz «Remanso»:
· Palabra de activación configurable (default: «Remanso»)
· 30+ comandos en español e inglés
· Matching difuso por distancia de edición
· 3 niveles de claridad (off, normal, max)
· Ducking del audio mientras habla
· Pitido de inicio/fin y aviso de silencio
· 6 idiomas de reconocimiento
· Funciona en campo de texto sin microfono (Firefox)

Insignia estacional:
· Codorniz SVG de 18 px que cambia sola según la fecha
· Mayo → bandera paraguaya · 25–31 oct → araña · diciembre → gorrito
· Reloj a prueba de suspensión (se detiene cuando no hay instancias)
· API para forzar temporada, tamaño y fecha

Detección dinámica:
· Sin listas fijas de extensiones
· Consulta canPlayType() al navegador
· Detecta imágenes por HEAD request
· Soporta HLS, DASH, RTMP/RTSP (con proxy)

Cola de reproducción:
· add(), remove(), move(), clear(), playIndex()
· Shuffle y repeat (none/all/one)
· Persistencia de posición por fuente

Bluetooth y dispositivos:
· Web Bluetooth (BLE) con categorías: generic, media, heart, battery
· Web Serial (puerto serie) con puente de comandos
· Gamepad API con mapa configurable
· Media Session (auriculares, pantalla de bloqueo)
· Selector de salida de audio

P2P entre dispositivos:
· PeerJS 1.5.5 con señalización configurable
· Comparte reproducción con enlace
· Sincroniza play/pause/seek
· Transmite imágenes con canvas keep-alive

Grabación y capturas:
· WebM del medio activo (VP9/VP8 + Opus)
· Capturas PNG del frame actual

Plugin de anuncios VAST:
· Parser VAST 3.0/4.0 nativo (~4 KB)
· Soporta InLine y Wrapper con redirección
· Pre-roll y post-roll
· Skip button configurable
· Tracking de quartiles (25%, 50%, 75%, 100%)
· Fallback configurable (continue/pause/error)


API COMPLETA

Núcleo (qplay.mfull.js)

Carga y detección:
- load(source, forcedMime?) — Promise<Element>
- detectKind(source, forcedMime?) — Promise<{category, mime}>
- QPlay.canPlay(mime) — 'probably' | 'maybe' | ''
- QPlay.version — '9.0.2'

Reproducción:
- play() / pause() / stop()
- seek(t) / forward(s) / rewind(s)
- setVolume(v) / toggleMute()
- setPlaybackRate(r) / linkPitchAndSpeed(bool)

Cola:
- loadPlaylist(items, start) / add(source, index?)
- remove(index) / move(from, to) / clear()
- playIndex(i) / next() / previous()
- toggleShuffle() / setRepeatMode(mode?)

Audio:
- setEQ(banda, dB) — 0=60Hz, 1=230Hz, 2=910Hz, 3=3.6kHz, 4=14kHz
- setExtraVolume(factor) — 1 a 3
- getAudioOutputs() / setAudioOutput(id)

Video/Imagen:
- togglePiP() / toggleFullscreen()
- snapshot() — Promise<Blob PNG>
- getQualities() / setQuality(i) — HLS/DASH
- audioOnly(on)

Subtítulos:
- addSubtitleTrack(source, opts?) — Acepta File, Blob, URL
- getSubtitleTracks() / setSubtitleTrack(i)

Grabación:
- startRecording() / stopRecording() — WebM
- isRecording — Propiedad de estado

Bucle A-B y temporizador:
- setABLoop(a, b?) / getABLoop()
- setSleepTimer(min) / getSleepTimer()

Persistencia:
- setPersist(on) / setResume(on)
- getSavedPosition(source) / clearSavedState()

Visualizador:
- setVisualizer(on)

Insignia estacional:
- refreshWatermark() / setWatermark(on)
- setWatermarkSeason(s) — 'auto'|'quail'|'flag'|'spider'|'santa'
- setWatermarkSize(px) / setWatermarkDate(d)
- setHalloweenFrom(day)
- QPlay.watermarkArt(season, size) — SVG suelto
- QPlay.watermarkSeasonOf(d, from) — Temporada de fecha
- QPlay.watermarkSeasons — Lista de temporadas

Voz «Remanso»:
- player.voice.start() / stop() / toggle()
- player.voice.once(ms) — Una frase, N segundos
- player.voice.parse(text) — Sin microfono
- player.voice.setLanguage(lang) — 6 idiomas
- player.voice.clarity(level) — 'off'|'normal'|'max'
- player.voice.setWakeWord(word) / addWakeWord(word)
- player.voice.addCommand(phrase, command)
- player.voice.warmup() / dispose()
- player.voice.history — Últimas 40 transcripciones

Bluetooth y dispositivos:
- player.bluetooth.support()
- player.bluetooth.connect(opts) — BLE
- player.bluetooth.serialConnect(opts) — Puerto serie
- player.bluetooth.bindGamepad() — Mando de juego
- player.bluetooth.runCommand(cmd) — Intérprete de comandos

P2P:
- player.shareToPeer() / connectToPeer(id)
- player.disconnectPeer() / broadcastPeerState(data)

Media Session:
- enableMediaSession() / disableMediaSession()
- updateMediaSessionMeta()

Interfaz:
- enableUI(opts?) / disableUI()
- player.ui.toast(msg, ms?)

Ciclo de vida:
- destroy() — Libera TODO

Plugin de anuncios (qplay-ads.js)

API:
- player.ads.request(vastUrl, type?) — Carga anuncio VAST
- player.ads.disable() / enable()
- player.ads.skip() — Salta anuncio actual
- player.ads.getCurrent() — Info del anuncio activo
- player.ads.isRunning() — boolean
- player.ads.configure(opts) — Configura opciones

Configuración:
player.ads.configure({
  skipAfter: 5,
  timeout: 10000,
  fallback: 'continue',
  companionSlot: '#ad',
  mediaPriority: ['video/mp4', 'video/webm']
});

Eventos:
- ads:start / ads:end / ads:skip / ads:error
- ads:impression / ads:click / ads:quartile


CHANGELOG 9.0.2

Basado en 8.5.1 estable. Fixes mínimos, sin eliminar funcionalidad:

1. Reloj de insignia se detiene cuando no hay instancias vivas (sin leak de timer)
2. destroy() limpia correctamente todos los recursos
3. togglePiP() verifica readyState antes de solicitar (sin error de metadata)
4. Año actualizado a 2027
5. Versión 9.0.2

Plugin de anuncios v1.3:
- rAF de skip y progress se cancelan en _cleanup() (sin leak de CPU)
- _resumeContent() valida _originalSrc antes de cargar (sin crash)
- Parser VAST soporta <Creatives> plural y Wrapper con redirección


MIGRACIÓN DESDE 8.5.1

1. Cambiar CDN de @8.5.1 a @9.0.2
2. No hay cambios de API (100% compatible)
3. El reloj de insignia ahora se detiene automáticamente


LICENCIA

MIT © 2027 Quail Software

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction...


CRÉDITOS

QPlay.js — © 2027 Quail Software · Licencia MIT
Calidad paraguaya — Hecho en Paraguay para todo el mundo

Demo: https://rmi-qplay.pages.dev
npm: https://www.npmjs.com/package/qplayjs
GitHub: https://github.com/nevisbaez34-creator/QPlay-mfull
