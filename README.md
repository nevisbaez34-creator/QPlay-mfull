# QPlay.js 9.0.1 #
Reproductor multimedia universal con detección dinámica de formatos, voz «Remanso», insignia estacional y plugin de anuncios VAST. UI clásica rediseñada.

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
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9.0.1/qplay.mfull.js"></script>

Mundo comercial (núcleo + anuncios):
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9.0.1/qplay.mfull.js"></script>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9.0.1/qplay-ads.js"></script>

Siempre la última 9.x:
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9/qplay.mfull.js"></script>

npm

npm install qplayjs@9.0.1

const QPlay = require('qplayjs');
import QPlay from 'qplayjs';

Requiere entorno con DOM (navegador). No apto para SSR ni Node puro.


INICIO RÁPIDO

Mundo libre

<div id="player" style="width:640px;height:360px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9.0.1/qplay.mfull.js"></script>
<script>
  const player = new QPlay('#player', { src: 'musica.opus' });
</script>

Mundo comercial (con anuncios)

<div id="player" style="width:640px;height:360px"></div>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9.0.1/qplay.mfull.js"></script>
<script src="https://cdn.jsdelivr.net/npm/qplayjs@9.0.1/qplay-ads.js"></script>
<script>
  const player = new QPlay('#player', { src: 'video.mp4' });
  await player.ads.request('https://adserver.com/vast.xml');
</script>


NOVEDADES 9.0.1

- UI clásica rediseñada: controles tradicionales (play triángulo, pausa barras, stop cuadrado, anterior, siguiente)
- Icono de play: triángulo clásico (ya no carpeta)
- Año actualizado a 2027
- Bugs críticos resueltos:
  * Voz funciona sin configuración (5 comandos mínimos por defecto)
  * rAF de anuncios se cancela correctamente (sin leak de CPU)
  * _resumeContent valida src antes de cargar
  * play/pause/seek/etc. no crashean en imágenes
  * destroy() limpia listeners del mediaElement
  * setInterval de watermark se limpia al destruir
  * parse() con wake vacío ya no corta mal
- Detección de imagen por HEAD request (sin lista hardcodeada de extensiones)
- Wake words, comandos, prefijos y temporadas configurables
- watermarkArt() acepta artes personalizados via registerWatermarkArt()


API COMPLETA

Núcleo (qplay.mfull.js)

Carga y detección:
- load(source, forcedMime?) — Promise<Element>
- detectKind(source, forcedMime?) — Promise<{category, mime}>
- QPlay.canPlay(mime) — 'probably' | 'maybe' | ''
- QPlay.version — '9.0.1'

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
- QPlay.watermarkArt(season, size, customArts?) — SVG suelto
- QPlay.watermarkSeasonOf(d, from, seasons?) — Temporada de fecha
- QPlay.registerWatermarkArt(season, svg) — Registrar arte custom
- QPlay.watermarkSeasons — Lista de temporadas (configurable)

Voz «Remanso»:
- player.voice.start() / stop() / toggle()
- player.voice.once(ms) — Una frase, N segundos
- player.voice.parse(text, wake?) — Sin microfono
- player.voice.setLanguage(lang)
- player.voice.clarity(level) — 'off'|'normal'|'max'
- player.voice.setWakeWord(word) / addWakeWord(word)
- player.voice.addCommand(phrase, command)
- player.voice.warmup() / dispose()
- player.voice.history — Últimas 40 transcripciones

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


UI CLÁSICA

La UI integrada de la 9.0.1 es clásica y minimalista:

- Barra de progreso clicable arriba
- Fila de controles: [Anterior] [Play/Pausa] [Siguiente] [Stop] [Tiempo] [Volumen] [Slider] [PiP] [Fullscreen]
- Play: triángulo clásico (▶)
- Pausa: dos barras verticales (⏸)
- Stop: cuadrado (⏹)
- Anterior/Siguiente: flechas con barra
- Fondo degradado negro transparente
- Acento configurable con uiAccent

La UI se activa automáticamente si no hay controles propios en la página.
Para desactivarla: ui: false o controls: false.


INSIGNIA ESTACIONAL

Una codorniz SVG de 18 px que cambia sola según la fecha:

- 1–31 mayo → Bandera paraguaya
- 25–31 octubre → Araña
- 1–31 diciembre → Codorniz con gorrito
- Resto del año → Codorniz

Probar sin esperar:
player.setWatermarkDate('2027-05-01');
player.setWatermarkDate('2027-10-31');
player.setWatermarkDate('2027-12-01');
player.setWatermarkDate(null);


CONTROL POR VOZ «REMANSO»

Palabra de activación por defecto: «Remanso» (configurable).

Comandos mínimos incluidos:
- reproducir / play
- pausa / pause
- siguiente / next
- anterior / previous
- silencio / mute
- volumen N
- velocidad N
- pantalla completa / fullscreen

Tres niveles de claridad:
- off — Sin ducking
- normal — Ducking 15% (default)
- max — Pausa audio mientras hablas


CHANGELOG 9.0.1

Bugs críticos resueltos:
1. Voz no funcionaba sin configuración → 5 comandos mínimos por defecto
2. rAF de anuncios sin cancelación → leak de CPU → ahora se cancelan en _cleanup()
3. _resumeContent con src inválido → validación de string no vacío
4. play()/pause()/seek() crasheaban en imágenes → guard de tagName === 'IMG'
5. destroy() no limpiaba listeners del mediaElement → ahora los registra y limpia
6. setInterval de watermark nunca se limpiaba → ahora se guarda ID y se limpia en destroy()
7. parse() con wake vacío cortaba mal → validación de length > 0

Mejoras:
- UI clásica rediseñada con controles tradicionales
- Icono de play: triángulo clásico (▶) en vez de carpeta
- Detección de imagen por HEAD request (sin lista de extensiones)
- Wake words, comandos, prefijos y temporadas configurables
- QPlay.registerWatermarkArt() para artes personalizados
- Año actualizado a 2027


MIGRACIÓN DESDE 8.6.0

1. Cambiar CDN de @8.6.0 a @9.0.1
2. La UI es distinta: controles clásicos en vez de skin moderna
3. Si usabas wakeWords o voiceCommands vacíos, ahora tienen valores por defecto
4. QPlay.watermarkArt() acepta tercer parámetro (customArts)
5. QPlay.registerWatermarkArt() es nuevo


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
